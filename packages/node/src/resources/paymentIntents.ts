// PaymentIntents resource — all 7 operations match the canonical spec.
// operationIds (paymentIntents.create, etc.) → method names here.

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type {
  PaymentIntent,
  PaymentIntentConfirmParams,
  PaymentIntentCreateParams,
  PaymentIntentListParams,
  PaymentIntentUpdateParams,
} from '../types/paymentIntent'

// Per-call options. `idempotencyKey` overrides the auto-generated key.
// Useful when the caller wants the key derived from their own logical
// operation id (e.g. order_id).
export interface PerCallOptions {
  readonly idempotencyKey?: string
}

export class PaymentIntentsResource {
  constructor(private readonly http: HttpClient) {}

  create(params: PaymentIntentCreateParams, opts: PerCallOptions = {}): Promise<PaymentIntent> {
    return this.http.request<PaymentIntent>({
      method: 'POST',
      path: '/v1/payment_intents',
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  retrieve(id: string): Promise<PaymentIntent> {
    return this.http.request<PaymentIntent>({
      method: 'GET',
      path: `/v1/payment_intents/${encodeURIComponent(id)}`,
    })
  }

  update(
    id: string,
    params: PaymentIntentUpdateParams,
    opts: PerCallOptions = {},
  ): Promise<PaymentIntent> {
    return this.http.request<PaymentIntent>({
      method: 'POST',
      path: `/v1/payment_intents/${encodeURIComponent(id)}`,
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  confirm(
    id: string,
    params: PaymentIntentConfirmParams = {},
    opts: PerCallOptions = {},
  ): Promise<PaymentIntent> {
    return this.http.request<PaymentIntent>({
      method: 'POST',
      path: `/v1/payment_intents/${encodeURIComponent(id)}/confirm`,
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  capture(id: string, opts: PerCallOptions = {}): Promise<PaymentIntent> {
    return this.http.request<PaymentIntent>({
      method: 'POST',
      path: `/v1/payment_intents/${encodeURIComponent(id)}/capture`,
      body: {},
      idempotencyKey: opts.idempotencyKey,
    })
  }

  cancel(id: string, opts: PerCallOptions = {}): Promise<PaymentIntent> {
    return this.http.request<PaymentIntent>({
      method: 'POST',
      path: `/v1/payment_intents/${encodeURIComponent(id)}/cancel`,
      body: {},
      idempotencyKey: opts.idempotencyKey,
    })
  }

  // Hybrid list: await it for a single page (same as before), or
  // `for await (const pi of client.paymentIntents.list({...}))` to walk
  // all pages. See src/pagination.ts.
  list(params: PaymentIntentListParams = {}): ApiListPromise<PaymentIntent> {
    const filters = stripNullish(params)
    return makeApiListPromise<PaymentIntent>(({ starting_after }) =>
      this.http.request<ListResponse<PaymentIntent>>({
        method: 'GET',
        path: '/v1/payment_intents',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
