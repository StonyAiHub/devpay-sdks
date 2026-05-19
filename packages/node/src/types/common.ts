// Shared response shapes used across every resource.
//
// Hand-mirrored from the canonical OpenAPI spec
// (shared/openapi.json). Drift between this file and the spec is caught
// by the contract test in the backend repo.

export interface ListResponse<T> {
  readonly object: 'list'
  readonly data: readonly T[]
  readonly has_more: boolean
  readonly url: string
}

// Free-form merchant metadata. Stripe pattern. Round-tripped verbatim.
export type Metadata = Readonly<Record<string, string>>

// Standard cursor-pagination query, reused across every list method.
export interface ListQuery {
  readonly limit?: number
  readonly starting_after?: string
  readonly ending_before?: string
}
