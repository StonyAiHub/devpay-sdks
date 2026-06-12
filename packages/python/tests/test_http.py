"""HTTP client behaviour: config validation, auth, idempotency, retries, TLS,
and the no-leak guarantees."""

from __future__ import annotations

import ssl
import urllib.error

import pytest

from conftest import API_BASE, API_KEY, FakeTransport, header
from platico import (
    ApiConnectionError,
    ApiError,
    AuthenticationError,
    CardError,
    ConfigurationError,
    IdempotencyError,
    Platico,
    RateLimitError,
)

# ── config validation ────────────────────────────────────────────────────────


def test_rejects_plain_http_base() -> None:
    with pytest.raises(ConfigurationError):
        Platico(API_KEY, api_base="http://api.platico.rs")


def test_allows_loopback_http() -> None:
    # Should not raise — local dev against a loopback host.
    Platico(API_KEY, api_base="http://localhost:4000")
    Platico(API_KEY, api_base="http://127.0.0.1:4000")


def test_rejects_garbage_base() -> None:
    with pytest.raises(ConfigurationError):
        Platico(API_KEY, api_base="not-a-url")


def test_requires_api_key() -> None:
    with pytest.raises(ConfigurationError):
        Platico("", api_base=API_BASE)


# ── headers / auth ────────────────────────────────────────────────────────────


