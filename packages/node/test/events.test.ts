// Events resource — retrieve / list / auto-pagination.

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

describe('Events resource', () => {
  test('retrieve — GET /v1/events/:id', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'evt_1', object: 'event' }))
    const e = await makePlatico().events.retrieve('evt_1')
    expect(e.id).toBe('evt_1')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/events/evt_1')
    expect(init.method).toBe('GET')
  })

  test('list — filter by type', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ object: 'list', data: [], has_more: false, url: '/v1/events' }))
    await makePlatico().events.list({ type: 'payment_intent.succeeded', limit: 50 })
    const { url } = lastCall()
    expect(url.pathname).toBe('/v1/events')
    expect(url.search).toBe('?type=payment_intent.succeeded&limit=50')
  })

  test('list — auto-pagination walks pages newest-first', async () => {
    mockedFetch
      .mockResolvedValueOnce(ok({ object: 'list', data: [{ id: 'evt_2' }, { id: 'evt_1' }], has_more: true, url: '/v1/events' }))
      .mockResolvedValueOnce(ok({ object: 'list', data: [{ id: 'evt_0' }], has_more: false, url: '/v1/events' }))
    const ids: string[] = []
    for await (const e of makePlatico().events.list({})) ids.push(e.id)
    expect(ids).toEqual(['evt_2', 'evt_1', 'evt_0'])
    // second page used the last id as the exclusive cursor
    const { url } = lastCall()
    expect(url.searchParams.get('starting_after')).toBe('evt_1')
  })
})
