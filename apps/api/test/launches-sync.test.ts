import { describe, expect, test } from "bun:test"

import {
  notifyLaunchCardPurge,
  resolvePurgeUrl,
  signPurgePayload,
  verifyPurgeSignature,
} from "../src/launches-purge"
import { fetchLaunchCardBootstrap, fetchLumaCrafterLaunches } from "../src/launches-sources"

function jsonResponse(body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json", ...headers },
  })
}

describe("Luma source fetcher", () => {
  test("parses legacy data.featured_items, strips launch day suffix and ANSI, and drops invalid entries", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          featured_items: [
            {
              event: {
                api_id: "evt-JxFibbb5bZk7HAr",
                name: "\x1b[31mPetdex\x1b[0m launch day",
                start_at: "2027-01-03T15:00:00.000Z",
                url: "hack0-4h9x",
                cover_url: "https://images.lumacdn.com/uploads/petdex.png",
              },
              cover_image: { palette: { vibrant: [{ color: "#FFE259" }] } },
            },
            {
              event: {
                api_id: "evt-bad-url",
                name: "Bad",
                start_at: "2027-01-10T15:00:00.000Z",
                url: "../evil",
              },
            },
          ],
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("ok")
    expect(result.dropped).toBe(1)
    expect(result.items).toEqual([
      {
        lumaEventId: "evt-JxFibbb5bZk7HAr",
        name: "Petdex",
        rawName: "Petdex launch day",
        eventAt: "2027-01-03T15:00:00.000Z",
        eventUrl: "https://luma.com/hack0-4h9x",
        coverUrl: "https://images.lumacdn.com/uploads/petdex.png",
        accentColor: "#ffe259",
      },
    ])
  })

  test("parses current data.upcoming.entries shape and keeps entry order", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          calendar: { api_id: "cal-HBdmsARYSzYhpuc", slug: "hack0", name: "hack0.dev" },
          upcoming_event_count: 2,
          upcoming: {
            entries: [
              {
                api_id: "calev-W6HIjqmiKw2RfcN",
                start_at: "2027-01-03T15:00:00.000Z",
                event: {
                  api_id: "evt-JxFibbb5bZk7HAr",
                  name: "Petdex launch day",
                  start_at: "2027-01-03T15:00:00.000Z",
                  end_at: "2027-01-03T16:30:00.000Z",
                  timezone: "America/Lima",
                  url: "hack0-4h9x",
                  cover_url: "https://images.lumacdn.com/uploads/0y/petdex.png",
                  visibility: "public",
                },
                cover_image: {
                  colors: ["#f7f8fc", "#111944", "#ffe259", "#3d53e1"],
                  palette: {
                    neutral: [{ color: "#111944", percentage: 10.91 }],
                    vibrant: [
                      { color: "#ffe259", percentage: 5.58 },
                      { color: "#3d53e1", percentage: 0.24 },
                    ],
                  },
                },
                calendar: { api_id: "cal-HBdmsARYSzYhpuc", slug: "hack0" },
                hosts: [{ api_id: "usr-X95Sg55nayPOxEN", username: "railly" }],
                guest_count: 307,
                ticket_count: 307,
              },
              {
                api_id: "calev-bbbbbbbbbbbbbb",
                start_at: "2027-01-10T15:00:00.000Z",
                event: {
                  api_id: "evt-Njxg1Q92QbPAC44",
                  name: "Muelle launch day",
                  start_at: "2027-01-10T15:00:00.000Z",
                  url: "8sub8ika",
                  cover_url: null,
                },
                cover_image: null,
              },
            ],
            has_more: false,
          },
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("ok")
    expect(result.dropped).toBe(0)
    expect(result.error).toBeNull()
    expect(result.items).toEqual([
      {
        lumaEventId: "evt-JxFibbb5bZk7HAr",
        name: "Petdex",
        rawName: "Petdex launch day",
        eventAt: "2027-01-03T15:00:00.000Z",
        eventUrl: "https://luma.com/hack0-4h9x",
        coverUrl: "https://images.lumacdn.com/uploads/0y/petdex.png",
        accentColor: "#ffe259",
      },
      {
        lumaEventId: "evt-Njxg1Q92QbPAC44",
        name: "Muelle",
        rawName: "Muelle launch day",
        eventAt: "2027-01-10T15:00:00.000Z",
        eventUrl: "https://luma.com/8sub8ika",
        coverUrl: null,
        accentColor: null,
      },
    ])
  })

  test("tolerates extra entry fields and unknown envelope keys", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          upcoming: {
            entries: [
              {
                api_id: "calev-full",
                event: {
                  api_id: "evt-full",
                  name: "Croma launch day",
                  start_at: "2027-01-17T15:00:00.000Z",
                  url: "hack0-tcqx",
                },
                cover_image: { palette: { vibrant: [{ color: "#111944", percentage: 1 }] } },
                ticket_info: { is_free: true },
                tags: ["hackathon"],
                featured_guests: [],
              },
            ],
            has_more: false,
            pagination_cursor: "opaque-cursor-value",
          },
          follower_count: 1234,
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("ok")
    expect(result.items).toHaveLength(1)
    expect(result.items[0]?.lumaEventId).toBe("evt-full")
    expect(result.items[0]?.name).toBe("Croma")
  })

  test("rejects a paginated upcoming feed instead of syncing a partial page", async () => {
    const paginated = (async () =>
      jsonResponse({
        data: {
          upcoming: {
            entries: [
              {
                event: {
                  api_id: "evt-full",
                  name: "Croma launch day",
                  start_at: "2027-01-17T15:00:00.000Z",
                  url: "hack0-tcqx",
                },
              },
            ],
            has_more: true,
          },
        },
      })) as unknown as typeof fetch

    const paginatedResult = await fetchLumaCrafterLaunches(paginated)
    expect(paginatedResult.status).toBe("schema_error")
    expect(paginatedResult.items).toEqual([])
    expect(paginatedResult.error).toContain("has_more=true")

    const paginatedWithLegacyBackup = (async () =>
      jsonResponse({
        data: {
          upcoming: { entries: [], has_more: true },
          featured_items: [
            {
              event: {
                api_id: "evt-legacy",
                name: "Petdex launch day",
                start_at: "2027-01-03T15:00:00.000Z",
                url: "hack0-4h9x",
              },
            },
          ],
        },
      })) as unknown as typeof fetch

    expect((await fetchLumaCrafterLaunches(paginatedWithLegacyBackup)).status).toBe("schema_error")
  })

  test("accepts explicit empty lists as a clean empty state", async () => {
    const upcomingEmpty = (async () =>
      jsonResponse({
        data: { upcoming: { entries: [], has_more: false }, has_upcoming_events: false },
      })) as unknown as typeof fetch
    expect(await fetchLumaCrafterLaunches(upcomingEmpty)).toEqual({
      status: "ok",
      items: [],
      dropped: 0,
      error: null,
    })

    const legacyEmpty = (async () =>
      jsonResponse({ data: { featured_items: [] } })) as unknown as typeof fetch
    expect(await fetchLumaCrafterLaunches(legacyEmpty)).toEqual({
      status: "ok",
      items: [],
      dropped: 0,
      error: null,
    })

    const bothEmpty = (async () =>
      jsonResponse({
        data: { upcoming: { entries: [] }, featured_items: [] },
      })) as unknown as typeof fetch
    expect((await fetchLumaCrafterLaunches(bothEmpty)).status).toBe("ok")
  })

  test("prefers data.upcoming.entries when both shapes are present", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          upcoming: {
            entries: [
              {
                event: {
                  api_id: "evt-new",
                  name: "Ojito launch day",
                  start_at: "2027-01-24T15:00:00.000Z",
                  url: "hack0-ltle",
                },
              },
            ],
            has_more: false,
          },
          featured_items: [
            {
              event: {
                api_id: "evt-legacy",
                name: "Petdex launch day",
                start_at: "2027-01-03T15:00:00.000Z",
                url: "hack0-4h9x",
              },
            },
          ],
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("ok")
    expect(result.items.map((item) => item.lumaEventId)).toEqual(["evt-new"])
  })

  test("falls back to legacy featured_items when the upcoming page is empty", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          upcoming: { entries: [], has_more: false },
          featured_items: [
            {
              event: {
                api_id: "evt-legacy",
                name: "Petdex launch day",
                start_at: "2027-01-03T15:00:00.000Z",
                url: "hack0-4h9x",
              },
            },
          ],
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("ok")
    expect(result.items.map((item) => item.lumaEventId)).toEqual(["evt-legacy"])
  })

  test("rejects payloads whose known fields have the wrong type and reports the path", async () => {
    const cases: { body: unknown; path: string; leaked: string }[] = [
      {
        body: { data: { upcoming: { entries: "nope" } } },
        path: "data.upcoming.entries",
        leaked: "nope",
      },
      {
        body: { data: { featured_items: { event: {} } } },
        path: "data.featured_items",
        leaked: "event",
      },
      {
        body: { data: { upcoming: { has_more: "yes" } } },
        path: "data.upcoming.has_more",
        leaked: "yes",
      },
      { body: { data: { upcoming: [] } }, path: "data.upcoming", leaked: "" },
      { body: {}, path: "data", leaked: "" },
      { body: { data: null }, path: "data", leaked: "" },
      { body: [], path: "root", leaked: "" },
    ]

    for (const testCase of cases) {
      const fetcher = (async () => jsonResponse(testCase.body)) as unknown as typeof fetch
      const result = await fetchLumaCrafterLaunches(fetcher)
      expect(result.status).toBe("schema_error")
      expect(result.items).toEqual([])
      expect(result.dropped).toBe(0)
      expect(result.error).toBe(`Luma response schema error at ${testCase.path}`)
      if (testCase.leaked) expect(result.error).not.toContain(testCase.leaked)
    }
  })

  test("rejects envelopes that parse but expose neither list", async () => {
    const cases: unknown[] = [
      { data: {} },
      { data: { calendar: { slug: "hack0" } } },
      { data: { upcoming: null } },
      { data: { upcoming: {}, featured_items: null } },
      { data: { upcoming: { has_more: false } } },
      { data: { events: [] } },
    ]

    for (const body of cases) {
      const fetcher = (async () => jsonResponse(body)) as unknown as typeof fetch
      const result = await fetchLumaCrafterLaunches(fetcher)
      expect(result.status).toBe("schema_error")
      expect(result.items).toEqual([])
      expect(result.error).toBe(
        "Luma response included neither data.upcoming.entries nor data.featured_items",
      )
    }
  })

  test("rejects a non-empty feed where every entry is dropped", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          upcoming: {
            entries: [
              {
                event: {
                  api_id: "evt-bad-url",
                  name: "Bad",
                  start_at: "2027-01-10T15:00:00.000Z",
                  url: "../evil",
                },
              },
              { event: { api_id: "evt-no-date", name: "No date", url: "hack0-nope" } },
              { notAnEvent: true },
            ],
            has_more: false,
          },
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("schema_error")
    expect(result.items).toEqual([])
    expect(result.dropped).toBe(3)
    expect(result.error).toBe(
      "Luma response contained 3 entries but none matched the expected event schema",
    )
  })

  test("keeps a partially valid feed as ok with a drop count", async () => {
    const fetcher = (async () =>
      jsonResponse({
        data: {
          upcoming: {
            entries: [
              {
                event: {
                  api_id: "evt-good",
                  name: "Hoja launch day",
                  start_at: "2027-02-27T15:00:00.000Z",
                  url: "mmci5yey",
                },
              },
              {
                event: {
                  api_id: "evt-bad-url",
                  name: "Bad",
                  start_at: "2027-01-10T15:00:00.000Z",
                  url: "../evil",
                },
              },
            ],
          },
        },
      })) as unknown as typeof fetch

    const result = await fetchLumaCrafterLaunches(fetcher)
    expect(result.status).toBe("ok")
    expect(result.dropped).toBe(1)
    expect(result.items.map((item) => item.lumaEventId)).toEqual(["evt-good"])
  })

  test("fails closed on HTML, oversized bodies, and network/redirect errors", async () => {
    const htmlFetch = (async () =>
      new Response("<html>nope</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch
    expect((await fetchLumaCrafterLaunches(htmlFetch)).status).toBe("schema_error")

    const hugeFetch = (async () =>
      new Response(JSON.stringify({ data: { upcoming: { entries: ["x".repeat(600_000)] } } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch
    expect((await fetchLumaCrafterLaunches(hugeFetch)).status).toBe("too_large")

    const errFetch = (async () => {
      throw new TypeError("redirect blocked")
    }) as unknown as typeof fetch
    expect((await fetchLumaCrafterLaunches(errFetch)).status).toBe("http_error")
  })
})

describe("LaunchCard bootstrap fetcher", () => {
  test("rejects invalid placement keys without calling fetch", async () => {
    let called = false
    const fetcher = (async () => {
      called = true
      return jsonResponse({ launches: [] })
    }) as unknown as typeof fetch

    expect((await fetchLaunchCardBootstrap(undefined, fetcher)).status).toBe("skipped")
    expect((await fetchLaunchCardBootstrap("../evil", fetcher)).status).toBe("config_error")
    expect(called).toBe(false)
  })

  test("sanitizes LaunchCard payload fields", async () => {
    const fetcher = (async () =>
      jsonResponse({
        launches: [
          {
            slug: "petdex",
            name: "Petdex",
            logoUrl: "https://launchcard.crafter.run/media/petdex.webp",
            coverUrl: "https://launchcard.crafter.run/media/bad.svg",
            accentColor: "red;background:url(x)",
            priority: 100,
            launchAt: 1798963260000,
            copy: {
              es: { tagline: "Galería de mascotas", description: null },
              en: { tagline: "Pet gallery", description: null },
            },
          },
        ],
      })) as unknown as typeof fetch

    const result = await fetchLaunchCardBootstrap("02qpH1cEWZSkjtVz", fetcher)
    expect(result.status).toBe("ok")
    expect(result.items[0]?.logoUrl).toBe("https://launchcard.crafter.run/media/petdex.webp")
    expect(result.items[0]?.coverUrl).toBeNull()
    expect(result.items[0]?.accentColor).toBeNull()
    expect(result.items[0]?.launchAt).toBe("2027-01-03T08:01:00.000Z")
  })
})

describe("LaunchCard purge webhook", () => {
  test("pins destination to https://launchcard.crafter.run/", () => {
    expect(resolvePurgeUrl("https://launchcard.crafter.run/api/internal/purge")).toBe(
      "https://launchcard.crafter.run/api/internal/purge",
    )
    expect(resolvePurgeUrl("http://launchcard.crafter.run/api/internal/purge")).toBeNull()
    expect(resolvePurgeUrl("https://evil.example/purge")).toBeNull()
    expect(resolvePurgeUrl("https://user:pass@launchcard.crafter.run/purge")).toBeNull()
  })

  test("signs with HMAC only (no Bearer secret) and verifies replay window", async () => {
    let captured: { url: string; headers: Headers; body: string } | null = null
    const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
      captured = {
        url: String(url),
        headers: new Headers(init?.headers),
        body: String(init?.body ?? ""),
      }
      return new Response(null, { status: 204 })
    }) as unknown as typeof fetch

    const now = new Date("2026-12-30T12:00:00.000Z")
    const result = await notifyLaunchCardPurge(
      {
        id: "lch_abc123def456",
        slug: "petdex",
        status: "published",
        updatedAt: now.toISOString(),
      },
      {
        url: "https://launchcard.crafter.run/api/internal/purge",
        secret: "purge-hmac-secret",
        fetchImpl: fetcher,
        now,
      },
    )

    expect(result).toEqual({ attempted: true, delivered: true, status: 204, error: null })
    expect(captured).not.toBeNull()
    expect(captured!.headers.get("authorization")).toBeNull()
    const ts = captured!.headers.get("x-crafter-timestamp") ?? ""
    const sig = captured!.headers.get("x-crafter-signature")
    expect(sig).toBe(signPurgePayload(ts, captured!.body, "purge-hmac-secret"))
    expect(
      verifyPurgeSignature({
        timestampSec: ts,
        rawBody: captured!.body,
        signatureHeader: sig,
        secret: "purge-hmac-secret",
        nowSec: Math.floor(now.getTime() / 1000) + 10,
      }),
    ).toBe(true)
    expect(
      verifyPurgeSignature({
        timestampSec: ts,
        rawBody: captured!.body,
        signatureHeader: sig,
        secret: "purge-hmac-secret",
        nowSec: Math.floor(now.getTime() / 1000) + 400,
      }),
    ).toBe(false)
    expect(
      verifyPurgeSignature({
        timestampSec: ts,
        rawBody: `${captured!.body} `,
        signatureHeader: sig,
        secret: "purge-hmac-secret",
        nowSec: Math.floor(now.getTime() / 1000),
      }),
    ).toBe(false)
  })

  test("retries transient 5xx once and swallows persistent network errors", async () => {
    let attempts = 0
    const flakyFetch = (async () => {
      attempts += 1
      return new Response(null, { status: attempts === 1 ? 502 : 204 })
    }) as unknown as typeof fetch

    const retried = await notifyLaunchCardPurge(
      {
        id: "lch_abc123def456",
        slug: "petdex",
        status: "published",
        updatedAt: "2026-12-30T12:00:00.000Z",
      },
      {
        url: "https://launchcard.crafter.run/api/internal/purge",
        secret: "purge-hmac-secret",
        fetchImpl: flakyFetch,
      },
    )
    expect(retried).toEqual({ attempted: true, delivered: true, status: 204, error: null })
    expect(attempts).toBe(2)

    const failingFetch = (async () => {
      throw new Error("connection reset")
    }) as unknown as typeof fetch

    const result = await notifyLaunchCardPurge(
      {
        id: "lch_abc123def456",
        slug: "petdex",
        status: "paused",
        updatedAt: "2026-12-30T12:00:00.000Z",
      },
      {
        url: "https://launchcard.crafter.run/api/internal/purge",
        secret: "purge-hmac-secret",
        fetchImpl: failingFetch,
      },
    )
    expect(result.attempted).toBe(true)
    expect(result.delivered).toBe(false)
    expect(result.error).toContain("connection reset")
  })

  test("signs settings-scope launches.changed purge payloads", async () => {
    const captured: { body: string; headers: Headers }[] = []
    const now = new Date("2026-12-31T01:00:00.000Z")
    const result = await notifyLaunchCardPurge(
      {
        scope: "settings",
        defaultTeaserDays: 7,
        updatedAt: now.toISOString(),
      },
      {
        url: "https://launchcard.crafter.run/api/internal/purge",
        secret: "purge-hmac-secret",
        now,
        fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
          captured.push({
            body: String(init?.body ?? ""),
            headers: new Headers(init?.headers),
          })
          return new Response(null, { status: 204 })
        }) as unknown as typeof fetch,
      },
    )
    expect(result).toEqual({ attempted: true, delivered: true, status: 204, error: null })
    const first = captured[0]
    expect(first).toBeDefined()
    if (!first) return
    const parsed = JSON.parse(first.body)
    expect(parsed).toEqual({
      event: "launches.changed",
      scope: "settings",
      defaultTeaserDays: 7,
      updatedAt: now.toISOString(),
    })
    expect(
      verifyPurgeSignature({
        timestampSec: first.headers.get("x-crafter-timestamp") ?? "",
        rawBody: first.body,
        signatureHeader: first.headers.get("x-crafter-signature"),
        secret: "purge-hmac-secret",
        nowSec: Math.floor(now.getTime() / 1000),
      }),
    ).toBe(true)
  })
})
