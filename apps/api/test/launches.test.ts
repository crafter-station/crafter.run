import { afterEach, describe, expect, test } from "bun:test"
import {
  createSignalLaunchRequestSchema,
  createSignalRequestSchema,
  publicLaunchItemSchema,
} from "@crafter/contracts"

import app from "../src/index"
import { normalizeApiRoute } from "../src/telemetry"

function request(path: string, init?: RequestInit) {
  return app.fetch(new Request(`http://localhost${path}`, init))
}

function json(method: string, body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  }
}

const originalCronSecret = process.env.CRON_SECRET
const originalDatabaseUrl = process.env.DATABASE_URL

afterEach(() => {
  if (originalCronSecret === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = originalCronSecret
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = originalDatabaseUrl
})

describe("Launch request validation", () => {
  test("rejects dangerous, non-https, private IP, SVG, and wrong-host URLs", () => {
    const base = { slug: "petdex", name: "Petdex" }

    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,hi",
      "http://petdex.dev",
      "https://169.254.169.254/latest",
      "https://localhost/foo",
      "https://127.0.0.1/foo",
      "https://10.0.0.1/foo",
    ]) {
      expect(createSignalLaunchRequestSchema.safeParse({ ...base, websiteUrl: bad }).success).toBe(
        false,
      )
    }

    expect(
      createSignalLaunchRequestSchema.safeParse({
        ...base,
        productHuntUrl: "https://evil.com/posts/petdex",
      }).success,
    ).toBe(false)

    expect(
      createSignalLaunchRequestSchema.safeParse({
        ...base,
        eventUrl: "https://evil.com/hack0-4h9x",
      }).success,
    ).toBe(false)

    expect(
      createSignalLaunchRequestSchema.safeParse({
        ...base,
        logoUrl: "https://example.com/logo.svg",
      }).success,
    ).toBe(false)

    expect(
      createSignalLaunchRequestSchema.safeParse({
        ...base,
        via: "system",
      }).success,
    ).toBe(false)

    for (const reserved of ["sync", "cron", "settings"]) {
      expect(
        createSignalLaunchRequestSchema.safeParse({
          slug: reserved,
          name: "Reserved",
        }).success,
      ).toBe(false)
      expect(
        publicLaunchItemSchema.safeParse({
          id: "lch_abc123def456",
          slug: reserved,
          name: "Legacy",
          logoUrl: null,
          coverUrl: null,
          accentColor: null,
          websiteUrl: "https://crafter.run",
          teaserUrl: null,
          productHuntUrl: null,
          launchAt: "2027-01-03T08:01:00.000Z",
          eventAt: null,
          eventUrl: null,
          teaserDays: 5,
          recapHours: null,
          liveHours: 24,
          priority: 0,
          copy: { es: { tagline: "Frase", description: null }, en: null },
          updatedAt: "2026-12-30T10:00:00.000Z",
        }).success,
      ).toBe(true)
    }

    expect(
      createSignalRequestSchema.safeParse({
        toKind: "group",
        toTarget: "core",
        ask: "confirm",
        title: "Test spoofed system via",
        dueAt: "2027-01-03T15:00:00.000Z",
        via: "system",
      }).success,
    ).toBe(false)
  })
})

