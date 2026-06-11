"""Dispute response + param shapes (mirrors types/dispute.ts).

Read-only: disputes are created by AllSecure webhooks, never by the merchant.
"""

from __future__ import annotations

from typing import Any, Literal, TypedDict

DisputeStatus = Literal["needs_response", "warning_closed", "won", "lost"]


class Dispute(TypedDict, total=False):
    id: str
    object: str
    amount: int
    currency: str
    status: DisputeStatus
    reason: str | None
    payment_intent: str
    # Opaque processor blob. Read-only.
    evidence: Any | None
    livemode: bool
    created: int


class DisputeListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    status: DisputeStatus
    payment_intent: str


class DisputeList(TypedDict):
    object: str
    data: list[Dispute]
    has_more: bool
    url: str
