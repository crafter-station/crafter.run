import { describe, expect, test } from "bun:test"

import {
  allocateUniqueSlug,
  canReadLaunch,
  cleanLaunchDisplayName,
  compactLaunchName,
  computeLaunchPhase,
  computeLaunchTiming,
  deriveLaunchStage,
  hasLaunchDateDrift,
  isLaunchExpired,
  launchSignalKey,
  missingForLaunchPublish,
  planLaunchMilestones,
  productHuntDay,
  productHuntLaunchAt,
  projectLaunchForViewer,
  projectPublicLaunch,
  sanitizeImageUrl,
  sanitizeUpstreamText,
  slugFromLaunchName,
  type LaunchRow,
} from "../src/launches-policy"
import { projectSignalSummary, type PolicySignal } from "../src/signals-policy"

const coreViewer = { active: true, role: "core", scopes: ["core"] }
const crewViewer = { active: true, role: "crew", scopes: ["crew:hack0"] }

function makeRow(overrides: Partial<LaunchRow> = {}): LaunchRow {
  return {
    id: "lch_abc123def456",
    slug: "petdex",
    name: "Petdex",
    status: "published",
    origin: "manual",
    targetDate: "2027-01-03",
    launchAt: "2027-01-03T08:01:00.000Z",
    eventAt: "2027-01-03T15:00:00.000Z",
    eventUrl: "https://luma.com/hack0-4h9x",
    lumaEventId: "evt-JxFibbb5bZk7HAr",
    logoUrl: "https://launchcard.crafter.run/media/petdex.webp",
    coverUrl: "https://images.lumacdn.com/uploads/petdex.png",
    accentColor: "#ffe259",
    taglineEs: "Galería pública de mascotas animadas para agentes de código.",
    taglineEn: "Public gallery of animated pets for coding agents.",
    descriptionEs: "Descripción ES",
    descriptionEn: "Description EN",
    websiteUrl: "https://petdex.dev",
    teaserUrl: null,
    productHuntUrl: "https://www.producthunt.com/posts/petdex",
    repoUrl: "https://github.com/crafter-station/petdex",
    teaserDays: null,
    recapHours: null,
    priority: 100,
    ownerId: "user_railly",
    makerName: "Railly Hugo",
    notes: "Core secret notes",
    shipId: null,
    shipLinkMode: null,
    publishedAt: "2026-12-30T10:00:00.000Z",
    publishedBy: "railly",
    droppedAt: null,
    dropReason: null,
    version: 2,
    createdAt: "2026-12-29T10:00:00.000Z",
    updatedAt: "2026-12-30T10:00:00.000Z",
    ...overrides,
  }
}

describe("Product Hunt Pacific time and DST", () => {
  test("computes 00:01 America/Los_Angeles across PST and PDT", () => {
    expect(productHuntLaunchAt("2027-01-03").toISOString()).toBe("2027-01-03T08:01:00.000Z")
    expect(productHuntLaunchAt("2027-03-14").toISOString()).toBe("2027-03-14T08:01:00.000Z")
    expect(productHuntLaunchAt("2027-03-15").toISOString()).toBe("2027-03-15T07:01:00.000Z")
    expect(productHuntLaunchAt("2027-07-04").toISOString()).toBe("2027-07-04T07:01:00.000Z")
    expect(productHuntDay("2027-07-04T07:01:00.000Z")).toBe("2027-07-04")
  })

  test("matches LaunchCard half-open phase intervals exactly", () => {
    const timing = computeLaunchTiming(makeRow())
    expect(timing.teaserAt).toBe("2026-12-29T08:01:00.000Z")
    expect(timing.liveUntil).toBe("2027-01-04T08:01:00.000Z")
    expect(timing.recapUntil).toBe("2027-01-05T08:01:00.000Z")

    expect(computeLaunchPhase(new Date("2026-12-29T08:00:59.999Z"), timing)).toBe("scheduled")
    expect(computeLaunchPhase(new Date("2026-12-29T08:01:00.000Z"), timing)).toBe("teaser")
    expect(computeLaunchPhase(new Date("2027-01-03T08:00:59.999Z"), timing)).toBe("teaser")
    expect(computeLaunchPhase(new Date("2027-01-03T08:01:00.000Z"), timing)).toBe("live")
    expect(computeLaunchPhase(new Date("2027-01-04T08:01:00.000Z"), timing)).toBe("recap")
    expect(computeLaunchPhase(new Date("2027-01-05T08:01:00.000Z"), timing)).toBe("ended")
    expect(isLaunchExpired(new Date("2027-01-05T08:00:59.999Z"), timing)).toBe(false)
    expect(isLaunchExpired(new Date("2027-01-05T08:01:00.000Z"), timing)).toBe(true)

    expect(computeLaunchTiming(makeRow(), 7).teaserAt).toBe("2026-12-27T08:01:00.000Z")
    expect(computeLaunchTiming(makeRow({ teaserDays: 0 }), 5).teaserAt).toBe(
      "2027-01-03T08:01:00.000Z",
    )
    expect(computeLaunchTiming(makeRow({ teaserDays: 2 }), 7).teaserAt).toBe(
      "2027-01-01T08:01:00.000Z",
    )
  })
})

