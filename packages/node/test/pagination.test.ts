// Auto-pagination behavior. Exercises `for await`, autoPagingToArray,
// awaited single-page (backwards-compat), and break-out semantics.

import { Platico } from '../src/Platico'
import { SdkConfigurationError } from '../src/errors'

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

// Builds a customer page response.
function page(ids: string[], has_more: boolean) {
  return ok({
    object: 'list',
    data: ids.map((id) => ({ id, object: 'customer' })),
    has_more,
    url: '/v1/customers',
  })
}

describe('Auto-pagination (ApiListPromise)', () => {
  test('await returns the first page unchanged (backwards-compat)', async () => {
    mockedFetch.mockResolvedValueOnce(page(['cus_1', 'cus_2'], false))
    const dp = makePlatico()
    const first = await dp.customers.list({ limit: 2 })
    expect(first.object).toBe('list')
    expect(first.data).toHaveLength(2)
    expect(first.has_more).toBe(false)
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('for-await walks one page when has_more=false', async () => {
    mockedFetch.mockResolvedValueOnce(page(['cus_1', 'cus_2'], false))
    const dp = makePlatico()
    const seen: string[] = []
    for await (const c of dp.customers.list({})) {
      seen.push(c.id)
    }
    expect(seen).toEqual(['cus_1', 'cus_2'])
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('for-await walks multiple pages, passing starting_after cursor', async () => {
    mockedFetch
      .mockResolvedValueOnce(page(['cus_1', 'cus_2'], true))
      .mockResolvedValueOnce(page(['cus_3', 'cus_4'], true))
      .mockResolvedValueOnce(page(['cus_5'], false))
    const dp = makePlatico()
    const seen: string[] = []
    for await (const c of dp.customers.list({})) {
      seen.push(c.id)
    }
    expect(seen).toEqual(['cus_1', 'cus_2', 'cus_3', 'cus_4', 'cus_5'])
    expect(mockedFetch).toHaveBeenCalledTimes(3)
    // Cursor on the 2nd fetch should be the last id of the 1st page.
    const [secondUrl] = mockedFetch.mock.calls[1] as [URL, RequestInit]
    expect(secondUrl.searchParams.get('starting_after')).toBe('cus_2')
    // And on the 3rd fetch, the last id of the 2nd page.
    const [thirdUrl] = mockedFetch.mock.calls[2] as [URL, RequestInit]
    expect(thirdUrl.searchParams.get('starting_after')).toBe('cus_4')
  })

  test('breaking out of for-await stops fetching immediately', async () => {
    mockedFetch
      .mockResolvedValueOnce(page(['cus_1', 'cus_2'], true))
      .mockResolvedValueOnce(page(['cus_3'], true))
    const dp = makePlatico()
    for await (const c of dp.customers.list({})) {
      if (c.id === 'cus_1') break
    }
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('autoPagingToArray respects limit even when more pages exist', async () => {
    mockedFetch
      .mockResolvedValueOnce(page(['cus_1', 'cus_2'], true))
      .mockResolvedValueOnce(page(['cus_3', 'cus_4'], true))
    const dp = makePlatico()
    const arr = await dp.customers.list({}).autoPagingToArray({ limit: 3 })
    expect(arr.map((c) => c.id)).toEqual(['cus_1', 'cus_2', 'cus_3'])
    expect(mockedFetch).toHaveBeenCalledTimes(2)
  })

  test('autoPagingToArray rejects missing limit', async () => {
    mockedFetch.mockResolvedValueOnce(page(['cus_1'], false))
    const dp = makePlatico()
    await expect(
      dp.customers.list({}).autoPagingToArray({} as unknown as { limit: number }),
    ).rejects.toBeInstanceOf(SdkConfigurationError)
  })

  test('autoPagingToArray rejects non-positive limit', async () => {
    mockedFetch.mockResolvedValueOnce(page(['cus_1'], false))
    const dp = makePlatico()
    await expect(
      dp.customers.list({}).autoPagingToArray({ limit: 0 }),
    ).rejects.toBeInstanceOf(SdkConfigurationError)
  })

  test('iterator stops cleanly on empty page even if has_more=true', async () => {
    mockedFetch.mockResolvedValueOnce(page([], true))
    const dp = makePlatico()
    const seen: string[] = []
    for await (const c of dp.customers.list({})) {
      seen.push(c.id)
    }
    expect(seen).toEqual([])
    expect(mockedFetch).toHaveBeenCalledTimes(1)
  })

  test('hybrid object behaves as promise: .then chain works', async () => {
    mockedFetch.mockResolvedValueOnce(page(['cus_1'], false))
    const dp = makePlatico()
    const result = await dp.customers
      .list({})
      .then((p) => p.data.map((c) => c.id))
    expect(result).toEqual(['cus_1'])
  })

  test('paymentIntents.list — same pagination behavior', async () => {
    mockedFetch
      .mockResolvedValueOnce(
        ok({
          object: 'list',
          data: [{ id: 'pi_1', object: 'payment_intent' }],
          has_more: true,
          url: '/v1/payment_intents',
        }),
      )
      .mockResolvedValueOnce(
        ok({
          object: 'list',
          data: [{ id: 'pi_2', object: 'payment_intent' }],
          has_more: false,
          url: '/v1/payment_intents',
        }),
      )
    const dp = makePlatico()
    const ids: string[] = []
    for await (const pi of dp.paymentIntents.list({})) {
      ids.push(pi.id)
    }
    expect(ids).toEqual(['pi_1', 'pi_2'])
  })
})
