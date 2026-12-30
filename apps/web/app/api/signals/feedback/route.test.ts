import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"

import { redactFeedbackText } from "@/lib/signals-feedback"

let userId: string | null = "user_1"

mock.module("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId }),
}))

type Call = {
  url: string
  method: string
  body: Record<string, unknown> | undefined
  signal: AbortSignal | null | undefined
}

const realFetch = globalThis.fetch
const realRsiUrl = process.env.CRAFTER_RSI_URL
let calls: Call[] = []

function mockFetch(response: () => Response) {
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      signal: init?.signal,
    })
    return response()
  }) as typeof fetch
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })

const accepted = () =>
  json({ ok: true, kind: "feedback", id: "fb_abc123", status: "received" }, 201)

let POST: (typeof import("./route"))["POST"]

let caseCounter = 0

beforeAll(async () => {
  POST = (await import("./route")).POST
})

beforeEach(() => {
  calls = []
  userId = `user_${++caseCounter}`
  delete process.env.CRAFTER_RSI_URL
})

afterEach(() => {
  globalThis.fetch = realFetch
  userId = "user_1"
  if (realRsiUrl === undefined) delete process.env.CRAFTER_RSI_URL
  else process.env.CRAFTER_RSI_URL = realRsiUrl
})

function post(body: unknown) {
  return POST(
    new Request("https://crafter.run/api/signals/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  )
}

describe("POST /api/signals/feedback", () => {
  test("rejects a request without a signed-in member", async () => {
    userId = null
    mockFetch(accepted)

    const response = await post({ note: "El guardado no responde en movil." })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: "signed_out" })
    expect(calls).toHaveLength(0)
  })

  test("rejects a note shorter than five characters", async () => {
    mockFetch(accepted)

    const response = await post({ kind: "feedback", note: "  hola " })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: "invalid" })
    expect(calls).toHaveLength(0)
  })

  test("trims the note before the length check", async () => {
    mockFetch(accepted)

    const response = await post({ note: "     ab    " })

    expect(response.status).toBe(400)
    expect(calls).toHaveLength(0)
  })

  test("redaction replaces a note made only of personal data", () => {
    expect(redactFeedbackText("a@b.co")).toBe("[email]")
    expect(redactFeedbackText("/Users/railly/x.ts")).toBe("[path]")
  })

  test("redacts emails, phones, tokens and local paths before forwarding", async () => {
    mockFetch(accepted)

    const response = await post({
      note: "Escribe a railly@crafter.run o llama al +51 999 888 777. Bearer abcdef123456 y sk_live_abcdefghijklmnop rompen el envio desde /Users/railly/Programming/crafter.run-rsi/apps/web/next-env.d.ts.",
    })

    expect(response.status).toBe(200)
    const note = calls[0].body?.note as string
    expect(note).toContain("[email]")
    expect(note).toContain("[phone]")
    expect(note).toContain("Bearer [token]")
    expect(note).toContain("[key]")
    expect(note).toContain("[path]")
    expect(note).not.toContain("railly@crafter.run")
    expect(note).not.toContain("999 888 777")
    expect(note).not.toContain("abcdef123456")
    expect(note).not.toContain("sk_live_abcdefghijklmnop")
    expect(note).not.toContain("/Users/railly")
  })

  test("forwards the report to RSI and returns the receipt", async () => {
    mockFetch(accepted)

    const response = await post({ type: "bug", note: "El boton de guardar no responde en movil." })
    const body = (await response.json()) as { ok: boolean; id: string; status: string }

    expect(response.status).toBe(200)
    expect(body).toEqual({ ok: true, id: "fb_abc123", status: "received" })

    expect(calls).toHaveLength(1)
    const [call] = calls
    expect(call.url).toBe("https://rsi.crafter.run/api/public/cli-report")
    expect(call.method).toBe("POST")
    expect(call.signal).toBeInstanceOf(AbortSignal)
    expect(call.body).toEqual({
      kind: "feedback",
      schema: "crafter.feedback/v1",
      app: "crafter-cli",
      type: "bug",
      impact: "minor",
      tool: "web.signals",
      note: "El boton de guardar no responde en movil.",
    })
  })

  test("uses the section in the tool name when one is sent", async () => {
    mockFetch(accepted)

    await post({ type: "feature", section: "meetings", note: "Falta un filtro por fecha." })

    expect(calls[0].body?.tool).toBe("web.meetings")
  })

  test("honours CRAFTER_RSI_URL", async () => {
    process.env.CRAFTER_RSI_URL = " https://rsi.example.test/api/public/cli-report "
    mockFetch(accepted)

    await post({ note: "Reporte de prueba del equipo." })

    expect(calls[0].url).toBe("https://rsi.example.test/api/public/cli-report")
  })

  test("answers 502 when RSI refuses the report", async () => {
    mockFetch(() => json({ ok: false, error: { code: "unknown_cli_app" } }, 403))

    const response = await post({ note: "Reporte de prueba del equipo." })

    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: "upstream_failed" })
  })

  test("answers 502 when RSI is unreachable", async () => {
    globalThis.fetch = (async () => {
      throw new Error("offline")
    }) as unknown as typeof fetch

    const response = await post({ note: "Reporte de prueba del equipo." })

    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: "unreachable" })
  })

  test("answers 429 when RSI is rate limiting", async () => {
    mockFetch(
      () =>
        new Response(JSON.stringify({ ok: false, error: { code: "rate_limited" } }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "60" },
        }),
    )

    const response = await post({ note: "Reporte de prueba del equipo." })

    expect(response.status).toBe(429)
    expect(response.headers.get("retry-after")).toBe("60")
    expect(await response.json()).toEqual({ error: "rate_limited" })
  })

  test("rejects an oversized request body with 413 without calling upstream", async () => {
    mockFetch(accepted)

    const response = await post({ note: "a".repeat(9000) })

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: "payload_too_large" })
    expect(calls).toHaveLength(0)
  })
})