describe("publish gate and stage derivation", () => {
  test("mirrors LaunchCard missingForPublish plus targetDate", () => {
    expect(
      missingForLaunchPublish({
        name: "Petdex",
        slug: "petdex",
        targetDate: "2027-01-03",
        taglineEs: "Mascotas animadas",
        websiteUrl: "https://petdex.dev",
      }),
    ).toEqual([])

    expect(
      missingForLaunchPublish({
        name: "Petdex",
        slug: "petdex",
        targetDate: "2027-01-03",
        taglineEs: "Mascotas animadas",
        teaserUrl: "https://producthunt.com/products/petdex",
        productHuntUrl: "https://www.producthunt.com/posts/petdex",
      }),
    ).toEqual([])

    expect(
      missingForLaunchPublish({
        name: "Petdex",
        slug: "petdex",
        targetDate: null,
        taglineEs: "",
        teaserUrl: "https://producthunt.com/products/petdex",
        productHuntUrl: null,
      }),
    ).toEqual(["targetDate", "taglineEs", "websiteUrl"])
  })

  test("derives shipped once recap/ended has a published Ship", () => {
    expect(deriveLaunchStage({ status: "draft", phase: null, shipStatus: "published" })).toBe(
      "draft",
    )
    expect(deriveLaunchStage({ status: "published", phase: "live", shipStatus: "published" })).toBe(
      "live",
    )
    expect(
      deriveLaunchStage({ status: "published", phase: "recap", shipStatus: "published" }),
    ).toBe("shipped")
    expect(deriveLaunchStage({ status: "published", phase: "ended", shipStatus: "draft" })).toBe(
      "ended",
    )
    expect(deriveLaunchStage({ status: "dropped", phase: "ended", shipStatus: "published" })).toBe(
      "dropped",
    )
  })
})

describe("projection allowlist and RBAC", () => {
  test("public feed projection drops non-published launches and private fields", () => {
    expect(projectPublicLaunch(makeRow({ status: "draft" }))).toBeNull()
    expect(projectPublicLaunch(makeRow({ status: "paused" }))).toBeNull()
    expect(projectPublicLaunch(makeRow({ status: "dropped" }))).toBeNull()

    const pub = projectPublicLaunch(makeRow())
    expect(pub).not.toBeNull()
    expect(pub).not.toHaveProperty("notes")
    expect(pub).not.toHaveProperty("ownerId")
    expect(pub).not.toHaveProperty("dropReason")
    expect(pub).not.toHaveProperty("lumaEventId")
    expect(pub).not.toHaveProperty("shipId")
    expect(pub?.teaserDays).toBe(5)
    expect(pub?.liveHours).toBe(24)
    expect(pub?.copy.es.tagline).toContain("Galería")

    expect(projectPublicLaunch(makeRow(), 7)?.teaserDays).toBe(7)
    expect(projectPublicLaunch(makeRow({ teaserDays: 0 }), 7)?.teaserDays).toBe(0)
    expect(projectPublicLaunch(makeRow({ teaserDays: 2 }), 7)?.teaserDays).toBe(2)
  })

  test("Crew reads only published launches and never sees notes or dropReason", () => {
    expect(canReadLaunch(crewViewer, { status: "draft" })).toBe(false)
    expect(canReadLaunch(crewViewer, { status: "paused" })).toBe(false)
    expect(canReadLaunch(crewViewer, { status: "dropped" })).toBe(false)
    expect(canReadLaunch(crewViewer, { status: "published" })).toBe(true)

    const context = {
      ownersByClerkId: { user_railly: { handle: "railly", displayName: "Railly Hugo" } },
      shipsById: {
        "11111111-1111-1111-1111-111111111111": {
          id: "11111111-1111-1111-1111-111111111111",
          slug: "petdex-draft",
          name: "Petdex Draft",
          status: "draft",
        },
      },
      now: new Date("2027-01-03T12:00:00.000Z"),
    }
    const rowWithDraftShip = makeRow({ shipId: "11111111-1111-1111-1111-111111111111" })
    const coreView = projectLaunchForViewer(coreViewer, rowWithDraftShip, context)
    const crewView = projectLaunchForViewer(crewViewer, rowWithDraftShip, context)
    expect(coreView.notes).toBe("Core secret notes")
    expect(coreView.links.ship?.slug).toBe("petdex-draft")
    expect(crewView.notes).toBeNull()
    expect(crewView.dropReason).toBeNull()
    expect(crewView.links.ship).toBeNull()
    expect(coreView.flags.slugLocked).toBe(true)
  })
})

