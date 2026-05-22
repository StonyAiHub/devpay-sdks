// Event public response shape. Mirrors the canonical OpenAPI schema in
// shared/openapi.json#/components/schemas/Event.

export interface Event {
  readonly id: string
  readonly object: 'event'
  readonly type: string
  // Immutable snapshot of the API object the event describes, as it was at
  // event time. `data.object` is intentionally loosely typed.
  readonly data: { readonly object: unknown }
  readonly livemode: boolean
  readonly created: number
}

export interface EventListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  // Filter to a single event type, e.g. 'payment_intent.succeeded'.
  readonly type?: string
}
