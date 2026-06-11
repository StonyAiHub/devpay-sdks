# Changelog

All notable changes to the `platico` Python SDK are documented here. This
project adheres to [Semantic Versioning](https://semver.org/).

## 0.1.0

Initial release. Feature parity with the Node SDK.

- Synchronous client `Platico(api_key, *, api_base, timeout, max_network_retries, telemetry)`.
- Resources: `payment_intents`, `customers`, `payment_methods`, `refunds`,
  `disputes` (read-only), `events` (read-only), `webhook_endpoints`.
- Auto-pagination on every `list()` (single page or full-history iteration).
- Webhook signature verification (`construct_event`) — constant-time, with
  replay protection.
- Automatic idempotency keys on mutating requests, reused across retries.
- Retries on `5xx` / `429` / network errors only, with backoff and `Retry-After`.
- Full typed error hierarchy; errors never leak the API key, request/response
  bodies, headers, or stack traces.
- TLS always verified; HTTPS-only `api_base` (loopback exempt).
- Zero runtime dependencies (standard library only).
