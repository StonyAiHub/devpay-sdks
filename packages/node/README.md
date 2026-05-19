# platico — Node.js SDK for DevPay

Official Node.js SDK for the DevPay payment API.

> **Status:** v0.1.0 — initial release. API surface stable enough to integrate against; minor versions may include breaking changes until v1.0.

## Install

```bash
npm install platico
```

Requires Node.js 18 or newer. Zero runtime dependencies.

> **Naming note:** The npm package is `platico`; the exported class is `Devpay`. This is a temporary inconsistency during a brand transition — the class will be renamed in a future release. Behavior is identical.

## Quickstart

```ts
import Devpay from 'platico'

const devpay = new Devpay(process.env.DEVPAY_API_KEY!)

const intent = await devpay.paymentIntents.create({
  amount: 999, // minor units — 9.99 RSD
  currency: 'rsd',
  description: 'Order #4581',
})

console.log(intent.id, intent.status)
```

## Customers and saved cards

```ts
const customer = await devpay.customers.create({
  email: 'jane@example.com',
  name: 'Jane Doe',
})

// Walk every customer with auto-pagination — only one page in memory at a time.
for await (const c of devpay.customers.list({})) {
  console.log(c.id, c.email)
}

// Or collect a bounded slice (limit is required — prevents accidental OOM):
const first50 = await devpay.customers.list({}).autoPagingToArray({ limit: 50 })
```

The same pagination shape works on every list endpoint: `paymentIntents.list`,
`paymentMethods.list`, `refunds.list`, `disputes.list`. Awaiting the call still
returns a single page if that's all you need.

## Webhook signature verification

```ts
import express from 'express'
import Devpay from 'platico'

const devpay = new Devpay(process.env.DEVPAY_API_KEY!)
const app = express()

// IMPORTANT: webhooks need the RAW request body. Body parsers re-serialize
// JSON, which breaks the HMAC. Use express.raw for the webhook route only.
app.post(
  '/webhooks/devpay',
  express.raw({ type: 'application/json' }),
  (req, res) => {
    try {
      const event = devpay.webhooks.constructEvent(
        req.body, // Buffer or string of EXACT bytes
        req.header('Devpay-Signature') ?? '',
        process.env.DEVPAY_WEBHOOK_SECRET!,
      )
      // event is parsed and verified — safe to act on
      console.log(event.type, event.data.object)
      res.sendStatus(200)
    } catch (err) {
      // Signature mismatch / timestamp stale / malformed header
      console.error('Webhook rejected:', err)
      res.sendStatus(400)
    }
  },
)
```

## Configuration

```ts
new Devpay(apiKey, {
  apiBase: 'https://api.devpay.rs', // default
  timeout: 30_000, // ms, default
  maxNetworkRetries: 3, // retries on 5xx / 429 / network errors only
  telemetry: false, // opt-in only
})
```

## Security

- The SDK refuses non-HTTPS `apiBase` URLs unless the host is `localhost` / `127.0.0.1` / `::1`.
- API keys are never written to logs or attached to error objects.
- Webhook signature verification uses `crypto.timingSafeEqual` — never `===`.
- Auto-generated `Idempotency-Key` headers on every mutating request; same key sent on every retry.
- Retries attempt only on `5xx`, `429`, and network errors. Never on `4xx`.

Report security issues to security@devpay.rs. See [SECURITY.md](https://github.com/StonyAiHub/devpay-sdks/blob/main/SECURITY.md).

## Supply-chain trust

From v0.1.1 onward, every published version of `platico` ships with a [npm provenance](https://docs.npmjs.com/generating-provenance-statements) attestation linking the tarball to the exact GitHub Actions workflow run + commit SHA that built it. The first release (v0.1.0) was published manually from a maintainer's laptop and does not carry provenance — that's a known one-off limitation of npm's provenance system (it requires CI / OIDC context).

To verify what you installed:

```bash
npm install platico
npm audit signatures
```

The expected output for any provenance-attested version is a green check confirming the on-disk tarball matches the published attestation. A mismatch is a strong signal of tampering — open an issue and stop using the SDK until resolved.

What we promise and enforce:

- **`--ignore-scripts` in CI** — no transitive dependency's `postinstall` runs during our build. Reduces the supply-chain attack surface dramatically.
- **No `postinstall` / `preinstall` / `prepare` / `prepack` in our `package.json`** — installing `platico` cannot execute arbitrary code beyond what you'd expect for a pure-JS library. Asserted in CI.
- **Tarball file allowlist** — the published archive contains EXACTLY six files (`LICENSE`, `README.md`, `package.json`, `dist/cjs/index.cjs`, `dist/esm/index.js`, `dist/types/index.d.ts`). Asserted in CI before every publish.
- **Zero runtime dependencies** — `platico` imports only Node's built-ins (`fetch`, `crypto`). No transitive surface to audit.
- **Pinned GitHub Actions** — every workflow `uses:` pins a full commit SHA, not a floating `@v3` tag.

Detailed posture in [SECURITY.md](https://github.com/StonyAiHub/devpay-sdks/blob/main/SECURITY.md).

## License

Proprietary. See [LICENSE](./LICENSE).
