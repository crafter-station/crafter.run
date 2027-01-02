import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"

import { launchesMailCopy } from "@/lib/launches-mail-copy"

// The route reads its mail config from `env`, so the test supplies one with a secret and a fake API.
mock.module("@/env", () => ({
  env: {
    API_URL: "https://api.example",
    CRON_SECRET: "cron-secret-for-tests",
    MAIL_SUPPRESS: undefined,
    LAUNCHES_CORS_ORIGINS: undefined,
  },
}))

let POST: (typeof import("@/app/api/launches/subscribe/route"))["POST"]
let OPTIONS: (typeof import("@/app/api/launches/subscribe/route"))["OPTIONS"]

type Call = { url: string; body: Record<string, unknown> | undefined }

const realFetch = globalThis.fetch
let calls: Call[] = []

function mockFetch(response: () => Response) {
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    return response()
  }) as typeof fetch
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

const accepted = () => json({ status: "accepted", delivery: "queued" }, 202)

const ENDPOINT = "https://crafter.run/api/launches/subscribe"

function post(origin: string | null, body: unknown = { email: "ada@example.com", locale: "es" }) {
  const headers: Record<string, string> = { "content-type": "application/json" }
  // An empty origin is a real header value we must refuse, not an absent header.
  if (origin !== null) headers.origin = origin
  return POST(new Request(ENDPOINT, { method: "POST", headers, body: JSON.stringify(body) }))
}

function preflight(origin: string | null) {
  const headers: Record<string, string> = { "access-control-request-method": "POST" }
  if (origin !== null) headers.origin = origin
  return OPTIONS(new Request(ENDPOINT, { method: "OPTIONS", headers }))
}

beforeAll(async () => {
  const route = await import("@/app/api/launches/subscribe/route")
  POST = route.POST
  OPTIONS = route.OPTIONS
})

beforeEach(() => {
  calls = []
})

afterEach(() => {
  globalThis.fetch = realFetch
})

describe("POST /api/launches/subscribe", () => {
  test("a call without an Origin header is unchanged", async () => {
    mockFetch(accepted)
    const response = await post(null)

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ status: "accepted", delivery: "queued" })
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe("https://api.example/v1/mail/subscribe")
    expect(response.headers.get("vary")).toBe("Origin")
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(response.headers.get("access-control-allow-origin")).toBeNull()
  })

  test("a partner origin gets the CORS header and the usual result", async () => {
    mockFetch(accepted)
    const response = await post("https://petdex.dev")

    expect(response.status).toBe(202)
    expect(response.headers.get("access-control-allow-origin")).toBe("https://petdex.dev")
    expect(response.headers.get("vary")).toBe("Origin")
    expect(calls[0].body).toMatchObject({
      email: "ada@example.com",
      locale: "es",
      consent: launchesMailCopy.es.form.consent,
    })
  })

  test("same-origin needs no CORS header", async () => {
    mockFetch(accepted)
    const response = await post("https://crafter.run")

    expect(response.status).toBe(202)
    expect(response.headers.get("access-control-allow-origin")).toBeNull()
  })

  test("an unlisted origin is refused before any work", async () => {
    mockFetch(accepted)
    for (const origin of [
      "https://evil.example",
      "null",
      "https://*.vercel.app",
      "http://petdex.dev",
      "https://foo.vercel.app",
    ]) {
      const response = await post(origin)
      expect(response.status, origin).toBe(403)
      expect(await response.json()).toEqual({ status: "forbidden" })
      expect(response.headers.get("access-control-allow-origin")).toBeNull()
      expect(response.headers.get("vary")).toBe("Origin")
    }
    expect(calls).toHaveLength(0)
  })

  test("an empty Origin header is refused without calling upstream", async () => {
    mockFetch(accepted)
    const response = await post("")

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ status: "forbidden" })
    expect(calls).toHaveLength(0)
  })

  test("upstream failures keep their status and the caller's CORS header", async () => {
    mockFetch(() => json({ error: { code: "rate_limited", message: "x" } }, 429))
    const response = await post("https://hack0.dev")

    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ status: "rate_limited" })
    expect(response.headers.get("access-control-allow-origin")).toBe("https://hack0.dev")
  })
})

describe("OPTIONS /api/launches/subscribe", () => {
  test("answers a partner preflight with the POST contract", async () => {
    const response = await preflight("https://hack0.dev")

    expect(response.status).toBe(204)
    expect(await response.text()).toBe("")
    expect(response.headers.get("access-control-allow-origin")).toBe("https://hack0.dev")
    expect(response.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS")
    expect(response.headers.get("access-control-allow-headers")).toBe("Content-Type")
    expect(response.headers.get("access-control-max-age")).toBe("600")
    expect(response.headers.get("vary")).toBe("Origin")
    expect(calls).toHaveLength(0)
  })

  test("a same-origin preflight needs no origin echo", async () => {
    const response = await preflight("https://crafter.run")

    expect(response.status).toBe(204)
    expect(response.headers.get("access-control-allow-origin")).toBeNull()
    expect(response.headers.get("vary")).toBe("Origin")
  })

  test("an unlisted origin is refused", async () => {
    const response = await preflight("https://evil.example")

    expect(response.status).toBe(403)
    expect(response.headers.get("access-control-allow-origin")).toBeNull()
    expect(response.headers.get("access-control-allow-methods")).toBeNull()
  })

  test("an empty or Vercel preview origin is refused", async () => {
    for (const origin of ["", "https://foo.vercel.app"]) {
      const response = await preflight(origin)
      expect(response.status, origin).toBe(403)
      expect(response.headers.get("access-control-allow-methods")).toBeNull()
    }
    expect(calls).toHaveLength(0)
  })
})
