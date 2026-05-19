// Dispute public response shape. Mirrors the canonical OpenAPI schema in
// shared/openapi.json#/components/schemas/Dispute.
//
// Disputes are created by AllSecure webhooks — never by the merchant.
// The SDK only exposes read methods.

export type DisputeStatus = 'needs_response' | 'warning_closed' | 'won' | 'lost'

export interface Dispute {
  readonly id: string
  readonly object: 'dispute'
  readonly amount: number
  readonly currency: string
  readonly status: DisputeStatus
  readonly reason: string | null
  readonly payment_intent: string
  // Opaque blob from the processor. Read-only — merchant evidence-submission
  // is a planned future capability.
  readonly evidence: unknown | null
  readonly livemode: boolean
  readonly created: number
}

export interface DisputeListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  readonly status?: DisputeStatus
  readonly payment_intent?: string
}