def test_bearer_header_set(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert header(transport.last, "Authorization") == f"Bearer {API_KEY}"


def test_user_agent_is_python_sdk(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    ua = header(transport.last, "User-Agent") or ""
    assert ua.startswith("platico-python/")
    assert "python/" in ua


def test_accept_json(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert header(transport.last, "Accept") == "application/json"


# ── idempotency ───────────────────────────────────────────────────────────────


def test_get_has_no_idempotency_key(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert header(transport.last, "Idempotency-Key") is None


def test_post_auto_idempotency_key(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    key = header(transport.last, "Idempotency-Key")
    assert key is not None and key.startswith("idem_")


def test_idempotency_override(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.create(
        {"amount": 999, "currency": "rsd"}, idempotency_key="order_42"
    )
    assert header(transport.last, "Idempotency-Key") == "order_42"


def test_delete_has_idempotency_key(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "cus_1"})
    client.customers.delete("cus_1")
    assert header(transport.last, "Idempotency-Key") is not None


def test_same_idempotency_key_across_retries(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=2)
    transport.error(503).error(503).json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    keys = {header(r, "Idempotency-Key") for r in transport.requests}
    assert len(transport.requests) == 3
    assert len(keys) == 1 and next(iter(keys)) is not None


# ── retries ───────────────────────────────────────────────────────────────────


def test_retry_on_503_then_success(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=2)
    transport.error(503).json({"id": "pi_1", "status": "succeeded"})
    result = client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert result["id"] == "pi_1"
    assert len(transport.requests) == 2


def test_retry_on_429(make_client, transport: FakeTransport, sleeps: list) -> None:
    client = make_client(max_network_retries=1)
    transport.error(429, {"error": {"type": "rate_limit_error"}}).json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert len(transport.requests) == 2


def test_no_retry_on_400(make_client, transport: FakeTransport, sleeps: list) -> None:
    client = make_client(max_network_retries=3)
    transport.error(400, {"error": {"type": "invalid_request_error", "message": "bad"}})
    with pytest.raises(ApiError):
        client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert len(transport.requests) == 1  # never retried


def test_no_retry_on_404(make_client, transport: FakeTransport, sleeps: list) -> None:
    client = make_client(max_network_retries=3)
    transport.error(404, {"error": {"type": "invalid_request_error"}})
    with pytest.raises(ApiError):
        client.payment_intents.retrieve("pi_missing")
    assert len(transport.requests) == 1


def test_retries_exhausted_raises(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=2)
    transport.error(503).error(503).error(503)
    with pytest.raises(ApiError):
        client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert len(transport.requests) == 3


def test_retry_after_header_honored(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=1)
    transport.error(429, {"error": {"type": "rate_limit_error"}}, {"Retry-After": "7"})
    transport.json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert 7 in sleeps  # honored the server-specified delay


def test_fractional_retry_after_rounds_up(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=1)
    # 0.5s must not floor to 0 and get discarded — it should round up to 1s.
    transport.error(429, {"error": {"type": "rate_limit_error"}}, {"Retry-After": "0.5"})
    transport.json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert 1 in sleeps


def test_huge_retry_after_is_capped(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=1)
    transport.error(
        429, {"error": {"type": "rate_limit_error"}}, {"Retry-After": "999999"}
    )
    transport.json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    # never sleep longer than the 60s cap
    assert max(sleeps) <= 60.0


# ── network / timeout ─────────────────────────────────────────────────────────


def test_timeout_raises_apiconnectionerror(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=0)
    transport.raises(TimeoutError("timed out"))
    with pytest.raises(ApiConnectionError) as exc:
        client.payment_intents.retrieve("pi_1")
    assert "timed out" in exc.value.message.lower()


def test_network_error_raises_apiconnectionerror(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=0)
    transport.raises(urllib.error.URLError("connection refused"))
    with pytest.raises(ApiConnectionError):
        client.payment_intents.retrieve("pi_1")


def test_network_error_is_retryable(
    make_client, transport: FakeTransport, sleeps: list
) -> None:
    client = make_client(max_network_retries=2)
    transport.raises(urllib.error.URLError("reset")).json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert len(transport.requests) == 2


# ── empty bodies ──────────────────────────────────────────────────────────────


def test_204_returns_none(client: Platico, transport: FakeTransport) -> None:
    transport.raw(b"", status=204)
    assert client.payment_intents.retrieve("pi_1") is None


def test_empty_body_returns_none(client: Platico, transport: FakeTransport) -> None:
    transport.raw(b"", status=200, headers={"Content-Length": "0"})
    assert client.payment_intents.retrieve("pi_1") is None


# ── TLS verification (the #1 stdlib footgun) ─────────────────────────────────


def test_tls_context_is_verifying(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    ctx = transport.contexts[-1]
    assert isinstance(ctx, ssl.SSLContext)
    assert ctx.verify_mode == ssl.CERT_REQUIRED
    assert ctx.check_hostname is True


def test_timeout_value_passed(make_client, transport: FakeTransport) -> None:
    client = make_client(timeout=12.5)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert transport.timeouts[-1] == 12.5


# ── error mapping ────────────────────────────────────────────────────────────


def test_401_maps_to_authentication_error(client: Platico, transport: FakeTransport) -> None:
    transport.error(401, {"error": {"type": "authentication_error", "message": "bad key"}})
    with pytest.raises(AuthenticationError):
        client.payment_intents.retrieve("pi_1")


def test_card_error_mapped(client: Platico, transport: FakeTransport) -> None:
    transport.error(
        402,
        {"error": {"type": "card_error", "code": "card_declined", "decline_code": "lost_card"}},
    )
    with pytest.raises(CardError) as exc:
        client.payment_intents.confirm("pi_1")
    assert exc.value.code == "card_declined"
    assert exc.value.decline_code == "lost_card"


def test_409_idempotency_error_mapped(client: Platico, transport: FakeTransport) -> None:
    transport.error(409, {"error": {"type": "idempotency_error", "message": "reused"}})
    with pytest.raises(IdempotencyError):
        client.payment_intents.create(
            {"amount": 999, "currency": "rsd"}, idempotency_key="dup"
        )


def test_429_maps_to_rate_limit_error(make_client, transport: FakeTransport, sleeps: list) -> None:
    client = make_client(max_network_retries=0)
    transport.error(429, {"error": {"type": "rate_limit_error"}}, {"Retry-After": "3"})
    with pytest.raises(RateLimitError) as exc:
        client.payment_intents.retrieve("pi_1")
    assert exc.value.retry_after == 3


def test_request_id_parsed(client: Platico, transport: FakeTransport) -> None:
    transport.error(
        400, {"error": {"type": "invalid_request_error"}}, {"Request-Id": "req_abc123"}
    )
    with pytest.raises(ApiError) as exc:
        client.payment_intents.retrieve("pi_1")
    assert exc.value.request_id == "req_abc123"


# ── no-leak guarantees ───────────────────────────────────────────────────────


def test_error_never_contains_api_key(client: Platico, transport: FakeTransport) -> None:
    transport.error(401, {"error": {"type": "authentication_error", "message": "denied"}})
    with pytest.raises(ApiError) as exc:
        client.payment_intents.create(
            {"amount": 999, "currency": "rsd", "description": "secret order"}
        )
    err = exc.value
    blob = repr(err) + str(err) + str(err.to_dict())
    assert API_KEY not in blob
    assert "secret order" not in blob  # request body never echoed


def test_error_to_dict_allowlist(client: Platico, transport: FakeTransport) -> None:
    transport.error(
        400,
        {"error": {"type": "invalid_request_error", "code": "amount_too_small", "param": "amount"}},
        {"Request-Id": "req_x"},
    )
    with pytest.raises(ApiError) as exc:
        client.payment_intents.create({"amount": 1, "currency": "rsd"})
    d = exc.value.to_dict()
    assert set(d) == {
        "kind",
        "name",
        "message",
        "type",
        "code",
        "decline_code",
        "param",
        "status_code",
        "request_id",
    }
    assert d["code"] == "amount_too_small"
    assert d["status_code"] == 400


def test_connection_error_no_leak() -> None:
    err = ApiConnectionError("Network error reaching the API.", cause_name="URLError")
    d = err.to_dict()
    assert "URLError" == d["cause_name"]
    assert "api_key" not in d and "body" not in d
