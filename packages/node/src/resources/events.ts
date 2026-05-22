// Events resource.
//
// operationIds: events.retrieve / list
//
// Read-only. Events are created by the system (and drive outgoing webhooks),
// never directly by the merchant. Scoped to the API key's mode — an sk_test_
// key only ever sees test events.

import type { HttpClient } from '../HttpClient'
import { makeApiListPromise, stripNullish, type ApiListPromise } from '../pagination'
import type { ListResponse } from '../types/common'
import type { Event, EventListParams } from '../types/event'

export class EventsResource {
  constructor(private readonly http: HttpClient) {}

  retrieve(id: string): Promise<Event> {
    return this.http.request<Event>({
      method: 'GET',
      path: `/v1/events/${encodeURIComponent(id)}`,
    })
  }

  list(params: EventListParams = {}): ApiListPromise<Event> {
    const filters = stripNullish(params)
    return makeApiListPromise<Event>(({ starting_after }) =>
      this.http.request<ListResponse<Event>>({
        method: 'GET',
        path: '/v1/events',
        query: {
          ...filters,
          ...(starting_after !== undefined ? { starting_after } : {}),
        },
      }),
    )
  }
}
