"""PaymentMethod response + param shapes (mirrors types/paymentMethod.ts)."""

from __future__ import annotations

from typing import Literal, TypedDict

from .common import Metadata

PaymentMethodType = Literal["card"]


class PaymentMethodCard(TypedDict, total=False):
    brand: str | None
    last4: str | None
    exp_month: int | None
    exp_year: int | None
    holder: str | None
    fingerprint: str | None


class PaymentMethod(TypedDict, total=False):
    id: str
    object: str
    type: PaymentMethodType
    customer: str | None
    livemode: bool
    card: PaymentMethodCard | None
    metadata: Metadata
    created: int
    detached_at: int | None


class _CardToken(TypedDict):
    token: str


class _PaymentMethodCreateRequired(TypedDict):
    type: PaymentMethodType
    card: _CardToken


class PaymentMethodCreateParams(_PaymentMethodCreateRequired, total=False):
    customer: str
    metadata: Metadata


class PaymentMethodUpdateParams(TypedDict, total=False):
    metadata: Metadata


class PaymentMethodAttachParams(TypedDict):
    customer: str


class PaymentMethodListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    customer: str
    type: PaymentMethodType


class PaymentMethodList(TypedDict):
    object: str
    data: list[PaymentMethod]
    has_more: bool
    url: str
