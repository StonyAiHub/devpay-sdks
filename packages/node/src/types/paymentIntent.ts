// PaymentIntent public response shape. Mirrors the canonical OpenAPI
// schema in shared/openapi.json#/components/schemas/PaymentIntent. ANY
// change here without a matching spec bump is a drift bug — caught by
// the backend's contract test when the spec is re-synced.

import type { Metadata } from './common'

export type PaymentIntentStatus =
  | 'requires_payment_method'
  | 'requires_confirmation'
  | 'requires_action'
  | 'processing'
  | 'requires_capture'
  | 'succeeded'
  | 'canceled'

export type PaymentIntentCaptureMethod = 'automatic' | 'manual'

export type PaymentIntentCurrency = 'rsd' | 'eur' | 'bam'

export interface PaymentIntentNextAction {
  readonly type: 'redirect_to_url' | 'three_d_secure_redirect'
  readonly redirect_to_url: { readonly url: string }
}

export interface PaymentIntentLastPaymentError {
  readonly type: string
  readonly code: string
  readonly decline_code?: string
  readonly message: string
}

export interface PaymentIntent {
  readonly id: string
  readonly object: 'payment_intent'
  readonly amount: number
  readonly currency: PaymentIntentCurrency
  readonly status: PaymentIntentStatus
  readonly capture_method: PaymentIntentCaptureMethod
  readonly customer: string | null
  readonly payment_method: string | null
  readonly description: string | null
  readonly metadata: Metadata
  readonly next_action: PaymentIntentNextAction | null
  readonly last_payment_error: PaymentIntentLastPaymentError | null
  readonly livemode: boolean
  readonly disputed: boolean
  readonly created: number
}

// Request shapes — one per operation.

export interface PaymentIntentCreateParams {
  readonly amount: number
  readonly currency: PaymentIntentCurrency
  readonly capture_method?: PaymentIntentCaptureMethod
  readonly customer?: string
  readonly payment_method?: string
  readonly description?: string
  readonly metadata?: Metadata
  readonly confirm?: boolean
  readonly payment_method_token?: string
  readonly return_url?: string
}

export interface PaymentIntentUpdateParams {
  readonly description?: string | null
  readonly metadata?: Metadata
}

export interface PaymentIntentConfirmParams {
  readonly payment_method_token?: string
  readonly return_url?: string
}

export interface PaymentIntentListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  readonly customer?: string
  readonly status?: PaymentIntentStatus
}
