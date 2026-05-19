# Changelog

All notable changes to the `platico` package are documented here. This
project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] — 2026-05-19

**Breaking — full product rename.** The npm package was published as
`platico` in 0.1.0 but the exported class was still `Devpay` (a brand
transition state). 0.2.0 consolidates: the product is Platico across
the entire SDK surface. If you installed 0.1.0, follow the migration
notes below; v0.1.0 is now deprecated on npm.

### Breaking changes

- **Class `Devpay` → `Platico`.** Public class. Import + constructor calls update.
- **Type `DevpayOptions` → `PlaticoOptions`.** Constructor options shape.
- **Type `DevpayErrorInfo` → `PlaticoErrorInfo`.** Error-constructor input shape.
- **Env vars `DEVPAY_API_BASE` / `DEVPAY_CLIENT_TELEMETRY` → `PLATICO_API_BASE` / `PLATICO_CLIENT_TELEMETRY`.** Both are consumed by the SDK as fallbacks when the corresponding constructor option is omitted. No backwards-compat reading of old names; clean break.
- **Default `apiBase` `https://api.devpay.rs` → `https://api.platico.rs`.** Aspirational; every consumer overrides this in practice. Domain registration in progress.
- **Webhook signature header `Devpay-Signature` → `Platico-Signature`.** The SDK's `constructEvent(rawBody, signatureHeaderValue, secret)` itself doesn't care about the header name (you read it from your framework). The change is what name the backend SENDS — documented atomically with the backend update.
- **User-Agent string `devpay-node/X` → `platico-node/X`.**

### Migration (for the ~0 merchants on 0.1.0)

```diff
- import Devpay from 'platico'
- const devpay = new Devpay(process.env.DEVPAY_API_KEY!)
+ import Platico from 'platico'
+ const platico = new Platico(process.env.PLATICO_API_KEY!)
```

```diff
  app.post('/webhooks/platico', express.raw({ type: 'application/json' }), (req, res) => {
-   const event = devpay.webhooks.constructEvent(
+   const event = platico.webhooks.constructEvent(
      req.body,
-     req.header('Devpay-Signature') ?? '',
+     req.header('Platico-Signature') ?? '',
      process.env.PLATICO_WEBHOOK_SECRET!,
    )
    // ...
  })
```

### Notes

- v0.2.0 published manually from a maintainer laptop, without npm provenance (same constraint as v0.1.0 — laptop publishes can't attach OIDC-based provenance). v0.2.1+ will be published via GitHub Actions with provenance.
- The webhook signing/verifying ALGORITHM is unchanged (HMAC-SHA256, same timestamp tolerance, same body bytes). Only the header NAME flipped.
- ID prefixes (`pi_`, `cus_`, `pm_`, `re_`, `dp_`, `sk_test_`, `sk_live_`, `whsec_`) are stable wire format — never changed.

## [0.1.0] — 2026-05-19

The initial public release as `platico` on npm; class was still named
`Devpay`. **Deprecated** — see 0.2.0 above for the rename and migration.

### Added (historical)

- `Devpay` client class (renamed to `Platico` in 0.2.0).
- PaymentIntents resource (create, retrieve, update, confirm, capture, cancel, list).
- Customers resource (create, retrieve, update, del, list).
- PaymentMethods resource (create, retrieve, update, attach, detach, list).
- Refunds resource (create, retrieve, list).
- Disputes resource — read-only (retrieve, list).
- Auto-pagination via `ApiListPromise<T>` — single value that's both `Promise<ListResponse<T>>` and `AsyncIterable<T>`. `.autoPagingToArray({ limit })` for bounded collection.
- Webhook signature verification — `webhooks.constructEvent(rawBody, signatureHeader, secret, { tolerance? })`. HMAC-SHA256 + `crypto.timingSafeEqual`.
- Typed error hierarchy — `ApiError`, `CardError`, `AuthenticationError`, `RateLimitError`, `IdempotencyError`, `ApiConnectionError`, `SdkConfigurationError`, three webhook errors.
- Auto Idempotency-Key on every mutating call; same key on every retry.
- Retries on 5xx / 429 / network only; never on 4xx-non-429.
- Dual ESM + CJS build with `.d.ts`. Node 18+. Zero runtime dependencies.

### Security

- HTTPS-only `apiBase`; loopback exempted.
- API key never serialized into error objects.
- Path-injection defense — every resource id URL-encoded.
- No source maps in the published tarball.
- Build artifact set frozen by an allowlist verified at publish time.

[Unreleased]: https://github.com/StonyAiHub/platico-sdks/compare/node-v0.2.0...HEAD
[0.2.0]: https://github.com/StonyAiHub/platico-sdks/releases/tag/node-v0.2.0
[0.1.0]: https://github.com/StonyAiHub/platico-sdks/releases/tag/node-v0.1.0
