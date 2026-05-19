# devpay (Node.js SDK)

Official Node.js SDK for the DevPay payment API.

> **Status:** Early development. Not yet published to npm.

## Install

```bash
npm install devpay
```

Requires Node.js 18 or newer. Zero runtime dependencies.

## Quickstart

```ts
import Devpay from 'devpay'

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
import Devpay from 'devpay'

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

## License

Proprietary. See [LICENSE](./LICENSE).
