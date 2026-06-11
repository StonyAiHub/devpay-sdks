"""Thin HTTP layer for the Platico SDK.

Zero runtime dependencies: stdlib ``urllib`` for transport, ``ssl`` for a
VERIFYING TLS context, ``hmac``/``uuid``/``time`` elsewhere. No requests/httpx.

Security guardrails enforced here:
  - TLS is ALWAYS verified (cert chain + hostname). There is no option to
    disable it — an API key over an unverified channel is a MITM credential leak.
  - HTTPS-only ``api_base`` (loopback exempt for local dev).
  - The Authorization header / api key is NEVER attached to a raised error.
  - Retries only on 5xx / 429 / network failure — NEVER on other 4xx.
  - Auto Idempotency-Key on mutating ops; the SAME key on every retry attempt.
  - The request body is never echoed into an error.
"""

from __future__ import annotations

import json
import math
import socket
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections.abc import Mapping
from email.utils import parsedate_to_datetime
from typing import Any

from .errors import (
    ApiConnectionError,
    ApiError,
    AuthenticationError,
    CardError,
    ConfigurationError,
    IdempotencyError,
    RateLimitError,
)

_LOCALHOST_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})
_RETRYABLE_STATUSES = frozenset({429, 500, 502, 503, 504})
_BACKOFF_SECONDS = (0.1, 0.5, 2.0, 5.0)
_MUTATING_METHODS = frozenset({"POST", "DELETE", "PATCH", "PUT"})
# Upper bound on how long we'll honor a server's Retry-After. Protects against a
# hostile/buggy server pinning the caller in a multi-day synchronous sleep.
_MAX_RETRY_AFTER_SECONDS = 60.0

# A single shared, fully-verifying TLS context. create_default_context() loads
# the system trust store and enables cert-chain + hostname verification. We
# never weaken it (no check_hostname=False, no CERT_NONE).
_TLS_CONTEXT = ssl.create_default_context()


def validate_api_base(api_base: str) -> str:
    """Refuse a non-HTTPS base unless the host is loopback. Plain http:// would
    send the API key in cleartext."""
    parsed = urllib.parse.urlparse(api_base)
    if not parsed.scheme or not parsed.netloc:
        raise ConfigurationError(f"api_base must be a valid URL. Got: {api_base}")
    host = parsed.hostname or ""
    if parsed.scheme == "https":
        return api_base.rstrip("/")
    if parsed.scheme == "http" and host in _LOCALHOST_HOSTS:
        return api_base.rstrip("/")
    raise ConfigurationError(
        f"api_base must use https://, or http:// with a loopback host. "
        f"Got: {parsed.scheme}://{host}"
    )


def _generate_idempotency_key() -> str:
    return f"idem_{int(time.time() * 1000)}_{uuid.uuid4()}"


def _parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    try:
        seconds = float(value)
        if seconds >= 0:
            return seconds
    except ValueError:
        pass
    try:
        when = parsedate_to_datetime(value)
        delta = when.timestamp() - time.time()
        return max(0.0, delta)
    except (TypeError, ValueError):
        return None


def _build_api_error(
    status: int,
    body: dict[str, Any] | None,
    request_id: str | None,
    retry_after: float | None,
) -> ApiError:
    envelope = (body or {}).get("error") or {}
    type_ = envelope.get("type") if isinstance(envelope.get("type"), str) else None
    code = envelope.get("code") if isinstance(envelope.get("code"), str) else None
    decline_code = (
        envelope.get("decline_code") if isinstance(envelope.get("decline_code"), str) else None
    )
    param = envelope.get("param") if isinstance(envelope.get("param"), str) else None
    raw_message = envelope.get("message")
    message = (
        raw_message
        if isinstance(raw_message, str)
        else f"Request failed with status {status}."
    )
    info: dict[str, Any] = {
        "type": type_,
        "code": code,
        "decline_code": decline_code,
        "param": param,
        "status_code": status,
        "request_id": request_id,
    }
    if status == 401:
        return AuthenticationError(message, **info)
    if status == 409 and type_ == "idempotency_error":
        return IdempotencyError(message, **info)
    if status == 429:
        return RateLimitError(
            message,
            # Round UP: a sub-second hint (e.g. 0.5s) must not floor to 0 and be
            # treated as "no hint". Preserves the server's intent to back off.
            retry_after=math.ceil(retry_after) if retry_after is not None else None,
            **info,
        )
    if type_ == "card_error":
        return CardError(message, **info)
    return ApiError(message, **info)


