// Example 1 — First charge.
//
// Create a PaymentIntent for 9.99 RSD and log its id + status. The client
// pulls the API key from PLATICO_API_KEY; NEVER hardcode the key.
//
// Run:
//   PLATICO_API_KEY=sk_test_... npx tsx examples/01-first-charge.ts

import Platico from 'platico'

async function main(): Promise<void> {
  const apiKey = process.env.PLATICO_API_KEY
  if (!apiKey) {
    throw new Error('Set PLATICO_API_KEY in your environment.')
  }

  const platico = new Platico(apiKey)

  const intent = await platico.paymentIntents.create({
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
