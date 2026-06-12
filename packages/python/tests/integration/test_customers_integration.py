"""Live sandbox CRUD. Skipped unless PLATICO_SANDBOX_API_KEY (sk_test_*) is set.

    PLATICO_SANDBOX_API_KEY=sk_test_... pytest tests/integration -q
"""

from __future__ import annotations

import os

import pytest

from platico import Platico

API_KEY = os.environ.get("PLATICO_SANDBOX_API_KEY", "")
API_BASE = os.environ.get("PLATICO_SANDBOX_API_BASE")  # optional override

pytestmark = pytest.mark.skipif(
    not API_KEY.startswith("sk_test_"),
    reason="set PLATICO_SANDBOX_API_KEY=sk_test_... to run sandbox integration tests",
)


@pytest.fixture
def client() -> Platico:
    opts = {"api_base": API_BASE} if API_BASE else {}
    return Platico(API_KEY, **opts)  # type: ignore[arg-type]


def test_customer_crud_roundtrip(client: Platico) -> None:
    created = client.customers.create(
        {"email": "integration@example.com", "name": "Integration Test"}
    )
    assert created["id"].startswith("cus_")
    assert created["livemode"] is False  # sk_test_ must never be livemode

    fetched = client.customers.retrieve(created["id"])
    assert fetched["id"] == created["id"]

    updated = client.customers.update(created["id"], {"name": "Renamed"})
    assert updated["name"] == "Renamed"

    deleted = client.customers.delete(created["id"])
    assert deleted["deleted"] is not None


def test_payment_intent_create(client: Platico) -> None:
    pi = client.payment_intents.create(
        {"amount": 999, "currency": "rsd", "description": "integration smoke"}
    )
    assert pi["id"].startswith("pi_")
    assert pi["amount"] == 999
    assert pi["livemode"] is False


def test_list_pagination(client: Platico) -> None:
    # Should not raise; walks at most one bounded slice.
    items = client.payment_intents.list().auto_paging_to_list(limit=5)
    assert isinstance(items, list)
