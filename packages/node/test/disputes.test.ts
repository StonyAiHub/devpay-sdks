// Disputes resource — retrieve / list. Read-only surface.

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

describe('Disputes resource', () => {
  test('retrieve — GET /v1/disputes/:id, no Idempotency-Key on read', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'dp_1', object: 'dispute' }))
    const dp = makePlatico()
    const d = await dp.disputes.retrieve('dp_1')
    expect(d.id).toBe('dp_1')
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/disputes/dp_1')
    expect(init.method).toBe('GET')
    expect(headers.get('Idempotency-Key')).toBeNull()
  })

  test('list — status + payment_intent filters', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/disputes' }),
    )
    const dp = makePlatico()
    await dp.disputes.list({ status: 'needs_response', payment_intent: 'pi_1' })
    const { url } = lastCall()
    expect(url.search).toBe('?status=needs_response&payment_intent=pi_1')
  })

  test('list — no mutating headers on the read', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/disputes' }),
    )
    const dp = makePlatico()
    await dp.disputes.list({})
    const { init, headers } = lastCall()
    expect(init.method).toBe('GET')
    expect(headers.get('Idempotency-Key')).toBeNull()
  })
})
