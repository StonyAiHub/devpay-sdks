"""Error hierarchy: inheritance, redaction, and field preservation."""

from __future__ import annotations

import pickle

from platico import (
    ApiConnectionError,
    ApiError,
    AuthenticationError,
    CardError,
    ConfigurationError,
    IdempotencyError,
    PlaticoError,
    RateLimitError,
)


def test_hierarchy() -> None:
    assert issubclass(ApiError, PlaticoError)
    assert issubclass(CardError, ApiError)
    assert issubclass(AuthenticationError, ApiError)
    assert issubclass(RateLimitError, ApiError)
    assert issubclass(IdempotencyError, ApiError)
    assert issubclass(ApiConnectionError, PlaticoError)
    assert issubclass(ConfigurationError, PlaticoError)


def test_api_error_fields_preserved() -> None:
    err = ApiError(
        "msg",
        type="card_error",
        code="card_declined",
        decline_code="insufficient_funds",
        param="amount",
        status_code=402,
        request_id="req_1",
    )
    d = err.to_dict()
    assert d["code"] == "card_declined"
    assert d["decline_code"] == "insufficient_funds"
    assert d["param"] == "amount"
    assert d["status_code"] == 402
    assert d["request_id"] == "req_1"
    assert d["kind"] == "api_error"


def test_rate_limit_includes_retry_after() -> None:
    err = RateLimitError("slow down", retry_after=30, status_code=429)
    assert err.retry_after == 30
    assert err.to_dict()["retry_after"] == 30


def test_to_dict_is_allowlist_only() -> None:
    err = ApiError("boom", code="x", status_code=400)
    # No keys that could carry secrets/PII.
    forbidden = {"api_key", "key", "body", "headers", "request", "traceback", "stack"}
    assert forbidden.isdisjoint(err.to_dict().keys())


def test_str_and_repr_do_not_leak_secrets() -> None:
    err = AuthenticationError("Invalid API key provided", status_code=401)
    # The exception carries only the message we gave it — no key attribute.
    assert not hasattr(err, "api_key")
    assert "sk_" not in repr(err)


def test_pickle_roundtrip_carries_no_secret() -> None:
    err = ApiError("boom", code="x", status_code=400, request_id="req_1")
    restored = pickle.loads(pickle.dumps(err))
    assert restored.code == "x"
    assert restored.status_code == 400
    # The class never had a key/body attribute to serialize in the first place.
    assert not hasattr(restored, "api_key")
    assert not hasattr(restored, "body")


def test_connection_error_stores_only_cause_name() -> None:
    err = ApiConnectionError("Network error reaching the API.", cause_name="URLError")
    assert err.cause_name == "URLError"
    assert err.to_dict() == {
        "kind": "api_connection_error",
        "name": "ApiConnectionError",
        "message": "Network error reaching the API.",
        "cause_name": "URLError",
    }


def test_kinds_are_stable() -> None:
    assert CardError("x").kind == "card_error"
    assert AuthenticationError("x").kind == "authentication_error"
    assert RateLimitError("x").kind == "rate_limit_error"
    assert IdempotencyError("x").kind == "idempotency_error"
    assert ConfigurationError("x").kind == "configuration_error"
