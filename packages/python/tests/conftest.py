"""Shared test fixtures: an in-memory transport that replaces urllib so no test
ever touches the network."""

from __future__ import annotations

import email.message
import io
import json
import urllib.error
from typing import Any

import pytest

from platico import Platico

API_BASE = "https://api.platico.test"
API_KEY = "sk_test_unit_key"


class _Headers:
    """Case-insensitive header bag with a ``.get`` like urllib's response headers."""

    def __init__(self, data: dict | None = None) -> None:
        self._data = {k.lower(): v for k, v in (data or {}).items()}

    def get(self, key: str, default: Any = None) -> Any:
        return self._data.get(key.lower(), default)


class FakeResp:
    def __init__(self, status: int = 200, body: bytes = b"{}", headers: dict | None = None):
        self._status = status
        self._body = body
        self.headers = _Headers(headers)

    @property
    def status(self) -> int:
        return self._status

    def read(self) -> bytes:
        return self._body

    def __enter__(self) -> FakeResp:
        return self

    def __exit__(self, *exc: object) -> bool:
        return False


def make_http_error(
    status: int, body: Any = None, headers: dict | None = None
) -> urllib.error.HTTPError:
    raw = json.dumps(body).encode("utf-8") if body is not None else b""
    hdrs = email.message.Message()
    for k, v in (headers or {}).items():
        hdrs[k] = v
    return urllib.error.HTTPError(
        f"{API_BASE}/x", status, "error", hdrs, io.BytesIO(raw)
    )


class FakeTransport:
    """Records every Request and serves a queue of canned outcomes. Each call
    pops the next queued outcome; if the queue is empty, returns an empty 200."""

    def __init__(self) -> None:
        self._queue: list[Any] = []
        self.requests: list[Any] = []
        self.timeouts: list[Any] = []
        self.contexts: list[Any] = []

    # builders -------------------------------------------------------------
    def json(self, obj: Any, status: int = 200, headers: dict | None = None) -> FakeTransport:
        self._queue.append(FakeResp(status, json.dumps(obj).encode("utf-8"), headers))
        return self

    def raw(self, body: bytes, status: int = 200, headers: dict | None = None) -> FakeTransport:
        self._queue.append(FakeResp(status, body, headers))
        return self

    def error(self, status: int, body: Any = None, headers: dict | None = None) -> FakeTransport:
        self._queue.append(make_http_error(status, body, headers))
        return self

    def raises(self, exc: BaseException) -> FakeTransport:
        self._queue.append(exc)
        return self

    # the patched urlopen --------------------------------------------------
    def __call__(self, req: Any, timeout: Any = None, context: Any = None) -> Any:
        self.requests.append(req)
        self.timeouts.append(timeout)
        self.contexts.append(context)
        item = self._queue.pop(0) if self._queue else FakeResp(200, b"{}", {})
        if isinstance(item, BaseException):
            raise item
        return item

    # helpers --------------------------------------------------------------
    @property
    def last(self) -> Any:
        return self.requests[-1]


def header(req: Any, name: str) -> str | None:
    """Case-insensitive header lookup over a urllib Request."""
    for k, v in req.headers.items():
        if k.lower() == name.lower():
            return v
    return None


def body_json(req: Any) -> Any:
    return json.loads(req.data.decode("utf-8")) if req.data else None


@pytest.fixture
def sleeps(monkeypatch: pytest.MonkeyPatch) -> list:
    """Capture (and skip) every time.sleep call from the retry loop."""
    recorded: list = []
    monkeypatch.setattr("time.sleep", lambda s: recorded.append(s))
    return recorded


@pytest.fixture
def transport(monkeypatch: pytest.MonkeyPatch) -> FakeTransport:
    t = FakeTransport()
    monkeypatch.setattr("urllib.request.urlopen", t)
    return t


@pytest.fixture
def make_client(transport: FakeTransport):
    def _make(**overrides: Any) -> Platico:
        opts: dict[str, Any] = {
            "api_base": API_BASE,
            "max_network_retries": 0,
        }
        opts.update(overrides)
        return Platico(API_KEY, **opts)

    return _make


@pytest.fixture
def client(make_client) -> Platico:
    return make_client()
