import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { type PublicLaunchItem, mailSubscribeRequestSchema } from "@crafter/contracts"

import { locales } from "@/lib/i18n"
import {
  LAUNCHES_REVALIDATE_SECONDS,
  clientIpFrom,
  confirmLaunchesSubscription,
  confirmStatusCode,
  formatVisibleLaunchDate,
  getVisibleLaunches,
  launchesSource,
  mailLocaleFor,
  parseConfirmToken,
  subscribeStatusCode,
  subscribeToLaunches,
  visibleLaunches,
} from "@/lib/launches-mail"
import {
  confirmOutcome,
  dropConfirmEvents,
  sourceCandidates,
  subscribeOutcome,
} from "@/lib/launches-mail-client"
import { launchesMailCopy } from "@/lib/launches-mail-copy"
import { resolveSocialCard } from "@/lib/og-data"
import { privacyCopy } from "@/lib/privacy-copy"
import { indexablePaths } from "@/lib/seo"

const config = { apiUrl: "https://api.example", secret: "cron-secret-for-tests" }
const realFetch = globalThis.fetch
type Call = { url: string; init: RequestInit; body: Record<string, unknown> | undefined }
let calls: Call[]

function mockFetch(handler: (call: Call) => Response) {
  globalThis.fetch = (async (url: string | URL | Request, init: RequestInit = {}) => {
    const call = {
      url: String(url),
      init,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    }
    calls.push(call)
    return handler(call)
  }) as typeof fetch
}

const json = (body: unknown, status = 200) => Response.json(body, { status })
const apiError = (status: number, code: string) => json({ error: { code, message: "x" } }, status)
const input = { email: " Ada@Example.com ", locale: "es", company: "" }

beforeEach(() => {
  calls = []
})
afterEach(() => {
  globalThis.fetch = realFetch
})

