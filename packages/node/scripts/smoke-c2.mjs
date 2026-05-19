// Broader C2 smoke — exercises every new resource + auto-pagination
// against a real local backend. Runs against `dist/esm/index.js` so what
// we test is what would publish.
//
//   PLATICO_SANDBOX_API_KEY=sk_test_... \
//   PLATICO_SANDBOX_API_BASE=http://localhost:3000 \
//   node scripts/smoke-c2.mjs

import { randomUUID } from 'node:crypto'
import process from 'node:process'

import { Platico, ApiError } from '../dist/esm/index.js'

const KEY = process.env.PLATICO_SANDBOX_API_KEY
const BASE = process.env.PLATICO_SANDBOX_API_BASE ?? 'http://localhost:3000'

if (!KEY || !KEY.startsWith('sk_test_')) {
  console.error('PLATICO_SANDBOX_API_KEY must start with sk_test_. Refusing to run.')
  process.exit(1)
}

const platico = new Platico(KEY, { apiBase: BASE })

let pass = 0
let fail = 0
const failures = []

function expect(name, cond, detail) {
  if (cond) {
    console.log(`  PASS  ${name}`)
    pass++
  } else {
    console.log(`  FAIL  ${name}${detail ? '  — ' + detail : ''}`)
    fail++
    failures.push(name)
  }
}

async function main() {
  console.log('\n=== Layer 3 smoke against ' + BASE + ' ===\n')

  // ---- 1. SDK construction + HTTPS-rejection sanity (offline) ----
  console.log('[1] Client construction')
  try {
    new Platico('sk_test_x', { apiBase: 'http://example.com' })
    expect('rejects non-loopback http:// apiBase', false, 'should have thrown')
  } catch (err) {
    expect('rejects non-loopback http:// apiBase', err && err.name === 'SdkConfigurationError')
  }

  // ---- 2. Customers CRUD + auto-pagination ----
  console.log('\n[2] Customers resource')
  const email = `sdk-smoke-${randomUUID()}@example.com`
  let customer
  try {
    customer = await platico.customers.create({
      email,
      name: 'Smoke Tester',
      metadata: { smoke: 'c2' },
    })
    expect('customers.create returned cus_*', customer.id.startsWith('cus_'))
    expect('customers.create.object === customer', customer.object === 'customer')
    expect('customers.create.email roundtrips', customer.email === email)
    expect('customers.create.deleted === null', customer.deleted === null)
    expect('customers.create.livemode === false (sandbox)', customer.livemode === false)
    expect('customers.create.metadata roundtrips', customer.metadata.smoke === 'c2')
  } catch (err) {
    expect('customers.create succeeded', false, String(err))
    process.exit(1)
  }

  const got = await platico.customers.retrieve(customer.id)
  expect('customers.retrieve roundtrips', got.id === customer.id && got.email === email)

  const updated = await platico.customers.update(customer.id, { name: 'Smoke Tester Updated' })
  expect('customers.update applied', updated.name === 'Smoke Tester Updated')

  // Auto-pagination — bounded collect via the filter
  const slice = await platico.customers.list({ email }).autoPagingToArray({ limit: 5 })
  expect('customers.list email-filter finds ours', slice.some((c) => c.id === customer.id))

  // for-await traversal (single page since email is unique)
  let iterCount = 0
  for await (const c of platico.customers.list({ email })) {
    iterCount++
    expect(`customers.list[${iterCount}].id type`, typeof c.id === 'string')
  }
  expect('customers.list for-await terminates', iterCount >= 1 && iterCount <= 5)

  // ---- 3. PaymentMethods list (empty or non-empty either is fine) ----
  console.log('\n[3] PaymentMethods resource (list only — token flow needs payment.js)')
  const pmPage = await platico.paymentMethods.list({ limit: 5 })
  expect('paymentMethods.list returns list envelope', pmPage.object === 'list')
  expect('paymentMethods.list.data is array', Array.isArray(pmPage.data))

  // ---- 4. PaymentIntents create + list ----
  console.log('\n[4] PaymentIntents resource (create + list)')
  let pi
  try {
    pi = await platico.paymentIntents.create({
      amount: 999,
      currency: 'rsd',
      description: 'C2 smoke',
      metadata: { smoke: 'c2' },
    })
    expect('paymentIntents.create returned pi_*', pi.id.startsWith('pi_'))
    expect('paymentIntents.create.status === requires_payment_method', pi.status === 'requires_payment_method')
    expect('paymentIntents.create.amount preserved', pi.amount === 999)
    expect('paymentIntents.create.currency preserved', pi.currency === 'rsd')
  } catch (err) {
    expect('paymentIntents.create succeeded', false, String(err))
  }

  // for-await iteration over the merchant's PI history. We only need a
  // few items to prove paging works; break early to avoid scanning the
  // entire sandbox dataset.
  let walked = 0
  for await (const item of platico.paymentIntents.list({ limit: 3 })) {
    walked++
    if (walked >= 6) break
  }
  expect('paymentIntents.list auto-pagination walked >=1 item', walked >= 1)

  // ---- 5. Refunds list + cross-PI filter ----
  console.log('\n[5] Refunds resource (list only)')
  const refundsPage = await platico.refunds.list({ limit: 5 })
  expect('refunds.list returns list envelope', refundsPage.object === 'list')

  if (pi) {
    const piRefunds = await platico.refunds.list({ payment_intent: pi.id, limit: 1 })
    expect('refunds.list payment_intent filter returns 0 (no refund yet)', piRefunds.data.length === 0)
  }

  // ---- 6. Disputes list + status filter ----
  console.log('\n[6] Disputes resource (list only)')
  const disputesPage = await platico.disputes.list({ limit: 5 })
  expect('disputes.list returns list envelope', disputesPage.object === 'list')

  const needsResponse = await platico.disputes.list({ status: 'needs_response', limit: 1 })
  expect('disputes.list status filter accepted', needsResponse.object === 'list')

  // ---- 7. Error path — no api-key / Bearer leak in serialized error ----
  console.log('\n[7] Error path — no key leak')
  // Use a valid-format but nonexistent id. Backend regex is
  // ^cus_[a-z0-9]{20,40}$, so we need 20-40 lowercase alphanumeric chars.
  try {
    await platico.customers.retrieve('cus_aaaaaaaaaaaaaaaaaaaa')
    expect('retrieving missing customer throws', false, 'no error thrown')
  } catch (err) {
    expect('throws ApiError', err instanceof ApiError)
    if (err instanceof ApiError) {
      const sjson = JSON.stringify(err)
      const sstr = err.toString()
      const smsg = err.message
      expect('JSON.stringify(err) does NOT contain sk_test_', !sjson.includes(KEY))
      expect('err.toString() does NOT contain sk_test_', !sstr.includes(KEY))
      expect('err.message does NOT contain sk_test_', !smsg.includes(KEY))
      expect('JSON.stringify(err) does NOT contain "Bearer "', !sjson.includes('Bearer '))
      expect('err.statusCode === 404', err.statusCode === 404)
    }
  }

  // ---- 8. Cleanup: soft-delete the smoke customer ----
  console.log('\n[8] Cleanup')
  if (customer) {
    const deleted = await platico.customers.del(customer.id)
    expect('customers.del returned deleted timestamp', typeof deleted.deleted === 'number')
  }

  // ---- Summary ----
  console.log(`\n=== Result: ${pass} pass / ${fail} fail ===`)
  if (fail > 0) {
    console.log('Failures:')
    for (const f of failures) console.log('  - ' + f)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('Smoke crashed:', err)
  process.exit(1)
})
