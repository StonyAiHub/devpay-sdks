// PaymentIntents resource tests — request-shape assertions.
// Coverage of the 7 ops; deeper retry / auth / error tests live in
// HttpClient.test.ts.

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

describe('PaymentIntents resource', () => {
  test('create — POST /v1/payment_intents with body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_1', object: 'payment_intent' }))
    const dp = makePlatico()
    const pi = await dp.paymentIntents.create({ amount: 999, currency: 'rsd' })
    expect(pi.id).toBe('pi_1')
    const { url, init } = lastCall()
    expect(url.toString()).toBe('https://api.example.com/v1/payment_intents')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ amount: 999, currency: 'rsd' }))
  })

  test('create — custom idempotencyKey passes through', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_1', object: 'payment_intent' }))
    const dp = makePlatico()
    await dp.paymentIntents.create({ amount: 999, currency: 'rsd' }, { idempotencyKey: 'order_4581' })
    expect(lastCall().headers.get('Idempotency-Key')).toBe('order_4581')
  })

  test('retrieve — GET /v1/payment_intents/:id, no body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_42', object: 'payment_intent' }))
    const dp = makePlatico()
    const pi = await dp.paymentIntents.retrieve('pi_42')
    expect(pi.id).toBe('pi_42')
    const { url, init } = lastCall()
    expect(url.toString()).toBe('https://api.example.com/v1/payment_intents/pi_42')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })

  test('retrieve — encodes id (path-injection defense)', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_x', object: 'payment_intent' }))
    const dp = makePlatico()
    await dp.paymentIntents.retrieve('pi_x/../../etc/passwd')
    const { url } = lastCall()
    // The slash and dots are percent-encoded; no traversal possible.
    expect(url.pathname).toBe('/v1/payment_intents/pi_x%2F..%2F..%2Fetc%2Fpasswd')
  })

  test('update — POST /v1/payment_intents/:id with partial body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_1', object: 'payment_intent' }))
    const dp = makePlatico()
    await dp.paymentIntents.update('pi_1', { description: 'updated' })
    const { url, init } = lastCall()
    expect(url.toString()).toBe('https://api.example.com/v1/payment_intents/pi_1')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ description: 'updated' }))
  })

  test('confirm — POST /v1/payment_intents/:id/confirm', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_1', object: 'payment_intent' }))
    const dp = makePlatico()
    await dp.paymentIntents.confirm('pi_1', { payment_method_token: 'ix::test' })
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/payment_intents/pi_1/confirm')
    expect(init.body).toBe(JSON.stringify({ payment_method_token: 'ix::test' }))
  })

  test('capture — POST /v1/payment_intents/:id/capture with empty body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_1', object: 'payment_intent' }))
    const dp = makePlatico()
    await dp.paymentIntents.capture('pi_1')
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/payment_intents/pi_1/capture')
    expect(init.body).toBe('{}')
  })

  test('cancel — POST /v1/payment_intents/:id/cancel with empty body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'pi_1', object: 'payment_intent' }))
    const dp = makePlatico()
    await dp.paymentIntents.cancel('pi_1')
    const { url } = lastCall()
    expect(url.pathname).toBe('/v1/payment_intents/pi_1/cancel')
  })

  test('list — GET with query params, returns list envelope', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [{ id: 'pi_1', object: 'payment_intent' }], has_more: false, url: '/v1/payment_intents' }),
    )
    const dp = makePlatico()
    const page = await dp.paymentIntents.list({ limit: 5, status: 'succeeded' })
    expect(page.object).toBe('list')
    expect(page.data).toHaveLength(1)
    const { url, init } = lastCall()
    expect(url.toString()).toBe('https://api.example.com/v1/payment_intents?limit=5&status=succeeded')
    expect(init.method).toBe('GET')
  })

  test('list — undefined query values are omitted', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/payment_intents' }),
    )
    const dp = makePlatico()
    await dp.paymentIntents.list({ limit: 5 })
    const { url } = lastCall()
    expect(url.search).toBe('?limit=5')
  })
})
