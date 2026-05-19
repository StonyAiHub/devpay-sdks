// Public surface.

export { Devpay, default } from './Devpay'
export type { DevpayOptions } from './Devpay'

export { constructEvent } from './webhooks'
export type { ConstructEventOptions, WebhookEvent } from './webhooks'

// Resources (mostly for type imports — the instance lives on Devpay)
export type { PerCallOptions } from './resources/paymentIntents'

// Error types — consumers `instanceof`-check these to route on failure.
export {
  SdkError,
  ApiError,
  CardError,
  AuthenticationError,
  RateLimitError,
  IdempotencyError,
  ApiConnectionError,
  SdkConfigurationError,
  WebhookMalformedHeaderError,
  WebhookTimestampStaleError,
  WebhookSignatureInvalidError,
} from './errors'

// Response types
export type {
  PaymentIntent,
  PaymentIntentStatus,
  PaymentIntentCaptureMethod,
  PaymentIntentCurrency,
  PaymentIntentNextAction,
  PaymentIntentLastPaymentError,
  PaymentIntentCreateParams,
  PaymentIntentUpdateParams,
  PaymentIntentConfirmParams,
  PaymentIntentListParams,
} from './types/paymentIntent'
export type { ListResponse, ListQuery, Metadata } from './types/common'
