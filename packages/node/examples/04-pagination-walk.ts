// Example 4 — Pagination walk.
//
// Iterate every PaymentIntent in your account WITHOUT manual cursor
// handling. The for-await form holds one page in memory at a time —
// safe even on accounts with hundreds of thousands of payments.
//
// Run:
//   DEVPAY_API_KEY=sk_test_... npx tsx examples/04-pagination-walk.ts

import Devpay from 'platico'

async function main(): Promise<void> {
  const apiKey = process.env.DEVPAY_API_KEY
  if (!apiKey) {
    throw new Error('Set DEVPAY_API_KEY in your environment.')
  }

  const devpay = new Devpay(apiKey)

  // Pattern A — streaming for-await. One page in memory at a time.
  // Break out of the loop to stop fetching immediately.
  let succeeded = 0
  let totalAmount = 0
  for await (const pi of devpay.paymentIntents.list({ limit: 100 })) {
    if (pi.status === 'succeeded') {
      succeeded += 1
      totalAmount += pi.amount
    }
  }
  console.log(`Succeeded: ${succeeded} payments, ${totalAmount / 100} (in PI currency).`)

  // Pattern B — bounded collect. The `limit` is REQUIRED — passing
  // nothing throws SdkConfigurationError. This is intentional: forcing
  // the bound prevents accidental OOM on a large account.
  const recent = await devpay.paymentIntents.list({}).autoPagingToArray({ limit: 25 })
  console.log(`Most recent ${recent.length} payments:`)
  for (const pi of recent) {
    console.log(`  ${pi.id}  ${pi.amount}  ${pi.currency}  ${pi.status}`)
  }

  // Pattern C — single page (existing usage). Same call, awaited.
  const firstPage = await devpay.customers.list({ limit: 10 })
  console.log(`Customers (page 1): ${firstPage.data.length}, has_more=${firstPage.has_more}`)
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
