"""Shared bits for resource classes."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any
from urllib.parse import quote

from .._http import HttpClient
from ..pagination import ListObject


def strip_none(params: Mapping[str, Any] | None) -> dict[str, Any]:
    """Drop None values so they never reach the wire (a literal ``null`` query
    value or body field). Defense-in-depth for untyped callers."""
    if not params:
        return {}
    return {k: v for k, v in params.items() if v is not None}


def encode_id(resource_id: str) -> str:
    """Path-encode a resource id so a hostile/odd id can't escape its path
    segment (path-injection defense). ``quote`` with empty safe set encodes
    ``/`` too."""
    return quote(str(resource_id), safe="")


class BaseResource:
    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def _list(self, path: str, filters: Mapping[str, Any]) -> ListObject[dict[str, Any]]:
        base_query = strip_none(filters)

        def fetch_page(starting_after: str | None) -> dict[str, Any]:
            query = dict(base_query)
            if starting_after is not None:
                query["starting_after"] = starting_after
            result = self._http.request("GET", path, query=query)
            return result if isinstance(result, dict) else {}

        first_page = fetch_page(None)
        return ListObject(fetch_page, first_page)
