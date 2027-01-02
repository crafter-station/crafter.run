import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import type { MailCampaign, MailStatusResponse, PublicLaunchItem } from "@crafter/contracts"

import * as auth from "../src/auth"
import app from "../src/index"
import * as launches from "../src/launches"
import {
  MAIL_SEND_TIMEOUT_MS,
  MAIL_TIMEOUT_MS,
  buildMailDraft,
  escapeMailMarkdown,
  mailLink,
  selectMailLaunches,
} from "../src/mail"
import * as store from "../src/signals"
import { generateSignalsBotToken, hashSignalsBotToken } from "../src/signals-bot"
import { normalizeApiRoute } from "../src/telemetry"

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const now = new Date("2027-01-04T15:00:00.000Z")
const id = "cmp_0123456789abcdef"
const base = `/v1/signals/mail/campaigns/${id}`
const utm = "utm_source=crafter&utm_medium=email&utm_campaign=launches"

function launch(overrides: Partial<PublicLaunchItem> = {}): PublicLaunchItem {
  return {
    id: "lch_abc123def456",
    slug: "orbit",
    name: "Orbit",
    logoUrl: null,
    coverUrl: null,
    accentColor: null,
    websiteUrl: "https://orbit.example",
    teaserUrl: null,
    productHuntUrl: null,
    launchAt: "2027-01-06T08:01:00.000Z",
    eventAt: null,
    eventUrl: null,
    teaserDays: 5,
    recapHours: null,
    liveHours: 24,
    priority: 0,
    copy: {
      es: { tagline: "Mapas para builders.", description: "Una descripción corta." },
      en: { tagline: "Maps for builders.", description: null },
    },
    updatedAt: "2027-01-01T10:00:00.000Z",
    ...overrides,
  }
}

const at = (offset: number, slug = "orbit") =>
  launch({ slug, launchAt: new Date(now.getTime() + offset).toISOString() })

const campaign: MailCampaign = {
  id,
  list: "launches",
  status: "draft",
  version: 2,
  subject: "Esta semana",
  preheader: "",
  body: "## Orbit",
  locale: "es",
  refs: ["orbit"],
  createdBy: "ana",
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  testedVersion: null,
  testedAt: null,
  sentBy: null,
  startedAt: null,
  finishedAt: null,
  pauseReason: null,
  stats: {
    recipients: 0,
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    unsubscribed: 0,
    failed: 0,
    skipped: 0,
  },
}

const status: MailStatusResponse = {
  list: "launches",
  sending: { enabled: true, reason: null, review: null },
  subscribers: { active: 12, pending: 3, deferred: 1, unsubscribed: 0, bounced: 0, complained: 0 },
  campaigns: [campaign],
}

const viewer: store.SignalViewerRecord = {
  ...store.signalsBotViewer,
  clerkUserId: "user_ana",
  handle: "ana",
  displayName: "Ana",
  email: "ana@example.com",
}

const subscription = {
  email: "reader@example.com",
  locale: "es",
  source: "launches-page",
  consent: "Acepto recibir un correo por semana.",
  clientIp: "203.0.113.7",
}

