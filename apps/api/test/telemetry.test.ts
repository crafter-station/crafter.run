import { describe, expect, test } from "bun:test"

import {
  buildApiIncidentRecord,
  normalizeApiRoute,
  redactTelemetryText,
  reportApiIncident,
} from "../src/telemetry"

const uuid = "6f1c2f7e-8a4b-4f3d-9c1e-2b5a7d8e9f01"

describe("normalizeApiRoute", () => {
  test("static routes keep their path", () => {
    expect(normalizeApiRoute("get", "/v1/ships")).toBe("GET /v1/ships")
    expect(normalizeApiRoute("POST", "/v1/signals/cron/dispatch")).toBe(
      "POST /v1/signals/cron/dispatch",
    )
  })

  test("signal ids collapse to :id", () => {
    expect(normalizeApiRoute("get", "/v1/signals/sig_9f3kd2ab7c1")).toBe("GET /v1/signals/:id")
    expect(normalizeApiRoute("POST", "/v1/signals/sig_9f3kd2ab7c1/respond")).toBe(
      "POST /v1/signals/:id/respond",
    )
    expect(normalizeApiRoute("POST", "/v1/signals/sig_9f3kd2ab7c1/seen")).toBe(
      "POST /v1/signals/:id/seen",
    )
  })

  test("uuid segments collapse to :id", () => {
    expect(normalizeApiRoute("get", `/v1/signals/${uuid}`)).toBe("GET /v1/signals/:id")
    expect(normalizeApiRoute("POST", `/v1/signals/${uuid}/respond`)).toBe(
      "POST /v1/signals/:id/respond",
    )
  })

  test("meeting slugs collapse to :slug", () => {
    expect(normalizeApiRoute("get", "/v1/signals/meetings/hack0-lima-feb")).toBe(
      "GET /v1/signals/meetings/:slug",
    )
  })

  test("signal inventory keeps the verify suffix", () => {
    expect(normalizeApiRoute("get", "/v1/signals/inventory/autumn-banner")).toBe(
      "GET /v1/signals/inventory/:slug",
    )
    expect(normalizeApiRoute("POST", "/v1/signals/inventory/autumn-banner/verify")).toBe(
      "POST /v1/signals/inventory/:slug/verify",
    )
    expect(normalizeApiRoute("get", "/v1/signals/inventory")).toBe("GET /v1/signals/inventory")
  })

  test("ship routes keep vote and update suffixes", () => {
    expect(normalizeApiRoute("get", "/v1/ships/crafter-cli")).toBe("GET /v1/ships/:slug")
    expect(normalizeApiRoute("POST", "/v1/ships/crafter-cli/vote")).toBe(
      "POST /v1/ships/:slug/vote",
    )
    expect(normalizeApiRoute("POST", "/v1/ships/crafter-cli/updates")).toBe(
      "POST /v1/ships/:slug/updates",
    )
  })

  test("ship drafts keep the publish suffix", () => {
    expect(normalizeApiRoute("patch", `/v1/ship-drafts/${uuid}`)).toBe("PATCH /v1/ship-drafts/:id")
    expect(normalizeApiRoute("POST", `/v1/ship-drafts/${uuid}/publish`)).toBe(
      "POST /v1/ship-drafts/:id/publish",
    )
    expect(normalizeApiRoute("get", "/v1/ship-drafts")).toBe("GET /v1/ship-drafts")
  })

  test("member and handle routes collapse the handle", () => {
    expect(normalizeApiRoute("get", "/v1/members/railly")).toBe("GET /v1/members/:handle")
    expect(normalizeApiRoute("get", "/v1/members/railly/ships")).toBe(
      "GET /v1/members/:handle/ships",
    )
    expect(normalizeApiRoute("get", "/v1/handles/railly")).toBe("GET /v1/handles/:handle")
    expect(normalizeApiRoute("get", "/v1/members")).toBe("GET /v1/members")
  })

  test("a trailing slash does not split the fingerprint", () => {
    expect(normalizeApiRoute("get", "/v1/ships/crafter-cli/")).toBe("GET /v1/ships/:slug")
  })
})

