"""Per-resource: every method maps to the right verb + path + body, ids are
path-encoded, and writes carry idempotency keys."""

from __future__ import annotations

from urllib.parse import urlparse

from conftest import FakeTransport, body_json, header
from platico import Platico


def path_of(req) -> str:
    return urlparse(req.full_url).path


# ── payment_intents ──────────────────────────────────────────────────────────


def test_pi_create(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.create({"amount": 999, "currency": "rsd"})
    assert transport.last.method == "POST"
    assert path_of(transport.last) == "/v1/payment_intents"
    assert body_json(transport.last) == {"amount": 999, "currency": "rsd"}


def test_pi_retrieve(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi_1")
    assert transport.last.method == "GET"
    assert path_of(transport.last) == "/v1/payment_intents/pi_1"


def test_pi_update(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.update("pi_1", {"description": "x"})
    assert transport.last.method == "POST"
    assert path_of(transport.last) == "/v1/payment_intents/pi_1"
    assert body_json(transport.last) == {"description": "x"}


def test_pi_confirm(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.confirm("pi_1", {"payment_method_token": "ix::abc"})
    assert path_of(transport.last) == "/v1/payment_intents/pi_1/confirm"
    assert body_json(transport.last) == {"payment_method_token": "ix::abc"}


def test_pi_confirm_no_params(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.confirm("pi_1")
    assert path_of(transport.last) == "/v1/payment_intents/pi_1/confirm"
    assert body_json(transport.last) == {}


def test_pi_capture(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.capture("pi_1")
    assert path_of(transport.last) == "/v1/payment_intents/pi_1/capture"


def test_pi_cancel(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.cancel("pi_1")
    assert path_of(transport.last) == "/v1/payment_intents/pi_1/cancel"


def test_pi_id_path_encoded(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pi_1"})
    client.payment_intents.retrieve("pi/../../admin x")
    # the slash + space are encoded — the id can't escape its path segment
    assert "/v1/payment_intents/pi%2F..%2F..%2Fadmin%20x" == path_of(transport.last)


# ── customers ────────────────────────────────────────────────────────────────


def test_customer_create(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "cus_1"})
    client.customers.create({"email": "a@b.com"})
    assert transport.last.method == "POST"
    assert path_of(transport.last) == "/v1/customers"


def test_customer_delete_uses_delete_verb(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "cus_1", "deleted": 123})
    client.customers.delete("cus_1")
    assert transport.last.method == "DELETE"
    assert path_of(transport.last) == "/v1/customers/cus_1"


# ── payment_methods ──────────────────────────────────────────────────────────


def test_pm_create(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pm_1"})
    client.payment_methods.create({"type": "card", "card": {"token": "ix::t"}})
    assert path_of(transport.last) == "/v1/payment_methods"
    assert body_json(transport.last) == {"type": "card", "card": {"token": "ix::t"}}


def test_pm_attach(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pm_1"})
    client.payment_methods.attach("pm_1", {"customer": "cus_1"})
    assert transport.last.method == "POST"
    assert path_of(transport.last) == "/v1/payment_methods/pm_1/attach"
    assert body_json(transport.last) == {"customer": "cus_1"}


def test_pm_detach(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "pm_1"})
    client.payment_methods.detach("pm_1")
    assert path_of(transport.last) == "/v1/payment_methods/pm_1/detach"


# ── refunds ──────────────────────────────────────────────────────────────────


def test_refund_create(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "re_1"})
    client.refunds.create({"payment_intent": "pi_1", "amount": 500})
    assert path_of(transport.last) == "/v1/refunds"
    assert body_json(transport.last) == {"payment_intent": "pi_1", "amount": 500}


def test_refund_retrieve(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "re_1"})
    client.refunds.retrieve("re_1")
    assert transport.last.method == "GET"
    assert path_of(transport.last) == "/v1/refunds/re_1"


# ── disputes (read-only) ─────────────────────────────────────────────────────


def test_dispute_retrieve(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "dp_1"})
    client.disputes.retrieve("dp_1")
    assert transport.last.method == "GET"
    assert path_of(transport.last) == "/v1/disputes/dp_1"


def test_disputes_has_no_create() -> None:
    assert not hasattr(Platico.__init__, "create")  # sanity
    # read-only surface
    from platico.resources.disputes import DisputesResource

    assert not hasattr(DisputesResource, "create")


# ── events (read-only) ───────────────────────────────────────────────────────


def test_event_retrieve(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "evt_1"})
    client.events.retrieve("evt_1")
    assert path_of(transport.last) == "/v1/events/evt_1"


def test_events_list_type_filter(client: Platico, transport: FakeTransport) -> None:
    transport.json({"object": "list", "data": [], "has_more": False, "url": "/v1/events"})
    client.events.list({"type": "payment_intent.succeeded"})
    assert "type=payment_intent.succeeded" in transport.last.full_url


# ── webhook_endpoints ────────────────────────────────────────────────────────


def test_we_create(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "we_1", "secret": "whsec_x"})
    client.webhook_endpoints.create({"url": "https://x.com/h", "enabled_events": ["*"]})
    assert path_of(transport.last) == "/v1/webhook_endpoints"
    assert body_json(transport.last) == {"url": "https://x.com/h", "enabled_events": ["*"]}


def test_we_roll(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "we_1", "secret": "whsec_new"})
    client.webhook_endpoints.roll("we_1")
    assert transport.last.method == "POST"
    assert path_of(transport.last) == "/v1/webhook_endpoints/we_1/roll"


def test_we_delete(client: Platico, transport: FakeTransport) -> None:
    transport.json({"id": "we_1"})
    client.webhook_endpoints.delete("we_1")
    assert transport.last.method == "DELETE"
    assert path_of(transport.last) == "/v1/webhook_endpoints/we_1"


def test_write_methods_carry_idempotency(client: Platico, transport: FakeTransport) -> None:
    for _ in range(4):
        transport.json({"id": "x"})
    client.customers.create({"email": "a@b.com"})
    assert header(transport.last, "Idempotency-Key") is not None
    client.refunds.create({"payment_intent": "pi_1"})
    assert header(transport.last, "Idempotency-Key") is not None
    client.webhook_endpoints.roll("we_1")
    assert header(transport.last, "Idempotency-Key") is not None
    client.payment_methods.detach("pm_1")
    assert header(transport.last, "Idempotency-Key") is not None
