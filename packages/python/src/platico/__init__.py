"""Platico — official Python SDK for the Platico payment API.

    import os
    from platico import Platico

    client = Platico(os.environ["PLATICO_API_KEY"])
    intent = client.payment_intents.create({"amount": 999, "currency": "rsd"})

See https://github.com/StonyAiHub/platico-sdks for docs.
"""

from __future__ import annotations

from ._version import __version__
from .client import Platico
from .errors import (
    ApiConnectionError,
    ApiError,
    AuthenticationError,
    CardError,
    ConfigurationError,
    IdempotencyError,
    PlaticoError,
    RateLimitError,
    WebhookMalformedHeaderError,
    WebhookSignatureInvalidError,
    WebhookTimestampStaleError,
)
from .pagination import ListObject
from .webhooks import construct_event

__all__ = [
    "ApiConnectionError",
    "ApiError",
    "AuthenticationError",
    "CardError",
    "ConfigurationError",
    "IdempotencyError",
    "ListObject",
    "Platico",
    # Errors — isinstance-check these to route on failure.
    "PlaticoError",
    "RateLimitError",
    "WebhookMalformedHeaderError",
    "WebhookSignatureInvalidError",
    "WebhookTimestampStaleError",
    "__version__",
    "construct_event",
]
