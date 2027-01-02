import { describe, expect, spyOn, test } from "bun:test"
import {
  signalInventoryListResponseSchema,
  upsertSignalAssetRequestSchema,
} from "@crafter/contracts"
import type { teamAssets } from "@crafter/db/schema"

import app from "../src/index"
import { createSignal, type SignalViewerRecord } from "../src/signals"
import {
  canReadAsset,
  isCoreMeetingSourceUrl,
  isCoreSignalViewer,
  matchesMeetingSourceUrl,
  projectAssetForViewer,
  projectAssetsForViewer,
} from "../src/signals-core"

type AssetRow = typeof teamAssets.$inferSelect

const core = { active: true, role: "core", scopes: ["core"] }
const crew = { active: true, role: "crew", scopes: ["crew:hack0"] }

const assetRow: AssetRow = {
  id: "3f2b6c2e-0f4a-4d1a-8f5c-1c1a3a5b7c9d",
  slug: "figma",
  kind: "tool",
  name: "Figma",
  url: "https://www.figma.com",
  status: "alive",
  visibility: "crew",
  owner: "railly",
  access: ["core", "crew:hack0"],
  perk: "Team plan seats",
  notes: "Design files for the Station site",
  secretRef: "1Password / Core vault",
  verifiedAt: "2026-12-23T18:00:00.000Z",
  verifiedBy: "railly",
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-23T18:00:00.000Z",
}

const meetingBody = {
  slug: "2026-12-23",
  title: "Reunión Core",
  heldAt: "2026-12-23T18:00:00.000Z",
  durationMinutes: 60,
  summary: "Weekly Core sync",
  attendees: ["railly"],
  body: "Notes body",
  transcript: null,
  notify: false,
}

const assetBody = {
  slug: "figma",
  kind: "tool",
  name: "Figma",
  url: "https://www.figma.com",
  status: "alive",
  visibility: "crew",
  access: ["core"],
}

function json(init: { method: string; body: unknown }): RequestInit {
  return {
    method: init.method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(init.body),
  }
}

function request(pathOrUrl: string, init?: RequestInit) {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `http://localhost${pathOrUrl}`
  return app.fetch(new Request(url, init))
}

describe("Core Signals access", () => {
  test("only an active Core member with the core scope is Core", () => {
    expect(isCoreSignalViewer(core)).toBe(true)
    expect(isCoreSignalViewer({ active: false, role: "core", scopes: ["core"] })).toBe(false)
    expect(isCoreSignalViewer(crew)).toBe(false)
    expect(isCoreSignalViewer({ active: true, role: "core", scopes: ["crew:hack0"] })).toBe(false)
  })

  test("an inactive member reads nothing, whatever their role", () => {
    const inactive = { active: false, role: "core", scopes: ["core"] }
    expect(canReadAsset(inactive, { visibility: "public" })).toBe(false)
    expect(canReadAsset(inactive, { visibility: "core" })).toBe(false)
  })

  test("Core reads every visibility, Crew only public and crew assets", () => {
    for (const visibility of ["public", "crew", "core"]) {
      expect(canReadAsset(core, { visibility })).toBe(true)
    }
    expect(canReadAsset(crew, { visibility: "public" })).toBe(true)
    expect(canReadAsset(crew, { visibility: "crew" })).toBe(true)
    expect(canReadAsset(crew, { visibility: "core" })).toBe(false)
  })

  test("Core keeps the password-manager reference and Crew never sees it", () => {
    expect(projectAssetForViewer(core, assetRow).secretRef).toBe("1Password / Core vault")
    expect(projectAssetForViewer(crew, assetRow).secretRef).toBeNull()
    expect(projectAssetForViewer(crew, { ...assetRow, visibility: "public" }).secretRef).toBeNull()
  })

  test("projects an asset without leaking row internals", () => {
    const asset = projectAssetForViewer(core, assetRow)
    expect(asset).toEqual({
      slug: "figma",
      kind: "tool",
      name: "Figma",
      url: "https://www.figma.com",
      status: "alive",
      visibility: "crew",
      owner: "railly",
      access: ["core", "crew:hack0"],
      perk: "Team plan seats",
      notes: "Design files for the Station site",
      secretRef: "1Password / Core vault",
      verifiedAt: "2026-12-23T18:00:00.000Z",
      verifiedBy: "railly",
      updatedAt: "2026-12-23T18:00:00.000Z",
    })
    expect(asset).not.toHaveProperty("id")
    expect(asset).not.toHaveProperty("createdAt")
  })
})

