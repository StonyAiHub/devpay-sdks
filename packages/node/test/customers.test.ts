// Customers resource — request-shape + path-encoding + idempotency-header tests.

import { Platico } from '../src/Platico'
import { ApiError } from '../src/errors'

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

function notFound(): Response {
  return new Response(
    JSON.stringify({
      error: { type: 'invalid_request_error', code: 'resource_not_found', message: 'No such customer.' },
    }),
    { status: 404, headers: { 'content-type': 'application/json' } },
  )
}

function makePlatico(): Platico {
  return new Platico('sk_test_x', { apiBase: 'https://api.example.com', maxNetworkRetries: 0 })
}

function lastCall() {
  const [url, init] = mockedFetch.mock.calls[mockedFetch.mock.calls.length - 1] as [URL, RequestInit]
  return { url, init, headers: new Headers(init.headers) }
}

describe('Customers resource', () => {
  test('create — POST /v1/customers with body + auto Idempotency-Key', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'cus_1', object: 'customer' }))
    const dp = makePlatico()
    const cus = await dp.customers.create({ email: 'jane@example.com', name: 'Jane Doe' })
    expect(cus.id).toBe('cus_1')
    const { url, init, headers } = lastCall()
    expect(url.toString()).toBe('https://api.example.com/v1/customers')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ email: 'jane@example.com', name: 'Jane Doe' }))
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_/)
  })

  test('retrieve — GET /v1/customers/:id, no Idempotency-Key on read', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'cus_1', object: 'customer' }))
    const dp = makePlatico()
    await dp.customers.retrieve('cus_1')
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/customers/cus_1')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(headers.get('Idempotency-Key')).toBeNull()
  })

  test('retrieve — path-injection defense (id is URL-encoded)', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'cus_x', object: 'customer' }))
    const dp = makePlatico()
    await dp.customers.retrieve('cus_x/../../etc/passwd?injected=1')
    const { url } = lastCall()
    expect(url.pathname).toBe('/v1/customers/cus_x%2F..%2F..%2Fetc%2Fpasswd%3Finjected%3D1')
  })

  test('update — POST /v1/customers/:id with partial body', async () => {
    mockedFetch.mockResolvedValueOnce(ok({ id: 'cus_1', object: 'customer' }))
    const dp = makePlatico()
    await dp.customers.update('cus_1', { name: 'New Name' })
    const { url, init } = lastCall()
    expect(url.pathname).toBe('/v1/customers/cus_1')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ name: 'New Name' }))
  })

  test('del — DELETE /v1/customers/:id with auto Idempotency-Key', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ id: 'cus_1', object: 'customer', deleted: 1778709600 }),
    )
    const dp = makePlatico()
    const cus = await dp.customers.del('cus_1')
    expect(cus.deleted).toBe(1778709600)
    const { url, init, headers } = lastCall()
    expect(url.pathname).toBe('/v1/customers/cus_1')
    expect(init.method).toBe('DELETE')
    // DELETE is a mutating method → key auto-generated.
    expect(headers.get('Idempotency-Key')).toMatch(/^idem_/)
  })

  test('list — GET /v1/customers with filters in query', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/customers' }),
    )
    const dp = makePlatico()
    await dp.customers.list({ limit: 5, email: 'jane@example.com' })
    const { url, init } = lastCall()
    expect(url.toString()).toBe(
      'https://api.example.com/v1/customers?limit=5&email=jane%40example.com',
    )
    expect(init.method).toBe('GET')
  })

  test('list — boolean filter (include_deleted=false) IS sent', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/customers' }),
    )
    const dp = makePlatico()
    await dp.customers.list({ include_deleted: false })
    expect(lastCall().url.search).toBe('?include_deleted=false')
  })

  test('list — null filter values are stripped (defense for plain-JS callers)', async () => {
    mockedFetch.mockResolvedValueOnce(
      ok({ object: 'list', data: [], has_more: false, url: '/v1/customers' }),
    )
    const dp = makePlatico()
    // Plain-JS callers can bypass the TS types. The resource MUST strip
    // null before passing to HttpClient, otherwise it'd send literal "null".
    await dp.customers.list({ email: null as unknown as string, limit: 5 })
    expect(lastCall().url.search).toBe('?limit=5')
  })

  test('error — 404 throws ApiError with no api-key / Bearer leak', async () => {
    mockedFetch.mockResolvedValueOnce(notFound())
    const dp = makePlatico()
    let err: unknown
    try {
      await dp.customers.retrieve('cus_missing')
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(ApiError)
    const apiErr = err as ApiError
    expect(apiErr.statusCode).toBe(404)
    // Defensive: assert the key / Bearer never appears in serialized forms.
    const serializations = [JSON.stringify(apiErr), apiErr.toString(), apiErr.message]
    for (const s of serializations) {
      expect(s).not.toContain('sk_test_x')
      expect(s).not.toContain('Bearer ')
    }
  })
})
