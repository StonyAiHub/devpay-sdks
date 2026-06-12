"""Auto-pagination helper (mirrors pagination.ts, sync flavour).

``resource.list(...)`` returns a :class:`ListObject` which is BOTH a single page
(``.data`` / ``.has_more`` / ``.url`` — the immediate first page) AND an iterable
that auto-walks every page on iteration::

    page = client.payment_intents.list(limit=20)   # one page, no extra calls
    for pi in client.payment_intents.list():        # walks ALL pages lazily
        ...

Design notes (same posture as the Node SDK):
  - Backend lists are ordered newest-first; the cursor is
    ``starting_after = <last seen id>`` (exclusive), so iteration walks
    backwards through history.
  - Only one page is held in memory at a time. Breaking out of the loop stops
    fetching immediately — no orphan requests.
  - ``auto_paging_to_list(limit=...)`` REQUIRES a positive limit. Forcing the
    bound is the point: silently materialising a half-million-row list is not a
    default we want.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any, Callable, Generic, Optional, TypeVar

from .errors import ConfigurationError

# Unbounded: items are TypedDict response shapes (which are not nominal
# subtypes of dict[str, Any] under mypy, though they are dicts at runtime).
T = TypeVar("T")

# Given a cursor (or None for the first page), return one raw list page dict.
FetchPage = Callable[[Optional[str]], dict[str, Any]]


class ListObject(Generic[T]):
    def __init__(self, fetch_page: FetchPage, first_page: dict[str, Any]) -> None:
        self._fetch_page = fetch_page
        self._first_page = first_page
        self.object: str = first_page.get("object", "list")
        self.data: list[T] = list(first_page.get("data", []))
        self.has_more: bool = bool(first_page.get("has_more", False))
        self.url: str = first_page.get("url", "")

    def __iter__(self) -> Iterator[T]:
        page = self._first_page
        while True:
            data = page.get("data", [])
            yield from data
            if not page.get("has_more") or not data:
                return
            last = data[-1]
            cursor = last.get("id") if isinstance(last, dict) else None
            if not cursor:
                return
            page = self._fetch_page(cursor)

    def auto_paging_iter(self) -> Iterator[T]:
        """Lazily yield every item across all pages (one page in memory)."""
        return iter(self)

    def auto_paging_to_list(self, *, limit: int) -> list[T]:
        """Eagerly collect up to ``limit`` items. Requires a positive limit; for
        very large lists, iterate with ``for x in resource.list()`` instead."""
        if not isinstance(limit, int) or isinstance(limit, bool) or limit <= 0:
            raise ConfigurationError(
                "auto_paging_to_list requires a positive `limit`. For very large "
                "lists, iterate with `for x in resource.list()` which holds only "
                "one page in memory."
            )
        out: list[T] = []
        for item in self:
            out.append(item)
            if len(out) >= limit:
                break
        return out
