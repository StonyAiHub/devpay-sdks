// Webhook endpoints resource.
//
// operationIds: webhookEndpoints.create / retrieve / update / del / roll / list
//
// Manage where Platico delivers signed events. The endpoint's livemode is
// derived from the API key (sk_test_ vs sk_live_). The signing `secret` is
// returned ONLY on create and roll — store it then.

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type {
  WebhookEndpoint,
  WebhookEndpointCreateParams,
  WebhookEndpointListParams,
  WebhookEndpointUpdateParams,
} from '../types/webhookEndpoint'
import type { PerCallOptions } from './paymentIntents'

export class WebhookEndpointsResource {
  constructor(private readonly http: HttpClient) {}

  create(
    params: WebhookEndpointCreateParams,
    opts: PerCallOptions = {},
  ): Promise<WebhookEndpoint> {
    return this.http.request<WebhookEndpoint>({
      method: 'POST',
      path: '/v1/webhook_endpoints',
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  retrieve(id: string): Promise<WebhookEndpoint> {
    return this.http.request<WebhookEndpoint>({
      method: 'GET',
      path: `/v1/webhook_endpoints/${encodeURIComponent(id)}`,
    })
  }

  update(
    id: string,
    params: WebhookEndpointUpdateParams,
    opts: PerCallOptions = {},
  ): Promise<WebhookEndpoint> {
    return this.http.request<WebhookEndpoint>({
      method: 'POST',
      path: `/v1/webhook_endpoints/${encodeURIComponent(id)}`,
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  // Soft delete. Returns the endpoint with `deleted_at` populated.
  del(id: string, opts: PerCallOptions = {}): Promise<WebhookEndpoint> {
    return this.http.request<WebhookEndpoint>({
      method: 'DELETE',
      path: `/v1/webhook_endpoints/${encodeURIComponent(id)}`,
      idempotencyKey: opts.idempotencyKey,
    })
  }

  // Rotate the signing secret. The new plaintext `secret` is on the response.
  roll(id: string, opts: PerCallOptions = {}): Promise<WebhookEndpoint> {
    return this.http.request<WebhookEndpoint>({
      method: 'POST',
      path: `/v1/webhook_endpoints/${encodeURIComponent(id)}/roll`,
      idempotencyKey: opts.idempotencyKey,
    })
  }

  list(params: WebhookEndpointListParams = {}): ApiListPromise<WebhookEndpoint> {
    const filters = stripNullish(params)
    return makeApiListPromise<WebhookEndpoint>(({ starting_after }) =>
      this.http.request<ListResponse<WebhookEndpoint>>({
        method: 'GET',
        path: '/v1/webhook_endpoints',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
