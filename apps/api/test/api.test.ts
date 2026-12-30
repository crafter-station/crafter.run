import { describe, expect, spyOn, test } from "bun:test"
import {
  countryCodeToFlagEmoji,
  editableShipLinkSchema,
  formatLocationLabel,
  formatProfileLocationLine,
  memberProfileSchema,
  searchProfileCities,
  shipDraftInputSchema,
  shipSummarySchema,
  updateShipDraftRequestSchema,
  updatePublishedShipRequestSchema,
  upsertMemberRequestSchema,
} from "@crafter/contracts"

import app, { hasPgErrorCode, mapFailure } from "../src/index"
import { moderateShip } from "../src/moderation"

function request(pathOrUrl: string, init?: RequestInit) {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `http://localhost${pathOrUrl}`
  return app.fetch(new Request(url, init))
}

describe("Crafter API", () => {
  test("reports health", async () => {
    const response = await request("/health")
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "ok" })
  })

  test("returns structured validation errors", async () => {
    const response = await request("/v1/ship-drafts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: "validation_error" } })
  })

  test("requires explicit publish confirmation", async () => {
    const response = await request("/v1/ship-drafts/71fcfa4f-31c8-4660-bad9-0b73875a2580/publish", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm: false }),
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: "validation_error" } })
  })

  test("validates Ship updates", async () => {
    const response = await request("/v1/ships/example-ship/updates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "", description: "no" }),
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: "validation_error" } })
  })

  test("preserves social post query strings", () => {
    const input = shipDraftInputSchema.parse({
      slug: "video-ship",
      name: "Video Ship",
      tagline: "A Ship announced with a video",
      description: "A sufficiently detailed description for this video-backed Ship.",
      socialPostUrl: "https://www.youtube.com/watch?v=abc123&t=10",
    })
    expect(input.socialPostUrl).toBe("https://www.youtube.com/watch?v=abc123&t=10")
  })

  test("does not default optional URLs on partial draft updates", () => {
    expect(updateShipDraftRequestSchema.parse({ tagline: "An updated Ship tagline" })).toEqual({
      tagline: "An updated Ship tagline",
    })
  })

  test("requires a revision and a change for published Ship edits", () => {
    expect(
      updatePublishedShipRequestSchema.safeParse({ expectedUpdatedAt: new Date().toISOString() })
        .success,
    ).toBe(false)
    expect(
      updatePublishedShipRequestSchema.safeParse({
        tagline: "An updated Ship tagline",
        expectedUpdatedAt: new Date().toISOString(),
      }).success,
    ).toBe(true)
  })

  test("validates published Ship edits before authentication", async () => {
    const response = await request("/v1/ships/example-ship", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ expectedUpdatedAt: new Date().toISOString() }),
    })
    expect(response.status).toBe(400)
  })

  test("validates Ship votes", async () => {
    const response = await request("/v1/ships/example-ship/vote", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: "yes" }),
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: "validation_error" } })
  })

  test("requires authentication to vote for a Ship", async () => {
    const response = await request("/v1/ships/example-ship/vote", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: true }),
    })
    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } })
  })

  test("publishes protected resource metadata pointing at the authorization server", async () => {
    const response = await request("http://api.crafter.run/.well-known/oauth-protected-resource")
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      resource: "http://api.crafter.run",
      authorization_servers: ["https://clerk.crafter.run"],
      bearer_methods_supported: ["header"],
    })
  })

  test("points a rejected request at the metadata it needs to authenticate", async () => {
    const anonymous = await request("http://api.crafter.run/v1/ships/example-ship/vote", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: true }),
    })
    expect(anonymous.status).toBe(401)
    expect(anonymous.headers.get("WWW-Authenticate")).toBe(
      'Bearer realm="Crafter API", resource_metadata="http://api.crafter.run/.well-known/oauth-protected-resource"',
    )

    // A token that was sent and rejected is a different failure from no token
    // at all, and RFC 6750 wants the distinction on the wire.
    const rejected = await request("http://api.crafter.run/v1/ships/example-ship/vote", {
      method: "PUT",
      headers: { "content-type": "application/json", authorization: "Bearer not-a-real-token" },
      body: JSON.stringify({ active: true }),
    })
    expect(rejected.status).toBe(401)
    expect(rejected.headers.get("WWW-Authenticate")).toContain('error="invalid_token"')
  })

  test("leaves successful responses without an authentication challenge", async () => {
    const response = await request("http://api.crafter.run/health")
    expect(response.status).toBe(200)
    expect(response.headers.get("WWW-Authenticate")).toBeNull()
  })

  test("reports an unavailable repository as 503", async () => {
    const previous = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    try {
      const response = await request("/v1/ships")
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({ error: { code: "service_unavailable" } })
    } finally {
      consoleError.mockRestore()
      if (previous) process.env.DATABASE_URL = previous
    }
  })

  test("rejects out-of-range ship paging before touching the database", async () => {
    for (const query of ["limit=0", "limit=101", "offset=-1", "limit=abc", "handle=A"]) {
      const response = await request(`/v1/ships?${query}`)
      expect(response.status).toBe(400)
    }
  })

  test("reports an unavailable member directory as 503", async () => {
    const previous = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    try {
      const response = await request("/v1/members")
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({ error: { code: "service_unavailable" } })
    } finally {
      consoleError.mockRestore()
      if (previous) process.env.DATABASE_URL = previous
    }
  })

  test("serves an OpenAPI document covering the versioned routes", async () => {
    const response = await request("/openapi.json")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toContain("application/json")
    const document = (await response.json()) as {
      openapi: string
      info: { title: string }
      paths: Record<string, unknown>
      components: { securitySchemes: Record<string, { type: string; scheme: string }> }
    }
    expect(document.openapi).toBe("3.1.0")
    expect(document.info.title).toBe("Crafter API")
    expect(document.paths).toHaveProperty("/v1/ships")
    expect(document.paths).toHaveProperty("/v1/ships/{slug}")
    expect(document.paths).toHaveProperty("/v1/me")
    expect(document.components.securitySchemes.bearerAuth).toMatchObject({
      type: "http",
      scheme: "bearer",
    })
  })

  test("allows the station origin and denies unrelated origins on preflight", async () => {
    const allowed = await request("/v1/ships", {
      method: "OPTIONS",
      headers: {
        origin: "https://crafter.run",
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization",
      },
    })
    expect(allowed.status).toBe(204)
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://crafter.run")
    expect(allowed.headers.get("access-control-allow-headers")).toContain("Idempotency-Key")

    const denied = await request("/v1/ships", {
      method: "OPTIONS",
      headers: { origin: "https://evil.example", "access-control-request-method": "GET" },
    })
    expect(denied.status).toBe(204)
    expect(denied.headers.get("access-control-allow-origin")).toBeNull()
  })

  test("returns a request ID, echoes a safe one, and stamps security headers", async () => {
    const generated = await request("/health")
    expect(generated.headers.get("X-Request-Id")).toBeTruthy()
    expect(generated.headers.get("cross-origin-resource-policy")).toBe("cross-origin")
    expect(generated.headers.get("x-content-type-options")).toBe("nosniff")

    const echoed = await request("/health", { headers: { "x-request-id": "abc-123" } })
    expect(echoed.headers.get("X-Request-Id")).toBe("abc-123")
  })

  test("reports unknown routes with the shared error envelope", async () => {
    const response = await request("/v1/nope")
    expect(response.status).toBe(404)
    const body = (await response.json()) as {
      error: { code: string; message: string; requestId: string }
    }
    expect(body.error).toEqual({
      code: "not_found",
      message: "The requested resource does not exist.",
      requestId: response.headers.get("X-Request-Id") as string,
    })
  })

  test("keeps the protected resource metadata readable from any origin", async () => {
    const response = await request("/.well-known/oauth-protected-resource")
    expect(response.status).toBe(200)
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*")
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600")
  })

  test("keeps the wildcard for allowed and external origins on the metadata document", async () => {
    for (const origin of ["https://crafter.run", "https://mcp-client.example"]) {
      const response = await request("/.well-known/oauth-protected-resource", {
        headers: { origin },
      })
      expect(response.status).toBe(200)
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*")
      // A wildcard response must not be cached per origin.
      expect(response.headers.get("vary")).toBeNull()
      expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600")
    }

    const preflight = await request("/.well-known/oauth-protected-resource", {
      method: "OPTIONS",
      headers: { origin: "https://mcp-client.example", "access-control-request-method": "GET" },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*")
    expect(preflight.headers.get("Access-Control-Allow-Methods")).toContain("GET")
  })

  test("rejects a JSON body over the 1 MiB route limit", async () => {
    const response = await request("/v1/ship-drafts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: "a".repeat(1024 * 1024),
        name: "Too large",
        tagline: "A body that should never reach the handler",
        description: "A sufficiently detailed description.",
      }),
    })
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ error: { code: "body_too_large" } })
  })
})

