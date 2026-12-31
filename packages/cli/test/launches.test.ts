import { describe, expect, test } from "bun:test"
import {
  signalLaunchListResponseSchema,
  type LaunchSyncResponse,
  type SignalInboxResponse,
  type SignalLaunchDetailResponse,
  type SignalLaunchListResponse,
  type SignalLaunchMutationResponse,
  type SignalLaunchSummary,
} from "@crafter/contracts"
import { createTestApp } from "tui"

import { runSignals, type SignalsDeps } from "../src/signals"
import type { LaunchesCliDeps } from "../src/signals-launches"
import { createSignalsTuiApp } from "../src/signals-tui"

function makeLaunch(overrides: Partial<SignalLaunchSummary> = {}): SignalLaunchSummary {
  return {
    id: "lch_ede5fdc9be91",
    slug: "petdex",
    name: "Petdex",
    status: "published",
    stage: "teaser",
    phase: "teaser",
    origin: "luma",
    owner: { handle: "railly", displayName: "Railly Hugo" },
    makerName: "Railly Hugo",
    priority: 100,
    dates: {
      targetDate: "2027-01-03",
      launchAt: "2027-01-03T08:01:00.000Z",
      teaserAt: "2026-12-31T08:01:00.000Z",
      liveUntil: "2027-01-04T08:01:00.000Z",
      recapUntil: "2027-01-05T08:01:00.000Z",
      eventAt: "2027-01-03T15:00:00.000Z",
      teaserDays: null,
      recapHours: null,
    },
    media: {
      logoUrl: "https://launchcard.crafter.run/media/petdex.webp",
      coverUrl: "https://images.lumacdn.com/uploads/petdex.png",
      accentColor: "#ffe259",
    },
    copy: {
      taglineEs: "Galería pública de mascotas animadas.",
      taglineEn: "Public gallery of animated pets.",
      descriptionEs: null,
      descriptionEn: null,
    },
    links: {
      websiteUrl: "https://petdex.dev",
      teaserUrl: null,
      productHuntUrl: null,
      repoUrl: "https://github.com/crafter-station/petdex",
      eventUrl: "https://luma.com/hack0-4h9x",
      lumaEventId: "evt-JxFibbb5bZk7HAr",
      ship: null,
    },
    flags: { drift: false, noOwner: false, slugLocked: true },
    missingForPublish: [],
    notes: "Launch notes",
    publishedAt: "2026-12-30T19:49:13.000Z",
    publishedBy: "railly",
    droppedAt: null,
    dropReason: null,
    version: 2,
    createdAt: "2026-12-30T19:49:00.000Z",
    updatedAt: "2026-12-30T19:49:13.000Z",
    ...overrides,
  }
}

