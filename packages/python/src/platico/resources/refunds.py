"""Refunds resource (mirrors resources/refunds.ts)."""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.refund import Refund, RefundCreateParams, RefundListParams
from ._base import BaseResource, encode_id, strip_none


class RefundsResource(BaseResource):
    def create(
        self,
        params: RefundCreateParams,
        *,
        idempotency_key: str | None = None,
    ) -> Refund:
        return cast(
            Refund,
            self._http.request(
                "POST",
                "/v1/refunds",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def retrieve(self, refund_id: str) -> Refund:
        return cast(
            Refund, self._http.request("GET", f"/v1/refunds/{encode_id(refund_id)}")
        )

    def list(self, params: RefundListParams | None = None) -> ListObject[Refund]:
        return cast(
            "ListObject[Refund]", self._list("/v1/refunds", strip_none(params))
        )
