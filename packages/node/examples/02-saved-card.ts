// Example 2 — Saved card / one-click checkout.
//
// Demonstrates the canonical "save the card on first charge, reuse it for
// the second" flow: create a Customer, attach a PaymentMethod, then
// charge the saved method without re-tokenizing.
//
// The card token (`ix::...`) comes from platico.js on the client. In a
// real merchant app it arrives via fetch from the browser. We hardcode
// 'ix::demo' here only for illustration — replace before running against
// a real backend.
//
// Run:
//   PLATICO_API_KEY=sk_test_... npx tsx examples/02-saved-card.ts

import Platico from 'platico'

async function main(): Promise<void> {
  const apiKey = process.env.PLATICO_API_KEY
  if (!apiKey) {
    throw new Error('Set PLATICO_API_KEY in your environment.')
  }

  const platico = new Platico(apiKey)

  // 1) Save the customer.
  const customer = await platico.customers.create({
    email: 'jane@example.com',
    name: 'Jane Doe',
  })
  console.log(`Customer: ${customer.id}`)

  // 2) Tokenize the card on the frontend (platico.js). The token is
  //    one-shot; you cannot reuse it. We use a placeholder here.
  const tokenFromBrowser = 'ix::demo-token-replace-me'

  // 3) Persist the card as a PaymentMethod, attached to the customer.
  const pm = await platico.paymentMethods.create({
    type: 'card',
    card: { token: tokenFromBrowser },
  })
  await platico.paymentMethods.attach(pm.id, { customer: customer.id })
  console.log(`Saved ${pm.id} on ${customer.id}`)

  // 4) Next purchase: charge the saved card immediately, no checkout form.
  const intent = await platico.paymentIntents.create({
    amount: 4990,
    currency: 'rsd',
    customer: customer.id,
    payment_method: pm.id,
    confirm: true, // skip the explicit confirm step
    description: 'Second purchase — saved card',
  })
  console.log(`Charged ${intent.id}, status = ${intent.status}`)
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
