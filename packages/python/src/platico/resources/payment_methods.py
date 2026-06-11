"""PaymentMethods resource (mirrors resources/paymentMethods.ts)."""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.payment_method import (
    PaymentMethod,
    PaymentMethodAttachParams,
    PaymentMethodCreateParams,
    PaymentMethodListParams,
    PaymentMethodUpdateParams,
)
from ._base import BaseResource, encode_id, strip_none


class PaymentMethodsResource(BaseResource):
    def create(
        self,
        params: PaymentMethodCreateParams,
        *,
        idempotency_key: str | None = None,
    ) -> PaymentMethod:
        return cast(
            PaymentMethod,
            self._http.request(
                "POST",
                "/v1/payment_methods",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def retrieve(self, payment_method_id: str) -> PaymentMethod:
        return cast(
            PaymentMethod,
            self._http.request(
                "GET", f"/v1/payment_methods/{encode_id(payment_method_id)}"
            ),
        )

    def update(
        self,
        payment_method_id: str,
        params: PaymentMethodUpdateParams,
        *,
        idempotency_key: str | None = None,
    ) -> PaymentMethod:
        return cast(
            PaymentMethod,
            self._http.request(
                "POST",
                f"/v1/payment_methods/{encode_id(payment_method_id)}",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def attach(
        self,
        payment_method_id: str,
        params: PaymentMethodAttachParams,
        *,
        idempotency_key: str | None = None,
    ) -> PaymentMethod:
        return cast(
            PaymentMethod,
            self._http.request(
                "POST",
                f"/v1/payment_methods/{encode_id(payment_method_id)}/attach",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def detach(
        self, payment_method_id: str, *, idempotency_key: str | None = None
    ) -> PaymentMethod:
        return cast(
            PaymentMethod,
            self._http.request(
                "POST",
                f"/v1/payment_methods/{encode_id(payment_method_id)}/detach",
                body={},
                idempotency_key=idempotency_key,
            ),
        )

    def list(
        self, params: PaymentMethodListParams | None = None
    ) -> ListObject[PaymentMethod]:
        return cast(
            "ListObject[PaymentMethod]",
            self._list("/v1/payment_methods", strip_none(params)),
        )
