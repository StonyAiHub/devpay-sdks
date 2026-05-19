// PaymentMethods resource — request-shape + attach/detach + filters.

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

describe('PaymentMethods resource', () => {
  test('create — POST /v1/payment_methods with token + auto Idempotency-Key', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pm_1', object: 'payment_method', type: 'card' }))
    const dp = makePlatico()
    const pm = await dp.paymentMethods.create({ type: 'card', card: { token: 'ix::abc' } })
    expect(pm.id).toBe('pm_1')
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/payment_methods')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ type: 'card', card: { token: 'ix::abc' } }))
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_/)
  })

  test('retrieve — GET /v1/payment_methods/:id', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pm_1', object: 'payment_method', type: 'card' }))
    const dp = makePlatico()
    await dp.paymentMethods.retrieve('pm_1')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/payment_methods/pm_1')
    expect(init.method).toBe('GET')
  })

  test('update — POST /v1/payment_methods/:id with metadata only', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pm_1', object: 'payment_method', type: 'card' }))
    const dp = makePlatico()
    await dp.paymentMethods.update('pm_1', { metadata: { order_id: '42' } })
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/payment_methods/pm_1')
    expect(init.body).toBe(JSON.stringify({ metadata: { order_id: '42' } }))
  })

  test('attach — POST /v1/payment_methods/:id/attach with customer body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pm_1', object: 'payment_method', type: 'card' }))
    const dp = makePlatico()
    await dp.paymentMethods.attach('pm_1', { customer: 'cus_42' })
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/payment_methods/pm_1/attach')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ customer: 'cus_42' }))
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_/)
  })

  test('detach — POST /v1/payment_methods/:id/detach with empty body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pm_1', object: 'payment_method', type: 'card' }))
    const dp = makePlatico()
    await dp.paymentMethods.detach('pm_1')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/payment_methods/pm_1/detach')
    expect(init.body).toBe('{}')
  })

  test('attach — path-injection defense', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pm_x', object: 'payment_method', type: 'card' }))
    const dp = makePlatico()
    await dp.paymentMethods.attach('pm_x/../../bad', { customer: 'cus_1' })
    expect(lastCall().url.pathname).toBe('/v1/payment_methods/pm_x%2F..%2F..%2Fbad/attach')
  })

  test('list — filters serialize correctly', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/payment_methods' }),
    )
    const dp = makePlatico()
    await dp.paymentMethods.list({ customer: 'cus_1', type: 'card', limit: 10 })
    const { url } = lastCall()
    expect(url.search).toBe('?customer=cus_1&type=card&limit=10')
  })

  test('list — null filter stripped', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/payment_methods' }),
    )
    const dp = makePlatico()
    await dp.paymentMethods.list({ customer: null as unknown as string })
    expect(lastCall().url.search).toBe('')
  })
})
