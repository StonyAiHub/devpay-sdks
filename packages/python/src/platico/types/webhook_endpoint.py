"""WebhookEndpoint response + param shapes (mirrors types/webhookEndpoint.ts)."""

from __future__ import annotations

from typing import Literal, TypedDict

WebhookEndpointStatus = Literal["enabled", "disabled"]


class WebhookEndpoint(TypedDict, total=False):
    id: str
    object: str
    url: str
    livemode: bool
    status: WebhookEndpointStatus
    enabled_events: list[str]
    description: str | None
    masked: str
    last4: str
    created: int
    updated: int
    deleted_at: int | None
    # Plaintext signing secret — present ONLY on create + roll responses.
    secret: str
    # Present only on roll responses.
    rotated_from: str


class _WebhookEndpointCreateRequired(TypedDict):
    url: str
    enabled_events: list[str]


class WebhookEndpointCreateParams(_WebhookEndpointCreateRequired, total=False):
    description: str


class WebhookEndpointUpdateParams(TypedDict, total=False):
    url: str
    enabled_events: list[str]
    status: WebhookEndpointStatus
    description: str | None


class WebhookEndpointListParams(TypedDict, total=False):
    limit: int
    starting_after: str
    ending_before: str
    status: WebhookEndpointStatus


class WebhookEndpointList(TypedDict):
    object: str
    data: list[WebhookEndpoint]
    has_more: bool
    url: str
