import { delay, http, HttpResponse, type JsonBodyType } from 'msw'

import { MockDatabase, MockProblem } from './db'

/**
 * Request handlers for the in-browser mock API. One handler per real endpoint, same routes,
 * same status codes, same ProblemDetails error shape.
 */

const db = new MockDatabase()

/** A little latency so loading states are visible, as they would be against a real server. */
const LATENCY_MS = 250

// A leading wildcard matches the API on any origin, so the handlers work whatever the base URL.
const api = (path: string) => `*/api${path}`

function problem(error: MockProblem): Response {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: error.title,
      status: error.status,
      ...(error.detail ? { detail: error.detail } : {}),
      ...(error.errors ? { errors: error.errors } : {}),
    },
    { status: error.status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

/** Runs a handler body, adding latency and converting MockProblem into an error response. */
async function respond(
  action: () => JsonBodyType | Promise<JsonBodyType>,
  status = 200,
): Promise<Response> {
  await delay(LATENCY_MS)
  try {
    return HttpResponse.json(await action(), { status })
  } catch (error) {
    if (error instanceof MockProblem) return problem(error)
    throw error
  }
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json()
    if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
      return body as Record<string, unknown>
    }
  } catch {
    // Fall through to the malformed-request problem below.
  }
  throw new MockProblem(
    400,
    'The request could not be read',
    'Check that the request body is well-formed JSON and that every value has the expected type.',
  )
}

function idParam(value: string | readonly string[] | undefined): number {
  return Number(Array.isArray(value) ? value[0] : value)
}

export const handlers = [
  http.get(api('/customers'), ({ request }) => {
    const url = new URL(request.url)
    return respond(() =>
      db.searchCustomers(
        url.searchParams.get('search') ?? '',
        Number(url.searchParams.get('page') ?? 1),
        Number(url.searchParams.get('pageSize') ?? 10),
      ),
    )
  }),

  http.get(api('/customers/:id'), ({ params }) =>
    respond(() => db.getCustomer(idParam(params.id))),
  ),

  http.post(api('/customers/:id/interactions'), ({ params, request }) =>
    respond(async () => db.logInteraction(idParam(params.id), await readBody(request)), 201),
  ),

  http.post(api('/customers/:id/tasks'), ({ params, request }) =>
    respond(async () => db.addTask(idParam(params.id), await readBody(request)), 201),
  ),

  http.post(api('/customers/:id/accounts'), ({ params, request }) =>
    respond(async () => db.openAccount(idParam(params.id), await readBody(request)), 201),
  ),

  http.patch(api('/tasks/:id'), ({ params, request }) =>
    respond(async () => db.updateTask(idParam(params.id), await readBody(request))),
  ),

  http.get(api('/dashboard'), () => respond(() => db.getDashboard())),

  http.post(api('/demo/reset'), () => respond(() => db.reset())),
]
