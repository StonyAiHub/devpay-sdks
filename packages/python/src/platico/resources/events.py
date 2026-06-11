"""Events resource — read-only (mirrors resources/events.ts).

Events are created by the system (and drive outgoing webhooks), never directly
by the merchant. Scoped to the API key's mode — an sk_test_ key only ever sees
test events.
"""

from __future__ import annotations

from typing import cast

from ..pagination import ListObject
from ..types.event import Event, EventListParams
from ._base import BaseResource, encode_id, strip_none


class EventsResource(BaseResource):
    def retrieve(self, event_id: str) -> Event:
        return cast(
            Event, self._http.request("GET", f"/v1/events/{encode_id(event_id)}")
        )

    def list(self, params: EventListParams | None = None) -> ListObject[Event]:
        return cast("ListObject[Event]", self._list("/v1/events", strip_none(params)))