describe("redactTelemetryText", () => {
  test("emails go away", () => {
    expect(redactTelemetryText("owner railly@crafter.run failed")).toBe("owner [email] failed")
  })

  test("phones go away in E.164 and Peruvian shapes", () => {
    expect(redactTelemetryText("call +51 987 654 321 now")).toBe("call [phone] now")
    expect(redactTelemetryText("call 987654321 now")).toBe("call [phone] now")
    expect(redactTelemetryText("call (01) 456-7890 now")).toBe("call [phone] now")
  })

  test("tokens, bearer headers and api keys go away", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJtZW1iZXIifQ.c2lnbmF0dXJlLXZhbHVlLTEyMw"
    expect(redactTelemetryText(`token ${jwt}`)).toBe("token [jwt]")
    expect(redactTelemetryText("authorization: Bearer abc123def456ghi789")).toBe(
      "authorization: Bearer [redacted]",
    )
    expect(redactTelemetryText("key sk_live_9f8e7d6c5b4a")).toBe("key [key]")
    expect(redactTelemetryText("key ghp_9f8e7d6c5b4a3f2e1d0c")).toBe("key [key]")
    expect(redactTelemetryText("key re_9f8e7d6c5b4a3f2e")).toBe("key [key]")
  })

  test("local paths and SQL parameter dumps go away", () => {
    expect(redactTelemetryText("open /Users/raillyhugo/Programming/crafter/x.ts")).toBe(
      "open [path]",
    )
    expect(redactTelemetryText("params: ['jan@crafter.run','+51987654321']")).toBe(
      "params: [redacted]",
    )
    expect(redactTelemetryText("$1 = 'jane@crafter.run'")).toBe("$1 = '[redacted]'")
  })

  test("the result is capped and whitespace collapsed", () => {
    const long = redactTelemetryText(`a${"b".repeat(400)}\n\tc`)
    expect(long.length).toBe(300)
  })
})

describe("buildApiIncidentRecord", () => {
  const record = buildApiIncidentRecord(
    {
      method: "post",
      pathname: "/v1/ships/crafter-cli/vote",
      status: 503,
      code: "service_unavailable",
      requestId: "req-123",
      errorName: "DrizzleQueryError",
      errorMessage: "The Crafter repository is unavailable.",
    },
    {
      env: { VERCEL_GIT_COMMIT_SHA: "abc1234", VERCEL_ENV: "production" },
      now: () => new Date("2026-12-30T10:00:00.000Z"),
    },
  )

  test("matches the canonical log record RSI ingests", () => {
    expect(record).toEqual({
      timestamp: "2026-12-30T10:00:00.000Z",
      level: "error",
      app: "crafter-api",
      repo: "crafter-station/crafter.run",
      release: "abc1234",
      environment: "production",
      platform: "vercel-node",
      route: "POST /v1/ships/:slug/vote",
      method: "POST",
      event: "api.error",
      status: 503,
      requestId: "req-123",
      traceId: "req-123",
      msg: "POST /v1/ships/:slug/vote failed with 503 (service_unavailable)",
      error: {
        name: "DrizzleQueryError",
        code: "service_unavailable",
        message: "The Crafter repository is unavailable.",
      },
      attributes: { status: 503, code: "service_unavailable", requestId: "req-123" },
    })
  })

  test("falls back to local release and production environment", () => {
    const bare = buildApiIncidentRecord(
      { method: "get", pathname: "/v1/me", status: 500 },
      { env: {} },
    )
    expect(bare.release).toBe("local")
    expect(bare.environment).toBe("production")
    expect(bare.error.name).toBe("Error")
    expect(bare.error.message).toBe("GET /v1/me failed with 500")
    expect(bare.requestId).toBeUndefined()
  })

  test("redacts a leaky message before it leaves the process", () => {
    const leaky = buildApiIncidentRecord(
      {
        method: "post",
        pathname: "/v1/signals",
        status: 500,
        errorMessage: "insert into signals values ('jane@crafter.run', '+51987654321')",
      },
      { env: {} },
    )
    expect(leaky.error.message).not.toContain("jane@crafter.run")
    expect(leaky.error.message).not.toContain("987654321")
  })
})