describe("upstream sanitization and slug allocation", () => {
  test("strips ANSI escapes, control chars and bidi overrides", () => {
    expect(sanitizeUpstreamText("\x1b[31mPetdex\x1b[0m\u202E\n\t launch", 80)).toBe("Petdex launch")
    expect(cleanLaunchDisplayName("Petdex launch day")).toBe("Petdex")
    expect(compactLaunchName("Petdex launch day")).toBe("petdex")
    expect(slugFromLaunchName("GPT Chain launch day")).toBe("gpt-chain")
    expect(
      slugFromLaunchName("a".repeat(51) + " extra words that cause hyphen at boundary 52"),
    ).not.toMatch(/-$/)
    expect(allocateUniqueSlug("petdex", new Set(["petdex", "petdex-2"]))).toBe("petdex-3")
    expect(allocateUniqueSlug("settings", new Set())).toBe("settings-2")
    expect(allocateUniqueSlug("sync", new Set())).toBe("sync-2")
    expect(allocateUniqueSlug("cron", new Set())).toBe("cron-2")
    expect(allocateUniqueSlug("a".repeat(55) + "-", new Set(["a".repeat(55)]))).not.toMatch(/--/)
  })

  test("blocks SVG, http and private image URLs", () => {
    expect(sanitizeImageUrl("https://images.lumacdn.com/a.png")).toBe(
      "https://images.lumacdn.com/a.png",
    )
    expect(sanitizeImageUrl("https://example.com/icon.svg")).toBeNull()
    expect(sanitizeImageUrl("http://images.lumacdn.com/a.png")).toBeNull()
    expect(sanitizeImageUrl("https://169.254.169.254/latest")).toBeNull()
  })
})

