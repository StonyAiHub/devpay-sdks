"""Main client. The public surface.

    from platico import Platico
    platico = Platico(os.environ["PLATICO_API_KEY"])
    pi = platico.payment_intents.create(amount=999, currency="rsd")
"""

from __future__ import annotations

import os
import sys

from ._http import HttpClient
from ._version import __version__
from .resources.customers import CustomersResource
from .resources.disputes import DisputesResource
from .resources.events import EventsResource
from .resources.payment_intents import PaymentIntentsResource
from .resources.payment_methods import PaymentMethodsResource
from .resources.refunds import RefundsResource
from .resources.webhook_endpoints import WebhookEndpointsResource
from .webhooks import construct_event

DEFAULT_API_BASE = "https://api.platico.rs"
DEFAULT_TIMEOUT = 30.0
DEFAULT_MAX_RETRIES = 3


class _Webhooks:
    """Namespace so usage mirrors the Node SDK: ``platico.webhooks.construct_event``."""

    construct_event = staticmethod(construct_event)


class Platico:
    """Synchronous Platico API client."""

    def __init__(
        self,
        api_key: str,
        *,
        api_base: str | None = None,
        timeout: float | None = None,
        max_network_retries: int | None = None,
        telemetry: bool | None = None,
    ) -> None:
        telemetry_on = (
            telemetry
            if telemetry is not None
            else os.environ.get("PLATICO_CLIENT_TELEMETRY") == "true"
        )
        base = api_base or os.environ.get("PLATICO_API_BASE") or DEFAULT_API_BASE
        timeout_s = DEFAULT_TIMEOUT if timeout is None else timeout
        retries = DEFAULT_MAX_RETRIES if max_network_retries is None else max_network_retries

        py = f"{sys.version_info.major}.{sys.version_info.minor}"
        user_agent = f"platico-python/{__version__} python/{py}" + (
            " (telemetry=on)" if telemetry_on else ""
        )

        http = HttpClient(
            api_key=api_key,
            api_base=base,
            timeout=timeout_s,
            max_network_retries=retries,
            user_agent=user_agent,
        )

        self.payment_intents = PaymentIntentsResource(http)
        self.customers = CustomersResource(http)
        self.payment_methods = PaymentMethodsResource(http)
        self.refunds = RefundsResource(http)
        self.disputes = DisputesResource(http)
        self.events = EventsResource(http)
        self.webhook_endpoints = WebhookEndpointsResource(http)
        self.webhooks = _Webhooks()