function makeDeps(launchOverrides?: Partial<LaunchesCliDeps>): {
  deps: SignalsDeps
  calls: string[]
} {
  const calls: string[] = []
  const petdex = makeLaunch()
  const muelle = makeLaunch({
    id: "lch_000000000002",
    slug: "muelle",
    name: "\x1b[31mMuelle\x1b[0m",
    status: "draft",
    stage: "draft",
    phase: null,
    dates: { ...petdex.dates, targetDate: "2027-01-10" },
    missingForPublish: ["taglineEs", "websiteUrl"],
    version: 1,
  })
  const defaultSettings = {
    defaultTeaserDays: 5,
    version: 1,
    updatedAt: "2026-12-30T19:49:13.000Z",
    updatedBy: "railly",
  }
  const listResponse: SignalLaunchListResponse = {
    launches: [petdex, muelle],
    settings: defaultSettings,
    canEdit: true,
    untrustedContent: true,
  }
  const detailResponse: SignalLaunchDetailResponse = {
    launch: petdex,
    events: [],
    relatedSignals: [],
    settings: defaultSettings,
    canEdit: true,
    untrustedContent: true,
  }
  const mutationResponse: SignalLaunchMutationResponse = {
    launch: { ...petdex, version: 3 },
    purge: { attempted: true, delivered: true, status: 204 },
    untrustedContent: true,
  }
  const syncResponse: LaunchSyncResponse = {
    run: {
      id: "11111111-1111-1111-1111-111111111111",
      trigger: "manual",
      actorId: "user_railly",
      startedAt: "2026-12-30T19:49:00.000Z",
      finishedAt: "2026-12-30T19:49:02.000Z",
      status: "ok",
      lumaStatus: "ok",
      launchcardStatus: "skipped",
      counts: { lumaFetched: 12, lumaCreated: 0, lumaUpdated: 1, shipsLinked: 0 },
      signalsEmitted: 0,
      error: null,
    },
    dryRun: false,
    untrustedContent: true,
  }

  const launches: LaunchesCliDeps = {
    listLaunches: async (scope) => {
      calls.push(`list:${scope}`)
      return listResponse
    },
    getLaunch: async (slug) => {
      calls.push(`get:${slug}`)
      return detailResponse
    },
    createLaunch: async (input) => {
      calls.push(`create:${input.slug}:${String(input.teaserDays)}`)
      return mutationResponse
    },
    updateLaunch: async (slug, input) => {
      calls.push(`update:${slug}:${String(input.teaserDays)}`)
      return mutationResponse
    },
    publishLaunch: async (slug) => {
      calls.push(`publish:${slug}`)
      return mutationResponse
    },
    pauseLaunch: async (slug) => {
      calls.push(`pause:${slug}`)
      return mutationResponse
    },
    dropLaunch: async (slug) => {
      calls.push(`drop:${slug}`)
      return mutationResponse
    },
    restoreLaunch: async (slug) => {
      calls.push(`restore:${slug}`)
      return mutationResponse
    },
    linkLaunchShip: async (slug, input) => {
      calls.push(`ship:${slug}:${input.shipSlug ?? "none"}`)
      return mutationResponse
    },
    syncLaunches: async (dryRun) => {
      calls.push(`sync:${dryRun}`)
      return { ...syncResponse, dryRun }
    },
    listLaunchSyncRuns: async (limit) => {
      calls.push(`runs:${limit}`)
      return { runs: [syncResponse.run], untrustedContent: true }
    },
    getLaunchSettings: async () => {
      calls.push("settings:get")
      return { settings: defaultSettings, canEdit: true, untrustedContent: true }
    },
    updateLaunchSettings: async (input) => {
      calls.push(`settings:update:${input.defaultTeaserDays}:v${input.expectedVersion}`)
      return {
        settings: {
          ...defaultSettings,
          defaultTeaserDays: input.defaultTeaserDays,
          version: input.expectedVersion + 1,
        },
        purge: { attempted: true, delivered: true, status: 204 },
        untrustedContent: true,
      }
    },
    ...launchOverrides,
  }

  const inbox: SignalInboxResponse = {
    viewer: {
      handle: "railly",
      displayName: "Railly Hugo",
      role: "core",
      scopes: ["core"],
      timezone: "America/Lima",
      hasPhone: true,
      active: true,
      phoneE164: "+51963422021",
      email: "railly@example.com",
      emailMode: "digest",
      quietHoursEnabled: true,
      quietStartHour: 22,
      quietEndHour: 8,
      hidePushPreview: false,
      pushSubscriptionCount: 1,
      lastCursorSeq: 0,
    },
    teToca: [],
    updates: [],
    abiertos: [],
    esperando: [],
    cerradas: [],
    deltaSinceCursor: [],
    cursorSeq: 0,
    untrustedContent: true,
  }

  const deps: SignalsDeps = {
    inbox: async () => inbox,
    detail: async () => {
      throw new Error("unused")
    },
    seen: async () => ({ ok: true, cursorSeq: 0 }),
    respond: async () => {
      throw new Error("unused")
    },
    create: async () => {
      throw new Error("unused")
    },
    members: async () => ({ members: [] }),
    updateMe: async () => ({ viewer: inbox.viewer }),
    listMeetings: async () => ({ meetings: [], untrustedContent: true }),
    getMeeting: async () => {
      throw new Error("unused")
    },
    publishMeeting: async () => {
      throw new Error("unused")
    },
    listInventory: async () => ({ assets: [], canEdit: true, untrustedContent: true }),
    verifyAsset: async () => {
      throw new Error("unused")
    },
    launches,
    isTTY: false,
  }
  return { deps, calls }
}