describe("reportApiIncident", () => {
  const input = {
    method: "get",
    pathname: "/v1/ships/crafter-cli",
    status: 500,
    code: "internal_error",
    requestId: "req-1",
    errorName: "Error",
    errorMessage: "An unexpected error occurred.",
  }

  test("skips silently when the ingest url or token is missing", async () => {
    let calls = 0
    const send = (async () => {
      calls += 1
      return new Response(null, { status: 202 })
    }) as unknown as typeof fetch

    expect(await reportApiIncident(input, { env: {}, fetch: send })).toBe(false)
    expect(
      await reportApiIncident(input, {
        env: { CRAFTER_TELEMETRY_INGEST_URL: "https://rsi.crafter.run/api/ingest/event" },
        fetch: send,
      }),
    ).toBe(false)
    expect(calls).toBe(0)
  })

  test("skips when telemetry is disabled", async () => {
    let calls = 0
    const send = (async () => {
      calls += 1
      return new Response(null, { status: 202 })
    }) as unknown as typeof fetch

    const sent = await reportApiIncident(input, {
      env: {
        CRAFTER_TELEMETRY: "0",
        CRAFTER_TELEMETRY_INGEST_URL: "https://rsi.crafter.run/api/ingest/event",
        CRAFTER_TELEMETRY_INGEST_TOKEN: "secret-token",
      },
      fetch: send,
    })
    expect(sent).toBe(false)
    expect(calls).toBe(0)
  })

  test("never reports client errors", async () => {
    let calls = 0
    const send = (async () => {
      calls += 1
      return new Response(null, { status: 202 })
    }) as unknown as typeof fetch

    const sent = await reportApiIncident(
      { ...input, status: 404, code: "not_found" },
      {
        env: {
          CRAFTER_TELEMETRY_INGEST_URL: "https://rsi.crafter.run/api/ingest/event",
          CRAFTER_TELEMETRY_INGEST_TOKEN: "secret-token",
        },
        fetch: send,
      },
    )
    expect(sent).toBe(false)
    expect(calls).toBe(0)
  })

  test("posts the canonical record with a bearer token", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = []
    const send = (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return new Response(null, { status: 202 })
    }) as unknown as typeof fetch

    const sent = await reportApiIncident(input, {
      env: {
        CRAFTER_TELEMETRY_INGEST_URL: "https://rsi.crafter.run/api/ingest/event",
        CRAFTER_TELEMETRY_INGEST_TOKEN: "secret-token",
        VERCEL_GIT_COMMIT_SHA: "abc1234",
        VERCEL_ENV: "preview",
      },
      fetch: send,
      now: () => new Date("2026-12-30T10:00:00.000Z"),
    })

    expect(sent).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe("https://rsi.crafter.run/api/ingest/event")
    const headers = calls[0]?.init.headers as Record<string, string>
    expect(headers.authorization).toBe("Bearer secret-token")
    expect(headers["content-type"]).toBe("application/json")
    expect(calls[0]?.init.method).toBe("POST")
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual(
      buildApiIncidentRecord(input, {
        env: { VERCEL_GIT_COMMIT_SHA: "abc1234", VERCEL_ENV: "preview" },
        now: () => new Date("2026-12-30T10:00:00.000Z"),
      }),
    )
  })

  test("swallows network and ingest failures", async () => {
    const failing = (async () => {
      throw new TypeError("fetch failed")
    }) as unknown as typeof fetch

    expect(
      await reportApiIncident(input, {
        env: {
          CRAFTER_TELEMETRY_INGEST_URL: "https://rsi.crafter.run/api/ingest/event",
          CRAFTER_TELEMETRY_INGEST_TOKEN: "secret-token",
        },
        fetch: failing,
      }),
    ).toBe(false)

    const rejecting = (async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError")
    }) as unknown as typeof fetch

    expect(
      await reportApiIncident(input, {
        env: {
          CRAFTER_TELEMETRY_INGEST_URL: "https://rsi.crafter.run/api/ingest/event",
          CRAFTER_TELEMETRY_INGEST_TOKEN: "secret-token",
        },
        fetch: rejecting,
      }),
    ).toBe(false)
  })
})
