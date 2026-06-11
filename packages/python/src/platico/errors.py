"""Error hierarchy for the Platico SDK.

Two families:
  1. API/SDK errors raised by HTTP calls — consumers ``isinstance``-check to route.
  2. Webhook verification errors raised by ``construct_event`` — distinct classes
     so "signature mismatch" (potential attack) routes differently from
     "stale timestamp" (clock skew).

SECURITY: an error object NEVER stores the API key, the request body, request
headers, or a stack trace. ``to_dict()`` is an explicit allowlist, so the common
careless ``json.dumps(err.to_dict())`` / ``repr(err)`` / logging is safe and can't
leak secrets or PII.
"""

from __future__ import annotations

from typing import Any


class PlaticoError(Exception):
    """Base class for everything this SDK raises."""

    kind: str = "platico_error"

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class ApiError(PlaticoError):
    """A non-2xx response from the API. The envelope mirrors the backend's
    ``{ error: { type, code, decline_code?, message, param? } }`` shape."""

    kind: str = "api_error"

    def __init__(
        self,
        message: str,
        *,
        type: str | None = None,
        code: str | None = None,
        decline_code: str | None = None,
        param: str | None = None,
        status_code: int | None = None,
        request_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.type = type
        self.code = code
        self.decline_code = decline_code
        self.param = param
        self.status_code = status_code
        self.request_id = request_id

    def to_dict(self) -> dict[str, Any]:
        # Explicit allowlist. NOTABLY ABSENT: the api key (never stored on the
        # error), the request/response body (PII via metadata/customer), and the
        # stack trace (leaks filesystem layout).
        return {
            "kind": self.kind,
            "name": type(self).__name__,
            "message": self.message,
            "type": self.type,
            "code": self.code,
            "decline_code": self.decline_code,
            "param": self.param,
            "status_code": self.status_code,
            "request_id": self.request_id,
        }

    def __repr__(self) -> str:
        return f"{type(self).__name__}({self.to_dict()!r})"


class CardError(ApiError):
    """4xx with ``type == 'card_error'`` — surface the message to the customer."""

    kind = "card_error"


class AuthenticationError(ApiError):
    """401 — wrong/revoked key or wrong environment (merchant-side bug)."""

    kind = "authentication_error"


class RateLimitError(ApiError):
    """429 — carries ``retry_after`` (seconds) when the server provides it."""

    kind = "rate_limit_error"

    def __init__(self, message: str, *, retry_after: int | None = None, **info: Any) -> None:
        super().__init__(message, **info)
        self.retry_after = retry_after

    def to_dict(self) -> dict[str, Any]:
        return {**super().to_dict(), "retry_after": self.retry_after}


class IdempotencyError(ApiError):
    """409 with ``type == 'idempotency_error'`` — same key, different body."""

    kind = "idempotency_error"


class ApiConnectionError(PlaticoError):
    """Network failure/timeout/TLS — the request never got a response. Always
    safely retryable, unlike API errors."""

    kind = "api_connection_error"

    def __init__(self, message: str, *, cause_name: str | None = None) -> None:
        super().__init__(message)
        # Only the cause's class NAME — never its message (which could carry a
        # URL/host) or the request itself.
        self.cause_name = cause_name

    def to_dict(self) -> dict[str, Any]:
        return {
            "kind": self.kind,
            "name": type(self).__name__,
            "message": self.message,
            "cause_name": self.cause_name,
        }

    def __repr__(self) -> str:
        return f"{type(self).__name__}({self.to_dict()!r})"


class ConfigurationError(PlaticoError):
    """Misconfiguration (non-HTTPS base, missing key) — raised before any
    network activity."""

    kind = "configuration_error"


# ─── Webhook verification errors ───────────────────────────────────────────


class WebhookMalformedHeaderError(PlaticoError):
    kind = "webhook_malformed_header"


class WebhookTimestampStaleError(PlaticoError):
    kind = "webhook_timestamp_stale"


class WebhookSignatureInvalidError(PlaticoError):
    kind = "webhook_signature_invalid"
