"""Webhook signature verification (mirrors webhooks.ts).

Platico-Signature header format::

    Platico-Signature: t=<unix_timestamp>,v1=<hex hmac-sha256>

Verification:
  1. Parse ``t`` and ``v1`` from the header.
  2. Compute HMAC-SHA256 of ``f"{t}.".encode() + raw_body`` with the merchant's
     webhook secret. ``raw_body`` MUST be the EXACT raw bytes — a body parser
     that re-serialises JSON produces different bytes and verification fails.
  3. Constant-time compare (``hmac.compare_digest``) of computed vs. ``v1``.
  4. Reject if ``|now - t|`` exceeds the tolerance (replay protection — both
     stale captures AND future-dated forgeries).

Consumer footgun (documented loudly in the README): in Flask use
``request.get_data()`` (raw bytes), NOT ``request.json``; in Django use
``request.body``.
"""

from __future__ import annotations

import hmac
import json
import time
from hashlib import sha256
from typing import Any, Callable

from .errors import (
    WebhookMalformedHeaderError,
    WebhookSignatureInvalidError,
    WebhookTimestampStaleError,
)

DEFAULT_TOLERANCE_SECONDS = 300


def _parse_header(header: str) -> tuple[int, str]:
    t: int | None = None
    v1: str | None = None
    for raw_part in header.split(","):
        part = raw_part.strip()
        eq = part.find("=")
        if eq == -1:
            continue
        key = part[:eq]
        val = part[eq + 1 :]
        if key == "t":
            try:
                t = int(val)
            except ValueError:
                t = None
        elif key == "v1":
            v1 = val
    if t is None or not v1:
        raise WebhookMalformedHeaderError(
            "Platico-Signature header is missing or malformed. "
            "Expected `t=<unix>,v1=<hex>`."
        )
    return t, v1


def _compute_expected(raw_body: bytes, t: int, secret: str) -> bytes:
    payload = f"{t}.".encode() + raw_body
    return hmac.new(secret.encode("utf-8"), payload, sha256).digest()


def _constant_time_equals_hex(actual_hex: str, expected: bytes) -> bool:
    try:
        actual = bytes.fromhex(actual_hex)
    except ValueError:
        # Burn an equal-length compare to keep timing constant, then reject.
        hmac.compare_digest(expected, expected)
        return False
    if len(actual) == 0 or len(actual) != len(expected):
        hmac.compare_digest(expected, expected)
        return False
    return hmac.compare_digest(actual, expected)


def construct_event(
    raw_body: bytes | str,
    signature_header: str,
    secret: str,
    *,
    tolerance: int = DEFAULT_TOLERANCE_SECONDS,
    now: Callable[[], float] | None = None,
) -> dict[str, Any]:
    """Verify a webhook signature and return the parsed event dict.

    Raises :class:`WebhookMalformedHeaderError`, :class:`WebhookTimestampStaleError`,
    or :class:`WebhookSignatureInvalidError` on failure — never returns an
    unverified event.
    """
    if not isinstance(signature_header, str) or len(signature_header) == 0:
        raise WebhookMalformedHeaderError("Platico-Signature header is required.")
    if not isinstance(secret, str) or len(secret) == 0:
        raise WebhookMalformedHeaderError("Webhook secret is required.")
    if raw_body is None:
        raise WebhookMalformedHeaderError("raw_body is required.")

    body_bytes = raw_body.encode("utf-8") if isinstance(raw_body, str) else raw_body

    t, v1 = _parse_header(signature_header)
    current = now() if now is not None else time.time()

    age_seconds = abs(int(current) - t)
    if age_seconds > tolerance:
        raise WebhookTimestampStaleError(
            f"Webhook timestamp is {age_seconds}s old (tolerance is {tolerance}s). "
            "Reject as potential replay."
        )

    expected = _compute_expected(body_bytes, t, secret)
    if not _constant_time_equals_hex(v1, expected):
        raise WebhookSignatureInvalidError(
            "Webhook signature does not match. Either the payload is tampered "
            "or the wrong secret was used."
        )

    # Parse the verified body. Tampered bodies are already rejected above.
    try:
        parsed = json.loads(body_bytes.decode("utf-8"))
    except (ValueError, UnicodeDecodeError) as exc:
        raise WebhookMalformedHeaderError(
            "Webhook body is not valid JSON. Verify your handler reads the raw bytes."
        ) from exc
    if not isinstance(parsed, dict):
        raise WebhookMalformedHeaderError("Webhook body must be a JSON object.")
    return parsed
