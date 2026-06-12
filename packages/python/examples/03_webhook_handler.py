"""Verify incoming webhooks in a Flask app.

    export PLATICO_WEBHOOK_SECRET=whsec_...
    pip install flask
    flask --app examples/03_webhook_handler run

IMPORTANT: webhooks need the RAW request body bytes. Never use request.json —
a JSON parser re-serialises the payload and the HMAC will not match.
"""

import os

from flask import Flask, request

from platico import (
    WebhookMalformedHeaderError,
    WebhookSignatureInvalidError,
    WebhookTimestampStaleError,
    construct_event,
)

app = Flask(__name__)
WEBHOOK_SECRET = os.environ["PLATICO_WEBHOOK_SECRET"]


@app.post("/webhooks/platico")
def handle_webhook():
    try:
        event = construct_event(
            request.get_data(),  # RAW bytes
            request.headers.get("Platico-Signature", ""),
            WEBHOOK_SECRET,
        )
    except WebhookSignatureInvalidError:
        return "invalid signature", 400
    except WebhookTimestampStaleError:
        return "stale timestamp", 400
    except WebhookMalformedHeaderError:
        return "malformed", 400

    if event["type"] == "payment_intent.succeeded":
        pi = event["data"]["object"]
        print(f"Payment {pi['id']} succeeded for {pi['amount']} {pi['currency']}")

    # Reply 2xx quickly so Platico stops retrying.
    return "", 200
