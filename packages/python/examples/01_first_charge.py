"""Create and confirm a payment intent against the sandbox.

    export PLATICO_API_KEY=sk_test_...
    python examples/01_first_charge.py
"""

import os

from platico import CardError, Platico

client = Platico(os.environ["PLATICO_API_KEY"])

intent = client.payment_intents.create(
    {
        "amount": 999,  # minor units — 9.99 RSD
        "currency": "rsd",
        "description": "Example order #1",
    }
)
print(f"Created {intent['id']} — status={intent['status']}")

# Confirm with a tokenized card collected by payment.js on the frontend.
token = os.environ.get("PLATICO_TEST_CARD_TOKEN")
if token:
    try:
        confirmed = client.payment_intents.confirm(
            intent["id"], {"payment_method_token": token}
        )
        print(f"Confirmed — status={confirmed['status']}")
    except CardError as err:
        print(f"Card declined: {err.code} / {err.decline_code}")
else:
    print("Set PLATICO_TEST_CARD_TOKEN to confirm with a tokenized card.")
