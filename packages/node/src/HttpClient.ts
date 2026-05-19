// Thin HTTP layer for the Platico SDK.
//
// Zero runtime dependencies: native global `fetch` (Node 18+), stdlib
// `AbortController` for timeouts, stdlib `crypto.randomUUID` for idempotency
// keys. NO axios / node-fetch / cross-fetch.
//
// Security guardrails enforced here:
//   - HTTPS-only `apiBase` (with localhost exception)
//   - Authorization header NEVER attached to thrown error objects
//   - Retries only on 5xx / 429 / network failure — NEVER on 4xx-non-429
//   - Auto-generated Idempotency-Key on mutating ops; SAME key on retries
//   - Request body never echoed in error message

import {
  ApiConnectionError,
  ApiError,
  AuthenticationError,
  CardError,
  IdempotencyError,
  RateLimitError,
  SdkConfigurationError,
} from './errors'

export interface HttpClientOptions {
  readonly apiKey: string
  readonly apiBase: string
  readonly timeoutMs: number
  readonly maxNetworkRetries: number
  readonly userAgent: string
}

export interface RequestOpts {
  readonly method: 'GET' | 'POST' | 'DELETE' | 'PATCH' | 'PUT'
  readonly path: string
  readonly body?: Record<string, unknown> | undefined
  readonly query?: Record<string, string | number | boolean | undefined> | undefined
  // Optional override of the auto-generated idempotency key.
  readonly idempotencyKey?: string | undefined
}

const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504])
const BACKOFF_MS = [100, 500, 2000, 5000]
const MUTATING_METHODS = new Set(['POST', 'DELETE', 'PATCH', 'PUT'])

// Validate apiBase up front — refuses non-HTTPS unless the host is loopback.
// Misconfigured plain-HTTP would send the API key in cleartext over the wire.
export function validateApiBase(apiBase: string): URL {
  let url: URL
  try {
    url = new URL(apiBase)
  } catch {
    throw new SdkConfigurationError(
      `apiBase must be a valid URL. Got: ${apiBase}`,
    )
  }
  if (url.protocol === 'https:') return url
  if (url.protocol === 'http:' && LOCALHOST_HOSTS.has(url.hostname)) return url
  throw new SdkConfigurationError(
    `apiBase must use https://, or http:// with a loopback host. Got: ${url.protocol}//${url.hostname}`,
  )
}

// crypto.randomUUID is in the global namespace on Node 19+. On Node 18 it's
// only on `crypto` import. Use the import unconditionally to be safe.
async function generateIdempotencyKey(): Promise<string> {
  const { randomUUID } = await import('node:crypto')
  return `idem_${Date.now()}_${randomUUID()}`
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Parse `Retry-After` header per RFC 7231 — value can be either seconds
// (integer) or an HTTP date. Returns ms; null if unparseable.
function parseRetryAfter(value: string | null): number | null {
  if (!value) return null
  const seconds = Number(value)
  if (!Number.isNaN(seconds) && seconds >= 0) return seconds * 1000
  const date = Date.parse(value)
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now())
  return null
}

// Map a server error envelope to the right ApiError subclass. The error
// envelope shape mirrors `src/api/v1/*` in the backend:
// { error: { type, code, decline_code?, message, param? } }
function buildApiError(
  status: number,
  body: { error?: Record<string, unknown> } | null,
  requestId: string | undefined,
  retryAfterMs: number | null,
): ApiError {
  const envelope = body?.error ?? {}
  const type = typeof envelope.type === 'string' ? envelope.type : undefined
  const code = typeof envelope.code === 'string' ? envelope.code : undefined
  const declineCode = typeof envelope.decline_code === 'string' ? envelope.decline_code : undefined
  const param = typeof envelope.param === 'string' ? envelope.param : undefined
  const message = typeof envelope.message === 'string' ? envelope.message : `Request failed with status ${status}.`

  const info = { type, code, declineCode, param, statusCode: status, requestId }

  if (status === 401) return new AuthenticationError(message, info)
  if (status === 409 && type === 'idempotency_error') return new IdempotencyError(message, info)
  if (status === 429) {
    return new RateLimitError(message, {
      ...info,
      retryAfter: retryAfterMs !== null ? Math.ceil(retryAfterMs / 1000) : undefined,
    })
  }
  if (type === 'card_error') return new CardError(message, info)
  return new ApiError(message, info)
}

export class HttpClient {
  private readonly opts: HttpClientOptions
  private readonly apiBaseUrl: URL

