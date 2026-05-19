// Sandbox integration test — exercises the full Customer CRUD lifecycle
// against a real backend. Gated on PLATICO_SANDBOX_API_KEY; skipped when
// unset so contributors without a sandbox key still get green CI.
//
// The npm `test:integration` script asserts the key starts with `sk_test_`
// BEFORE invoking jest, so this file can't accidentally run against live.
// We re-assert here defensively.

import { randomUUID } from 'node:crypto'

import { Platico } from '../../src/Platico'

const apiKey = process.env['PLATICO_SANDBOX_API_KEY']
const apiBase = process.env['PLATICO_SANDBOX_API_BASE'] ?? 'http://localhost:3000'

const describeIfSandbox = apiKey && apiKey.startsWith('sk_test_') ? describe : describe.skip

describeIfSandbox('sandbox: customers CRUD roundtrip', () => {
  let createdId: string | undefined

  afterAll(async () => {
    if (!createdId || !apiKey) return
    try {
      const dp = new Platico(apiKey, { apiBase })
      const c = await dp.customers.retrieve(createdId)
      if (c.deleted === null) {
        await dp.customers.del(createdId)
      }
    } catch {
      // Best-effort cleanup. A leftover sandbox customer is acceptable;
      // a failed cleanup must not fail the test.
    }
  })

  test('create → retrieve → update → list → delete', async () => {
    const dp = new Platico(apiKey!, { apiBase })

    // Use a uuid-suffixed email so parallel runs across machines don't
    // collide on a unique-email constraint (if the backend enforces one).
    const email = `sdk-it-${randomUUID()}@example.com`

    // CREATE
    const created = await dp.customers.create({
      email,
      name: 'Jane Doe',
      metadata: { test: 'integration' },
    })
    createdId = created.id
    expect(created.id).toMatch(/^cus_/)
    expect(created.object).toBe('customer')
    expect(created.email).toBe(email)
    expect(created.deleted).toBeNull()

    // RETRIEVE
    const got = await dp.customers.retrieve(created.id)
    expect(got.id).toBe(created.id)
    expect(got.email).toBe(email)

    // UPDATE
    const updated = await dp.customers.update(created.id, { name: 'Jane Updated' })
    expect(updated.name).toBe('Jane Updated')

    // LIST — auto-pagination, bounded so we don't enumerate the entire
    // sandbox dataset. Just verify we can find ours within the first chunk.
    const found = await dp.customers.list({ email }).autoPagingToArray({ limit: 5 })
    expect(found.some((c) => c.id === created.id)).toBe(true)

    // DELETE (soft) — backend returns 200 + Customer with `deleted` set.
    const deleted = await dp.customers.del(created.id)
    expect(deleted.id).toBe(created.id)
    expect(typeof deleted.deleted).toBe('number')
  }, 30_000)
})
