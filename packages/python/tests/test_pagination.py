"""Auto-pagination: single page, multi-page cursor walk, bounded collection."""

from __future__ import annotations

import pytest

from conftest import FakeTransport, body_json
from platico import ConfigurationError, Platico


def page(ids: list[str], has_more: bool) -> dict:
    return {
        "object": "list",
        "data": [{"id": i, "object": "customer"} for i in ids],
        "has_more": has_more,
        "url": "/v1/customers",
    }


def test_single_page_access(client: Platico, transport: FakeTransport) -> None:
    transport.json(page(["cus_1", "cus_2"], has_more=False))
    result = client.customers.list({"limit": 2})
    assert result.has_more is False
    assert [c["id"] for c in result.data] == ["cus_1", "cus_2"]
    assert result.url == "/v1/customers"
    assert len(transport.requests) == 1  # no extra fetches


def test_iteration_walks_all_pages(client: Platico, transport: FakeTransport) -> None:
    transport.json(page(["cus_1", "cus_2"], has_more=True))
    transport.json(page(["cus_3", "cus_4"], has_more=True))
    transport.json(page(["cus_5"], has_more=False))
    seen = [c["id"] for c in client.customers.list()]
    assert seen == ["cus_1", "cus_2", "cus_3", "cus_4", "cus_5"]
    assert len(transport.requests) == 3


def test_cursor_is_last_id(client: Platico, transport: FakeTransport) -> None:
    transport.json(page(["cus_1", "cus_2"], has_more=True))
    transport.json(page(["cus_3"], has_more=False))
    list(client.customers.list())
    # second request must carry starting_after=cus_2 (last id of page 1)
    assert "starting_after=cus_2" in transport.requests[1].full_url


def test_stops_when_no_more(client: Platico, transport: FakeTransport) -> None:
    transport.json(page(["cus_1"], has_more=False))
    items = list(client.customers.list())
    assert len(items) == 1
    assert len(transport.requests) == 1


def test_auto_paging_to_list_bounds(client: Platico, transport: FakeTransport) -> None:
    transport.json(page(["cus_1", "cus_2"], has_more=True))
    transport.json(page(["cus_3", "cus_4"], has_more=True))
    out = client.customers.list().auto_paging_to_list(limit=3)
    assert [c["id"] for c in out] == ["cus_1", "cus_2", "cus_3"]
    # stopped after the limit was reached — only two pages fetched
    assert len(transport.requests) == 2


def test_auto_paging_to_list_requires_positive_limit(
    client: Platico, transport: FakeTransport
) -> None:
    transport.json(page(["cus_1"], has_more=False))
    lst = client.customers.list()
    with pytest.raises(ConfigurationError):
        lst.auto_paging_to_list(limit=0)
    with pytest.raises(ConfigurationError):
        lst.auto_paging_to_list(limit=-5)


def test_list_filters_passed_as_query(client: Platico, transport: FakeTransport) -> None:
    transport.json(page([], has_more=False))
    client.customers.list({"limit": 10, "email": "a@b.com"})
    url = transport.last.full_url
    assert "limit=10" in url
    assert "email=a%40b.com" in url


def test_none_filters_stripped(client: Platico, transport: FakeTransport) -> None:
    transport.json(page([], has_more=False))
    client.payment_intents.list({"customer": None, "status": "succeeded"})  # type: ignore[typeddict-item]
    url = transport.last.full_url
    assert "customer" not in url
    assert "status=succeeded" in url


def test_get_list_has_no_body(client: Platico, transport: FakeTransport) -> None:
    transport.json(page([], has_more=False))
    client.customers.list()
    assert body_json(transport.last) is None
