// WebhookEndpoint public response shape. Mirrors the canonical OpenAPI schema
// in shared/openapi.json#/components/schemas/WebhookEndpoint.

export type WebhookEndpointStatus = 'enabled' | 'disabled'

export interface WebhookEndpoint {
  readonly id: string
  readonly object: 'webhook_endpoint'
  readonly url: string
  readonly livemode: boolean
  readonly status: WebhookEndpointStatus
  readonly enabled_events: string[]
  readonly description: string | null
  readonly masked: string
  readonly last4: string
  readonly created: number
  readonly updated: number
  readonly deleted_at: number | null
  // Plaintext signing secret (HMAC-SHA256). Present ONLY on create + roll
  // responses — store it then, it is never shown again.
  readonly secret?: string
  // Present only on roll responses: the id of the endpoint whose secret rotated.
  readonly rotated_from?: string
}

export interface WebhookEndpointCreateParams {
  readonly url: string
  // Event types to deliver. Use ['*'] for all.
  readonly enabled_events: string[]
  readonly description?: string
  // NOTE: livemode is derived from the API key (sk_test_ vs sk_live_), not a
  // request field.
}

export interface WebhookEndpointUpdateParams {
  readonly url?: string
  readonly enabled_events?: string[]
  readonly status?: WebhookEndpointStatus
  readonly description?: string | null
}

export interface WebhookEndpointListParams {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
  readonly status?: WebhookEndpointStatus
}
