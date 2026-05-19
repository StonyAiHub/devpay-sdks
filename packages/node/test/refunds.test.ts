// Refunds resource — create / retrieve / list.

import { Platico } from '../src/Platico'

const originalFetch = globalThis.fetch
let mockedFetch: jest.Mock
beforeEach(() => {
  mockedFetch = jest.fn()
  ;(globalThis as { fetch: typeof fetch }).fetch = mockedFetch as unknown as typeof fetch
})
afterEach(() => {
  ;(globalThis as { fetch: typeof fetch }).fetch = originalFetch
})

function ok(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

function makePlatico(): Platico {
  return new Platico('sk_test_x', { apiBase: 'https://api.example.com', maxNetworkRetries: 0 })
}

function lastCall() {
  const [url, init] = mockedFetch.mock.calls[mockedFetch.mock.calls.length - 1] as [URL, RequestInit]
  return { url, init, headers: new Headers(init.headers) }
}

describe('Refunds resource', () => {
  test('create — POST /v1/refunds with body + auto Idempotency-Key', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 're_1', object: 'refund' }))
    const dp = makePlatico()
    const r = await dp.refunds.create({
      payment_intent: 'pi_1',
      amount: 500,
      reason: 'requested_by_customer',
    })
    expect(r.id).toBe('re_1')
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/refunds')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(
      JSON.stringify({ payment_intent: 'pi_1', amount: 500, reason: 'requested_by_customer' }),
    )
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_/)
  })

  test('retrieve — GET /v1/refunds/:id', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 're_1', object: 'refund' }))
    const dp = makePlatico()
    await dp.refunds.retrieve('re_1')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/refunds/re_1')
    expect(init.method).toBe('GET')
  })

  test('list — filter by payment_intent', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/refunds' }),
    )
    const dp = makePlatico()
    await dp.refunds.list({ payment_intent: 'pi_42', limit: 25 })
    const { url } = lastCall()
    expect(url.search).toBe('?payment_intent=pi_42&limit=25')
  })
})
