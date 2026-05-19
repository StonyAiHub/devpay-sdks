// Auto-pagination helper. Stripe-style hybrid: list() returns a value that
// is BOTH a Promise<ListResponse<T>> (existing single-page usage works as
// before) AND an AsyncIterable<T> that auto-walks pages on iteration.
//
// Design notes:
//   - The resource passes in a fetchPage closure that captures the caller's
//     filters. The paginator only knows about the id-based cursor.
//   - Backend lists are ordered `createdAt: desc` (newest first). The
//     cursor is `starting_after = lastSeen.id` (exclusive). Iteration
//     therefore walks backwards through history.
//   - Only one page in flight at a time. Breaking the for-await loop stops
//     fetching immediately (no orphan requests).
//   - `autoPagingToArray({ limit })` REQUIRES an explicit limit. Forcing
//     the bound is the point of the method — silent OOM on a half-million-
//     row list is not a default we want. Same posture as stripe-node.

import { SdkConfigurationError } from './errors'
import type { ListResponse } from './types/common'

interface IdItem {
  readonly id: string
}

export type ApiListPromise<T> = Promise<ListResponse<T>> &
  AsyncIterable<T> & {
    autoPagingToArray(opts: { limit: number }): Promise<T[]>
  }

export function makeApiListPromise<T extends IdItem>(
  fetchPage: (cursor: { starting_after?: string }) => Promise<ListResponse<T>>,
): ApiListPromise<T> {
  // The "outer" promise resolves to the first page — same shape callers
  // already get today. We attach iteration + autoPagingToArray to it.
  const firstPagePromise = fetchPage({})

  async function* iterate(): AsyncGenerator<T, void, void> {
    let page = await firstPagePromise
    while (true) {
      for (const item of page.data) {
        yield item
      }
      if (!page.has_more || page.data.length === 0) return
      const last = page.data[page.data.length - 1]
      if (!last) return
      page = await fetchPage({ starting_after: last.id })
    }
  }

  async function autoPagingToArray(opts: { limit: number }): Promise<T[]> {
    if (!opts || typeof opts.limit !== 'number' || !Number.isFinite(opts.limit) || opts.limit <= 0) {
      throw new SdkConfigurationError(
        'autoPagingToArray requires a positive `limit`. For very large lists, ' +
          'use the `for await` form which holds only one page in memory.',
      )
    }
    const out: T[] = []
    for await (const item of iterate()) {
      out.push(item)
      if (out.length >= opts.limit) break
    }
    return out
  }

  // Build the hybrid object: it IS the first-page promise, with extras
  // patched on. `then`/`catch`/`finally` come from the promise itself.
  const hybrid = firstPagePromise as ApiListPromise<T>
  // `Symbol.asyncIterator` and `autoPagingToArray` are non-enumerable so
  // they don't show up in JSON.stringify or for-in loops.
  Object.defineProperty(hybrid, Symbol.asyncIterator, {
    value: iterate,
    enumerable: false,
  })
  Object.defineProperty(hybrid, 'autoPagingToArray', {
    value: autoPagingToArray,
    enumerable: false,
  })
  return hybrid
}

// Internal helper used by every resource's list() method to strip null
// values before they reach the HttpClient's query serializer (which
// would otherwise send the literal string "null" for any nullable
// filter — TS types block this, but defense-in-depth for plain-JS callers).
export function stripNullish<T extends object>(
  obj: T,
): { [K in keyof T]?: Exclude<T[K], null | undefined> } {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined) out[k] = v
  }
  return out as { [K in keyof T]?: Exclude<T[K], null | undefined> }
}
