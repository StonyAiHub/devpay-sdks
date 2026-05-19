# Platico SDKs

Official server-side SDKs for the [Platico](https://platico.rs) payment API. Platico is the developer-first payment platform for Serbia and the Western Balkans.

| Language | Package | Status |
|---|---|---|
| Node.js | [`platico`](https://www.npmjs.com/package/platico) (npm) | ✅ v0.2.0 |
| Python | `platico` (PyPI) | Planned |
| Ruby | `platico` (RubyGems) | Planned |
| Go | `github.com/StonyAiHub/platico-sdks/packages/go` | Planned |

The Node SDK lives in [`packages/node`](./packages/node).

## Repository structure

```
platico-sdks/
  packages/
    node/                       # Node.js SDK (npm: "platico")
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