describe("Launches HTTP surface and OpenAPI", () => {
  test("answers 401 with WWW-Authenticate on every private launch route and GET /v1/signals/me", async () => {
    const cases: [string, RequestInit?][] = [
      ["/v1/signals/me"],
      ["/v1/signals/launches"],
      ["/v1/signals/launches", json("POST", { slug: "petdex", name: "Petdex" })],
      ["/v1/signals/launches/sync/runs"],
      ["/v1/signals/launches/sync", { method: "POST" }],
      ["/v1/signals/launches/settings"],
      [
        "/v1/signals/launches/settings",
        json("PATCH", { expectedVersion: 1, defaultTeaserDays: 5 }),
      ],
      ["/v1/signals/launches/petdex"],
      ["/v1/signals/launches/petdex", json("PATCH", { expectedVersion: 1, name: "Petdex 2" })],
      ["/v1/signals/launches/petdex/publish", json("POST", { expectedVersion: 1 })],
      ["/v1/signals/launches/petdex/pause", json("POST", { expectedVersion: 1 })],
      [
        "/v1/signals/launches/petdex/drop",
        json("POST", { expectedVersion: 1, reason: "Postponed" }),
      ],
      ["/v1/signals/launches/petdex/restore", json("POST", { expectedVersion: 1 })],
      [
        "/v1/signals/launches/petdex/ship",
        json("POST", { expectedVersion: 1, shipSlug: "petdex" }),
      ],
    ]

    for (const [path, init] of cases) {
      const response = await request(path, init)
      expect(response.status, `${init?.method ?? "GET"} ${path}`).toBe(401)
      expect(response.headers.get("WWW-Authenticate"), path).toContain("Bearer")
    }
  })

  test("rejects invalid slug or scope before auth and DB", async () => {
    const badScope = await request("/v1/signals/launches?scope=bogus")
    expect(badScope.status).toBe(400)

    const badSlug = await request("/v1/signals/launches/NOT_VALID")
    expect(badSlug.status).toBe(400)

    const badLimit = await request("/v1/signals/launches/sync/runs?limit=999")
    expect(badLimit.status).toBe(400)

    const badSettings = await request(
      "/v1/signals/launches/settings",
      json("PATCH", { expectedVersion: 1, defaultTeaserDays: 61 }),
    )
    expect(badSettings.status).toBe(400)
  })

  test("public launches feed keeps wildcard CORS, rejects bad query, and ignores Authorization", async () => {
    delete process.env.DATABASE_URL

    const preflight = await request("/v1/launches/public", {
      method: "OPTIONS",
      headers: { Origin: "https://external-site.example" },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*")

    const badFlag = await request("/v1/launches/public?includeEnded=maybe")
    expect(badFlag.status).toBe(400)

    // Even with a bogus Authorization header, it must never answer 401; without DB it fails closed 503.
    const noDb = await request("/v1/launches/public", {
      headers: { Authorization: "Bearer bogus", Origin: "https://launchcard.crafter.run" },
    })
    expect(noDb.status).toBe(503)
    expect(noDb.headers.get("Access-Control-Allow-Origin")).toBe("*")
  })

  test("allows launchcard.crafter.run on CORS preflight", async () => {
    const preflight = await request("/v1/signals/me", {
      method: "OPTIONS",
      headers: {
        Origin: "https://launchcard.crafter.run",
        "Access-Control-Request-Method": "GET",
      },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://launchcard.crafter.run",
    )
  })

  test("cron sync enforces CRON_SECRET and dryRun validation", async () => {
    delete process.env.CRON_SECRET
    expect((await request("/v1/signals/launches/cron/sync", { method: "POST" })).status).toBe(503)

    process.env.CRON_SECRET = "super-secret"
    expect((await request("/v1/signals/launches/cron/sync", { method: "POST" })).status).toBe(401)
    expect(
      (
        await request("/v1/signals/launches/cron/sync", {
          method: "POST",
          headers: { Authorization: "Bearer wrong" },
        })
      ).status,
    ).toBe(401)
    expect(
      (
        await request("/v1/signals/launches/cron/sync?dryRun=yes", {
          method: "POST",
          headers: { Authorization: "Bearer super-secret" },
        })
      ).status,
    ).toBe(400)
  })

  test("OpenAPI lists public and private launches routes plus GET /v1/signals/me", async () => {
    const response = await request("/openapi.json")
    expect(response.status).toBe(200)
    const spec = (await response.json()) as {
      paths: Record<string, Record<string, { tags?: string[]; security?: unknown[] }>>
    }
    expect(spec.paths["/v1/launches/public"]?.get?.tags).toEqual(["Launches"])
    expect(spec.paths["/v1/launches/public"]?.get?.security).toBeUndefined()
    expect(spec.paths["/v1/signals/me"]?.get?.security).toEqual([{ bearerAuth: [] }])
    expect(spec.paths["/v1/signals/launches"]?.get?.security).toEqual([{ bearerAuth: [] }])
    expect(spec.paths["/v1/signals/launches/settings"]?.get?.security).toEqual([{ bearerAuth: [] }])
    expect(spec.paths["/v1/signals/launches/settings"]?.patch?.security).toEqual([
      { bearerAuth: [] },
    ])
    expect(spec.paths["/v1/signals/launches/{slug}/publish"]?.post?.security).toEqual([
      { bearerAuth: [] },
    ])
    expect(spec.paths["/v1/signals/launches/cron/sync"]).toBeUndefined()
  })

  test("telemetry normalizes launch slug routes without collapsing sync, cron or settings", () => {
    expect(normalizeApiRoute("POST", "/v1/signals/launches/petdex/publish")).toBe(
      "POST /v1/signals/launches/:slug/publish",
    )
    expect(normalizeApiRoute("POST", "/v1/signals/launches/sync")).toBe(
      "POST /v1/signals/launches/sync",
    )
    expect(normalizeApiRoute("POST", "/v1/signals/launches/cron/sync")).toBe(
      "POST /v1/signals/launches/cron/sync",
    )
    expect(normalizeApiRoute("GET", "/v1/signals/launches/settings")).toBe(
      "GET /v1/signals/launches/settings",
    )
    expect(normalizeApiRoute("PATCH", "/v1/signals/launches/settings")).toBe(
      "PATCH /v1/signals/launches/settings",
    )
  })
})
