# Security policy

## Reporting a vulnerability

Please report security vulnerabilities to **security@devpay.rs**. Do not open public GitHub issues for security reports.

We commit to:

- Acknowledging your report within 3 business days.
- A preliminary assessment + ETA within 7 business days.
- A fix or mitigation plan within 90 days for confirmed vulnerabilities.

We do NOT currently run a paid bug bounty. We do acknowledge good-faith reporters publicly in release notes (with your permission).

## Supported versions

The current major version of each SDK receives security updates. Previous majors get critical-severity patches for 6 months after a new major releases.

## Supply-chain attestation

Every published SDK package ships with [npm package provenance](https://docs.npmjs.com/generating-provenance-statements) (Node), [PyPI Trusted Publishing](https://docs.pypi.org/trusted-publishers/) (Python — when shipped), and equivalent verifiable-build mechanisms for other languages. Verify on install:

```bash
npm install devpay --foreground-scripts  # provenance verified
```

See the per-package README for details.

## In-scope

- The SDK source code under `packages/*/`
- The OpenAPI spec under `shared/openapi.json`
- The CI workflows under `.github/workflows/`

## Out of scope

- The DevPay backend API itself (security@devpay.rs covers both — same channel, different scope)
- Third-party dependencies (report to the upstream maintainer)