describe("Inventory list tolerance", () => {
  test("keeps the good rows on both sides of a legacy row and logs fields only", () => {
    const logged = spyOn(console, "error").mockImplementation(() => {})
    try {
      const assets = projectAssetsForViewer(core, [
        assetRow,
        { ...assetRow, slug: "x", name: "Legacy" },
        { ...assetRow, slug: "notion", name: "Notion" },
      ])

      expect(assets.map((asset) => asset.slug)).toEqual(["figma", "notion"])
      const parsed = signalInventoryListResponseSchema.parse({
        assets,
        canEdit: true,
        untrustedContent: true,
      })
      expect(parsed.assets.map((asset) => asset.slug)).toEqual(["figma", "notion"])

      expect(logged).toHaveBeenCalledTimes(1)
      expect(logged.mock.calls[0]?.[0]).toBe("inventory_row_invalid")
      expect(logged.mock.calls[0]?.[1]).toEqual({ paths: ["slug"] })
      // The row identity is Core-only, so not even the slug may reach the log.
      expect(JSON.stringify(logged.mock.calls)).not.toContain("Legacy")
      expect(JSON.stringify(logged.mock.calls)).not.toContain('"x"')
    } finally {
      logged.mockRestore()
    }
  })

  test("an unreadable timestamp skips that row instead of crashing the list", () => {
    const logged = spyOn(console, "error").mockImplementation(() => {})
    try {
      const assets = projectAssetsForViewer(core, [
        assetRow,
        { ...assetRow, slug: "stale", updatedAt: new Date(Number.NaN) as unknown as string },
        { ...assetRow, slug: "notion", name: "Notion" },
      ])

      expect(assets.map((asset) => asset.slug)).toEqual(["figma", "notion"])
      expect(logged).toHaveBeenCalledTimes(1)
      expect(logged.mock.calls[0]?.[1]).toEqual({ paths: ["row"] })
    } finally {
      logged.mockRestore()
    }
  })

  test("a fully valid list logs nothing", () => {
    const logged = spyOn(console, "error").mockImplementation(() => {})
    try {
      expect(projectAssetsForViewer(crew, [assetRow]).map((asset) => asset.slug)).toEqual(["figma"])
      expect(logged).not.toHaveBeenCalled()
    } finally {
      logged.mockRestore()
    }
  })

  test("Crew still loses the password-manager reference through the list projection", () => {
    const [forCrew] = projectAssetsForViewer(crew, [{ ...assetRow, visibility: "crew" }])
    const [forCore] = projectAssetsForViewer(core, [{ ...assetRow, visibility: "crew" }])
    expect(forCrew?.secretRef).toBeNull()
    expect(forCore?.secretRef).toBe("1Password / Core vault")
  })
})

