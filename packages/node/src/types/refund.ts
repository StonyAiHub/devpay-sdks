// Refund public response shape. Mirrors the canonical OpenAPI schema in
// shared/openapi.json#/components/schemas/Refund.

import type { Metadata } from './common'

export type RefundStatus = 'pending' | 'succeeded' | 'failed' | 'canceled'

export type RefundReason = 'duplicate' | 'fraudulent' | 'requested_by_customer'

export interface Refund {
  readonly id: string
  readonly object: 'refund'
  readonly amount: number
  readonly currency: string
  readonly status: RefundStatus
  readonly reason: RefundReason | null
  readonly failure_reason: string | null
  readonly payment_intent: string
  readonly metadata: Metadata
  readonly created: number
}

export interface RefundCreateParams {
  readonly payment_intent: string
  readonly amount?: number
  readonly reason?: RefundReason
  readonly metadata?: Metadata
}

export interface RefundListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  readonly payment_intent?: string
}
