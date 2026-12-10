import { afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"

/**
 * `lib/source` is a fumadocs macro that only resolves inside the bundler, so the
 * docs corpus is stubbed here and the rest of the sitemap builder runs for real.
 */
mock.module("@/lib/source", () => ({
  source: {
    getPages: () => [
      { slugs: ["install"], url: "/en/docs/install", data: { title: "Install" } },
    ],
  },
}))

/** Real content dates are months old, so shift them into the IndexNow window. */
const today = new Date().toISOString().slice(0, 10)
mock.module("@/lib/freshness", () => ({ CONTENT_UPDATED: today, DOCS_UPDATED: today }))

/** Ships come from the API; a fixed page keeps the test offline. */
const ship = {
  slug: "sitemap-ship",
  publishedAt: new Date().toISOString(),
  lastActivityAt: new Date().toISOString(),
  owner: { handle: "railly" },
}
mock.module("@/lib/ships", () => ({
  listAllShips: async () => ({ ships: [ship], pagination: null }),
}))

type Call = { url: string; method: string; body: Record<string, unknown> | undefined }

const realFetch = globalThis.fetch
let calls: Call[] = []

function mockFetch(status: number) {
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    return new Response("", { status })
  }) as typeof fetch
}

let sitemapEntries: (typeof import("@/lib/sitemap-entries"))["sitemapEntries"]
let GET: (typeof import("./route"))["GET"]

beforeAll(async () => {
  sitemapEntries = (await import("@/lib/sitemap-entries")).sitemapEntries
  GET = (await import("./route")).GET
})

beforeEach(() => {
  calls = []
  delete process.env.CRON_SECRET
})

afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.CRON_SECRET
})

describe("sitemapEntries", () => {
  test("returns a flat array of entries with absolute urls", async () => {
    const entries = await sitemapEntries()

    expect(Array.isArray(entries)).toBe(true)
    expect(entries.length).toBeGreaterThan(0)
    for (const entry of entries) {
      expect(typeof entry.url).toBe("string")
      expect(entry.url.startsWith("https://")).toBe(true)
    }
    expect(entries.some((entry) => entry.url.includes("/ships/sitemap-ship"))).toBe(true)
    expect(entries.some((entry) => entry.url.includes("/crafters/railly"))).toBe(true)
  })
})

describe("GET /api/indexnow", () => {
  test("rejects requests that do not carry the cron secret", async () => {
    process.env.CRON_SECRET = "s".repeat(16)
    mockFetch(200)

    const response = await GET(new Request("https://crafter.run/api/indexnow"))

    expect(response.status).toBe(401)
    expect(calls).toHaveLength(0)
  })

  test("submits the recently modified urls", async () => {
    mockFetch(200)

    const response = await GET(new Request("https://crafter.run/api/indexnow"))
    const body = (await response.json()) as { submitted: number; status: number }

    expect(response.status).toBe(200)
    expect(body.status).toBe(200)
    expect(body.submitted).toBeGreaterThan(0)
    expect(calls).toHaveLength(1)

    const [call] = calls
    expect(call.url).toBe("https://api.indexnow.org/indexnow")
    expect(call.method).toBe("POST")
    expect(call.body?.host).toBe("crafter.run")
    expect(Array.isArray(call.body?.urlList)).toBe(true)
    const urlList = call.body?.urlList as string[]
    expect(urlList).toHaveLength(body.submitted)
    expect(urlList.every((url) => typeof url === "string" && url.startsWith("https://"))).toBe(true)
    expect(urlList.some((url) => new URL(url).pathname === "/en")).toBe(true)
  })

  test("reports an upstream failure as a bad gateway", async () => {
    mockFetch(500)

    const response = await GET(new Request("https://crafter.run/api/indexnow"))

    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ submitted: 0, status: 500 })
  })
})