describe("Meeting source links", () => {
  const slug = "2026-12-23"

  test("matches the native signals link and the legacy Core path", () => {
    expect(
      matchesMeetingSourceUrl(
        "https://crafter.run/es/signals?section=meetings&meeting=2026-12-23",
        slug,
      ),
    ).toBe(true)
    expect(matchesMeetingSourceUrl("https://crafter.run/es/core/meetings/2026-12-23", slug)).toBe(
      true,
    )
    expect(matchesMeetingSourceUrl("https://crafter.run/core/meetings/2026-12-23/", slug)).toBe(
      true,
    )
  })

  test("rejects a slug that only shares a prefix, and unrelated links", () => {
    expect(
      matchesMeetingSourceUrl(
        "https://crafter.run/es/signals?section=meetings&meeting=2026-12-23-extra",
        slug,
      ),
    ).toBe(false)
    expect(
      matchesMeetingSourceUrl("https://crafter.run/es/core/meetings/2026-12-23-extra", slug),
    ).toBe(false)
    expect(matchesMeetingSourceUrl("https://github.com/crafter-station/issue-graph", slug)).toBe(
      false,
    )
    expect(matchesMeetingSourceUrl(null, slug)).toBe(false)
    expect(matchesMeetingSourceUrl("not a url", slug)).toBe(false)
  })

  test("rejects a foreign host that copies the meeting query or path", () => {
    expect(matchesMeetingSourceUrl("https://other.example/?meeting=2026-12-23", slug)).toBe(false)
    expect(matchesMeetingSourceUrl("https://evil.example/core/meetings/2026-12-23", slug)).toBe(
      false,
    )
    expect(
      matchesMeetingSourceUrl("https://crafter.run.evil.example/core/meetings/2026-12-23", slug),
    ).toBe(false)
  })

  test("recognizes any link that points at Core meeting content on our own host", () => {
    expect(
      isCoreMeetingSourceUrl("https://crafter.run/es/signals?section=meetings&meeting=x"),
    ).toBe(true)
    expect(isCoreMeetingSourceUrl("https://www.crafter.run/es/core/meetings/2026-12-23")).toBe(true)
    expect(
      isCoreMeetingSourceUrl("https://crafter.run/es/core/meetings/2026-12-23#transcript"),
    ).toBe(true)
  })

  test("ignores meeting-shaped links on other hosts, empty queries and plain pages", () => {
    expect(isCoreMeetingSourceUrl("https://other.example/?meeting=2026-12-23")).toBe(false)
    expect(isCoreMeetingSourceUrl("https://evil.example/core/meetings/2026-12-23")).toBe(false)
    expect(isCoreMeetingSourceUrl("https://crafter.run/es/signals?section=meetings")).toBe(false)
    expect(isCoreMeetingSourceUrl("https://crafter.run/es/signals?meeting=")).toBe(false)
    expect(isCoreMeetingSourceUrl("https://crafter.run/es/signals?signal=sig_abc123")).toBe(false)
    expect(isCoreMeetingSourceUrl(null)).toBe(false)
    expect(isCoreMeetingSourceUrl("not a url")).toBe(false)
  })
})

describe("Core meeting links stay in Core signals", () => {
  const crewViewer = (scope: "crew:hack0" | "crew:research"): SignalViewerRecord => ({
    clerkUserId: "u_tarmeno",
    handle: "tarmeno",
    displayName: "Carlos Tarmeno",
    role: "crew",
    scopes: [scope],
    timezone: "America/Lima",
    phoneE164: null,
    email: null,
    emailMode: "digest",
    quietHoursEnabled: true,
    quietStartHour: 22,
    quietEndHour: 8,
    hidePushPreview: false,
    pushSubscriptionCount: 0,
    active: true,
    lastCursorSeq: 0,
  })

  const dueAt = () => new Date(Date.now() + 6 * 3_600_000).toISOString()

  async function refuseLink(scope: "crew:hack0" | "crew:research", sourceUrl: string) {
    const previous = process.env.DATABASE_URL
    // The guard runs before any query, so an unreachable URL proves nothing was attempted.
    process.env.DATABASE_URL = "postgres://crafter:crafter@127.0.0.1:1/crafter"
    try {
      return await createSignal(crewViewer(scope), {
        toKind: "group",
        toTarget: scope === "crew:hack0" ? "hack0" : "research",
        scope,
        ask: "confirm",
        title: "Link a meeting",
        body: null,
        sourceUrl,
        dueAt: dueAt(),
        via: "web",
      })
    } finally {
      if (previous === undefined) delete process.env.DATABASE_URL
      else process.env.DATABASE_URL = previous
    }
  }

  test("refuses a Core meeting link on a Crew scope", async () => {
    for (const sourceUrl of [
      "https://crafter.run/es/signals?section=meetings&meeting=2026-12-23",
      "https://crafter.run/es/core/meetings/2026-12-23",
    ]) {
      for (const scope of ["crew:hack0", "crew:research"] as const) {
        const failure = await refuseLink(scope, sourceUrl).then(
          () => null,
          (error: unknown) => error,
        )
        expect({ scope, sourceUrl, error: failure }).toMatchObject({
          scope,
          sourceUrl,
          error: {
            name: "SignalRequestError",
            status: 403,
            code: "forbidden",
            message: "Core meeting links can only be shared in Core signals.",
          },
        })
      }
    }
  })

  test("leaves a foreign meeting-shaped link alone", async () => {
    const failure = await refuseLink(
      "crew:hack0",
      "https://other.example/?meeting=2026-12-23",
    ).then(
      () => null,
      (error: unknown) => error,
    )
    // Past the guard, the call reaches the database: this fixture has none, so it fails there.
    expect(failure).not.toBeNull()
    expect(failure).not.toMatchObject({ code: "forbidden" })
  })
})

