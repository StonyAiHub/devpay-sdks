// HttpClient tests focused on SECURITY GUARDRAILS, not happy-path coverage.
// Happy paths are covered by resource tests (paymentIntents.test.ts).
//
// Tests in this file MUST pass for the SDK to ship — they enforce the
// guardrails advertised in the README's Security section. Adding a new
// security claim to the README requires a corresponding test here.

import { HttpClient, validateApiBase } from '../src/HttpClient'
import {
  ApiConnectionError,
  ApiError,
  AuthenticationError,
  CardError,
  SdkConfigurationError,
} from '../src/errors'

// Mocked global fetch — assigned per-test.
const originalFetch = globalThis.fetch
let mockedFetch: jest.Mock
beforeEach(() => {
  mockedFetch = jest.fn()
  ;(globalThis as { fetch: typeof fetch }).fetch = mockedFetch as unknown as typeof fetch
})
afterEach(() => {
  ;(globalThis as { fetch: typeof fetch }).fetch = originalFetch
})

function makeResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  const init: ResponseInit = { status, headers: { 'content-type': 'application/json', ...headers } }
  const text = JSON.stringify(body)
  return new Response(text, init)
}

function makeClient(overrides: Partial<{ apiKey: string; apiBase: string; maxNetworkRetries: number }> = {}) {
  return new HttpClient({
    apiKey: 'sk_test_supersecret_never_log_me_123456',
    apiBase: 'https://api.platico.rs',
    timeoutMs: 5000,
    maxNetworkRetries: 0,
    userAgent: 'platico-node/0.2.0 node/22',
    ...overrides,
  })
}

describe('validateApiBase — HTTPS-only', () => {
  test('accepts https://', () => {
    expect(() => validateApiBase('https://api.platico.rs')).not.toThrow()
  })

  test('accepts http://localhost', () => {
    expect(() => validateApiBase('http://localhost:3001')).not.toThrow()
  })

  test('accepts http://127.0.0.1', () => {
    expect(() => validateApiBase('http://127.0.0.1:3001')).not.toThrow()
  })

  test('rejects http:// non-loopback', () => {
    expect(() => validateApiBase('http://api.platico.rs')).toThrow(SdkConfigurationError)
  })

  test('rejects http://example.com (would leak API key in cleartext)', () => {
    expect(() => validateApiBase('http://example.com')).toThrow(SdkConfigurationError)
  })

  test('rejects ftp://', () => {
    expect(() => validateApiBase('ftp://api.platico.rs')).toThrow(SdkConfigurationError)
  })

  test('rejects malformed url', () => {
    expect(() => validateApiBase('not a url')).toThrow(SdkConfigurationError)
  })
})

describe('HttpClient constructor — config validation', () => {
  test('throws on empty apiKey', () => {
    expect(
      () =>
        new HttpClient({
          apiKey: '',
          apiBase: 'https://api.platico.rs',
          timeoutMs: 5000,
          maxNetworkRetries: 0,
          userAgent: 'x',
        }),
    ).toThrow(SdkConfigurationError)
  })

  test('throws on non-HTTPS apiBase (non-loopback)', () => {
    expect(
      () =>
        new HttpClient({
          apiKey: 'sk_test_x',
          apiBase: 'http://example.com',
          timeoutMs: 5000,
          maxNetworkRetries: 0,
          userAgent: 'x',
        }),
    ).toThrow(SdkConfigurationError)
  })
})

