# Security policy

## Reporting a vulnerability

Please report security vulnerabilities to **security@platico.rs**. Do not open public GitHub issues for security reports.

We commit to:

- Acknowledging your report within 3 business days.
- A preliminary assessment + ETA within 7 business days.
- A fix or mitigation plan within 90 days for confirmed vulnerabilities.

We do NOT currently run a paid bug bounty. We do acknowledge good-faith reporters publicly in release notes (with your permission).

## Supported versions

The current major version of each SDK receives security updates. Previous majors get critical-severity patches for 6 months after a new major releases.

## Supply-chain attestation

Every published SDK package (from v0.2.1 onward) ships with [npm package provenance](https://docs.npmjs.com/generating-provenance-statements) — a Sigstore attestation linking the tarball to the exact GitHub Actions workflow run + commit SHA that built it. Equivalent verifiable-build mechanisms apply to PyPI / RubyGems / Go module proxy when those SDKs ship in Phase 5.

### How consumers verify

```bash
npm install platico
npm audit signatures
```

A green check means the on-disk tarball matches the published attestation. A mismatch is a strong tampering signal — open an issue and stop using the SDK until resolved.

The exceptions are `platico@0.1.0` and `@0.2.0` — both published manually from a maintainer's laptop. Provenance attaches to a workflow's OIDC token; laptop publishes have no OIDC context. These releases are therefore unattested. v0.1.0 is deprecated; v0.2.0 is the current pre-workflow release. Every subsequent release IS attested.

### Publishing posture

| Control | Enforcement |
|---|---|
| Publish workflow | Only triggers on `node-v*` tag pushes (no `workflow_dispatch`, no manual UI trigger). |
| GitHub Environment gate | Publish workflow pauses at the publish step until a maintainer approves in the GitHub UI. Even a stolen tag-push token cannot ship without a human-in-the-loop approval. |
| Branch protection on `main` | Required PR + 1 approval + Code Owners review + linear history. Admin-bypass disabled. |
| Tag protection | Only repo admins can create `node-v*` tags. |
| npm authentication | npm Trusted Publishers (OIDC-based, tokenless) is the preferred path. Fallback: per-package npm Automation token, 90-day rotation, scoped to `platico` only. |
| GitHub Actions pinning | Every third-party Action pinned to a full commit SHA, not a floating tag. Renovate / Dependabot can suggest SHA bumps via PR. |
| `--ignore-scripts` on all CI installs | Blocks transitive `postinstall` execution during dependency installation. |
| Tarball allowlist | The published archive contains EXACTLY six files (`LICENSE`, `README.md`, `package.json`, `dist/cjs/index.cjs`, `dist/esm/index.js`, `dist/types/index.d.ts`). Asserted in CI before every publish via `scripts/verify-tarball.mjs`. |
| Source map exclusion | No `.map` files in the published tarball. |
| Provenance attestation | `npm publish --provenance` on every workflow-driven release. |
| Reproducible builds | Pinned Node version (20) + pinned devDependencies + committed `package-lock.json`. Same inputs → same outputs. |

### Python SDK specifics (`packages/python`)

The Python SDK (`platico` on PyPI) mirrors the Node posture, with the PyPI-native equivalents:

| Control | Enforcement |
|---|---|
| Publish trigger | Only `python-v*` tag pushes. No `workflow_dispatch`. |
| GitHub Environment gate | `production-publish` — human approval required before upload. |
| PyPI authentication | **Trusted Publishing (OIDC)** — tokenless. No long-lived PyPI API token exists to steal. |
| Provenance | **PEP 740 attestations** (`attestations: true` via `pypa/gh-action-pypi-publish`) link each wheel/sdist to the exact workflow run + commit SHA. |
| No install-time code | Declarative `hatchling` backend. CI fails if a `setup.py`/`setup.cfg` appears — installing `platico` cannot execute arbitrary code. |
| Artifact allowlist | `scripts/verify_artifact.py` asserts the wheel contains only `platico/**` + `.dist-info`, ships `py.typed`, and the sdist carries only the source package + docs — no tests/examples/CI/scripts. Size-capped. Run in CI and before every publish. |
| Zero runtime dependencies | Standard library only (`urllib`, `ssl`, `hmac`, `json`). `pip-audit` runs against a clean runtime install. |
| TLS verification | Always-on certificate + hostname verification (`ssl.create_default_context()`); no option to disable. |
| Reproducible builds | Pinned Python in CI, pinned dev extras in `pyproject.toml`, matrix-tested on the 3.9 floor and 3.13. |
| GitHub Actions pinning | Every third-party Action pinned to a full commit SHA. |

Consumers can verify a downloaded artifact's attestation against the published provenance once PyPI attestation verification tooling (`pip` / `twine`) is in their toolchain.

### Account-compromise recovery

If the maintainer's npm or GitHub account is compromised:

1. **Revoke the npm Automation token** at https://www.npmjs.com/settings/<user>/tokens.
2. **Rotate the maintainer's npm + GitHub password** + 2FA secret.
3. **Audit the package's published versions** at https://www.npmjs.com/package/platico — look for any version you don't recognize. If any: `npm deprecate platico@<bad-version> "Compromised — do not install"`.
4. **Reset the GitHub Environment reviewers** and the `production-publish` configuration.
5. **Open a security advisory** at https://github.com/StonyAiHub/platico-sdks/security/advisories/new for any version believed compromised.
6. **Mass-notify** affected merchants via the support channel.

Migrating to a `@platico` npm organization with two admin humans (audit trail + bus factor) is on the C-series follow-up list.

## In-scope

- The SDK source code under `packages/*/`
- The OpenAPI spec under `shared/openapi.json`
- The CI workflows under `.github/workflows/`

## Out of scope

- The Platico backend API itself (security@platico.rs covers both — same channel, different scope)
- Third-party dependencies (report to the upstream maintainer)
