"""Customers resource (mirrors resources/customers.ts)."""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.customer import (
    Customer,
    CustomerCreateParams,
    CustomerListParams,
    CustomerUpdateParams,
)
from ._base import BaseResource, encode_id, strip_none


class CustomersResource(BaseResource):
    def create(
        self,
        params: CustomerCreateParams,
        *,
        idempotency_key: str | None = None,
    ) -> Customer:
        return cast(
            Customer,
            self._http.request(
                "POST",
                "/v1/customers",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def retrieve(self, customer_id: str) -> Customer:
        return cast(
            Customer,
            self._http.request("GET", f"/v1/customers/{encode_id(customer_id)}"),
        )

    def update(
        self,
        customer_id: str,
        params: CustomerUpdateParams,
        *,
        idempotency_key: str | None = None,
    ) -> Customer:
        return cast(
            Customer,
            self._http.request(
                "POST",
                f"/v1/customers/{encode_id(customer_id)}",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def delete(self, customer_id: str, *, idempotency_key: str | None = None) -> Customer:
        """Soft delete. Returns the customer with ``deleted`` populated."""
        return cast(
            Customer,
            self._http.request(
                "DELETE",
                f"/v1/customers/{encode_id(customer_id)}",
                idempotency_key=idempotency_key,
            ),
        )

    def list(self, params: CustomerListParams | None = None) -> ListObject[Customer]:
        return cast(
            "ListObject[Customer]",
            self._list("/v1/customers", strip_none(params)),
        )
