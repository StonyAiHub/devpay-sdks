"""Shared response/param shapes used across every resource.

Hand-mirrored from the canonical API (the same source the Node SDK's
``types/common.ts`` mirrors). Response TypedDicts are forward-compatible: the
runtime objects are plain ``dict``s, so unknown new API fields never break
parsing — they are simply preserved and ignored by the type checker.
"""

from __future__ import annotations

from typing import Any, TypedDict, TypeVar

T = TypeVar("T")

# Free-form merchant metadata. Round-tripped verbatim.
Metadata = dict[str, str]


class ListResponse(TypedDict):
    object: str
    # data items are resource dicts; typed loosely at this shared layer.
    data: list[dict[str, Any]]
    has_more: bool
    url: str


class ListQuery(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str


# Per-call options accepted by every write method. ``idempotency_key`` overrides
# the auto-generated key (e.g. derive it from your own order id).
class PerCallOptions(TypedDict, total=False):
    idempotency_key: str | None
