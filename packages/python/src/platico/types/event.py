"""Event response + param shapes (mirrors types/event.ts)."""

from __future__ import annotations

from typing import Any, TypedDict


class EventData(TypedDict):
    # Immutable snapshot of the API object the event describes. Loosely typed.
    object: Any


class Event(TypedDict, total=False):
    id: str
    object: str
    type: str
    data: EventData
    livemode: bool
    created: int


class EventListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    # Filter to a single event type, e.g. 'payment_intent.succeeded'.
    type: str


class EventList(TypedDict):
    object: str
    data: list[Event]
    has_more: bool
    url: str
