// Example 1 — First charge.
//
// Create a PaymentIntent for 9.99 RSD and log its id + status. The client
// pulls the API key from DEVPAY_API_KEY; NEVER hardcode the key.
//
// Run:
//   DEVPAY_API_KEY=sk_test_... npx tsx examples/01-first-charge.ts

import Devpay from 'platico'

async function main(): Promise<void> {
  const apiKey = process.env.DEVPAY_API_KEY
  if (!apiKey) {
    throw new Error('Set DEVPAY_API_KEY in your environment.')
  }

  const devpay = new Devpay(apiKey)

  const intent = await devpay.paymentIntents.create({
    amount: 999, // minor units — 9.99 RSD
    currency: 'rsd',
    description: 'First charge example',
    metadata: { order_id: 'demo-1' },
  })

  console.log(`Created ${intent.id}, status = ${intent.status}`)
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