describe("crafter signals launches CLI", () => {
  test("lists launches in --json matching contract and strips ANSI in plain output", async () => {
    const { deps, calls } = makeDeps()
    const jsonOut: string[] = []
    expect(
      await runSignals(["launches", "--json"], deps, {
        out: (t) => jsonOut.push(t),
        err: () => {},
      }),
    ).toBe(0)
    const parsed = JSON.parse(jsonOut.join("\n"))
    expect(parsed.untrustedContent).toBe(true)
    expect(parsed.safetyNote).toContain("untrusted")
    expect(signalLaunchListResponseSchema.safeParse(parsed).success).toBe(true)
    expect(calls).toContain("list:upcoming")

    const plainOut: string[] = []
    expect(
      await runSignals(["launches", "--status", "draft"], deps, {
        out: (t) => plainOut.push(t),
        err: () => {},
      }),
    ).toBe(0)
    const plain = plainOut.join("\n")
    expect(plain).toContain("muelle")
    expect(plain).not.toContain("petdex")
    expect(plain).not.toContain("\x1b")
  })

  test("supports --dry-run on publish without mutating, and executes real publish + purge reporting", async () => {
    const { deps, calls } = makeDeps()
    const dryOut: string[] = []
    expect(
      await runSignals(["launches", "publish", "petdex", "--version", "2", "--dry-run"], deps, {
        out: (t) => dryOut.push(t),
        err: () => {},
      }),
    ).toBe(0)
    expect(dryOut.join("\n")).toContain("dry-run publish petdex")
    expect(calls).toEqual([])

    const out: string[] = []
    expect(
      await runSignals(["launches", "publish", "petdex"], deps, {
        out: (t) => out.push(t),
        err: () => {},
      }),
    ).toBe(0)
    expect(calls).toEqual(["get:petdex", "publish:petdex"])
    expect(out.join("\n")).toContain("launchcard purge ok")
  })

  test("runs sync, drop, ship, and runs commands", async () => {
    const { deps, calls } = makeDeps()
    const out: string[] = []
    const io = { out: (t: string) => out.push(t), err: () => {} }

    expect(await runSignals(["launches", "sync", "--dry-run"], deps, io)).toBe(0)
    expect(
      await runSignals(
        ["launches", "drop", "petdex", "--reason", "Moved date", "--version", "2"],
        deps,
        io,
      ),
    ).toBe(0)
    expect(
      await runSignals(
        ["launches", "ship", "petdex", "--ship", "petdex", "--version", "2"],
        deps,
        io,
      ),
    ).toBe(0)
    expect(await runSignals(["launches", "runs", "--limit", "5"], deps, io)).toBe(0)

    expect(calls).toEqual(["sync:true", "drop:petdex", "ship:petdex:petdex", "runs:5"])
  })

  test("supports --teaser-days on create/edit and launches settings read/update", async () => {
    const { deps, calls } = makeDeps()
    const out: string[] = []
    const io = { out: (t: string) => out.push(t), err: () => {} }

    expect(
      await runSignals(
        ["launches", "create", "--slug", "demo", "--name", "Demo", "--teaser-days", "7"],
        deps,
        io,
      ),
    ).toBe(0)
    expect(
      await runSignals(
        ["launches", "edit", "petdex", "--teaser-days", "default", "--version", "2"],
        deps,
        io,
      ),
    ).toBe(0)
    expect(await runSignals(["launches", "settings"], deps, io)).toBe(0)
    expect(
      await runSignals(["launches", "settings", "--teaser-days", "7", "--dry-run"], deps, io),
    ).toBe(0)
    expect(await runSignals(["launches", "settings", "--teaser-days", "7"], deps, io)).toBe(0)

    expect(calls).toEqual([
      "create:demo:7",
      "update:petdex:null",
      "settings:get",
      "settings:get",
      "settings:get",
      "settings:update:7:v1",
    ])
    const joined = out.join("\n")
    expect(joined).toContain("defaultTeaserDays 5")
    expect(joined).toContain("dry-run settings defaultTeaserDays=7")
    expect(joined).toContain("Updated defaultTeaserDays to 7 (v2) · launchcard purge ok")

    await expect(
      runSignals(["launches", "edit", "petdex", "--teaser-days", "61"], deps, io),
    ).rejects.toThrow(/teaser-days/i)
    await expect(
      runSignals(["launches", "settings", "--teaser-days", "default"], deps, io),
    ).rejects.toThrow(/teaser-days/i)
    await expect(runSignals(["launches", "settings", "--dry-run"], deps, io)).rejects.toThrow(
      /Usage:/,
    )
    await expect(
      runSignals(
        ["launches", "settings", "--version", "2147483648", "--teaser-days", "5", "--dry-run"],
        deps,
        io,
      ),
    ).rejects.toThrow(/Invalid --version/i)

    // show derives default teaser days from the launch snapshot itself even without settings.
    const showOut: string[] = []
    const { deps: legacyDeps } = makeDeps({
      getLaunch: async () => ({
        launch: makeLaunch(),
        events: [],
        relatedSignals: [],
        canEdit: true,
        untrustedContent: true,
      }),
    })
    expect(
      await runSignals(["launches", "show", "petdex"], legacyDeps, {
        out: (t) => showOut.push(t),
        err: () => {},
      }),
    ).toBe(0)
    expect(showOut.join("\n")).toContain("teaser 3d (default)")
  })

  test("rejects missing value before --dry-run, conflicting --clear/--ship, and failed sync exits 1", async () => {
    const { deps, calls } = makeDeps({
      syncLaunches: async () => ({
        run: {
          id: "11111111-1111-1111-1111-111111111111",
          trigger: "manual",
          actorId: "user_railly",
          startedAt: "2026-12-30T19:49:00.000Z",
          finishedAt: "2026-12-30T19:49:02.000Z",
          status: "failed",
          lumaStatus: "http_error",
          launchcardStatus: "skipped",
          counts: {},
          signalsEmitted: 0,
          error: "Luma HTTP 503",
        },
        dryRun: false,
        untrustedContent: true,
      }),
    })
    const errors: string[] = []
    const out: string[] = []
    const io = { out: (t: string) => out.push(t), err: (t: string) => errors.push(t) }

    // P1 guard: --reason followed directly by --dry-run must NOT execute a real drop.
    await expect(
      runSignals(["launches", "drop", "petdex", "--reason", "--dry-run"], deps, io),
    ).rejects.toThrow("Missing value for --reason")
    expect(calls).toEqual([])

    // --clear combined with empty --ship must also be rejected as usage error.
    await expect(
      runSignals(["launches", "ship", "petdex", "--clear", "--ship", ""], deps, io),
    ).rejects.toThrow("Use either --ship <slug> or --clear, not both.")
    expect(calls).toEqual([])

    // Failed sync returns exit code 1 in both plain and --json modes, never printing a checkmark.
    expect(await runSignals(["launches", "sync"], deps, io)).toBe(1)
    expect(out.at(-1)).toContain("✗ sync failed")
    expect(out.at(-1)).not.toContain("✓")

    expect(await runSignals(["launches", "sync", "--json"], deps, io)).toBe(1)
    expect(JSON.parse(out.at(-1)!).run.status).toBe("failed")
  })
})