describe("mail drafts", () => {
  test("selects launches from 12 hours ago to 7 days ahead, both ends included", () => {
    const feed = [
      at(7 * DAY, "edge-late"),
      at(-12 * HOUR - 1, "old"),
      at(-12 * HOUR, "edge-early"),
      at(7 * DAY + 1, "later"),
    ]
    expect(selectMailLaunches(feed, now).map((l) => l.slug)).toEqual(["edge-early", "edge-late"])
  })

  test("falls back to the single next upcoming launch", () => {
    const feed = [at(-DAY, "old"), at(20 * DAY, "far"), at(10 * DAY, "next")]
    expect(selectMailLaunches(feed, now).map((l) => l.slug)).toEqual(["next"])
    expect(selectMailLaunches([at(-DAY)], now)).toEqual([])
  })

  test("explicit slugs keep their order and must exist", () => {
    const feed = [at(DAY, "one"), at(30 * DAY, "two")]
    expect(selectMailLaunches(feed, now, ["two", "one", "two"]).map((l) => l.slug)).toEqual([
      "two",
      "one",
    ])
    expect(() => selectMailLaunches(feed, now, ["nope"])).toThrow("nope")
  })

  test("builds a Spanish draft by default", () => {
    const draft = buildMailDraft({}, [launch()], now)
    expect(draft.locale).toBe("es")
    expect(draft.refs).toEqual(["orbit"])
    expect(draft.subject).toBe("Esta semana en Crafter: Orbit")
    expect(draft.preheader).toBe("Mapas para builders.")
    expect(draft.body).toContain("## Orbit\n\nMapas para builders.\n\nUna descripción corta.")
    expect(draft.body).toContain("**Cuándo:** miércoles 6 de enero")
    expect(draft.body).toContain(`- [Visitar el sitio](https://orbit.example/?${utm})`)
  })

  test("uses Lima time for events and prefers Product Hunt without utm", () => {
    const draft = buildMailDraft(
      { locale: "en" },
      [
        launch({
          eventAt: "2027-01-07T00:30:00.000Z",
          eventUrl: "https://luma.com/orbit-day",
          productHuntUrl: "https://www.producthunt.com/products/orbit",
        }),
      ],
      now,
    )
    expect(draft.subject).toBe("This week at Crafter: Orbit")
    expect(draft.body).toContain("Maps for builders.")
    expect(draft.body).toContain("Wednesday, January 6, 7:30 PM (Lima time)")
    expect(draft.body).toContain(`[Join on Luma](https://luma.com/orbit-day?${utm})`)
    expect(draft.body).toContain("(https://www.producthunt.com/products/orbit)")
    expect(draft.body).not.toContain("orbit.example")
  })

  test("given fields win and many launches stay within limits", () => {
    const draft = buildMailDraft({ subject: "Hola", preheader: "", body: "Texto" }, [launch()], now)
    expect(draft).toEqual({
      subject: "Hola",
      preheader: "",
      body: "Texto",
      locale: "es",
      refs: ["orbit"],
    })
    const many = Array.from({ length: 25 }, (_, i) =>
      launch({
        slug: `launch-${i}`,
        name: "N".repeat(80),
        copy: { es: { tagline: "[".repeat(140), description: "[".repeat(600) }, en: null },
      }),
    )
    const big = buildMailDraft({}, many, now)
    expect(big.refs).toHaveLength(20)
    expect(big.subject.length).toBeLessThanOrEqual(150)
    expect(big.preheader.length).toBeLessThanOrEqual(200)
    expect(big.body.length).toBeLessThanOrEqual(20_000)
  })

  test("no launches needs a body", () => {
    expect(() => buildMailDraft({ subject: "Hola" }, [], now)).toThrow("no upcoming launches")
    expect(buildMailDraft({ body: "Hola" }, [], now)).toMatchObject({
      subject: "Novedades de Crafter Station",
      refs: [],
    })
  })

  test("launch text cannot inject Markdown", () => {
    expect(escapeMailMarkdown("## Fake\n\n- item")).toBe("\\## Fake - item")
    expect(escapeMailMarkdown("- item")).toBe("\\- item")
    expect(escapeMailMarkdown("**bold** [x](https://evil.example)")).toBe(
      "\\*\\*bold\\*\\* \\[x](https://evil.example)",
    )
    expect(escapeMailMarkdown("a\\")).toBe("a\\\\")
    expect(escapeMailMarkdown("5 * 3 (beta) - ok")).toBe("5 * 3 (beta) - ok")
  })

  test("links keep existing params and cannot break out", () => {
    expect(mailLink("https://a.example/x_(y)?ref=1&utm_source=old#top")).toBe(
      `https://a.example/x_%28y%29?ref=1&${utm}#top`,
    )
    expect(mailLink("https://producthunt.com/posts/x")).toBe("https://producthunt.com/posts/x")
    expect(mailLink("http://a.example")).toBeNull()
    expect(mailLink(null)).toBeNull()
  })
})

const env = {
  CRON_SECRET: "cron-secret-for-tests",
  MAIL_API_URL: "https://mail.example/",
  MAIL_API_TOKEN: "engine-token-for-tests",
  MAIL_SENDERS: " Ana , kekito,crew-one",
  CRAFTER_TELEMETRY: "0",
}

type Call = { method: string; path: string; body: unknown; auth: string | null }

