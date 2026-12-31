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
  test("parses valid items, strips launch day suffix and ANSI, and drops invalid entries", async () => {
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

  test("fails closed on HTML, oversized bodies, and network/redirect errors", async () => {
    const htmlFetch = (async () =>
      new Response("<html>nope</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch
    expect((await fetchLumaCrafterLaunches(htmlFetch)).status).toBe("schema_error")

    const hugeFetch = (async () =>
      new Response(JSON.stringify({ data: { featured_items: ["x".repeat(600_000)] } }), {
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
