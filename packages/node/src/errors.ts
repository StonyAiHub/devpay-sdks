// Error class hierarchy for the Platico SDK.
//
// Two parallel families:
//   1. SDK / API errors — thrown by HTTP calls. Consumers `instanceof`-check
//      to route on type.
//   2. Webhook verification errors — thrown by `constructEvent`. Distinct
//      subclasses so consumers can route different alerts on
//      "signature mismatch" (potential attack) vs. "stale timestamp"
//      (clock skew).
//
// Design rules:
//   - `ApiError.toJSON()` NEVER includes the Authorization header value
//     or the request body. Logging an error via `JSON.stringify(err)` is a
//     common careless thing consumers do; we make it safe.
//   - Errors carry the server's `request_id` (when available) so support
//     can correlate without the consumer logging the raw request.
//   - We preserve enough structure to be useful but no more.

export interface PlaticoErrorInfo {
  readonly type?: string
  readonly code?: string
  readonly declineCode?: string
  readonly param?: string
  readonly statusCode?: number
  readonly requestId?: string
}

export abstract class SdkError extends Error {
  abstract readonly kind: string
  override readonly name: string = 'SdkError'
}

export class ApiError extends SdkError {
  // Declared as `string` (not the narrow literal) so subclasses can
  // override with their own discriminator literal. Per-class default is
  // assigned inline below.
  readonly kind: string = 'api_error'
  override readonly name: string = 'ApiError'
  readonly type: string | undefined
  readonly code: string | undefined
  readonly declineCode: string | undefined
  readonly param: string | undefined
  readonly statusCode: number | undefined
  readonly requestId: string | undefined

  constructor(message: string, info: PlaticoErrorInfo = {}) {
    super(message)
    this.type = info.type
    this.code = info.code
    this.declineCode = info.declineCode
    this.param = info.param
    this.statusCode = info.statusCode
    this.requestId = info.requestId
  }

  // Custom JSON shape — explicit allowlist of fields. Notably ABSENT:
  // - Any Authorization / api-key value (we never store it on the error)
  // - Any request body (PII risk via metadata / customer fields)
  // - Internal stack trace (frame paths leak filesystem layout)
  toJSON(): Record<string, unknown> {
    return {
      kind: this.kind,
      name: this.name,
      message: this.message,
      type: this.type,
      code: this.code,
      decline_code: this.declineCode,
      param: this.param,
      status_code: this.statusCode,
      request_id: this.requestId,
    }
  }
}

// 4xx with type: 'card_error' from the server. Card-specific because most
// SDK consumers want to differentiate "your card was declined, show this
// message to the customer" from "your API key is wrong, alert ops."
export class CardError extends ApiError {
  override readonly kind = 'card_error'
  override readonly name = 'CardError'
}

// 401. Distinct subclass so consumers route alerts on auth failures —
// these are merchant-side bugs (wrong key, revoked key, wrong env).
export class AuthenticationError extends ApiError {
  override readonly kind = 'authentication_error'
  override readonly name = 'AuthenticationError'
}

// 429. Carries `retryAfter` (seconds) when the server tells us.
export class RateLimitError extends ApiError {
  override readonly kind = 'rate_limit_error'
  override readonly name = 'RateLimitError'
  readonly retryAfter: number | undefined

  constructor(message: string, info: PlaticoErrorInfo & { retryAfter?: number } = {}) {
    super(message, info)
    this.retryAfter = info.retryAfter
  }

  override toJSON(): Record<string, unknown> {
    return { ...super.toJSON(), retry_after: this.retryAfter }
  }
}

// 409 idempotency_error — same Idempotency-Key seen with a different body.
export class IdempotencyError extends ApiError {
  override readonly kind = 'idempotency_error'
  override readonly name = 'IdempotencyError'
}

// Network failure / fetch threw. The request never reached the server (or
// we never got a response). Distinct from API errors because RETRY POLICY
// is different — connection errors are always safely retryable.
export class ApiConnectionError extends SdkError {
  readonly kind = 'api_connection_error'
  override readonly name = 'ApiConnectionError'
  readonly cause: unknown

  constructor(message: string, cause: unknown) {
    super(message)
    this.cause = cause
  }

  toJSON(): Record<string, unknown> {
    return {
      kind: this.kind,
      name: this.name,
      message: this.message,
      cause_name: this.cause instanceof Error ? this.cause.name : undefined,
    }
  }
}

// Misconfiguration — apiBase not HTTPS, missing API key, etc. Thrown
// before any network activity.
export class SdkConfigurationError extends SdkError {
  readonly kind = 'sdk_configuration_error'
  override readonly name = 'SdkConfigurationError'
}

// ─── Webhook helper errors ─────────────────────────────────────────────

export class WebhookMalformedHeaderError extends SdkError {
  readonly kind = 'webhook_malformed_header'
  override readonly name = 'WebhookMalformedHeaderError'
}

export class WebhookTimestampStaleError extends SdkError {
  readonly kind = 'webhook_timestamp_stale'
  override readonly name = 'WebhookTimestampStaleError'
}

export class WebhookSignatureInvalidError extends SdkError {
  readonly kind = 'webhook_signature_invalid'
  override readonly name = 'WebhookSignatureInvalidError'
}
