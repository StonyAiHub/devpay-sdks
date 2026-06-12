"""Disputes resource — read-only (mirrors resources/disputes.ts).

Disputes are created by AllSecure webhooks, never by the merchant.
"""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.dispute import Dispute, DisputeListParams
from ._base import BaseResource, encode_id, strip_none


class DisputesResource(BaseResource):
    def retrieve(self, dispute_id: str) -> Dispute:
        return cast(
            Dispute, self._http.request("GET", f"/v1/disputes/{encode_id(dispute_id)}")
        )

    def list(self, params: DisputeListParams | None = None) -> ListObject[Dispute]:
        return cast(
            "ListObject[Dispute]", self._list("/v1/disputes", strip_none(params))
        )