describe("milestone signal planner", () => {
  test("respects Lima 08:00 quiet hours for launch_day and deduplicates", () => {
    const row = makeRow()
    const base = {
      rows: [row],
      ownersByClerkId: { user_railly: { handle: "railly", active: true } },
      shipsById: {},
      existingKeys: new Set<string>(),
    }

    // 08:05Z = 03:05 Lima -> live, but still before 08:00 Lima.
    const quiet = planLaunchMilestones({ ...base, now: new Date("2027-01-03T08:05:00.000Z") })
    expect(quiet.planned).toHaveLength(0)

    // 13:05Z = 08:05 Lima -> emits launch_day once.
    const morning = planLaunchMilestones({ ...base, now: new Date("2027-01-03T13:05:00.000Z") })
    expect(morning.planned).toHaveLength(1)
    expect(morning.planned[0]?.milestone).toBe("launch_day")
    expect(morning.planned[0]?.toKind).toBe("group")

    // Already emitted -> skipped.
    const deduped = planLaunchMilestones({
      ...base,
      existingKeys: new Set([launchSignalKey(row.id, "launch_day", "2027-01-03")]),
      now: new Date("2027-01-03T14:00:00.000Z"),
    })
    expect(deduped.planned).toHaveLength(0)
  })

  test("detects date drift and plans ship reminder unless linked to published Ship", () => {
    const drifted = makeRow({ eventAt: "2027-01-04T15:00:00.000Z" })
    expect(hasLaunchDateDrift(drifted)).toBe(true)

    const driftPlan = planLaunchMilestones({
      rows: [drifted],
      ownersByClerkId: { user_railly: { handle: "railly", active: true } },
      shipsById: {},
      existingKeys: new Set(),
      now: new Date("2027-01-01T15:00:00.000Z"),
    })
    expect(driftPlan.planned.map((p) => p.milestone)).toEqual(["drift"])

    const recapWithoutShip = planLaunchMilestones({
      rows: [makeRow()],
      ownersByClerkId: { user_railly: { handle: "railly", active: true } },
      shipsById: {},
      existingKeys: new Set(),
      now: new Date("2027-01-04T15:00:00.000Z"),
    })
    expect(recapWithoutShip.planned.map((p) => p.milestone)).toEqual(["ship"])

    const recapWithPublishedShip = planLaunchMilestones({
      rows: [makeRow({ shipId: "11111111-1111-1111-1111-111111111111" })],
      ownersByClerkId: { user_railly: { handle: "railly", active: true } },
      shipsById: { "11111111-1111-1111-1111-111111111111": { status: "published" } },
      existingKeys: new Set(),
      now: new Date("2027-01-04T15:00:00.000Z"),
    })
    expect(recapWithPublishedShip.planned).toHaveLength(0)

    const crewOwnedRecap = planLaunchMilestones({
      rows: [makeRow({ ownerId: "user_crew" })],
      ownersByClerkId: {
        user_crew: { handle: "mayckol", active: true, role: "crew", scopes: ["crew:hack0"] },
      },
      shipsById: {},
      existingKeys: new Set(),
      now: new Date("2027-01-04T15:00:00.000Z"),
    })
    expect(crewOwnedRecap.planned[0]?.toKind).toBe("group")
    expect(crewOwnedRecap.planned[0]?.toTarget).toBe("core")
  })

  test("circuit breaker drops all signals when a run plans more than 5", () => {
    const rows = Array.from({ length: 6 }, (_, i) =>
      makeRow({ id: `lch_00000000000${i}`, slug: `prod-${i}`, name: `Prod ${i}` }),
    )
    const result = planLaunchMilestones({
      rows,
      ownersByClerkId: {},
      shipsById: {},
      existingKeys: new Set(),
      now: new Date("2027-01-03T14:00:00.000Z"),
    })
    expect(result.budgetExceeded).toBe(true)
    expect(result.planned).toHaveLength(0)
    expect(result.skippedCount).toBe(6)
  })
})

describe("signals 1:1 confirm waUrl and system author", () => {
  test("uses recipient phone for 1:1 confirm signals and resolves system:launches", () => {
    const signal: PolicySignal = {
      id: "sig_confirm12345",
      authorId: "user_railly",
      scope: "core",
      audienceIds: ["user_ignacio"],
      toKind: "user",
      toTarget: "ignacio",
      ask: "confirm",
      title: "Sumar a Kekito",
      body: null,
      sourceUrl: null,
      dueAt: "2027-01-02T19:00:00.000Z",
      ownerId: null,
      leaseUntil: null,
      status: "open",
      resolutionNote: null,
      version: 1,
      createdAt: "2026-12-30T19:00:00.000Z",
      updatedAt: "2026-12-30T19:00:00.000Z",
    }
    const members = {
      user_railly: {
        handle: "railly",
        displayName: "Railly",
        phoneE164: "+51963422021",
        active: true,
        scopes: ["core"],
      },
      user_ignacio: {
        handle: "ignacio",
        displayName: "Ignacio Rueda",
        phoneE164: "+51982705024",
        active: true,
        scopes: ["core"],
      },
    }
    const summary = projectSignalSummary(
      { clerkUserId: "user_railly", active: true, scopes: ["core"], lastCursorSeq: 0 },
      signal,
      [],
      members,
      "https://crafter.run",
      new Date("2026-12-30T19:05:00.000Z"),
    )
    expect(summary.waUrl).toContain("https://wa.me/51982705024")

    const systemSummary = projectSignalSummary(
      { clerkUserId: "user_ignacio", active: true, scopes: ["core"], lastCursorSeq: 0 },
      { ...signal, authorId: "system:launches" },
      [],
      members,
      "https://crafter.run",
      new Date("2026-12-30T19:05:00.000Z"),
    )
    expect(systemSummary.authorHandle).toBe("lanzamientos")
    expect(systemSummary.authorName).toBe("Lanzamientos")
  })
})