describe("mail http surface", () => {
  const saved = Object.fromEntries(
    [...Object.keys(env), "SIGNALS_BOT_TOKEN_SHA256"].map((key) => [key, process.env[key]]),
  )
  let spies: Array<{ mockRestore: () => void }> = []
  let calls: Call[] = []
  let logs: unknown[] = []
  let reply: (call: Call) => Response | Promise<Response>
  let current: store.SignalViewerRecord | null
  let feed: PublicLaunchItem[]

  const ok = (call: Call): Response => {
    if (call.path === "/v1/subscriptions")
      return Response.json({ status: "accepted", delivery: "deferred" }, { status: 202 })
    if (call.path === "/v1/subscriptions/confirm")
      return Response.json({ status: "confirmed", list: "launches", locale: "es" })
    if (call.path.startsWith("/v1/status")) return Response.json(status)
    if (call.path.startsWith("/v1/campaigns?")) return Response.json({ campaigns: [campaign] })
    if (call.method === "GET")
      return Response.json({ campaign, preview: { html: "<p>x</p>", text: "x" } })
    if (call.path.endsWith("/test")) return Response.json({ campaign, to: "ana@example.com" })
    return Response.json({ campaign })
  }
  const fail = (code: number, error: string) => () =>
    Response.json({ error: { code: error, message: "engine says no" } }, { status: code })

  beforeEach(() => {
    Object.assign(process.env, env)
    calls = []
    logs = []
    reply = ok
    current = viewer
    feed = [launch({ launchAt: new Date(Date.now() + DAY).toISOString() })]
    spies = [
      spyOn(auth, "authenticateUser").mockResolvedValue({
        clerkUserId: "user_ana",
        tokenType: "session_token",
      }),
      spyOn(store, "resolveSignalViewer").mockImplementation(async () => current),
      spyOn(launches, "listPublicLaunches").mockImplementation(async () => ({
        schemaVersion: 1,
        generatedAt: now.toISOString(),
        launches: feed,
      })),
      spyOn(console, "error").mockImplementation((...args: unknown[]) => {
        logs.push(args)
      }),
      spyOn(globalThis, "fetch").mockImplementation((async (
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => {
        const url = new URL(String(input))
        expect(url.origin).toBe("https://mail.example")
        const call = {
          method: init?.method ?? "GET",
          path: url.pathname + url.search,
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          auth: new Headers(init?.headers).get("authorization"),
        }
        calls.push(call)
        return reply(call)
      }) as typeof fetch),
    ]
  })

  afterEach(() => {
    for (const spy of spies) spy.mockRestore()
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  const request = (method: string, path: string, body?: unknown, token = "session") =>
    app.fetch(
      new Request(`http://localhost${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
  const server = (path: string, body: unknown) => request("POST", path, body, env.CRON_SECRET)
  const codeOf = async (response: Response) =>
    ((await response.json()) as { error: { code: string } }).error.code

  const reads: Array<[string, string, unknown?]> = [
    ["GET", "/v1/signals/mail"],
    ["GET", "/v1/signals/mail/campaigns"],
    ["GET", base],
  ]
  const writes: Array<[string, string, unknown?]> = [
    ["POST", "/v1/signals/mail/campaigns", {}],
    ["PATCH", base, { version: 2, subject: "Nuevo" }],
    ["POST", `${base}/test`, { version: 2 }],
    ["POST", `${base}/send`, { version: 2 }],
    ["POST", `${base}/cancel`],
    ["POST", `${base}/resume`],
  ]

  test("server routes fail closed without the cron secret", async () => {
    for (const path of ["/v1/mail/subscribe", "/v1/mail/confirm"]) {
      expect((await request("POST", path, subscription, "wrong")).status).toBe(401)
      expect((await request("POST", path, {}, "wrong")).status).toBe(401)
    }
    expect((await request("GET", "/v1/mail/delivery")).status).toBe(401)
    delete process.env.CRON_SECRET
    expect((await server("/v1/mail/subscribe", subscription)).status).toBe(503)
    expect((await server("/v1/mail/confirm", { token: "t" })).status).toBe(503)
    expect(calls).toHaveLength(0)
  })

  test("subscribe forwards to the launches list", async () => {
    const response = await server("/v1/mail/subscribe", { ...subscription, list: "other" })
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ status: "accepted", delivery: "deferred" })
    expect(calls[0]).toEqual({
      method: "POST",
      path: "/v1/subscriptions",
      body: { list: "launches", ...subscription },
      auth: `Bearer ${env.MAIL_API_TOKEN}`,
    })
    expect((await server("/v1/mail/subscribe", { ...subscription, source: "Bad!" })).status).toBe(
      400,
    )
    reply = fail(429, "rate_limited")
    const limited = await server("/v1/mail/subscribe", subscription)
    expect(limited.status).toBe(429)
    expect(await codeOf(limited)).toBe("rate_limited")
  })

  test("confirm maps invalid and expired tokens", async () => {
    const confirmed = await server("/v1/mail/confirm", { token: "tok" })
    expect(await confirmed.json()).toEqual({ status: "confirmed" })
    expect(calls[0]?.body).toEqual({ token: "tok" })

    reply = fail(404, "invalid_token")
    const invalid = await server("/v1/mail/confirm", { token: "tok" })
    expect([invalid.status, await codeOf(invalid)]).toEqual([404, "invalid_token"])

    reply = fail(410, "token_expired")
    const expired = await server("/v1/mail/confirm", { token: "tok" })
    expect([expired.status, await codeOf(expired)]).toEqual([410, "token_expired"])

    const malformed = await server("/v1/mail/confirm", { token: "" })
    expect([malformed.status, await codeOf(malformed)]).toEqual([404, "invalid_token"])
  })

  test("delivery reports what a signup would get", async () => {
    reply = () =>
      Response.json({ ...status, sending: { enabled: false, reason: "ses_sandbox", review: null } })
    const response = await request("GET", "/v1/mail/delivery", undefined, env.CRON_SECRET)
    expect(await response.json()).toEqual({ delivery: "deferred" })
  })

  test("missing config answers 503 mail_unavailable", async () => {
    delete process.env.MAIL_API_TOKEN
    for (const response of [
      await server("/v1/mail/subscribe", subscription),
      await server("/v1/mail/confirm", { token: "tok" }),
      await request("GET", "/v1/signals/mail"),
    ]) {
      expect([response.status, await codeOf(response)]).toEqual([503, "mail_unavailable"])
    }
    process.env.MAIL_API_TOKEN = env.MAIL_API_TOKEN
    delete process.env.MAIL_SENDERS
    expect(await codeOf(await request("GET", "/v1/signals/mail"))).toBe("mail_unavailable")
    expect(calls).toHaveLength(0)
  })

  test("everyone but an allowed active Core member is refused", async () => {
    const outsiders: Array<store.SignalViewerRecord | null> = [
      null,
      { ...viewer, handle: "beto" },
      { ...viewer, active: false },
      { ...viewer, handle: "crew-one", role: "crew", scopes: ["crew:hack0"] },
    ]
    for (const outsider of outsiders) {
      current = outsider
      for (const [method, path] of reads)
        expect((await request(method, path)).status, path).toBe(404)
      for (const [method, path, body] of writes)
        expect((await request(method, path, body)).status, path).toBe(403)
    }
    expect(calls).toHaveLength(0)
  })

  test("the bot never reaches mail", async () => {
    const token = generateSignalsBotToken()
    process.env.SIGNALS_BOT_TOKEN_SHA256 = hashSignalsBotToken(token)
    for (const [method, path, body] of [...reads, ...writes])
      expect((await request(method, path, body, token)).status, path).toBe(401)
    expect(calls).toHaveLength(0)
  })

  test("reads proxy the engine", async () => {
    const response = await request("GET", "/v1/signals/mail")
    expect(await response.json()).toEqual(status)
    expect(response.headers.get("cache-control")).toBe("no-store")
    await request("GET", "/v1/signals/mail/campaigns?limit=5")
    await request("GET", "/v1/signals/mail/campaigns")
    expect((await request("GET", base)).status).toBe(200)
    expect(calls.map((call) => call.path)).toEqual([
      "/v1/status?list=launches",
      "/v1/campaigns?list=launches&limit=5",
      "/v1/campaigns?list=launches&limit=20",
      `/v1/campaigns/${id}`,
    ])
    expect((await request("GET", "/v1/signals/mail/campaigns?limit=500")).status).toBe(400)
    expect((await request("GET", "/v1/signals/mail/campaigns/cmp_nope")).status).toBe(400)
  })

  test("dry run builds a draft without the engine", async () => {
    const response = await request("POST", "/v1/signals/mail/campaigns", { dryRun: true })
    expect(response.status).toBe(200)
    const { draft } = (await response.json()) as { draft: Record<string, unknown> }
    expect(Object.keys(draft).sort()).toEqual(["body", "locale", "preheader", "refs", "subject"])
    expect(draft.refs).toEqual(["orbit"])
    expect(calls).toHaveLength(0)

    const unknown = await request("POST", "/v1/signals/mail/campaigns", { launches: ["nope"] })
    expect([unknown.status, await codeOf(unknown)]).toEqual([404, "launch_not_found"])
    feed = []
    const empty = await request("POST", "/v1/signals/mail/campaigns")
    expect([empty.status, await codeOf(empty)]).toEqual([409, "no_launches"])
  })

  test("writes act as the viewer", async () => {
    const created = await request("POST", "/v1/signals/mail/campaigns", { locale: "en" })
    expect(created.status).toBe(201)
    expect(calls[0]?.body).toMatchObject({
      list: "launches",
      locale: "en",
      refs: ["orbit"],
      actor: "ana",
    })
    calls = []
    const statuses: number[] = []
    for (const [method, path, body] of writes.slice(1))
      statuses.push((await request(method, path, body)).status)
    expect(statuses).toEqual([200, 200, 202, 200, 200])
    expect(calls.map(({ method, path, body }) => [method, path, body])).toEqual([
      ["PATCH", `/v1/campaigns/${id}`, { version: 2, actor: "ana", subject: "Nuevo" }],
      ["POST", `/v1/campaigns/${id}/test`, { version: 2, to: "ana@example.com", actor: "ana" }],
      ["POST", `/v1/campaigns/${id}/send`, { version: 2, actor: "ana" }],
      ["POST", `/v1/campaigns/${id}/cancel`, { actor: "ana" }],
      ["POST", `/v1/campaigns/${id}/resume`, { actor: "ana" }],
    ])
  })

  test("the test recipient cannot be chosen", async () => {
    const chosen = await request("POST", `${base}/test`, { version: 2, to: "x@example.com" })
    expect(chosen.status).toBe(400)
    current = { ...viewer, email: null }
    const missing = await request("POST", `${base}/test`, { version: 2 })
    expect([missing.status, await codeOf(missing)]).toEqual([409, "no_email"])
    expect(calls).toHaveLength(0)
  })

  test("test and send wait longer", async () => {
    const timeout = spyOn(AbortSignal, "timeout")
    spies.push(timeout)
    await request("GET", base)
    await request("POST", `${base}/test`, { version: 2 })
    await request("POST", `${base}/send`, { version: 2 })
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([
      MAIL_TIMEOUT_MS,
      MAIL_SEND_TIMEOUT_MS,
      MAIL_SEND_TIMEOUT_MS,
    ])
  })

  test("engine errors keep their status and code or become 503", async () => {
    for (const [code, error] of [
      [400, "validation_error"],
      [404, "not_found"],
      [409, "cooldown"],
      [429, "rate_limited"],
    ] as const) {
      reply = fail(code, error)
      const response = await request("POST", `${base}/send`, { version: 2 })
      expect([response.status, await codeOf(response)]).toEqual([code, error])
    }
    const broken: Array<() => Response> = [
      fail(401, "unauthorized"),
      fail(500, "boom"),
      fail(503, "unavailable"),
      () => Response.json({ nope: true }),
      () => {
        throw new Error(`connect failed ${env.MAIL_API_TOKEN} reader@example.com`)
      },
    ]
    for (const next of broken) {
      reply = next
      const response = await server("/v1/mail/subscribe", subscription)
      expect([response.status, await codeOf(response)]).toEqual([503, "mail_unavailable"])
    }
    const logged = JSON.stringify(logs)
    expect(logged).not.toContain(env.MAIL_API_TOKEN)
    expect(logged).not.toContain(subscription.email)
    expect(logged).not.toContain(subscription.consent)
  })

  test("OpenAPI, CORS and telemetry know the routes", async () => {
    const spec = (await (await request("GET", "/openapi.json")).json()) as {
      paths: Record<string, Record<string, unknown>>
    }
    expect(spec.paths["/v1/signals/mail"]?.get).toBeDefined()
    expect(spec.paths["/v1/signals/mail/campaigns/{id}"]?.patch).toBeDefined()
    expect(spec.paths["/v1/signals/mail/campaigns/{id}/resume"]?.post).toBeDefined()
    expect(spec.paths["/v1/mail/subscribe"]).toBeUndefined()

    const preflight = await app.fetch(
      new Request(`http://localhost${base}`, {
        method: "OPTIONS",
        headers: { origin: "https://crafter.run", "access-control-request-method": "PATCH" },
      }),
    )
    expect(preflight.headers.get("access-control-allow-methods")).toContain("PATCH")
    expect(normalizeApiRoute("POST", `${base}/send`)).toBe(
      "POST /v1/signals/mail/campaigns/:id/send",
    )
  })
})
