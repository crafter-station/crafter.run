import { afterEach, beforeEach, describe, expect, test } from "bun:test"

import { GET, HEAD, parseDryRun, POST } from "./route"

const realFetch = globalThis.fetch
const secret = "test-cron-secret"

type Call = { url: string; method: string; authorization: string | null; hasSignal: boolean }

let calls: Call[] = []
let upstream: () => Response = () => Response.json({ ok: true, digestsSent: 0 })

function request(url: string, headers: Record<string, string> = {}) {
  return new Request(`https://crafter.run/api/cron/signals-reminders${url}`, { headers })
}

const authorized = { authorization: `Bearer ${secret}` }

beforeEach(() => {
  calls = []
  process.env.CRON_SECRET = secret
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers)
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("authorization"),
      hasSignal: Boolean(init?.signal),
    })
    return upstream()
  }) as typeof fetch
})

afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.CRON_SECRET
})

describe("parseDryRun", () => {
  test("accepts the documented spellings", () => {
    expect(parseDryRun(new URLSearchParams(""))).toBe(false)
    expect(parseDryRun(new URLSearchParams("dryRun="))).toBe(false)
    expect(parseDryRun(new URLSearchParams("dryRun=0"))).toBe(false)
    expect(parseDryRun(new URLSearchParams("dryRun=false"))).toBe(false)
    expect(parseDryRun(new URLSearchParams("dryRun=1"))).toBe(true)
    expect(parseDryRun(new URLSearchParams("dryRun=true"))).toBe(true)
  })

  test("rejects unknown and repeated values", () => {
    expect(parseDryRun(new URLSearchParams("dryRun=yes"))).toBeNull()
    expect(parseDryRun(new URLSearchParams("dryRun=1&dryRun=1"))).toBeNull()
    expect(parseDryRun(new URLSearchParams("dryRun=0&dryRun=false"))).toBeNull()
  })
})

describe("cron dispatch proxy", () => {
  test("answers 503 when the secret is not configured", async () => {
    delete process.env.CRON_SECRET
    const response = await GET(request("", authorized))

    expect(response.status).toBe(503)
    expect(calls).toHaveLength(0)
  })

  test("rejects a missing or wrong bearer without calling the API", async () => {
    const missing = await GET(request(""))
    const wrong = await POST(request("", { authorization: "Bearer nope" }))

    expect(missing.status).toBe(401)
    expect(wrong.status).toBe(401)
    expect(calls).toHaveLength(0)
  })

  test("rejects an unknown or repeated dryRun before dispatching", async () => {
    const unknown = await GET(request("?dryRun=yes", authorized))
    const repeated = await POST(request("?dryRun=1&dryRun=1", authorized))

    expect(unknown.status).toBe(400)
    expect(repeated.status).toBe(400)
    expect(calls).toHaveLength(0)
  })

  test("forwards launch sync before dispatch with the secret and timeouts", async () => {
    const response = await GET(request("", authorized))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      digestsSent: 0,
      launchesSync: { ok: true, digestsSent: 0 },
    })
    expect(calls).toHaveLength(2)
    expect(new URL(calls[0]!.url).pathname).toBe("/v1/signals/launches/cron/sync")
    expect(new URL(calls[1]!.url).pathname).toBe("/v1/signals/cron/dispatch")
    for (const call of calls) {
      expect(new URL(call.url).search).toBe("")
      expect(call.method).toBe("POST")
      expect(call.authorization).toBe(`Bearer ${secret}`)
      expect(call.hasSignal).toBe(true)
    }
  })

  test("continues dispatching reminders when launch sync fails", async () => {
    let attempt = 0
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        authorization: headers.get("authorization"),
        hasSignal: Boolean(init?.signal),
      })
      attempt += 1
      if (attempt === 1) throw new Error("luma timeout")
      return Response.json({ ok: true, digestsSent: 2 })
    }) as typeof fetch

    const response = await GET(request("", authorized))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      digestsSent: 2,
      launchesSync: { ok: false, error: "luma timeout" },
    })
    expect(calls).toHaveLength(2)
  })

  test("passes dryRun through to both calls and keeps the dispatch status", async () => {
    upstream = () => Response.json({ ok: true, dryRun: true }, { status: 202 })

    const response = await GET(request("?dryRun=true", authorized))

    expect(response.status).toBe(202)
    expect(new URL(calls[0]!.url).search).toBe("?dryRun=1")
    expect(new URL(calls[1]!.url).search).toBe("?dryRun=1")
  })

  test("reports an unreachable API as a bad gateway", async () => {
    globalThis.fetch = (async () => {
      throw new Error("connect ECONNREFUSED")
    }) as unknown as typeof fetch

    const response = await GET(request("", authorized))

    expect(response.status).toBe(502)
    expect((await response.json()).error).toContain("ECONNREFUSED")
  })

  test("never executes the dispatcher on HEAD", () => {
    const response = HEAD()

    expect(response.status).toBe(405)
    expect(calls).toHaveLength(0)
  })
})
