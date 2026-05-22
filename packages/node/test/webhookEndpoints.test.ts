// WebhookEndpoints resource — create / retrieve / update / del / roll / list.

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

describe('WebhookEndpoints resource', () => {
  test('create — POST /v1/webhook_endpoints with body + auto Idempotency-Key; returns secret once', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'we_1', object: 'webhook_endpoint', secret: 'whsec_once' }))
    const we = await makePlatico().webhookEndpoints.create({
      url: 'https://x.com/h',
      enabled_events: ['payment_intent.succeeded'],
    })
    expect(we.id).toBe('we_1')
    expect(we.secret).toBe('whsec_once')
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/webhook_endpoints')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ url: 'https://x.com/h', enabled_events: ['payment_intent.succeeded'] }))
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_/)
  })

  test('retrieve — GET /:id', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'we_1', object: 'webhook_endpoint' }))
    await makePlatico().webhookEndpoints.retrieve('we_1')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/webhook_endpoints/we_1')
    expect(init.method).toBe('GET')
  })

  test('update — POST /:id with patch body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'we_1', object: 'webhook_endpoint' }))
    await makePlatico().webhookEndpoints.update('we_1', { status: 'disabled' })
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/webhook_endpoints/we_1')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ status: 'disabled' }))
  })

  test('del — DELETE /:id (soft)', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'we_1', object: 'webhook_endpoint', deleted_at: 123 }))
    const we = await makePlatico().webhookEndpoints.del('we_1')
    expect(we.deleted_at).toBe(123)
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/webhook_endpoints/we_1')
    expect(init.method).toBe('DELETE')
  })

  test('roll — POST /:id/roll returns a fresh secret', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'we_1', object: 'webhook_endpoint', secret: 'whsec_new' }))
    const we = await makePlatico().webhookEndpoints.roll('we_1')
    expect(we.secret).toBe('whsec_new')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/webhook_endpoints/we_1/roll')
    expect(init.method).toBe('POST')
  })

  test('list — filter by status', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/webhook_endpoints' }),
    )
    await makePlatico().webhookEndpoints.list({ status: 'enabled' })
    const { url } = lastCall()
    expect(url.pathname).toBe('/v1/webhook_endpoints')
    expect(url.search).toBe('?status=enabled')
  })
})
