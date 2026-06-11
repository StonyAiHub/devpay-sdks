"""Webhook signature verification — valid path, replay protection, tamper
rejection, malformed input."""

from __future__ import annotations

import hmac
import json
from hashlib import sha256

import pytest

from platico import (
    construct_event,
)
from platico.errors import (
    WebhookMalformedHeaderError,
    WebhookSignatureInvalidError,
    WebhookTimestampStaleError,
)

SECRET = "whsec_test_secret"
NOW = 1_700_000_000


def sign(body: bytes, secret: str = SECRET, t: int = NOW) -> str:
    mac = hmac.new(secret.encode("utf-8"), f"{t}.".encode() + body, sha256).hexdigest()
    return f"t={t},v1={mac}"


def at(ts: int):
    return lambda: float(ts)


def make_body(**extra) -> bytes:
    payload = {"id": "evt_1", "type": "payment_intent.succeeded", "data": {"object": {}}}
    payload.update(extra)
    return json.dumps(payload).encode("utf-8")


# ── valid ─────────────────────────────────────────────────────────────────────


def test_valid_signature_returns_event() -> None:
    body = make_body()
    event = construct_event(body, sign(body), SECRET, now=at(NOW))
    assert event["id"] == "evt_1"
    assert event["type"] == "payment_intent.succeeded"


def test_accepts_str_body() -> None:
    body = make_body()
    event = construct_event(body.decode("utf-8"), sign(body), SECRET, now=at(NOW))
    assert event["id"] == "evt_1"


def test_header_field_order_independent() -> None:
    body = make_body()
    mac = hmac.new(SECRET.encode(), f"{NOW}.".encode() + body, sha256).hexdigest()
    header = f"v1={mac},t={NOW}"  # reversed order
    event = construct_event(body, header, SECRET, now=at(NOW))
    assert event["id"] == "evt_1"


def test_extra_header_fields_ignored() -> None:
    body = make_body()
    mac = hmac.new(SECRET.encode(), f"{NOW}.".encode() + body, sha256).hexdigest()
    header = f"t={NOW},v1={mac},v0=legacy"
    event = construct_event(body, header, SECRET, now=at(NOW))
    assert event["id"] == "evt_1"


# ── tamper / wrong secret ────────────────────────────────────────────────────


def test_wrong_secret_rejected() -> None:
    body = make_body()
    with pytest.raises(WebhookSignatureInvalidError):
        construct_event(body, sign(body, secret="whsec_other"), SECRET, now=at(NOW))


def test_tampered_body_rejected() -> None:
    body = make_body()
    header = sign(body)
    tampered = make_body(extra_field="injected")
    with pytest.raises(WebhookSignatureInvalidError):
        construct_event(tampered, header, SECRET, now=at(NOW))


def test_garbage_hex_rejected() -> None:
    body = make_body()
    with pytest.raises(WebhookSignatureInvalidError):
        construct_event(body, f"t={NOW},v1=zzzznothex", SECRET, now=at(NOW))


def test_wrong_length_signature_rejected() -> None:
    body = make_body()
    with pytest.raises(WebhookSignatureInvalidError):
        construct_event(body, f"t={NOW},v1=deadbeef", SECRET, now=at(NOW))


# ── replay / tolerance ───────────────────────────────────────────────────────


def test_stale_timestamp_rejected() -> None:
    body = make_body()
    header = sign(body, t=NOW)
    with pytest.raises(WebhookTimestampStaleError):
        construct_event(body, header, SECRET, now=at(NOW + 301))


def test_future_timestamp_rejected() -> None:
    body = make_body()
    header = sign(body, t=NOW)
    with pytest.raises(WebhookTimestampStaleError):
        construct_event(body, header, SECRET, now=at(NOW - 301))


def test_within_tolerance_accepted() -> None:
    body = make_body()
    header = sign(body, t=NOW)
    event = construct_event(body, header, SECRET, now=at(NOW + 299))
    assert event["id"] == "evt_1"


def test_custom_tolerance() -> None:
    body = make_body()
    header = sign(body, t=NOW)
    with pytest.raises(WebhookTimestampStaleError):
        construct_event(body, header, SECRET, tolerance=10, now=at(NOW + 11))
    event = construct_event(body, header, SECRET, tolerance=10, now=at(NOW + 9))
    assert event["id"] == "evt_1"


# ── malformed inputs ─────────────────────────────────────────────────────────


def test_missing_header_rejected() -> None:
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(make_body(), "", SECRET, now=at(NOW))


def test_empty_secret_rejected() -> None:
    body = make_body()
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(body, sign(body), "", now=at(NOW))


def test_missing_t_rejected() -> None:
    body = make_body()
    mac = hmac.new(SECRET.encode(), f"{NOW}.".encode() + body, sha256).hexdigest()
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(body, f"v1={mac}", SECRET, now=at(NOW))


def test_missing_v1_rejected() -> None:
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(make_body(), f"t={NOW}", SECRET, now=at(NOW))


def test_non_numeric_t_rejected() -> None:
    body = make_body()
    mac = hmac.new(SECRET.encode(), f"{NOW}.".encode() + body, sha256).hexdigest()
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(body, f"t=notanumber,v1={mac}", SECRET, now=at(NOW))


def test_non_json_body_rejected_after_verify() -> None:
    body = b"this is not json"
    header = sign(body)  # valid signature over the non-JSON bytes
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(body, header, SECRET, now=at(NOW))


def test_json_array_body_rejected() -> None:
    body = b"[1, 2, 3]"
    header = sign(body)
    with pytest.raises(WebhookMalformedHeaderError):
        construct_event(body, header, SECRET, now=at(NOW))