describe('Authorization header — never logged or attached to errors', () => {
  test('ApiError.toJSON() does NOT include any Authorization or api key', async () => {
    mockedFetch.mockResolvedValueOnce(
      makeResponse(400, {
        error: { type: 'invalid_request_error', code: 'parameter_invalid', message: 'Bad amount' },
      }),
    )
    const client = makeClient()
    let captured: ApiError | undefined
    try {
      await client.request({ method: 'POST', path: '/v1/payment_intents', body: { amount: -1 } })
    } catch (err) {
      captured = err as ApiError
    }
    expect(captured).toBeInstanceOf(ApiError)
    const json = JSON.stringify(captured?.toJSON())
    expect(json).not.toContain('sk_test_supersecret_never_log_me_123456')
    expect(json).not.toContain('Authorization')
    expect(json).not.toContain('Bearer')
  })

  test('console.log(err) does NOT leak the api key', async () => {
    mockedFetch.mockResolvedValueOnce(
      makeResponse(401, {
        error: { type: 'authentication_error', code: 'invalid_api_key', message: 'Bad key' },
      }),
    )
    const client = makeClient()
    let captured: AuthenticationError | undefined
    try {
      await client.request({ method: 'GET', path: '/v1/payment_intents' })
    } catch (err) {
      captured = err as AuthenticationError
    }
    // Simulate what a careless consumer would do
    const stringified = String(captured) + JSON.stringify(captured?.toJSON())
    expect(stringified).not.toContain('sk_test_supersecret_never_log_me_123456')
  })

  test('ApiConnectionError does NOT carry request body or auth header', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('network unreachable'))
    const client = makeClient()
    let captured: ApiConnectionError | undefined
    try {
      await client.request({
        method: 'POST',
        path: '/v1/payment_intents',
        body: { amount: 100, customer_email: 'real-customer@example.com' },
      })
    } catch (err) {
      captured = err as ApiConnectionError
    }
    expect(captured).toBeInstanceOf(ApiConnectionError)
    const stringified = JSON.stringify(captured?.toJSON()) + String(captured)
    expect(stringified).not.toContain('sk_test_supersecret_never_log_me_123456')
    expect(stringified).not.toContain('real-customer@example.com')
  })
})

describe('Request headers', () => {
  test('Authorization header is `Bearer <apiKey>`', async () => {
    mockedFetch.mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient()
    await client.request({ method: 'GET', path: '/v1/payment_intents/pi_x' })
    const [, init] = mockedFetch.mock.calls[0] as [URL, RequestInit]
    const headers = new Headers(init.headers)
    expect(headers.get('Authorization')).toBe('Bearer sk_test_supersecret_never_log_me_123456')
  })

  test('Idempotency-Key auto-generated on POST', async () => {
    mockedFetch.mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient()
    await client.request({ method: 'POST', path: '/v1/payment_intents', body: { amount: 100 } })
    const [, init] = mockedFetch.mock.calls[0] as [URL, RequestInit]
    const headers = new Headers(init.headers)
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_\d+_/)
  })

  test('Idempotency-Key NOT sent on GET', async () => {
    mockedFetch.mockResolvedValueOnce(makeResponse(200, { object: 'list', data: [], has_more: false, url: '/v1/payment_intents' }))
    const client = makeClient()
    await client.request({ method: 'GET', path: '/v1/payment_intents' })
    const [, init] = mockedFetch.mock.calls[0] as [URL, RequestInit]
    const headers = new Headers(init.headers)
    expect(headers.has('Idempotency-Key')).toBe(false)
  })

  test('Idempotency-Key override is honored when caller supplies one', async () => {
    mockedFetch.mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient()
    await client.request({
      method: 'POST',
      path: '/v1/payment_intents',
      body: { amount: 100 },
      idempotencyKey: 'order_4581',
    })
    const [, init] = mockedFetch.mock.calls[0] as [URL, RequestInit]
    const headers = new Headers(init.headers)
    expect(headers.get('Idempotency-Key')).toBe('order_4581')
  })

  test('User-Agent header carries SDK + Node version', async () => {
    mockedFetch.mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient()
    await client.request({ method: 'GET', path: '/v1/payment_intents/pi_x' })
    const [, init] = mockedFetch.mock.calls[0] as [URL, RequestInit]
    const headers = new Headers(init.headers)
    expect(headers.get('User-Agent')).toContain('platico-node/')
    expect(headers.get('User-Agent')).toContain('node/')
  })
})

