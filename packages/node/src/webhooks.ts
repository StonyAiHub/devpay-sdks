// Webhook signature verification helper.
//
// Platico-Signature header format:
//   Platico-Signature: t=<unix_timestamp>,v1=<hex hmac-sha256>
//
// Verification steps (matches src/services/webhookSigning.ts in the
// backend repo):
//   1. Parse t and v1 from the header.
//   2. Compute HMAC-SHA256 of `t.payload` using the merchant's webhook
//      secret. `payload` is the EXACT raw body bytes — body parsers that
//      re-serialize JSON will produce a different byte sequence and the
//      verify will fail.
//   3. crypto.timingSafeEqual the computed digest vs. the v1 value.
//   4. Compare t to current time; reject if older than tolerance.
//
// Common consumer footgun: passing `req.body` after Express has JSON-parsed
// it. Document loud in the README to use `express.raw()` for webhook
// routes.

import { createHmac, timingSafeEqual } from 'node:crypto'
import {
  WebhookMalformedHeaderError,
  WebhookSignatureInvalidError,
  WebhookTimestampStaleError,
} from './errors'

export interface ConstructEventOptions {
  // Maximum age of the timestamp in the signature header, in seconds.
  // Defaults to 300 (5 minutes). Tighter values protect against replay
  // attacks where an attacker captured a previously-valid request body
  // and signature. Loose values tolerate clock skew. 300 is the Stripe
  // default and a good baseline.
  readonly tolerance?: number
  // Override for testing. Defaults to `Date.now()`.
  readonly now?: () => number
}

export interface WebhookEvent {
  readonly id: string
  readonly type: string
  readonly data: { readonly object: unknown }
  readonly livemode: boolean
  readonly created: number
  // Allow additional fields for forward compatibility.
  readonly [key: string]: unknown
}

const DEFAULT_TOLERANCE_SECONDS = 300

function parseHeader(header: string): { t: number; v1: string } {
  const parts = header.split(',').map((p) => p.trim())
  let t: number | undefined
  let v1: string | undefined
  for (const part of parts) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    const key = part.slice(0, eq)
    const val = part.slice(eq + 1)
    if (key === 't') t = Number(val)
    else if (key === 'v1') v1 = val
  }
  if (t === undefined || !Number.isFinite(t) || !v1 || v1.length === 0) {
    throw new WebhookMalformedHeaderError(
      'Platico-Signature header is missing or malformed. Expected `t=<unix>,v1=<hex>`.',
    )
  }
  return { t, v1 }
}

function computeExpected(rawBody: string | Buffer, t: number, secret: string): Buffer {
  const payload = Buffer.concat([
    Buffer.from(`${t}.`),
    Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8'),
  ])
  return createHmac('sha256', secret).update(payload).digest()
}

function constantTimeEqualsHex(actualHex: string, expected: Buffer): boolean {
  // Decode v1 (hex). Reject on malformed hex.
  let actual: Buffer
  try {
    actual = Buffer.from(actualHex, 'hex')
  } catch {
    return false
  }
  if (actual.length === 0 || actual.length !== expected.length) {
    // Always burn an equal-length compare to keep response time constant.
    // We compare expected to itself (always true) then explicitly return
    // false — avoids leaking length info via timing.
    timingSafeEqual(expected, expected)
    return false
  }
  return timingSafeEqual(actual, expected)
}

export function constructEvent(
  rawBody: string | Buffer,
  signatureHeader: string,
  secret: string,
  options: ConstructEventOptions = {},
): WebhookEvent {
  if (typeof signatureHeader !== 'string' || signatureHeader.length === 0) {
    throw new WebhookMalformedHeaderError('Platico-Signature header is required.')
  }
  if (typeof secret !== 'string' || secret.length === 0) {
    throw new WebhookMalformedHeaderError('Webhook secret is required.')
  }
  if (rawBody === null || rawBody === undefined) {
    throw new WebhookMalformedHeaderError('rawBody is required.')
  }

  const { t, v1 } = parseHeader(signatureHeader)
  const tolerance = options.tolerance ?? DEFAULT_TOLERANCE_SECONDS
  const now = options.now ? options.now() : Date.now()

  // Timestamp must be within tolerance of now. Reject ABSOLUTE skew on
  // either side — protects against both future-dated replays and stale
  // captured signatures.
  const ageSeconds = Math.abs(Math.floor(now / 1000) - t)
  if (ageSeconds > tolerance) {
    throw new WebhookTimestampStaleError(
      `Webhook timestamp is ${ageSeconds}s old (tolerance is ${tolerance}s). Reject as potential replay.`,
    )
  }

  const expected = computeExpected(rawBody, t, secret)
  if (!constantTimeEqualsHex(v1, expected)) {
    throw new WebhookSignatureInvalidError(
      'Webhook signature does not match. Either the payload is tampered or the wrong secret was used.',
    )
  }

  // Parse the (verified) body as JSON. After signature verification —
  // tampered bodies are already rejected, so this is just deserialization.
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody)
  } catch {
    throw new WebhookMalformedHeaderError(
      'Webhook body is not valid JSON. Verify your handler is reading the raw bytes.',
    )
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new WebhookMalformedHeaderError('Webhook body must be a JSON object.')
  }
  return parsed as WebhookEvent
}
