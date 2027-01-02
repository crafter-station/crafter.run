import { apiErrorResponseSchema } from "@crafter/contracts"
import { accessToken } from "./auth"
import { config } from "./config"

async function sendWithRefresh(path: string, init: RequestInit): Promise<Response> {
  let token = await accessToken()
  let response = await request(path, init, token)
  if (response.status === 401 && !process.env.CRAFTER_ACCESS_TOKEN) {
    token = await accessToken(true)
    response = await request(path, init, token)
  }
  return response
}

async function parseErrorMessage(path: string, response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  const parsed = apiErrorResponseSchema.safeParse(body)
  if (response.status === 404 && path.includes("/attachments") && !parsed.success) {
    return "This Crafter API does not support attachments yet."
  }
  return parsed.success ? parsed.data.error.message : `Crafter API returned ${response.status}`
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await sendWithRefresh(path, init)
  if (!response.ok) {
    throw new Error(await parseErrorMessage(path, response))
  }
  const body: unknown = await response.json().catch(() => null)
  return body as T
}

/** Sends a multipart/form-data request without overriding the browser/runtime boundary header. */
export async function apiForm<T>(
  path: string,
  form: FormData,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  const response = await sendWithRefresh(path, {
    method: "POST",
    headers: extraHeaders,
    body: form,
  })
  if (!response.ok) {
    throw new Error(await parseErrorMessage(path, response))
  }
  const body: unknown = await response.json().catch(() => null)
  return body as T
}

/** Returns the raw Response (for binary streaming) with 401 token refresh and structured error checks. */
export async function apiRaw(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await sendWithRefresh(path, init)
  if (!response.ok) {
    throw new Error(await parseErrorMessage(path, response))
  }
  return response
}

export async function publicApi<T>(path: string): Promise<T> {
  const response = await fetch(new URL(path, config.apiUrl), {
    headers: { accept: "application/json" },
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const parsed = apiErrorResponseSchema.safeParse(body)
    throw new Error(
      parsed.success ? parsed.data.error.message : `Crafter API returned ${response.status}`,
    )
  }
  return body as T
}

export function buildApiHeaders(init: RequestInit, token: string): Headers {
  const headers = new Headers(init.headers)
  headers.set("authorization", `Bearer ${token}`)
  if (!headers.has("accept")) headers.set("accept", "application/json")
  if (typeof init.body === "string" && !headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }
  return headers
}

function request(path: string, init: RequestInit, token: string): Promise<Response> {
  const headers = buildApiHeaders(init, token)
  return fetch(new URL(path, config.apiUrl), { ...init, headers })
}
