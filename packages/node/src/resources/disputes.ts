// Disputes resource. Read-only — disputes are created by AllSecure
// webhooks, never by the merchant.
//
// operationIds: disputes.retrieve / list

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type { Dispute, DisputeListParams } from '../types/dispute'

export class DisputesResource {
  constructor(private readonly http: HttpClient) {}

  retrieve(id: string): Promise<Dispute> {
    return this.http.request<Dispute>({
      method: 'GET',
      path: `/v1/disputes/${encodeURIComponent(id)}`,
    })
  }

  list(params: DisputeListParams = {}): ApiListPromise<Dispute> {
    const filters = stripNullish(params)
    return makeApiListPromise<Dispute>(({ starting_after }) =>
      this.http.request<ListResponse<Dispute>>({
        method: 'GET',
        path: '/v1/disputes',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
