"""PaymentIntents resource — all 7 operations (mirrors resources/paymentIntents.ts)."""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.payment_intent import (
    PaymentIntent,
    PaymentIntentConfirmParams,
    PaymentIntentCreateParams,
    PaymentIntentListParams,
    PaymentIntentUpdateParams,
)
from ._base import BaseResource, encode_id, strip_none


class PaymentIntentsResource(BaseResource):
    def create(
        self,
        params: PaymentIntentCreateParams,
        *,
        idempotency_key: str | None = None,
    ) -> PaymentIntent:
        return cast(
            PaymentIntent,
            self._http.request(
                "POST",
                "/v1/payment_intents",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def retrieve(self, payment_intent_id: str) -> PaymentIntent:
        return cast(
            PaymentIntent,
            self._http.request(
                "GET", f"/v1/payment_intents/{encode_id(payment_intent_id)}"
            ),
        )

    def update(
        self,
        payment_intent_id: str,
        params: PaymentIntentUpdateParams,
        *,
        idempotency_key: str | None = None,
    ) -> PaymentIntent:
        return cast(
            PaymentIntent,
            self._http.request(
                "POST",
                f"/v1/payment_intents/{encode_id(payment_intent_id)}",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def confirm(
        self,
        payment_intent_id: str,
        params: PaymentIntentConfirmParams | None = None,
        *,
        idempotency_key: str | None = None,
    ) -> PaymentIntent:
        return cast(
            PaymentIntent,
            self._http.request(
                "POST",
                f"/v1/payment_intents/{encode_id(payment_intent_id)}/confirm",
                body=dict(params or {}),
                idempotency_key=idempotency_key,
            ),
        )

    def capture(
        self, payment_intent_id: str, *, idempotency_key: str | None = None
    ) -> PaymentIntent:
        return cast(
            PaymentIntent,
            self._http.request(
                "POST",
                f"/v1/payment_intents/{encode_id(payment_intent_id)}/capture",
                body={},
                idempotency_key=idempotency_key,
            ),
        )

    def cancel(
        self, payment_intent_id: str, *, idempotency_key: str | None = None
    ) -> PaymentIntent:
        return cast(
            PaymentIntent,
            self._http.request(
                "POST",
                f"/v1/payment_intents/{encode_id(payment_intent_id)}/cancel",
                body={},
                idempotency_key=idempotency_key,
            ),
        )

    def list(
        self, params: PaymentIntentListParams | None = None
    ) -> ListObject[PaymentIntent]:
        return cast(
            "ListObject[PaymentIntent]",
            self._list("/v1/payment_intents", strip_none(params)),
        )
