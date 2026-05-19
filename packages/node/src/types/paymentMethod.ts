// PaymentMethod public response shape. Mirrors the canonical OpenAPI schema
// in shared/openapi.json#/components/schemas/PaymentMethod.

import type { Metadata } from './common'

export type PaymentMethodType = 'card'

export interface PaymentMethodCard {
  readonly brand: string | null
  readonly last4: string | null
  readonly exp_month: number | null
  readonly exp_year: number | null
  readonly holder: string | null
  readonly fingerprint: string | null
}

export interface PaymentMethod {
  readonly id: string
  readonly object: 'payment_method'
  readonly type: PaymentMethodType
  readonly customer: string | null
  readonly livemode: boolean
  readonly card: PaymentMethodCard | null
  readonly metadata: Metadata
  readonly created: number
  readonly detached_at: number | null
}

export interface PaymentMethodCreateParams {
  readonly type: PaymentMethodType
  readonly card: { readonly token: string }
  readonly customer?: string
  readonly metadata?: Metadata
}

export interface PaymentMethodUpdateParams {
  readonly metadata?: Metadata
}

export interface PaymentMethodAttachParams {
  readonly customer: string
}

export interface PaymentMethodListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  readonly customer?: string
  readonly type?: PaymentMethodType
}
