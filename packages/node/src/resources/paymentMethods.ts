// PaymentMethods resource.
//
// operationIds: paymentMethods.create / retrieve / update / attach /
//               detach / list

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type {
  PaymentMethod,
  PaymentMethodAttachParams,
  PaymentMethodCreateParams,
  PaymentMethodListParams,
  PaymentMethodUpdateParams,
} from '../types/paymentMethod'
import type { PerCallOptions } from './paymentIntents'

export class PaymentMethodsResource {
  constructor(private readonly http: HttpClient) {}

  create(
    params: PaymentMethodCreateParams,
    opts: PerCallOptions = {},
  ): Promise<PaymentMethod> {
    return this.http.request<PaymentMethod>({
      method: 'POST',
      path: '/v1/payment_methods',
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  retrieve(id: string): Promise<PaymentMethod> {
    return this.http.request<PaymentMethod>({
      method: 'GET',
      path: `/v1/payment_methods/${encodeURIComponent(id)}`,
    })
  }

  update(
    id: string,
    params: PaymentMethodUpdateParams,
    opts: PerCallOptions = {},
  ): Promise<PaymentMethod> {
    return this.http.request<PaymentMethod>({
      method: 'POST',
      path: `/v1/payment_methods/${encodeURIComponent(id)}`,
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  attach(
    id: string,
    params: PaymentMethodAttachParams,
    opts: PerCallOptions = {},
  ): Promise<PaymentMethod> {
    return this.http.request<PaymentMethod>({
      method: 'POST',
      path: `/v1/payment_methods/${encodeURIComponent(id)}/attach`,
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  detach(id: string, opts: PerCallOptions = {}): Promise<PaymentMethod> {
    return this.http.request<PaymentMethod>({
      method: 'POST',
      path: `/v1/payment_methods/${encodeURIComponent(id)}/detach`,
      body: {},
      idempotencyKey: opts.idempotencyKey,
    })
  }

  list(params: PaymentMethodListParams = {}): ApiListPromise<PaymentMethod> {
    const filters = stripNullish(params)
    return makeApiListPromise<PaymentMethod>(({ starting_after }) =>
      this.http.request<ListResponse<PaymentMethod>>({
        method: 'GET',
        path: '/v1/payment_methods',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
