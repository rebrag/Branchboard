import { appConfig } from '@/config'

import type { ProblemDetails } from './types'

/**
 * The single place in the app that talks HTTP. Everything else goes through the typed
 * modules in this folder (customersApi, tasksApi, …), which are built on these helpers.
 */

export class ApiError extends Error {
  /** HTTP status, or 0 when the request never got a response (offline, CORS, API asleep). */
  readonly status: number
  readonly problem: ProblemDetails | null

  constructor(message: string, status: number, problem: ProblemDetails | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }

  get isNetworkError(): boolean {
    return this.status === 0
  }

  get isNotFound(): boolean {
    return this.status === 404
  }

  /** Field-level messages from a 400 ValidationProblemDetails, keyed by JSON field path. */
  get fieldErrors(): Record<string, string[]> {
    return this.problem?.errors ?? {}
  }

  get isValidationError(): boolean {
    return this.status === 400 && Object.keys(this.fieldErrors).length > 0
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

type QueryValue = string | number | boolean | null | undefined

export interface RequestOptions {
  query?: Record<string, QueryValue>
  signal?: AbortSignal
}

type HttpMethod = 'GET' | 'POST' | 'PATCH'

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  }
  const queryString = params.toString()
  return `${appConfig.apiBaseUrl}${path}${queryString ? `?${queryString}` : ''}`
}

function defaultMessage(status: number): string {
  if (status === 404) return 'That record could not be found.'
  if (status === 429) return 'Too many requests. Wait a minute and try again.'
  if (status >= 500) return 'The server ran into a problem. Please try again.'
  return 'The request could not be completed.'
}

async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetails | null = null
  if ((response.headers.get('content-type') ?? '').includes('json')) {
    try {
      problem = (await response.json()) as ProblemDetails
    } catch {
      problem = null
    }
  }
  const message = problem?.detail ?? problem?.title ?? defaultMessage(response.status)
  return new ApiError(message, response.status, problem)
}

async function request<T>(
  method: HttpMethod,
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const hasBody = body !== undefined

  let response: Response
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      signal: options.signal,
      headers: {
        Accept: 'application/json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new ApiError(
      'Can’t reach the Branch Desk API. If it has been idle it may be waking up. Try again in a few seconds.',
      0,
    )
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  if (!(response.headers.get('content-type') ?? '').includes('json')) {
    // Usually a misconfigured base URL: the request hit the static site instead of the API.
    throw new ApiError(
      'The API returned an unexpected response. Check that VITE_API_BASE_URL points at the Branch Desk API.',
      response.status,
    )
  }

  return (await response.json()) as T
}

export const http = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, body, options),
}
