// Customers resource.
//
// operationIds: customers.create / retrieve / update / del / list

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type {
  Customer,
  CustomerCreateParams,
  CustomerListParams,
  CustomerUpdateParams,
} from '../types/customer'
import type { PerCallOptions } from './paymentIntents'

export class CustomersResource {
  constructor(private readonly http: HttpClient) {}

  create(params: CustomerCreateParams, opts: PerCallOptions = {}): Promise<Customer> {
    return this.http.request<Customer>({
      method: 'POST',
      path: '/v1/customers',
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  retrieve(id: string): Promise<Customer> {
    return this.http.request<Customer>({
      method: 'GET',
      path: `/v1/customers/${encodeURIComponent(id)}`,
    })
  }

  update(
    id: string,
    params: CustomerUpdateParams,
    opts: PerCallOptions = {},
  ): Promise<Customer> {
    return this.http.request<Customer>({
      method: 'POST',
      path: `/v1/customers/${encodeURIComponent(id)}`,
      body: { ...params },
      idempotencyKey: opts.idempotencyKey,
    })
  }

  // Soft delete. Returns the customer with `deleted` populated.
  del(id: string, opts: PerCallOptions = {}): Promise<Customer> {
    return this.http.request<Customer>({
      method: 'DELETE',
      path: `/v1/customers/${encodeURIComponent(id)}`,
      idempotencyKey: opts.idempotencyKey,
    })
  }

  list(params: CustomerListParams = {}): ApiListPromise<Customer> {
    const filters = stripNullish(params)
    return makeApiListPromise<Customer>(({ starting_after }) =>
      this.http.request<ListResponse<Customer>>({
        method: 'GET',
        path: '/v1/customers',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
