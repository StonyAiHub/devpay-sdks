"""Client construction: defaults, env overrides, telemetry, resource wiring."""

from __future__ import annotations

import pytest

from conftest import API_BASE, API_KEY, FakeTransport, header
from platico import Platico


def test_default_api_base_is_production(transport: FakeTransport) -> None:
    client = Platico(API_KEY)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert transport.last.full_url.startswith("https://api.platico.rs/")


def test_env_api_base_override(
    monkeypatch: pytest.MonkeyPatch, transport: FakeTransport
) -> None:
    monkeypatch.setenv("PLATICO_API_BASE", "https://staging.platico.test")
    client = Platico(API_KEY)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert transport.last.full_url.startswith("https://staging.platico.test/")


def test_explicit_api_base_beats_env(
    monkeypatch: pytest.MonkeyPatch, transport: FakeTransport
) -> None:
    monkeypatch.setenv("PLATICO_API_BASE", "https://staging.platico.test")
    client = Platico(API_KEY, api_base=API_BASE)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert transport.last.full_url.startswith(API_BASE)


def test_telemetry_off_by_default(transport: FakeTransport) -> None:
    client = Platico(API_KEY, api_base=API_BASE)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert "telemetry=on" not in (header(transport.last, "User-Agent") or "")


def test_telemetry_env_opt_in(
    monkeypatch: pytest.MonkeyPatch, transport: FakeTransport
) -> None:
    monkeypatch.setenv("PLATICO_CLIENT_TELEMETRY", "true")
    client = Platico(API_KEY, api_base=API_BASE)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert "telemetry=on" in (header(transport.last, "User-Agent") or "")


def test_explicit_telemetry_beats_env(
    monkeypatch: pytest.MonkeyPatch, transport: FakeTransport
) -> None:
    monkeypatch.setenv("PLATICO_CLIENT_TELEMETRY", "true")
    client = Platico(API_KEY, api_base=API_BASE, telemetry=False)
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert "telemetry=on" not in (header(transport.last, "User-Agent") or "")


def test_all_resources_wired() -> None:
    client = Platico(API_KEY, api_base=API_BASE)
    for name in (
        "payment_intents",
        "customers",
        "payment_methods",
        "refunds",
        "disputes",
        "events",
        "webhook_endpoints",
    ):
        assert hasattr(client, name)
    assert hasattr(client.webhooks, "construct_event")


def test_client_does_not_read_api_key_from_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # The SDK must never implicitly pick up a key from the environment.
    monkeypatch.setenv("PLATICO_API_KEY", "sk_test_should_be_ignored")
    from platico import ConfigurationError

    with pytest.raises(ConfigurationError):
        Platico("", api_base=API_BASE)