class HttpClient:
    def __init__(
        self,
        *,
        api_key: str,
        api_base: str,
        timeout: float,
        max_network_retries: int,
        user_agent: str,
    ) -> None:
        if not api_key or not isinstance(api_key, str):
            raise ConfigurationError("api_key is required and must be a string.")
        self._api_key = api_key
        self._api_base = validate_api_base(api_base)
        self._timeout = timeout
        self._max_network_retries = max_network_retries
        self._user_agent = user_agent

    def request(
        self,
        method: str,
        path: str,
        *,
        body: Mapping[str, Any] | None = None,
        query: Mapping[str, Any] | None = None,
        idempotency_key: str | None = None,
    ) -> Any:
        idem: str | None = None
        if method in _MUTATING_METHODS:
            idem = idempotency_key or _generate_idempotency_key()

        url = self._api_base + path
        if query:
            pairs = [(k, v) for k, v in query.items() if v is not None]
            if pairs:
                url = f"{url}?{urllib.parse.urlencode(pairs)}"

        last_error: Exception | None = None
        max_attempts = self._max_network_retries + 1
        for attempt in range(1, max_attempts + 1):
            try:
                return self._attempt(method, url, body, idem)
            except Exception as err:
                last_error = err
                retryable = isinstance(err, (ApiConnectionError, RateLimitError)) or (
                    isinstance(err, ApiError)
                    and err.status_code is not None
                    and err.status_code in _RETRYABLE_STATUSES
                )
                if attempt >= max_attempts or not retryable:
                    raise
                wait = _BACKOFF_SECONDS[min(attempt - 1, len(_BACKOFF_SECONDS) - 1)]
                if isinstance(err, RateLimitError) and err.retry_after is not None:
                    # Honor the server hint, but cap it so a pathological value
                    # can't pin us in a multi-day sleep.
                    wait = min(float(err.retry_after), _MAX_RETRY_AFTER_SECONDS)
                time.sleep(wait)
        # Unreachable — the loop returns or raises.
        raise last_error  # type: ignore[misc]

    def _attempt(
        self,
        method: str,
        url: str,
        body: Mapping[str, Any] | None,
        idem: str | None,
    ) -> Any:
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Accept": "application/json",
            "User-Agent": self._user_agent,
        }
        data: bytes | None = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(body).encode("utf-8")
        if idem:
            headers["Idempotency-Key"] = idem

        # S310 suppressed: the URL scheme is validated to https/loopback-http in
        # validate_api_base() before any request is built — no file:/custom schemes.
        req = urllib.request.Request(url, data=data, headers=headers, method=method)  # noqa: S310
        try:
            with urllib.request.urlopen(  # noqa: S310
                req, timeout=self._timeout, context=_TLS_CONTEXT
            ) as resp:
                return self._read_success(resp)
        except urllib.error.HTTPError as http_err:
            raise self._error_from_http(http_err) from None
        except (urllib.error.URLError, TimeoutError, socket.timeout) as net_err:
            # Network/timeout/TLS — never attach the request (it carries the key
            # + payload). Keep only the cause class name.
            reason = getattr(net_err, "reason", net_err)
            is_timeout = isinstance(net_err, (TimeoutError, socket.timeout)) or isinstance(
                reason, (TimeoutError, socket.timeout)
            )
            msg = (
                f"Request timed out after {self._timeout}s."
                if is_timeout
                else "Network error reaching the API."
            )
            raise ApiConnectionError(msg, cause_name=type(net_err).__name__) from None

    def _read_success(self, resp: Any) -> Any:
        status = resp.status
        if status == 204 or resp.headers.get("content-length") == "0":
            return None
        raw = resp.read()
        if not raw:
            return None
        try:
            return json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as exc:
            raise ApiError(
                f"Server returned an unparseable response (status {status}).",
                status_code=status,
            ) from exc

    def _error_from_http(self, http_err: urllib.error.HTTPError) -> ApiError:
        request_id = http_err.headers.get("request-id") or http_err.headers.get("x-request-id")
        retry_after = _parse_retry_after(http_err.headers.get("retry-after"))
        body: dict[str, Any] | None = None
        try:
            raw = http_err.read()
            if raw:
                parsed = json.loads(raw.decode("utf-8"))
                if isinstance(parsed, dict):
                    body = parsed
        except (ValueError, UnicodeDecodeError, OSError):
            body = None
        return _build_api_error(http_err.code, body, request_id, retry_after)
