"""PaymentIntent response + param shapes (mirrors types/paymentIntent.ts)."""

from __future__ import annotations

from typing import Literal, TypedDict

from .common import Metadata

PaymentIntentStatus = Literal[
    "requires_payment_method",
    "requires_confirmation",
    "requires_action",
    "processing",
    "requires_capture",
    "succeeded",
    "canceled",
]

PaymentIntentCaptureMethod = Literal["automatic", "manual"]

PaymentIntentCurrency = Literal["rsd", "eur", "bam"]


class PaymentIntentRedirectTarget(TypedDict):
    url: str


class PaymentIntentNextAction(TypedDict):
    type: Literal["redirect_to_url", "three_d_secure_redirect"]
    redirect_to_url: PaymentIntentRedirectTarget


class PaymentIntentLastPaymentError(TypedDict, total=False):
    type: str
    code: str
    decline_code: str | None
    message: str


class PaymentIntent(TypedDict, total=False):
    id: str
    object: str
    amount: int
    currency: PaymentIntentCurrency
    status: PaymentIntentStatus
    capture_method: PaymentIntentCaptureMethod
    customer: str | None
    payment_method: str | None
    description: str | None
    metadata: Metadata
    next_action: PaymentIntentNextAction | None
    last_payment_error: PaymentIntentLastPaymentError | None
    livemode: bool
    disputed: bool
    created: int


# ── Request params ──────────────────────────────────────────────────────────


class _PaymentIntentCreateRequired(TypedDict):
    amount: int
    currency: PaymentIntentCurrency


class PaymentIntentCreateParams(_PaymentIntentCreateRequired, total=False):
    capture_method: PaymentIntentCaptureMethod
    customer: str
    payment_method: str
    description: str
    metadata: Metadata
    confirm: bool
    payment_method_token: str
    return_url: str


class PaymentIntentUpdateParams(TypedDict, total=False):
    description: str | None
    metadata: Metadata


class PaymentIntentConfirmParams(TypedDict, total=False):
    payment_method_token: str
    return_url: str


class PaymentIntentListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    customer: str
    status: PaymentIntentStatus


class PaymentIntentList(TypedDict):
    object: str
    data: list[PaymentIntent]
    has_more: bool
    url: str
