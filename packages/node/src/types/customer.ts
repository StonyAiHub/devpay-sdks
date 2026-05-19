// Customer public response shape. Mirrors the canonical OpenAPI schema in
// shared/openapi.json#/components/schemas/Customer.

import type { Metadata } from './common'

export interface Customer {
  readonly id: string
  readonly object: 'customer'
  readonly email: string | null
  readonly name: string | null
  readonly phone: string | null
  readonly metadata: Metadata
  readonly livemode: boolean
  readonly created: number
  readonly deleted: number | null
}

export interface CustomerCreateParams {
  readonly email?: string | null
  readonly name?: string | null
  readonly phone?: string | null
  readonly metadata?: Metadata
}

export interface CustomerUpdateParams {
  readonly email?: string | null
  readonly name?: string | null
  readonly phone?: string | null
  readonly metadata?: Metadata
}

export interface CustomerListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  readonly email?: string
  readonly include_deleted?: boolean
}