describe('Retry policy — 5xx / 429 / network errors only', () => {
  test('retries on 500 up to maxNetworkRetries times', async () => {
    mockedFetch
      .mockResolvedValueOnce(makeResponse(500, { error: { type: 'api_error', code: 'internal_error', message: 'oops' } }))
      .mockResolvedValueOnce(makeResponse(500, { error: { type: 'api_error', code: 'internal_error', message: 'oops' } }))
      .mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient({ maxNetworkRetries: 2 })
    const start = Date.now()
    const result = await client.request<{ id: string }>({ method: 'GET', path: '/v1/payment_intents/pi_x' })
    expect(result.id).toBe('pi_x')
    expect(mockedFetch).toHaveBeenCalledTimes(3)
    // Backoff is 100ms + 500ms = 600ms minimum. Allow generous slack.
    expect(Date.now() - start).toBeGreaterThanOrEqual(500)
  }, 10000)

  test('does NOT retry on 400', async () => {
    mockedFetch.mockResolvedValueOnce(
      makeResponse(400, { error: { type: 'invalid_request_error', code: 'parameter_invalid', message: 'bad' } }),
    )
    const client = makeClient({ maxNetworkRetries: 3 })
    await expect(
      client.request({ method: 'POST', path: '/v1/payment_intents', body: { amount: -1 } }),
    ).rejects.toBeInstanceOf(ApiError)
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('does NOT retry on 401', async () => {
    mockedFetch.mockResolvedValueOnce(
      makeResponse(401, { error: { type: 'authentication_error', code: 'invalid_api_key', message: 'bad key' } }),
    )
    const client = makeClient({ maxNetworkRetries: 3 })
    await expect(client.request({ method: 'GET', path: '/v1/payment_intents' })).rejects.toBeInstanceOf(
      AuthenticationError,
    )
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('does NOT retry on 404', async () => {
    mockedFetch.mockResolvedValueOnce(
      makeResponse(404, { error: { type: 'invalid_request_error', code: 'resource_not_found', message: 'no such pi' } }),
    )
    const client = makeClient({ maxNetworkRetries: 3 })
    await expect(client.request({ method: 'GET', path: '/v1/payment_intents/pi_nope' })).rejects.toBeInstanceOf(ApiError)
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('does NOT retry on 4xx card_error', async () => {
    mockedFetch.mockResolvedValueOnce(
      makeResponse(402, {
        error: { type: 'card_error', code: 'card_declined', decline_code: 'insufficient_funds', message: 'declined' },
      }),
    )
    const client = makeClient({ maxNetworkRetries: 3 })
    let caught: CardError | undefined
    try {
      await client.request({ method: 'POST', path: '/v1/payment_intents', body: {} })
    } catch (err) {
      caught = err as CardError
    }
    expect(caught).toBeInstanceOf(CardError)
    expect(caught?.declineCode).toBe('insufficient_funds')
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('retries on 429 with Retry-After honored', async () => {
    mockedFetch
      .mockResolvedValueOnce(
        makeResponse(
          429,
          { error: { type: 'rate_limit_error', code: 'rate_limit', message: 'slow down' } },
          { 'retry-after': '1' },
        ),
      )
      .mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient({ maxNetworkRetries: 1 })
    const start = Date.now()
    await client.request({ method: 'GET', path: '/v1/payment_intents/pi_x' })
    expect(Date.now() - start).toBeGreaterThanOrEqual(900)
  }, 10000)

  test('retries on network failure (fetch throws)', async () => {
    mockedFetch
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient({ maxNetworkRetries: 1 })
    const result = await client.request<{ id: string }>({ method: 'GET', path: '/v1/payment_intents/pi_x' })
    expect(result.id).toBe('pi_x')
    expect(mockedFetch).toHaveBeenCalledTimes(2)
  }, 10000)

  test('same Idempotency-Key on every retry attempt', async () => {
    mockedFetch
      .mockResolvedValueOnce(makeResponse(500, { error: { type: 'api_error', code: 'oops', message: 'oops' } }))
      .mockResolvedValueOnce(makeResponse(200, { id: 'pi_x', object: 'payment_intent' }))
    const client = makeClient({ maxNetworkRetries: 1 })
    await client.request({ method: 'POST', path: '/v1/payment_intents', body: { amount: 100 } })
    const [, first] = mockedFetch.mock.calls[0] as [URL, RequestInit]
    const [, second] = mockedFetch.mock.calls[1] as [URL, RequestInit]
    const firstKey = new Headers(first.headers).get('Idempotency-Key')
    const secondKey = new Headers(second.headers).get('Idempotency-Key')
    expect(firstKey).toBeTruthy()
    expect(firstKey).toBe(secondKey)
  }, 10000)
})