  constructor(opts: HttpClientOptions) {
    if (!opts.apiKey || typeof opts.apiKey !== 'string') {
      throw new SdkConfigurationError('apiKey is required and must be a string.')
    }
    this.opts = opts
    this.apiBaseUrl = validateApiBase(opts.apiBase)
  }

  async request<T>(req: RequestOpts): Promise<T> {
    // For mutating methods, generate (or accept) a stable Idempotency-Key.
    // Same key sent on every retry attempt below — that's what makes
    // retries safe on POST/DELETE/PATCH/PUT.
    let idempotencyKey: string | undefined
    if (MUTATING_METHODS.has(req.method)) {
      idempotencyKey = req.idempotencyKey ?? (await generateIdempotencyKey())
    }

    const url = new URL(req.path, this.apiBaseUrl)
    if (req.query) {
      for (const [k, v] of Object.entries(req.query)) {
        if (v !== undefined) url.searchParams.set(k, String(v))
      }
    }

    let lastError: unknown
    const maxAttempts = this.opts.maxNetworkRetries + 1
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await this.attempt<T>(url, req, idempotencyKey)
      } catch (err) {
        lastError = err

        // RETRY POLICY:
        //   - ApiConnectionError (network) → retry
        //   - RateLimitError (429) → retry, honor Retry-After
        //   - ApiError with statusCode 5xx → retry
        //   - Any other ApiError (4xx-non-429) → DO NOT retry
        //   - Anything else → DO NOT retry
        const shouldRetry =
          attempt < maxAttempts &&
          (err instanceof ApiConnectionError ||
            err instanceof RateLimitError ||
            (err instanceof ApiError &&
              err.statusCode !== undefined &&
              RETRYABLE_STATUSES.has(err.statusCode)))
        if (!shouldRetry) throw err

        // Honor Retry-After if RateLimitError carries one; otherwise
        // exponential-ish backoff from our table.
        const fallbackBackoff = BACKOFF_MS[attempt - 1] ?? BACKOFF_MS[BACKOFF_MS.length - 1] ?? 5000
        const waitMs =
          err instanceof RateLimitError && err.retryAfter
            ? err.retryAfter * 1000
            : fallbackBackoff
        await sleep(waitMs)
      }
    }
    // Should be unreachable — the loop either returns or throws — but the
    // type checker can't see that.
    throw lastError as Error
  }

  private async attempt<T>(
    url: URL,
    req: RequestOpts,
    idempotencyKey: string | undefined,
  ): Promise<T> {
    const headers = new Headers({
      Authorization: `Bearer ${this.opts.apiKey}`,
      Accept: 'application/json',
      'User-Agent': this.opts.userAgent,
    })
    if (req.body !== undefined) headers.set('Content-Type', 'application/json')
    if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.opts.timeoutMs)

    let response: Response
    try {
      response = await fetch(url, {
        method: req.method,
        headers,
        body: req.body === undefined ? undefined : JSON.stringify(req.body),
        signal: controller.signal,
      })
    } catch (err) {
      // Network failure / timeout / DNS / TLS — anything before HTTP
      // response. Wrap in a typed error but DO NOT attach the request body
      // or headers — those carry the API key and merchant payload.
      const cause = err instanceof Error ? err : new Error(String(err))
      throw new ApiConnectionError(
        cause.name === 'AbortError'
          ? `Request timed out after ${this.opts.timeoutMs}ms.`
          : `Network error: ${cause.message}`,
        cause,
      )
    } finally {
      clearTimeout(timeoutId)
    }

    const requestId = response.headers.get('request-id') ?? response.headers.get('x-request-id') ?? undefined
    const retryAfterMs = parseRetryAfter(response.headers.get('retry-after'))

    if (response.status === 204 || response.headers.get('content-length') === '0') {
      if (!response.ok) {
        throw buildApiError(response.status, null, requestId, retryAfterMs)
      }
      return undefined as unknown as T
    }

    // Read once. On non-2xx, parse as an error envelope; on 2xx, parse as T.
    let parsed: unknown
    try {
      parsed = await response.json()
    } catch {
      if (!response.ok) {
        throw buildApiError(response.status, null, requestId, retryAfterMs)
      }
      throw new ApiError(`Server returned an unparseable response (status ${response.status}).`, {
        statusCode: response.status,
        requestId,
      })
    }

    if (!response.ok) {
      throw buildApiError(
        response.status,
        parsed as { error?: Record<string, unknown> } | null,
        requestId,
        retryAfterMs,
      )
    }
    return parsed as T
  }
}
