// Public surface.

export { Platico, default } from './Platico'
export type { PlaticoOptions } from './Platico'

export { constructEvent } from './webhooks'
export type { ConstructEventOptions, WebhookEvent } from './webhooks'

// Resources (mostly for type imports — the instance lives on Platico)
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
export type {
  Customer,
  CustomerCreateParams,
  CustomerUpdateParams,
  CustomerListParams,
} from './types/customer'
export type {
  PaymentMethod,
  PaymentMethodType,
  PaymentMethodCard,
  PaymentMethodCreateParams,
  PaymentMethodUpdateParams,
  PaymentMethodAttachParams,
  PaymentMethodListParams,
} from './types/paymentMethod'
export type {
  Refund,
  RefundStatus,
  RefundReason,
  RefundCreateParams,
  RefundListParams,
} from './types/refund'
export type {
  Dispute,
  DisputeStatus,
  DisputeListParams,
} from './types/dispute'
export type { Event, EventListParams } from './types/event'
export type {
  WebhookEndpoint,
  WebhookEndpointStatus,
  WebhookEndpointCreateParams,
  WebhookEndpointUpdateParams,
  WebhookEndpointListParams,
} from './types/webhookEndpoint'
export type { ListResponse, ListQuery, Metadata } from './types/common'
export type { ApiListPromise } from './pagination'
