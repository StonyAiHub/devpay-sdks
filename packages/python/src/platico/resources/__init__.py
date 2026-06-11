"""Resource classes. Instances live on the :class:`platico.Platico` client."""

from __future__ import annotations

from .customers import CustomersResource
from .disputes import DisputesResource
from .events import EventsResource
from .payment_intents import PaymentIntentsResource
from .payment_methods import PaymentMethodsResource
from .refunds import RefundsResource
from .webhook_endpoints import WebhookEndpointsResource

__all__ = [
    "CustomersResource",
    "DisputesResource",
    "EventsResource",
    "PaymentIntentsResource",
    "PaymentMethodsResource",
    "RefundsResource",
    "WebhookEndpointsResource",
]