describe("launches signup", () => {
  test("maps locales and picks a valid source", () => {
    expect(locales.map(mailLocaleFor)).toEqual(["en", "es", "es", "en", "en"])
    expect(launchesSource("luma", "x")).toBe("luma")
    expect(launchesSource("Not valid", "linkedin")).toBe("linkedin")
    expect(launchesSource("../etc", "a".repeat(41))).toBe("launches-page")
    expect(launchesSource()).toBe("launches-page")
    expect(sourceCandidates("?ref=luma&utm_source=x")).toEqual({ ref: "luma", utmSource: "x" })
  })

  test("reads the first forwarded IP", () => {
    const ip = (value: string) => clientIpFrom(new Headers({ "x-forwarded-for": value }))
    expect(ip("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7")
    expect(ip("2001:db8::1")).toBe("2001:db8::1")
    expect(ip("unknown")).toBeUndefined()
    expect(clientIpFrom(new Headers())).toBeUndefined()
  })

  test("forwards with the server's consent text", async () => {
    mockFetch(() => json({ status: "accepted", delivery: "deferred" }, 202))
    const result = await subscribeToLaunches(
      { ...input, locale: "pt", utmSource: "luma", consent: "forged" },
      config,
      "203.0.113.7",
    )
    expect(result).toEqual({ status: "accepted", delivery: "deferred" })
    expect(subscribeStatusCode(result)).toBe(202)
    expect(calls[0].url).toBe("https://api.example/v1/mail/subscribe")
    expect(new Headers(calls[0].init.headers).get("authorization")).toBe(`Bearer ${config.secret}`)
    expect(calls[0].body).toEqual({
      email: "ada@example.com",
      locale: "es",
      source: "luma",
      consent: launchesMailCopy.pt.form.consent,
      clientIp: "203.0.113.7",
    })
  })

  test("every locale produces a valid request", async () => {
    mockFetch(() => json({ status: "accepted", delivery: "queued" }, 202))
    for (const locale of locales) await subscribeToLaunches({ ...input, locale }, config)
    expect(calls).toHaveLength(5)
    for (const call of calls)
      expect(mailSubscribeRequestSchema.safeParse(call.body).success).toBe(true)
  })

  test("suppressed and honeypot signups look like success and never forward the email", async () => {
    const suppress = createHash("sha256").update("ada@example.com").digest("hex")
    for (const delivery of ["queued", "deferred"] as const) {
      calls = []
      mockFetch((call) =>
        call.url.endsWith("/delivery")
          ? json({ delivery })
          : json({ status: "accepted", delivery }, 202),
      )
      const real = await subscribeToLaunches(input, config)
      calls = []
      expect(await subscribeToLaunches(input, { ...config, suppress })).toEqual(real)
      expect(await subscribeToLaunches({ ...input, company: "bot" }, config)).toEqual(real)
      expect(calls.every((call) => call.url.endsWith("/v1/mail/delivery") && !call.body)).toBe(true)
    }
  })

  test("failures are never reported as success", async () => {
    expect(await subscribeToLaunches({ ...input, email: "nope" }, config)).toEqual({
      status: "invalid",
    })
    expect(await subscribeToLaunches(null, config)).toEqual({ status: "invalid" })
    expect(await subscribeToLaunches(input, { apiUrl: config.apiUrl })).toEqual({
      status: "unavailable",
    })
    expect(calls).toHaveLength(0)

    const cases: Array<[() => Response, string, number]> = [
      [() => apiError(429, "rate_limited"), "rate_limited", 429],
      [() => apiError(400, "validation_error"), "invalid", 400],
      [() => apiError(401, "unauthorized"), "unavailable", 503],
      [() => apiError(503, "mail_unavailable"), "unavailable", 503],
      [() => json({ ok: true }, 202), "unavailable", 503],
      [() => json({ status: "accepted", delivery: "queued" }, 500), "unavailable", 503],
      [
        () => {
          throw new Error("down")
        },
        "unavailable",
        503,
      ],
    ]
    for (const [reply, status, code] of cases) {
      mockFetch(reply)
      const result = await subscribeToLaunches(input, config)
      expect(result.status as string).toBe(status)
      expect(subscribeStatusCode(result)).toBe(code)
      expect(subscribeOutcome(code, result) as string).toBe(status)
    }
    expect(subscribeOutcome(200, null)).toBe("unavailable")
    expect(subscribeOutcome(202, { status: "accepted", delivery: "queued" })).toBe("queued")
  })
})

describe("launches confirmation", () => {
  test("maps each API answer to a page state", async () => {
    const cases: Array<[Response, string]> = [
      [json({ status: "confirmed" }), "confirmed"],
      [apiError(410, "token_expired"), "expired"],
      [apiError(404, "invalid_token"), "invalid"],
      [apiError(404, "not_found"), "unavailable"],
      [apiError(503, "mail_unavailable"), "unavailable"],
      [json({}), "unavailable"],
    ]
    for (const [reply, status] of cases) {
      mockFetch(() => reply)
      const result = await confirmLaunchesSubscription({ token: "abc" }, config)
      expect(result.status as string).toBe(status)
      expect(confirmOutcome(confirmStatusCode(result), result) as string).toBe(status)
    }
    expect(calls[0]).toMatchObject({
      url: "https://api.example/v1/mail/confirm",
      body: { token: "abc" },
    })
  })

  test("a missing token is invalid without calling the API", async () => {
    expect(parseConfirmToken(["a", "b"])).toBeNull()
    expect(await confirmLaunchesSubscription({}, config)).toEqual({ status: "invalid" })
    expect(calls).toHaveLength(0)
    expect(confirmOutcome(404, null)).toBe("unavailable")
  })

  test("analytics never receives the confirmation token", () => {
    expect(dropConfirmEvents({ url: "https://crafter.run/es/launches/confirm?token=a" })).toBeNull()
    const event = { url: "https://crafter.run/es/launches?ref=luma" }
    expect(dropConfirmEvents(event)).toBe(event)
  })
})

const HOUR = 3_600_000
const DAY = 24 * HOUR
const now = new Date("2027-01-04T15:00:00.000Z")
const launch = (slug: string, offset: number, extra: Partial<PublicLaunchItem> = {}) =>
  ({
    id: "lch_abc123def456",
    slug,
    name: slug,
    logoUrl: null,
    coverUrl: null,
    accentColor: null,
    websiteUrl: "https://orbit.example",
    teaserUrl: "https://www.producthunt.com/products/orbit",
    productHuntUrl: "https://www.producthunt.com/posts/orbit",
    launchAt: new Date(now.getTime() + offset).toISOString(),
    eventAt: null,
    eventUrl: null,
    teaserDays: 3,
    recapHours: null,
    liveHours: 24,
    priority: 0,
    copy: { es: { tagline: "Hola", description: null }, en: { tagline: "Hi", description: null } },
    updatedAt: now.toISOString(),
    ...extra,
  }) satisfies PublicLaunchItem

describe("visible launches", () => {
  test("only launches inside the teaser or live window", () => {
    const feed = [
      launch("early", 3 * DAY + 1),
      launch("edge", 3 * DAY),
      launch("live", -HOUR),
      launch("over", -DAY),
      launch("zero", HOUR, { teaserDays: 0 }),
      launch("default", 6 * DAY, { teaserDays: null }),
    ]
    const shown = visibleLaunches(feed, "en", now)
    expect(shown.map((l) => [l.slug, l.live])).toEqual([
      ["live", true],
      ["edge", false],
    ])
    expect(shown[0].productUrl).toBe("https://www.producthunt.com/posts/orbit")
    expect(shown[1].productUrl).toBe("https://www.producthunt.com/products/orbit")
    expect(shown[1].onProductHunt).toBe(true)
    expect(shown[1].tagline).toBe("Hi")
    expect(visibleLaunches(feed, "pt", now)[0].tagline).toBe("Hola")
  })

  test("event times are shown in Lima", () => {
    const [shown] = visibleLaunches(
      [launch("meet", DAY, { eventAt: "2027-01-06T00:00:00.000Z" })],
      "en",
      now,
    )
    expect(formatVisibleLaunchDate(shown, "en")).toMatch(/January 5.*7:00.*\(Lima time\)/)
  })

  test("fetches with revalidation and fails silently", async () => {
    mockFetch(() =>
      json({ schemaVersion: 1, generatedAt: now.toISOString(), launches: [launch("orbit", DAY)] }),
    )
    expect(await getVisibleLaunches(config.apiUrl, "es", now)).toHaveLength(1)
    expect(calls[0].url).toBe("https://api.example/v1/launches/public")
    expect((calls[0].init as { next?: unknown }).next).toEqual({
      revalidate: LAUNCHES_REVALIDATE_SECONDS,
    })
    mockFetch(() => json({}, 503))
    expect(await getVisibleLaunches(config.apiUrl, "es", now)).toEqual([])
    mockFetch(() => json({ nope: 1 }))
    expect(await getVisibleLaunches(config.apiUrl, "es", now)).toEqual([])
    mockFetch(() => {
      throw new Error("down")
    })
    expect(await getVisibleLaunches(config.apiUrl, "es", now)).toEqual([])
  })
})

describe("launches copy and SEO", () => {
  test("copy covers every locale without dashes", () => {
    expect(Object.keys(launchesMailCopy).sort()).toEqual([...locales].sort())
    expect(JSON.stringify(launchesMailCopy)).not.toMatch(/[\u2013\u2014]/)
  })

  test("the signup page is indexable and the confirm page is not", async () => {
    expect(indexablePaths).toContain("/launches")
    expect(indexablePaths as readonly string[]).not.toContain("/launches/confirm")
    const card = await resolveSocialCard(
      new URLSearchParams({ path: "/launches", lang: "es", title: "Fake" }),
    )
    expect(card.title).toBe(launchesMailCopy.es.title)
  })

  test("the privacy policy covers the weekly email", () => {
    for (const locale of locales) {
      const text = JSON.stringify(privacyCopy(locale))
      expect(text).toContain("Amazon Web Services")
      expect(privacyCopy(locale).updated).toContain("2027")
    }
  })
})
