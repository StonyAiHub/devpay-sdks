// Main client class. The public surface.
//
// Usage:
//   import Devpay from 'devpay'
//   const devpay = new Devpay(process.env.DEVPAY_API_KEY!)
//   await devpay.paymentIntents.create({ amount: 999, currency: 'rsd' })

import { HttpClient } from './HttpClient'
import { CustomersResource } from './resources/customers'
import { DisputesResource } from './resources/disputes'
import { PaymentIntentsResource } from './resources/paymentIntents'
import { PaymentMethodsResource } from './resources/paymentMethods'
import { RefundsResource } from './resources/refunds'
import { constructEvent, type ConstructEventOptions, type WebhookEvent } from './webhooks'

const DEFAULT_API_BASE = 'https://api.devpay.rs'
const DEFAULT_TIMEOUT_MS = 30_000
const DEFAULT_MAX_RETRIES = 3
const SDK_VERSION = '0.1.0' // synced to package.json#version

export interface DevpayOptions {
  // Override the API base URL. Useful for sandbox URL overrides or local
  // testing against a localhost backend. Refuses non-HTTPS unless loopback.
  readonly apiBase?: string
  // Per-request timeout in milliseconds. Default 30s.
  readonly timeout?: number
  // Max number of retry attempts on 5xx / 429 / network errors. Default 3.
  // Set to 0 to disable retries entirely.
  readonly maxNetworkRetries?: number
  // Opt-in telemetry. Off by default. (Reserved for future use — no-op
  // for now; the option exists so a later release that adds telemetry
  // doesn't break existing call sites.)
  readonly telemetry?: boolean
}

export class Devpay {
  readonly paymentIntents: PaymentIntentsResource
  readonly customers: CustomersResource
  readonly paymentMethods: PaymentMethodsResource
  readonly refunds: RefundsResource
  readonly disputes: DisputesResource
  readonly webhooks: {
    constructEvent: (
      rawBody: string | Buffer,
      signatureHeader: string,
      secret: string,
      options?: ConstructEventOptions,
    ) => WebhookEvent
  }

  constructor(apiKey: string, options: DevpayOptions = {}) {
    // Pin telemetry to env-derived default if not explicitly set. Off by
    // default — privacy-first. Stripe ships telemetry on by default; we
    // don't have the brand trust to do that.
    const telemetryOptedIn =
      options.telemetry ?? process.env['DEVPAY_CLIENT_TELEMETRY'] === 'true'

    const apiBase = options.apiBase ?? process.env['DEVPAY_API_BASE'] ?? DEFAULT_API_BASE
    const timeoutMs = options.timeout ?? DEFAULT_TIMEOUT_MS
    const maxNetworkRetries = options.maxNetworkRetries ?? DEFAULT_MAX_RETRIES

    const userAgent = `devpay-node/${SDK_VERSION} node/${process.version.replace(/^v/, '')}${
      telemetryOptedIn ? ' (telemetry=on)' : ''
    }`

    const http = new HttpClient({
      apiKey,
      apiBase,
      timeoutMs,
      maxNetworkRetries,
      userAgent,
    })

    this.paymentIntents = new PaymentIntentsResource(http)
    this.customers = new CustomersResource(http)
    this.paymentMethods = new PaymentMethodsResource(http)
    this.refunds = new RefundsResource(http)
    this.disputes = new DisputesResource(http)
    this.webhooks = { constructEvent }
  }
}

export default Devpay
