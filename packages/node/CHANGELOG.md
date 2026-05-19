# Changelog

All notable changes to the `platico` package are documented here. This
project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] — 2026-05-19

The initial public release. Pre-1.0 — the public API is stable enough
to integrate against, but minor versions may introduce breaking changes
until 1.0.

### Added

- **`Devpay` client class.** `new Devpay(apiKey, { apiBase?, timeout?,
  maxNetworkRetries?, telemetry? })`. HTTPS-only `apiBase` (loopback
  exempted). Telemetry off by default.
- **PaymentIntents resource.** `create`, `retrieve`, `update`, `confirm`,
  `capture`, `cancel`, `list`.
- **Customers resource.** `create`, `retrieve`, `update`, `del`, `list`.
- **PaymentMethods resource.** `create`, `retrieve`, `update`, `attach`,
  `detach`, `list`.
- **Refunds resource.** `create`, `retrieve`, `list`.
- **Disputes resource (read-only).** `retrieve`, `list`.
- **Auto-pagination via `ApiListPromise<T>`.** Every `list()` returns
  a value that is both an awaitable `Promise<ListResponse<T>>` (single
  page) and an `AsyncIterable<T>` (walks every page on `for await`).
  `.autoPagingToArray({ limit })` for bounded collection.
- **Webhook signature verification.** `devpay.webhooks.constructEvent(
  rawBody, signatureHeader, secret, { tolerance? })`. HMAC-SHA256 with
  `crypto.timingSafeEqual`. Typed error subclasses:
  `WebhookSignatureInvalidError`, `WebhookTimestampStaleError`,
  `WebhookMalformedHeaderError`.
- **Typed error hierarchy.** `ApiError`, `CardError`,
  `AuthenticationError`, `RateLimitError`, `IdempotencyError`,
  `ApiConnectionError`, `SdkConfigurationError`. `instanceof`-checkable
  for routing. `toJSON()` strips authorization headers + request body —
  safe to log.
- **Auto Idempotency-Key on every mutating call.** Same key on every
  retry. Caller can override per call via `{ idempotencyKey }`.
- **Retries on 5xx / 429 / network only.** Never on 4xx-non-429.
  Exponential-ish backoff (100, 500, 2000, 5000 ms). Respects
  `Retry-After` header on 429.
- **Dual ESM + CJS build** with `.d.ts` types. Targets Node 18+.
- **Zero runtime dependencies.** No `axios`, no `node-fetch`. Uses
  global `fetch` and Node's built-in `crypto`.

### Security

- HTTPS-only `apiBase` enforcement (loopback hosts exempted).
- API key never serialized into error objects, error messages, or
  `JSON.stringify(err)` output.
- Path-injection defense — every resource id is URL-encoded.
- No source maps in the published tarball.
- Build artifact set frozen by an allowlist verified at publish time.

### Notes

- Package name is `platico`; the exported class is `Devpay`. This is a
  temporary inconsistency during a brand transition — the class will
  be renamed in a future release. The behavior is identical.
- v0.1.0 was published manually from a maintainer laptop, without npm
  provenance (the `--provenance` flag requires CI/OIDC context which
  laptop publishes lack). All subsequent versions are published via
  GitHub Actions with verifiable provenance attestations.

[Unreleased]: https://github.com/StonyAiHub/devpay-sdks/compare/node-v0.1.0...HEAD
[0.1.0]: https://github.com/StonyAiHub/devpay-sdks/releases/tag/node-v0.1.0
