// Example 3 — Webhook handler.
//
// A minimal Express endpoint that verifies the incoming webhook signature
// and dispatches on event type. The #1 footgun for webhook verification
// is body parsing — `express.json()` re-serializes the JSON and breaks
// the HMAC. Use `express.raw({ type: 'application/json' })` for the
// webhook route ONLY.
//
// Set PLATICO_API_KEY + PLATICO_WEBHOOK_SECRET, then:
//   npx tsx examples/03-webhook-handler.ts
//
// Point your Platico dashboard webhook at http://localhost:4242/webhooks/platico.

import express, { type Request, type Response } from 'express'
import Platico from 'platico'

const apiKey = process.env.PLATICO_API_KEY
const webhookSecret = process.env.PLATICO_WEBHOOK_SECRET
if (!apiKey || !webhookSecret) {
  throw new Error('Set PLATICO_API_KEY and PLATICO_WEBHOOK_SECRET.')
}

const platico = new Platico(apiKey)
const app = express()

app.post(
  '/webhooks/platico',
  // CRITICAL: raw — not json. The SDK needs the exact request bytes.
  express.raw({ type: 'application/json' }),
  (req: Request, res: Response) => {
    try {
      const event = platico.webhooks.constructEvent(
        req.body as Buffer,
        req.header('Platico-Signature') ?? '',
        webhookSecret,
      )

      // Verified — safe to act on.
      switch (event.type) {
        case 'payment_intent.succeeded':
          console.log(`Paid: ${event.data.object.id}`)
          break
        case 'charge.refunded':
          console.log(`Refunded: ${event.data.object.id}`)
          break
        case 'charge.dispute.created':
          console.warn(`Dispute opened on ${event.data.object.payment_intent}`)
          break
        default:
          console.log(`Event ${event.type} acknowledged`)
      }

      res.sendStatus(200)
    } catch (err: unknown) {
      // Signature mismatch / stale timestamp / malformed header.
      // Do NOT log the request body or signature — they may carry PII.
      const message = err instanceof Error ? err.message : 'unknown'
      console.error(`Webhook rejected: ${message}`)
      res.sendStatus(400)
    }
  },
)

app.listen(4242, () => {
  console.log('Webhook receiver listening on :4242')
})