describe("Inventory credential ban", () => {
  const base = {
    slug: "figma",
    kind: "tool",
    name: "Figma",
    access: [],
  }

  test("rejects passwords, API keys and GitHub tokens in free-text fields", () => {
    for (const notes of [
      "password: hunter2",
      "pwd=abc",
      "Contraseña: algo",
      "clave = 1234",
      "sk_live_12345678",
      "ghp_abcdefghijklmnopqrstuvwxyz",
    ]) {
      expect(upsertSignalAssetRequestSchema.safeParse({ ...base, notes }).success).toBe(false)
      expect(upsertSignalAssetRequestSchema.safeParse({ ...base, secretRef: notes }).success).toBe(
        false,
      )
    }
  })

  test("accepts a pointer at the password manager", () => {
    const parsed = upsertSignalAssetRequestSchema.safeParse({
      ...base,
      notes: "Rotated every quarter with the team",
      secretRef: "1Password / Core vault",
    })
    expect(parsed.success).toBe(true)
  })
})

describe("Core Meetings and Team Inventory routes", () => {
  test("answers 401 with a challenge on every Core route", async () => {
    const routes: { method: string; path: string; init?: RequestInit }[] = [
      { method: "GET", path: "/v1/signals/meetings" },
      { method: "GET", path: "/v1/signals/meetings/2026-12-23" },
      {
        method: "POST",
        path: "/v1/signals/meetings",
        init: json({ method: "POST", body: meetingBody }),
      },
      { method: "GET", path: "/v1/signals/inventory" },
      {
        method: "POST",
        path: "/v1/signals/inventory",
        init: json({ method: "POST", body: assetBody }),
      },
      {
        method: "PATCH",
        path: "/v1/signals/inventory/figma",
        init: json({ method: "PATCH", body: assetBody }),
      },
      { method: "POST", path: "/v1/signals/inventory/figma/verify" },
    ]

    for (const route of routes) {
      const response = await request(route.path, { ...route.init, method: route.method })
      expect({ route: route.path, status: response.status }).toEqual({
        route: route.path,
        status: 401,
      })
      expect({
        route: route.path,
        challenge: response.headers.get("WWW-Authenticate"),
      }).toMatchObject({
        route: route.path,
        challenge: expect.stringContaining('Bearer realm="Crafter API"'),
      })
      expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } })
    }
  })

  test("rejects an invalid meeting or asset slug before anything else", async () => {
    const invalidMeeting = await request("/v1/signals/meetings/Not_A_Slug")
    expect(invalidMeeting.status).toBe(400)
    expect(await invalidMeeting.json()).toMatchObject({ error: { code: "validation_error" } })

    const invalidAsset = await request(
      "/v1/signals/inventory/Not_A_Slug",
      json({ method: "PATCH", body: assetBody }),
    )
    expect(invalidAsset.status).toBe(400)

    const invalidVerify = await request("/v1/signals/inventory/Not_A_Slug/verify", {
      method: "POST",
    })
    expect(invalidVerify.status).toBe(400)
  })

  test("rejects a meeting publish without a body", async () => {
    const response = await request("/v1/signals/meetings", { method: "POST" })
    expect(response.status).toBe(400)
  })

  test("documents all seven routes under the Signals tag with bearer auth", async () => {
    const response = await request("/openapi.json")
    expect(response.status).toBe(200)
    const spec = (await response.json()) as {
      paths: Record<string, Record<string, { tags?: string[]; security?: unknown[] }>>
      tags: { name: string }[]
    }

    const routes: [string, string][] = [
      ["/v1/signals/meetings", "get"],
      ["/v1/signals/meetings", "post"],
      ["/v1/signals/meetings/{slug}", "get"],
      ["/v1/signals/inventory", "get"],
      ["/v1/signals/inventory", "post"],
      ["/v1/signals/inventory/{slug}", "patch"],
      ["/v1/signals/inventory/{slug}/verify", "post"],
    ]

    for (const [path, method] of routes) {
      const operation = spec.paths[path]?.[method]
      expect({ path, method, found: operation !== undefined }).toEqual({
        path,
        method,
        found: true,
      })
      expect({ path, method, tags: operation?.tags }).toMatchObject({
        path,
        method,
        tags: ["Signals"],
      })
      expect({ path, method, security: operation?.security }).toMatchObject({
        path,
        method,
        security: [{ bearerAuth: [] }],
      })
    }
    expect(spec.tags.map((tag) => tag.name)).toContain("Signals")
  })
})
