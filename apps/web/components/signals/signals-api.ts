/** Signals reach the browser only through apps/api, never through the database. */
const apiUrl =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "production" ? "https://api.crafter.run" : "http://localhost:3001")

export class SignalsApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message)
    this.name = "SignalsApiError"
  }
}

/** The session that made the request is over, so its answer must not reach the screen. */
export class SignalsSessionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SignalsSessionError"
  }
}

export async function requestSignals<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(new URL(path, apiUrl), {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...init.headers,
    },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new SignalsApiError(
      body?.error?.message ?? `Signals API returned ${response.status}.`,
      response.status,
      body?.error?.code ?? null,
    )
  }
  return body as T
}

/** Fetches a private binary response (such as an attachment <= 4 MiB) with Bearer auth. */
export async function requestSignalsBlob(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<Blob> {
  const response = await fetch(new URL(path, apiUrl), {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new SignalsApiError(
      body?.error?.message ?? `Signals API returned ${response.status}.`,
      response.status,
      body?.error?.code ?? null,
    )
  }
  return response.blob()
}