describe("Failure mapping", () => {
  test("treats a Drizzle-wrapped duplicate key as a conflict", () => {
    expect(hasPgErrorCode({ code: "23505" }, "23505")).toBe(true)
    expect(mapFailure({ code: "23505" })).toMatchObject({ status: 409, code: "conflict" })

    const wrapped = Object.assign(new Error("insert failed", { cause: { code: "23505" } }), {
      name: "DrizzleQueryError",
    })
    expect(mapFailure(wrapped)).toMatchObject({ status: 409, code: "conflict" })
  })

  test("treats a plain Drizzle failure as an unavailable repository", () => {
    const failure = Object.assign(new Error("connection reset"), { name: "DrizzleQueryError" })
    expect(hasPgErrorCode(failure, "23505")).toBe(false)
    expect(mapFailure(failure)).toMatchObject({ status: 503, code: "service_unavailable" })
  })

  test("walks the cause chain safely and defaults to an internal error", () => {
    const cyclic: { cause?: unknown } = {}
    cyclic.cause = cyclic
    expect(hasPgErrorCode(cyclic, "23505")).toBe(false)
    expect(mapFailure(new Error("boom"))).toMatchObject({ status: 500, code: "internal_error" })
  })
})

describe("Ship featuring", () => {
  const summary = {
    id: "5f1c2f0e-5d3a-4c5e-9a53-0d6a2b1b7c11",
    slug: "example-ship",
    name: "Example",
    tagline: "An example Ship",
    imageUrl: null,
    socialPostUrl: null,
    owner: { handle: "test-crafter", displayName: "Test Crafter", avatarUrl: null },
    links: [],
    publishedAt: "2026-01-01T00:00:00.000Z",
  }

  test("featuredAt is optional and nullable so an older API still parses", () => {
    expect(shipSummarySchema.parse(summary).featuredAt).toBeUndefined()
    expect(shipSummarySchema.parse({ ...summary, featuredAt: null }).featuredAt).toBeNull()
    expect(
      shipSummarySchema.parse({ ...summary, featuredAt: "2026-02-01T00:00:00.000Z" }).featuredAt,
    ).toBe("2026-02-01T00:00:00.000Z")
  })
})

