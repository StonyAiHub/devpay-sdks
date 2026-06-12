"""Webhook endpoints resource (mirrors resources/webhookEndpoints.ts).

Manage where Platico delivers signed events. The endpoint's livemode is derived
from the API key (sk_test_ vs sk_live_). The signing ``secret`` is returned ONLY
on create and roll — store it then.
"""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.webhook_endpoint import (
    WebhookEndpoint,
    WebhookEndpointCreateParams,
    WebhookEndpointListParams,
    WebhookEndpointUpdateParams,
)
from ._base import BaseResource, encode_id, strip_none


class WebhookEndpointsResource(BaseResource):
    def create(
        self,
        params: WebhookEndpointCreateParams,
        *,
        idempotency_key: str | None = None,
    ) -> WebhookEndpoint:
        return cast(
            WebhookEndpoint,
            self._http.request(
                "POST",
                "/v1/webhook_endpoints",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def retrieve(self, webhook_endpoint_id: str) -> WebhookEndpoint:
        return cast(
            WebhookEndpoint,
            self._http.request(
                "GET", f"/v1/webhook_endpoints/{encode_id(webhook_endpoint_id)}"
            ),
        )

    def update(
        self,
        webhook_endpoint_id: str,
        params: WebhookEndpointUpdateParams,
        *,
        idempotency_key: str | None = None,
    ) -> WebhookEndpoint:
        return cast(
            WebhookEndpoint,
            self._http.request(
                "POST",
                f"/v1/webhook_endpoints/{encode_id(webhook_endpoint_id)}",
                body=dict(params),
                idempotency_key=idempotency_key,
            ),
        )

    def delete(
        self, webhook_endpoint_id: str, *, idempotency_key: str | None = None
    ) -> WebhookEndpoint:
        """Soft delete. Returns the endpoint with ``deleted_at`` populated."""
        return cast(
            WebhookEndpoint,
            self._http.request(
                "DELETE",
                f"/v1/webhook_endpoints/{encode_id(webhook_endpoint_id)}",
                idempotency_key=idempotency_key,
            ),
        )

    def roll(
        self, webhook_endpoint_id: str, *, idempotency_key: str | None = None
    ) -> WebhookEndpoint:
        """Rotate the signing secret. The new plaintext ``secret`` is on the
        response — store it, it is never shown again."""
        return cast(
            WebhookEndpoint,
            self._http.request(
                "POST",
                f"/v1/webhook_endpoints/{encode_id(webhook_endpoint_id)}/roll",
                idempotency_key=idempotency_key,
            ),
        )

    def list(
        self, params: WebhookEndpointListParams | None = None
    ) -> ListObject[WebhookEndpoint]:
        return cast(
            "ListObject[WebhookEndpoint]",
            self._list("/v1/webhook_endpoints", strip_none(params)),
        )
