# DevPay SDKs

Official server-side SDKs for the [DevPay](https://devpay.rs) payment API.

| Language | Package | Status |
|---|---|---|
| Node.js | `devpay` (npm) | 🚧 In development |
| Python | `devpay` (PyPI) | Planned |
| Ruby | `devpay` (RubyGems) | Planned |
| Go | `github.com/StonyAiHub/devpay-sdks/packages/go` | Planned |

The Node SDK lives in [`packages/node`](./packages/node).

## Repository structure

```
devpay-sdks/
  packages/
    node/                       # Node.js SDK (npm: "devpay")
    python/                     # Python SDK (PyPI) — planned
    ruby/                       # Ruby SDK (RubyGems) — planned
    go/                         # Go SDK — planned
  shared/
    openapi.json                # API contract, synced from the backend repo
  .github/workflows/            # Per-language CI + publish workflows
```

All SDKs are generated against the same OpenAPI 3.1 spec to keep wire-format behavior consistent across languages.

## Reporting security issues

See [SECURITY.md](./SECURITY.md). Do not file public GitHub issues for security vulnerabilities.

## License

Proprietary — source-readable, not redistributable. See individual `packages/*/LICENSE`.