describe("signals TUI launches tab", () => {
  test("renders tab 5 Lanzamientos with sanitized names, detail overlay at 80 cols, and clears cache on failure", async () => {
    let allowLaunches = true
    const { deps } = makeDeps({
      listLaunches: async () => {
        if (!allowLaunches) throw new Error("HTTP 403 Forbidden")
        return {
          launches: [
            makeLaunch(),
            makeLaunch({
              id: "lch_000000000002",
              slug: "muelle",
              name: "\x1b[31mMuelle\x1b[0m",
              status: "draft",
              stage: "draft",
              phase: null,
            }),
          ],
          canEdit: true,
          untrustedContent: true,
        }
      },
    })
    const host = { redraw: (): void => {}, quit: () => {} }
    const app = createSignalsTuiApp(
      {
        inbox: deps.inbox,
        respond: deps.respond,
        create: deps.create,
        listLaunches: () => deps.launches!.listLaunches("upcoming"),
      },
      host,
    )
    const screen = createTestApp({
      view: app.view,
      keys: app.keys,
      columns: 80,
      rows: 24,
    })
    host.redraw = () => screen.settle()
    await app.load()
    screen.press("5")
    screen.settle()
    expect(app.state.view).toBe("launches")
    expect(screen.screen().join("\n")).toContain("Petdex")
    expect(screen.screen().join("\n")).not.toContain("\x1b[31m")

    // Enter opens the launch detail overlay even in narrow terminals (< 96 columns).
    screen.press("enter")
    screen.settle()
    expect(app.state.detailOpen).toBe(true)
    expect(screen.screen().join("\n")).toContain("ready for LaunchCard")

    // Revoked access clears cached launches on refresh.
    allowLaunches = false
    await app.load()
    expect(app.state.launches).toEqual([])
  })
})
