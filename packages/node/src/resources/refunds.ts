// Refunds resource.
//
// operationIds: refunds.create / retrieve / list

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type {
  Refund,
  RefundCreateParams,
  RefundListParams,
} from '../types/refund'
import type { PerCallOptions } from './paymentIntents'

export class RefundsResource {
  constructor(private readonly http: HttpClient) {}

  create(params: RefundCreateParams, opts: PerCallOptions = {}): Promise<Refund> {
    return this.http.request<Refund>({
      method: 'POST',
      path: '/v1/refunds',
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  retrieve(id: string): Promise<Refund> {
    return this.http.request<Refund>({
      method: 'GET',
      path: `/v1/refunds/${encodeURIComponent(id)}`,
    })
  }

  list(params: RefundListParams = {}): ApiListPromise<Refund> {
    const filters = stripNullish(params)
    return makeApiListPromise<Refund>(({ starting_after }) =>
      this.http.request<ListResponse<Refund>>({
        method: 'GET',
        path: '/v1/refunds',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
