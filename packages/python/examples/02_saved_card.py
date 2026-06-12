"""Create a customer, attach a saved card, and charge it later.

    export PLATICO_API_KEY=sk_test_...
    python examples/02_saved_card.py
"""

import os

from platico import Platico

client = Platico(os.environ["PLATICO_API_KEY"])

customer = client.customers.create({"email": "jane@example.com", "name": "Jane Doe"})
print(f"Customer {customer['id']}")

token = os.environ.get("PLATICO_TEST_CARD_TOKEN")
if not token:
    print("Set PLATICO_TEST_CARD_TOKEN (from payment.js) to run the rest.")
    raise SystemExit(0)

pm = client.payment_methods.create({"type": "card", "card": {"token": token}})
client.payment_methods.attach(pm["id"], {"customer": customer["id"]})
print(f"Attached payment method {pm['id']} to {customer['id']}")

# Off-session charge against the saved card.
intent = client.payment_intents.create(
    {
        "amount": 2500,
        "currency": "rsd",
        "customer": customer["id"],
        "payment_method": pm["id"],
        "confirm": True,
    }
)
print(f"Charged {intent['id']} — status={intent['status']}")
