"""Refund response + param shapes (mirrors types/refund.ts)."""

from __future__ import annotations

from typing import Literal, TypedDict

from .common import Metadata

RefundStatus = Literal["pending", "succeeded", "failed", "canceled"]

RefundReason = Literal["duplicate", "fraudulent", "requested_by_customer"]


class Refund(TypedDict, total=False):
    id: str
    object: str
    amount: int
    currency: str
    status: RefundStatus
    reason: RefundReason | None
    failure_reason: str | None
    payment_intent: str
    metadata: Metadata
    created: int


class _RefundCreateRequired(TypedDict):
    payment_intent: str


class RefundCreateParams(_RefundCreateRequired, total=False):
    amount: int
    reason: RefundReason
    metadata: Metadata


class RefundListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    payment_intent: str


class RefundList(TypedDict):
    object: str
    data: list[Refund]
    has_more: bool
    url: str