describe("Ship moderation", () => {
  test("deterministically rejects exposed credentials", async () => {
    const previous = process.env.OPENAI_API_KEY
    delete process.env.OPENAI_API_KEY
    try {
      const result = await moderateShip({
        name: "Unsafe Ship",
        tagline: "Contains a leaked credential",
        description: "Accidentally included sk_live_1234567890abcdef in this public description.",
      })
      expect(result.allowed).toBe(false)
    } finally {
      if (previous) process.env.OPENAI_API_KEY = previous
    }
  })
})

describe("Ship link identity", () => {
  test("normalizes equivalent repository URLs", () => {
    const first = editableShipLinkSchema.parse({
      type: "repository",
      url: "https://GitHub.com/Crafter/Repo.git/?utm_source=test",
    })
    const second = editableShipLinkSchema.parse({
      type: "repository",
      url: "https://github.com/crafter/repo",
    })
    expect(first.url).toBe(second.url)
  })
})

describe("Crafter profiles", () => {
  test("normalizes profile links and roles", () => {
    const profile = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      githubUrl: "https://GitHub.com/Test-Crafter/",
      gitlabUrl: "https://GitLab.com/Test-Crafter/",
      rolesOpenTo: [" Engineer ", "Engineer", "Designer"],
      isJobSeeking: true,
    })

    expect(profile.githubUrl).toBe("https://github.com/test-crafter")
    expect(profile.gitlabUrl).toBe("https://gitlab.com/Test-Crafter")
    expect(profile.rolesOpenTo).toEqual(["Engineer", "Designer"])
    expect(profile.isJobSeeking).toBe(true)
  })

  test("rejects social links from the wrong platform", () => {
    const result = upsertMemberRequestSchema.safeParse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      githubUrl: "https://example.com/test-crafter",
    })

    expect(result.success).toBe(false)
  })

  test("keeps omitted optional profile fields distinguishable from explicit clearing", () => {
    const omitted = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
    })
    const cleared = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      githubUrl: null,
      gitlabUrl: null,
      rolesOpenTo: [],
      isJobSeeking: false,
    })

    expect(Object.hasOwn(omitted, "githubUrl")).toBe(false)
    expect(Object.hasOwn(omitted, "rolesOpenTo")).toBe(false)
    expect(cleared).toMatchObject({
      githubUrl: null,
      gitlabUrl: null,
      rolesOpenTo: [],
      isJobSeeking: false,
    })
  })

  test("validates private career preferences", () => {
    const profile = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      salaryRange: { min: 80_000, max: 120_000, currency: "usd" },
      workArrangements: ["remote", "hybrid", "remote"],
      onsiteCity: " Lima, Peru ",
      resumeUrl: "https://example.com/resume.pdf?download=1",
    })

    expect(profile.salaryRange).toEqual({ min: 80_000, max: 120_000, currency: "USD" })
    expect(profile.workArrangements).toEqual(["remote", "hybrid"])
    expect(profile.onsiteCity).toBe("Lima, Peru")
    expect(profile.resumeUrl).toBe("https://example.com/resume.pdf?download=1")
  })

  test("rejects an inverted salary range", () => {
    const result = upsertMemberRequestSchema.safeParse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      salaryRange: { min: 120_000, max: 80_000, currency: "USD" },
    })

    expect(result.success).toBe(false)
  })

  test("requires an onsite city for onsite or hybrid work", () => {
    const missingCity = upsertMemberRequestSchema.safeParse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      workArrangements: ["hybrid"],
    })
    const remoteCity = upsertMemberRequestSchema.safeParse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      workArrangements: ["remote"],
      onsiteCity: "Lima, Peru",
    })

    expect(missingCity.success).toBe(false)
    expect(remoteCity.success).toBe(false)
  })

  test("public profiles strip private career preferences", () => {
    const publicProfile = memberProfileSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      avatarUrl: null,
      bio: null,
      githubUrl: null,
      gitlabUrl: null,
      linkedinUrl: null,
      instagramUrl: null,
      xUrl: null,
      primaryWebsiteUrl: null,
      secondaryWebsiteUrl: null,
      currentRole: null,
      rolesOpenTo: [],
      isJobSeeking: true,
      originLocation: {
        city: "Lima",
        region: "Lima",
        country: "Peru",
        countryCode: "PE",
        latitude: null,
        longitude: null,
        placeId: null,
        provider: null,
        confidence: null,
      },
      basedLocation: null,
      createdAt: new Date().toISOString(),
      salaryRange: { min: 80_000, max: 120_000, currency: "USD" },
      workArrangements: ["remote"],
      onsiteCity: "Lima, Peru",
      resumeUrl: "https://example.com/resume.pdf",
    })

    expect(Object.hasOwn(publicProfile, "salaryRange")).toBe(false)
    expect(Object.hasOwn(publicProfile, "resumeUrl")).toBe(false)
    expect(publicProfile.originLocation).toMatchObject({
      city: "Lima",
      country: "Peru",
      countryCode: "PE",
    })
    expect(publicProfile.basedLocation).toBeNull()
  })

  test("accepts structured origin and based locations", () => {
    const profile = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: { city: "Lima", countryCode: "pe" },
      basedLocation: {
        city: "Mexico City",
        country: "Mexico",
        countryCode: "MX",
        region: "Mexico City",
      },
    })

    expect(profile.originLocation).toEqual({
      city: "Lima",
      region: null,
      country: "Peru",
      countryCode: "PE",
    })
    expect(profile.basedLocation).toEqual({
      city: "Mexico City",
      region: "Mexico City",
      country: "Mexico",
      countryCode: "MX",
    })
  })

  test("keeps a single location and treats empty location objects as cleared", () => {
    const basedOnly = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      basedLocation: { city: "Madrid", country: "Spain" },
    })
    const cleared = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: {},
      basedLocation: null,
    })

    expect(Object.hasOwn(basedOnly, "originLocation")).toBe(false)
    expect(basedOnly.basedLocation).toEqual({
      city: "Madrid",
      region: null,
      country: "Spain",
      countryCode: "ES",
    })
    expect(cleared.originLocation).toBeNull()
    expect(cleared.basedLocation).toBeNull()
  })

  test("allows a city-only fallback without guessing the country", () => {
    const profile = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: { city: "Córdoba" },
    })

    expect(profile.originLocation).toEqual({
      city: "Córdoba",
      region: null,
      country: null,
      countryCode: null,
    })
    expect(formatLocationLabel(profile.originLocation)).toBe("Córdoba")
    expect(countryCodeToFlagEmoji(profile.originLocation?.countryCode)).toBeNull()
    expect(formatProfileLocationLine(profile.originLocation, null)).toBe("From Córdoba")
  })

  test("keeps ambiguous cities distinct when country context is present", () => {
    const argentina = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: { city: "Córdoba", country: "Argentina", countryCode: "AR" },
    })
    const spain = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      basedLocation: { city: "Córdoba", country: "Spain", countryCode: "ES" },
    })
    const matches = searchProfileCities("cordoba")

    expect(formatProfileLocationLine(argentina.originLocation, spain.basedLocation)).toBe(
      "🇦🇷 From Córdoba, Argentina · 🇪🇸 Based in Córdoba, Spain",
    )
    expect(matches.map((city) => `${city.city}, ${city.countryCode}`)).toEqual([
      "Córdoba, AR",
      "Córdoba, ES",
    ])
  })

  test("rejects unreliable country codes instead of inventing flags", () => {
    const invalid = upsertMemberRequestSchema.safeParse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: { city: "Nowhere", countryCode: "XX" },
    })

    expect(invalid.success).toBe(false)
    expect(countryCodeToFlagEmoji("XX")).toBeNull()
    expect(countryCodeToFlagEmoji("PE")).toBe("🇵🇪")
  })

  test("keeps country labels consistent with reliable country codes", () => {
    const profile = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: { city: "Lima", country: "Peru", countryCode: "MX" },
    })

    expect(profile.originLocation?.country).toBe("Mexico")
    expect(formatProfileLocationLine(profile.originLocation, null)).toBe("🇲🇽 From Lima, Mexico")
  })

  test("strips client-supplied geocoding metadata from profile writes", () => {
    const profile = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      originLocation: {
        city: "Lima",
        countryCode: "PE",
        latitude: -12.0464,
        longitude: -77.0428,
        placeId: "secret-place",
        provider: "google",
        confidence: 0.9,
      },
    })

    expect(profile.originLocation).toEqual({
      city: "Lima",
      region: null,
      country: "Peru",
      countryCode: "PE",
    })
    expect(profile.originLocation && "latitude" in profile.originLocation).toBe(false)
  })

  test("existing profiles remain valid without location data", () => {
    const omitted = upsertMemberRequestSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
    })
    const publicProfile = memberProfileSchema.parse({
      handle: "test-crafter",
      displayName: "Test Crafter",
      avatarUrl: null,
      bio: null,
      githubUrl: null,
      gitlabUrl: null,
      linkedinUrl: null,
      instagramUrl: null,
      xUrl: null,
      primaryWebsiteUrl: null,
      secondaryWebsiteUrl: null,
      currentRole: null,
      rolesOpenTo: [],
      isJobSeeking: false,
      originLocation: null,
      basedLocation: null,
      createdAt: new Date().toISOString(),
    })

    expect(Object.hasOwn(omitted, "originLocation")).toBe(false)
    expect(Object.hasOwn(omitted, "basedLocation")).toBe(false)
    expect(publicProfile.originLocation).toBeNull()
    expect(publicProfile.basedLocation).toBeNull()
    expect(
      formatProfileLocationLine(publicProfile.originLocation, publicProfile.basedLocation),
    ).toBeNull()
  })
})
