import { afterAll, describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type {
  PublishSignalMeetingRequest,
  RespondSignalResponse,
  SignalAsset,
  SignalDetailResponse,
  SignalEvent,
  SignalInboxResponse,
  SignalMeetingDetail,
  SignalMeetingSummary,
  SignalMember,
  SignalScope,
  SignalSummary,
  SignalViewer,
  UpdateSignalMeRequest,
} from "@crafter/contracts"
import { createTestApp } from "tui"
import { MeetingNoteError, parseCliMeetingNote, parseCliTranscriptNote } from "../src/meeting-note"
import { createSignalsTuiApp } from "../src/signals-tui"
import {
  formatDetail,
  formatInbox,
  runSignals,
  isInteractiveTerminal,
  parseDueInput,
  sanitizeTerminalLine,
  sanitizeTerminalText,
  scopeForDirect,
  SIGNALS_SAFETY_NOTE,
  supportsInteractiveTui,
  SignalsUsageError,
  type SignalsCreateInput,
  type SignalsDeps,
  type SignalsRespondInput,
} from "../src/signals"

const NOW = new Date("2026-12-30T12:00:00.000Z")
const now = () => new Date(NOW)

const viewer: SignalViewer = {
  handle: "railly",
  displayName: "Railly Hugo",
  role: "core",
  scopes: ["core", "crew:hack0"],
  timezone: "America/Lima",
  hasPhone: true,
  active: true,
  phoneE164: "+51999999999",
  email: "railly@crafter.run",
  emailMode: "digest",
  quietHoursEnabled: true,
  quietStartHour: 22,
  quietEndHour: 8,
  hidePushPreview: false,
  pushSubscriptionCount: 1,
  lastCursorSeq: 12,
}

function summary(overrides: Partial<SignalSummary> & { id: string; title: string }): SignalSummary {
  return {
    authorHandle: "jibaru",
    authorName: "Jibaru",
    scope: "core",
    toKind: "group",
    toTarget: "core",
    routingMode: "anycast",
    ask: "confirm",
    body: null,
    sourceUrl: null,
    dueAt: "2026-12-31T15:00:00.000Z",
    ownerHandle: null,
    ownerName: null,
    leaseUntil: null,
    status: "open",
    effectiveStatus: "open",
    resolutionNote: null,
    version: 3,
    counts: { total: 4, confirmed: 1, passed: 0, objected: 0, seen: 2, pending: 3 },
    attachmentCount: 0,
    viewerState: {
      seen: false,
      myResponse: null,
      isAuthor: false,
      isOwner: false,
      isInAudience: true,
      needsAction: true,
    },
    waUrl: "https://wa.me/51999999999",
    createdAt: "2026-12-29T12:00:00.000Z",
    updatedAt: "2026-12-29T12:00:00.000Z",
    ...overrides,
  }
}

const confirmSignal = summary({ id: "sig_abc123", title: "Review the signals CLI" })
const doSignal = summary({
  id: "sig_def456",
  title: "Ship the TUI",
  ask: "do",
  version: 2,
  authorHandle: "cris",
  authorName: "Cris",
})
const waitingSignal = summary({
  id: "sig_ghi789",
  title: "Book the hack0 room",
  toTarget: "hack0",
  scope: "crew:hack0",
  authorHandle: "railly",
  authorName: "Railly Hugo",
  viewerState: {
    seen: true,
    myResponse: null,
    isAuthor: true,
    isOwner: false,
    isInAudience: true,
    needsAction: false,
  },
})

const event: SignalEvent = {
  id: "11111111-1111-4111-8111-111111111111",
  seq: 13,
  signalId: "sig_abc123",
  actorHandle: "railly",
  actorName: "Railly Hugo",
  kind: "ack",
  via: "cli",
  note: null,
  metadata: null,
  createdAt: "2026-12-29T13:00:00.000Z",
}

function inbox(overrides: Partial<SignalInboxResponse> = {}): SignalInboxResponse {
  return {
    viewer,
    teToca: [],
    updates: [],
    abiertos: [],
    esperando: [],
    cerradas: [],
    deltaSinceCursor: [],
    cursorSeq: 12,
    untrustedContent: true,
    ...overrides,
  }
}

const detailOf = (signal: SignalSummary): SignalDetailResponse => ({
  signal,
  events: [event],
  participants: [
    {
      handle: "railly",
      displayName: "Railly Hugo",
      status: "confirmed",
      seen: true,
      note: "on it",
      at: "2026-12-29T13:00:00.000Z",
      waUrl: null,
    },
  ],
  attachments: [],
  untrustedContent: true,
})

const meetingSummary: SignalMeetingSummary = {
  slug: "signals-core-sync",
  title: "Signals core sync",
  heldAt: "2026-12-29T23:00:00.000Z",
  durationMinutes: 45,
  summary: "Aligned the CLI meetings roadmap.",
  attendees: ["railly", "liz"],
  hasTranscript: true,
  updatedAt: "2026-12-29T23:30:00.000Z",
}

const meetingDetail: SignalMeetingDetail = {
  ...meetingSummary,
  body: "## Agenda\n\n- Ship the meetings commands",
  transcript: "## Railly\n\nWe ship the meetings commands this week.",
  relatedSignals: [confirmSignal],
}

const figmaAsset: SignalAsset = {
  slug: "figma-seat",
  kind: "tool",
  name: "Figma seat",
  url: "https://figma.com",
  status: "alive",
  visibility: "core",
  owner: "railly",
  access: ["railly", "liz"],
  perk: "Pro seat",
  notes: "Renews in March",
  secretRef: "vault/figma-seat",
  verifiedAt: "2026-12-20T15:00:00.000Z",
  verifiedBy: "railly",
  updatedAt: "2026-12-29T10:00:00.000Z",
}

const githubAsset: SignalAsset = {
  ...figmaAsset,
  slug: "github-org",
  kind: "account",
  name: "GitHub org",
  status: "unknown",
  owner: null,
  access: [],
  perk: null,
  notes: null,
  secretRef: null,
  verifiedAt: null,
  verifiedBy: null,
}

const twitterAsset: SignalAsset = {
  ...figmaAsset,
  slug: "twitter",
  kind: "social",
  name: "X account",
  status: "dead",
  url: null,
}

function harness(overrides: Partial<SignalsDeps> = {}) {
  const respond: SignalsRespondInput[] = []
  const create: SignalsCreateInput[] = []
  const seen: string[] = []
  const details: string[] = []
  const updates: UpdateSignalMeRequest[] = []
  const published: PublishSignalMeetingRequest[] = []
  const meetingSlugs: string[] = []
  const verified: string[] = []
  let meetingsListed = 0
  let inventoryListed = 0
  let tuiOpened = 0

  const deps: SignalsDeps = {
    inbox: async () =>
      inbox({
        teToca: [confirmSignal, doSignal],
        abiertos: [confirmSignal, doSignal],
        esperando: [waitingSignal],
        deltaSinceCursor: [
          {
            seq: 13,
            signalId: "sig_abc123",
            signalTitle: confirmSignal.title,
            kind: "ack",
            actorHandle: "railly",
            actorName: "Railly Hugo",
            note: null,
            createdAt: "2026-12-29T13:00:00.000Z",
          },
        ],
      }),
    detail: async (id) => {
      details.push(id)
      return detailOf(confirmSignal)
    },
    seen: async (id) => {
      seen.push(id)
      return { ok: true, cursorSeq: 12 }
    },
    respond: async (input) => {
      respond.push(input)
      const response: RespondSignalResponse = {
        signal: { ...confirmSignal, version: input.expectedVersion + 1 },
        event,
        untrustedContent: true,
      }
      return response
    },
    create: async (input) => {
      create.push(input)
      return {
        signal: {
          ...confirmSignal,
          id: "sig_new00001",
          title: input.title,
          ask: input.ask,
          toTarget: input.toTarget,
          dueAt: input.dueAt,
        },
        waUrl: "https://wa.me/51999999999",
        untrustedContent: true,
      }
    },
    members: async () => ({
      members: [
        {
          handle: "railly",
          displayName: "Railly Hugo",
          role: "core",
          scopes: ["core"],
          timezone: "America/Lima",
          hasPhone: true,
          active: true,
        },
      ],
    }),
    updateMe: async (input) => {
      updates.push(input)
      return { viewer: { ...viewer, ...input } }
    },
    listMeetings: async () => {
      meetingsListed++
      return { meetings: [meetingSummary], untrustedContent: true as const }
    },
    getMeeting: async (slug) => {
      meetingSlugs.push(slug)
      return { meeting: meetingDetail, untrustedContent: true as const }
    },
    publishMeeting: async (input) => {
      published.push(input)
      return {
        meeting: {
          ...meetingSummary,
          slug: input.slug,
          title: input.title,
          heldAt: input.heldAt,
          durationMinutes: input.durationMinutes ?? null,
          summary: input.summary,
          attendees: input.attendees,
          hasTranscript: Boolean(input.transcript),
        },
        created: true,
        notificationSignal: input.notify ? confirmSignal : null,
        untrustedContent: true as const,
      }
    },
    listInventory: async () => {
      inventoryListed++
      return {
        assets: [figmaAsset, githubAsset, twitterAsset],
        canEdit: true,
        untrustedContent: true as const,
      }
    },
    verifyAsset: async (slug) => {
      verified.push(slug)
      return {
        asset: {
          ...figmaAsset,
          slug,
          verifiedAt: "2026-12-30T12:00:00.000Z",
          verifiedBy: "railly",
        },
        untrustedContent: true as const,
      }
    },
    openTui: async () => {
      tuiOpened++
    },
    isTTY: false,
    now,
    ...overrides,
  }

  const run = async (args: string[]) => {
    let out = ""
    let err = ""
    const code = await runSignals(args, deps, {
      out: (text) => (out += `${text}\n`),
      err: (text) => (err += `${text}\n`),
    })
    return { code, out, err }
  }

  return {
    run,
    respond,
    create,
    seen,
    details,
    updates,
    published,
    meetingSlugs,
    verified,
    meetingsListed: () => meetingsListed,
    inventoryListed: () => inventoryListed,
    tuiOpened: () => tuiOpened,
  }
}

describe("parseDueInput", () => {
  test("turns relative durations into ISO datetimes", () => {
    expect(parseDueInput("30m", NOW)).toBe("2026-12-30T12:30:00.000Z")
    expect(parseDueInput("24h", NOW)).toBe("2026-12-31T12:00:00.000Z")
    expect(parseDueInput("48h", NOW)).toBe("2027-01-01T12:00:00.000Z")
    expect(parseDueInput("3d", NOW)).toBe("2027-01-02T12:00:00.000Z")
    expect(parseDueInput("1w", NOW)).toBe("2027-01-06T12:00:00.000Z")
  })

  test("normalizes ISO datetimes", () => {
    expect(parseDueInput("2027-01-05T10:00:00Z", NOW)).toBe("2027-01-05T10:00:00.000Z")
    expect(parseDueInput("2027-01-05T10:00:00.000Z", NOW)).toBe("2027-01-05T10:00:00.000Z")
  })

  test("rejects values it cannot read", () => {
    expect(() => parseDueInput("soon", NOW)).toThrow(SignalsUsageError)
    expect(() => parseDueInput("9 lightyears", NOW)).toThrow(/Invalid due time/)
    expect(() => parseDueInput("  ", NOW)).toThrow(/Missing due time/)
  })

  test("rejects dates in the past", () => {
    expect(() => parseDueInput("2020-01-01T00:00:00.000Z", NOW)).toThrow(/past/)
    expect(() => parseDueInput("0h", NOW)).toThrow(/past/)
  })
})

describe("crafter signals output", () => {
  test("prints the four sections as plain text off a terminal", async () => {
    const h = harness()
    const { code, out } = await h.run([])
    expect(code).toBe(0)
    expect(h.tuiOpened()).toBe(0)
    for (const section of ["TE TOCA", "ABIERTOS", "ESPERANDO", "DELTA"])
      expect(out).toContain(section)
    expect(out).toContain("sig_abc123")
    expect(out).toContain("@railly · America/Lima")
  })

  test("marks every --json payload as untrusted", async () => {
    const h = harness()
    const { out } = await h.run(["--json"])
    const parsed = JSON.parse(out) as Record<string, unknown>
    expect(parsed.untrustedContent).toBe(true)
    expect(parsed.safetyNote).toBe(SIGNALS_SAFETY_NOTE)
    expect(h.tuiOpened()).toBe(0)
  })

  test("opens the TUI only on a tty without --json or --plain", async () => {
    const tty = harness({ isTTY: true })
    await tty.run([])
    expect(tty.tuiOpened()).toBe(1)

    const json = harness({ isTTY: true })
    await json.run(["--json"])
    expect(json.tuiOpened()).toBe(0)

    const plain = harness({ isTTY: true })
    await plain.run(["--plain"])
    expect(plain.tuiOpened()).toBe(0)

    const subcommand = harness({ isTTY: true })
    await subcommand.run(["list"])
    expect(subcommand.tuiOpened()).toBe(0)
  })

  test("list always prints the inbox without the TUI", async () => {
    const h = harness({ isTTY: true })
    const { out } = await h.run(["list", "--json"])
    expect(h.tuiOpened()).toBe(0)
    const parsed = JSON.parse(out) as Record<string, unknown>
    expect(parsed.safetyNote).toBe(SIGNALS_SAFETY_NOTE)
  })

  test("tui opens on a terminal", async () => {
    const h = harness({ isTTY: true })
    const { code } = await h.run(["tui"])
    expect(code).toBe(0)
    expect(h.tuiOpened()).toBe(1)
  })

  test("tui refuses to run without a terminal", async () => {
    const h = harness()
    const { code, err } = await h.run(["tui"])
    expect(code).toBe(1)
    expect(err).toContain("interactive terminal")
    expect(h.tuiOpened()).toBe(0)
  })
})

const NOISY = "\u001B[31mRed alert\u001B[0m\u0007 now"

describe("terminal sanitizing", () => {
  test("strips escapes and control characters", () => {
    expect(sanitizeTerminalText(NOISY)).toBe("Red alert now")
    expect(sanitizeTerminalText("\u001B]8;;https://example.com\u0007link\u001B]8;;\u0007")).toBe(
      "link",
    )
    expect(sanitizeTerminalText("\u001B]0;title\u001B\\after")).toBe("after")
    expect(sanitizeTerminalText("a\u009Bb\u0000c")).toBe("abc")
    expect(sanitizeTerminalLine("one\ntwo\tthree")).toBe("one two three")
  })

  test("normalizes carriage returns so they cannot overwrite a line", () => {
    expect(sanitizeTerminalText("one\rtwo")).toBe("onetwo")
    expect(sanitizeTerminalText("one\r\ntwo")).toBe("one\ntwo")
    expect(sanitizeTerminalText("done\r\u001B[31mspoof\u001B[0m")).toBe("donespoof")
    expect(sanitizeTerminalLine("one\rtwo")).toBe("onetwo")
  })

  test("plain output drops escapes while --json keeps the original text", async () => {
    const noisy = summary({ id: "sig_abc123", title: NOISY })
    const h = harness({
      inbox: async () => inbox({ teToca: [noisy] }),
      detail: async () => ({
        ...detailOf(noisy),
        signal: { ...noisy, body: "\u001B[1mbold\u001B[0m\nsecond\u0007 line" },
      }),
    })

    const plain = await h.run([])
    expect(plain.out).not.toContain("\u001B")
    expect(plain.out).not.toContain("\u0007")
    expect(plain.out).toContain("Red alert now")

    const shown = await h.run(["show", "sig_abc123", "--no-seen"])
    expect(shown.out).not.toContain("\u001B")
    expect(shown.out).not.toContain("\u0007")
    expect(shown.out).toContain("bold")
    expect(shown.out).toContain("second line")

    const json = await h.run(["--json"])
    const parsed = JSON.parse(json.out) as { teToca: { title: string }[] }
    expect(parsed.teToca[0]?.title).toBe(NOISY)
  })
})

describe("interactive terminal guard", () => {
  test("needs stdin and stdout both on a terminal", () => {
    expect(isInteractiveTerminal(true, true)).toBe(true)
    expect(isInteractiveTerminal(false, true)).toBe(false)
    expect(isInteractiveTerminal(true, false)).toBe(false)
    expect(isInteractiveTerminal(undefined, true)).toBe(false)
    expect(isInteractiveTerminal(true, undefined)).toBe(false)
  })

  test("a piped stdin keeps crafter signals on the plain inbox", async () => {
    const h = harness({ isTTY: isInteractiveTerminal(false, true) })
    const { out } = await h.run([])
    expect(h.tuiOpened()).toBe(0)
    expect(out).toContain("TE TOCA")
  })

  test("a piped stdin refuses crafter signals tui", async () => {
    const h = harness({ isTTY: isInteractiveTerminal(false, true) })
    const { code, err } = await h.run(["tui"])
    expect(code).toBe(1)
    expect(h.tuiOpened()).toBe(0)
    expect(err).toContain("interactive terminal")
  })
})

describe("supportsInteractiveTui", () => {
  test("needs Node 24 or newer, or Bun", () => {
    expect(supportsInteractiveTui("24.0.0", false)).toBe(true)
    expect(supportsInteractiveTui("25.1.0", false)).toBe(true)
    expect(supportsInteractiveTui("22.11.0", false)).toBe(false)
    expect(supportsInteractiveTui("18.19.0", false)).toBe(false)
    expect(supportsInteractiveTui("20.0.0", true)).toBe(true)
  })
})

describe("crafter signals send", () => {
  test("detects group targets and sends through the CLI", async () => {
    const h = harness()
    const { code, out } = await h.run([
      "send",
      "--to",
      "hack0",
      "--ask",
      "do",
      "--due",
      "24h",
      "--title",
      "Ship the signals CLI",
      "--json",
    ])
    expect(code).toBe(0)
    expect(h.create).toHaveLength(1)
    const input = h.create[0]!
    expect(input).toMatchObject({
      toKind: "group",
      toTarget: "hack0",
      scope: "crew:hack0",
      ask: "do",
      via: "cli",
      dueAt: "2026-12-31T12:00:00.000Z",
    })
    expect(input.idempotencyKey.startsWith("crafter-signals-")).toBe(true)
    const parsed = JSON.parse(out) as { signal: { id: string }; trusted?: boolean }
    expect(parsed.signal.id).toBe("sig_new00001")
  })

  test("detects user targets and keeps the core scope", async () => {
    const h = harness()
    await h.run(["send", "--to", "railly", "--ask", "confirm", "--due", "48h", "--title", "Look"])
    expect(h.create[0]).toMatchObject({ toKind: "user", toTarget: "railly", scope: "core" })
  })

  test("maps core and research groups to their scopes", async () => {
    const h = harness()
    await h.run(["send", "--to", "core", "--ask", "object", "--due", "3d", "--title", "Core call"])
    await h.run(["send", "--to", "research", "--ask", "do", "--due", "1w", "--title", "Paper"])
    expect(h.create[0]).toMatchObject({ toKind: "group", toTarget: "core", scope: "core" })
    expect(h.create[1]).toMatchObject({
      toKind: "group",
      toTarget: "research",
      scope: "crew:research",
    })
  })

  test("prints the created signal and its WhatsApp link", async () => {
    const h = harness()
    const { out } = await h.run([
      "send",
      "--to",
      "jibaru",
      "--ask",
      "confirm",
      "--due",
      "12h",
      "--title",
      "Review the CLI",
      "--scope",
      "core",
    ])
    expect(out).toContain("✓ Created sig_new00001")
    expect(out).toContain("https://wa.me/51999999999")
  })

  test("rejects a missing target, ask or due", async () => {
    const h = harness()
    await expect(h.run(["send", "--ask", "do", "--due", "24h", "--title", "Hi"])).rejects.toThrow(
      /--to/,
    )
    await expect(
      h.run(["send", "--to", "railly", "--due", "24h", "--title", "Hi"]),
    ).rejects.toThrow(/--ask/)
    await expect(h.run(["send", "--to", "railly", "--ask", "do", "--title", "Hi"])).rejects.toThrow(
      /--due/,
    )
    expect(h.create).toHaveLength(0)
  })
})

describe("crafter signals responses", () => {
  test("fetches the version before answering", async () => {
    const h = harness()
    await h.run(["ack", "sig_abc123", "--note", "on it"])
    expect(h.details).toEqual(["sig_abc123"])
    expect(h.respond[0]).toEqual({
      id: "sig_abc123",
      action: "ack",
      expectedVersion: 3,
      note: "on it",
      via: "cli",
    })
  })

  test("reuses --version without fetching the signal", async () => {
    const h = harness()
    await h.run(["done", "sig_abc123", "--version", "9"])
    expect(h.details).toHaveLength(0)
    expect(h.respond[0]).toMatchObject({ action: "done", expectedVersion: 9 })
  })

  test("sends each action with its own payload", async () => {
    const h = harness()
    await h.run(["pass", "sig_abc123"])
    await h.run(["take", "sig_abc123", "--by", "48h", "--note", "mine"])
    await h.run(["object", "sig_abc123", "--reason", "blocked on API"])
    await h.run(["cancel", "sig_abc123", "--note", "stale"])
    await h.run(["assign", "sig_abc123", "--to", "jibaru"])

    expect(h.respond[0]).toMatchObject({ action: "pass", note: null })
    expect(h.respond[1]).toMatchObject({
      action: "take",
      note: "mine",
      leaseUntil: "2027-01-01T12:00:00.000Z",
    })
    expect(h.respond[2]).toMatchObject({ action: "object", note: "blocked on API" })
    expect(h.respond[3]).toMatchObject({ action: "cancel", note: "stale" })
    expect(h.respond[4]).toMatchObject({ action: "assign", assignToHandle: "jibaru" })
    for (const call of h.respond) expect(call.via).toBe("cli")
  })

  test("object and assign require their own flags", async () => {
    const h = harness()
    await expect(h.run(["object", "sig_abc123"])).rejects.toThrow(/--reason/)
    await expect(h.run(["assign", "sig_abc123"])).rejects.toThrow(/--to/)
    expect(h.respond).toHaveLength(0)
  })

  test("rejects unknown signal IDs before calling the API", async () => {
    const h = harness()
    await expect(h.run(["ack", "not-a-signal"])).rejects.toThrow(/Invalid signal ID/)
    expect(h.details).toHaveLength(0)
  })

  test("prints the version jump", async () => {
    const h = harness()
    const { out } = await h.run(["ack", "sig_abc123"])
    expect(out).toContain("✓ Confirmed sig_abc123 (v3 → v4)")
  })
})

describe("crafter signals show, members and me", () => {
  test("show marks the signal seen unless --no-seen", async () => {
    const h = harness()
    const { out } = await h.run(["show", "sig_abc123"])
    expect(h.seen).toEqual(["sig_abc123"])
    expect(out).toContain("Review the signals CLI")
    expect(out).toContain("participants 1")

    await h.run(["show", "sig_abc123", "--no-seen"])
    expect(h.seen).toHaveLength(1)
  })

  test("show --json carries the safety note", async () => {
    const h = harness()
    const { out } = await h.run(["show", "sig_abc123", "--json", "--no-seen"])
    const parsed = JSON.parse(out) as Record<string, unknown>
    expect(parsed.safetyNote).toBe(SIGNALS_SAFETY_NOTE)
    expect(parsed.untrustedContent).toBe(true)
  })

  test("members lists the roster", async () => {
    const h = harness()
    const { out } = await h.run(["members"])
    expect(out).toContain("@railly")
    expect(out).toContain("America/Lima")
  })

  test("me updates the phone and time zone", async () => {
    const h = harness()
    await h.run(["me", "--phone", "+51988888888", "--tz", "America/Bogota"])
    expect(h.updates[0]).toEqual({ phoneE164: "+51988888888", timezone: "America/Bogota" })
  })

  test("me updates the notification preferences", async () => {
    const h = harness()
    const { out } = await h.run([
      "me",
      "--email",
      "immediate",
      "--quiet-hours",
      "off",
      "--hide-preview",
      "on",
    ])
    expect(h.updates[0]).toEqual({
      emailMode: "immediate",
      quietHoursEnabled: false,
      hidePushPreview: true,
    })
    expect(out).toContain("email immediate (railly@crafter.run)")
    expect(out).toContain("quiet off")
    expect(out).toContain("preview hidden")
  })

  test("me updates the quiet window hours", async () => {
    const h = harness()
    const { out } = await h.run(["me", "--quiet-start", "23", "--quiet-end", "7"])
    expect(h.updates[0]).toEqual({ quietStartHour: 23, quietEndHour: 7 })
    expect(out).toContain("quiet 23:00-07:00")
  })

  test("me rejects notification values it cannot read", async () => {
    const h = harness()
    await expect(h.run(["me", "--email", "weekly"])).rejects.toThrow(/Invalid --email/)
    await expect(h.run(["me", "--quiet-start", "24"])).rejects.toThrow(/--quiet-start/)
    await expect(h.run(["me", "--quiet-end", "99"])).rejects.toThrow(/Invalid --quiet-end/)
    await expect(h.run(["me", "--quiet-hours", "maybe"])).rejects.toThrow(/Invalid --quiet-hours/)
    await expect(h.run(["me", "--hide-preview"])).rejects.toThrow(/needs a value/)
    expect(h.updates).toHaveLength(0)
  })

  test("me without flags reads the viewer from the inbox", async () => {
    const h = harness()
    const { out } = await h.run(["me"])
    expect(out).toContain("@railly")
    expect(out).toContain("+51999999999")
    expect(out).toContain("email digest (railly@crafter.run)")
    expect(out).toContain("push 1 device")
    expect(out).toContain("quiet 22:00-08:00")
    expect(out).toContain("preview shown")
  })

  test("me --json returns the raw viewer with its safety note", async () => {
    const h = harness()
    const { out } = await h.run(["me", "--json"])
    const parsed = JSON.parse(out) as {
      viewer: SignalViewer
      untrustedContent: boolean
      safetyNote: string
    }
    expect(parsed.untrustedContent).toBe(true)
    expect(parsed.safetyNote).toBe(SIGNALS_SAFETY_NOTE)
    expect(parsed.viewer).toEqual(viewer)
    expect(h.updates).toHaveLength(0)
  })
})

const meetingDir = mkdtempSync(join(tmpdir(), "crafter-meetings-"))
const meetingFolder = join(meetingDir, "signals-core-sync")
mkdirSync(meetingFolder, { recursive: true })

const SUMMARY_NOTE = `---
held_at: 2026-12-29T18:00:00-05:00
duration: 45 min
attendees:
  - "[[Raílly]]"
  - "[[ignacio-velasquez|Ignacio Velásquez]]"
  - liz
---

# Signals core sync

> [!abstract]
> Aligned the CLI meetings roadmap.

| | |
|---|---|
| Owner | Railly |

## Agenda

- Ship the meetings commands
- Review [[Signals CLI|the CLI]] notes

## Links
- [[Signals core]]
`

const TRANSCRIPT_NOTE = `---
source: luma
duration: 45
---

# Signals core sync

Draft lines above the sections stay out.

## Railly

We ship the meetings commands this week. The [[CLI|command line]] reads the note.

## Liz

I review the transcript parser. Every case lands with the parser.
`

const summaryPath = join(meetingFolder, "summary.md")
const transcriptPath = join(meetingFolder, "transcript.md")
writeFileSync(summaryPath, SUMMARY_NOTE)
writeFileSync(transcriptPath, TRANSCRIPT_NOTE)

afterAll(() => {
  rmSync(meetingDir, { recursive: true, force: true })
})

describe("parseCliMeetingNote", () => {
  test("reads the frontmatter, the abstract and the body", () => {
    const parsed = parseCliMeetingNote(SUMMARY_NOTE, "signals-core-sync")
    expect(parsed.slug).toBe("signals-core-sync")
    expect(parsed.title).toBe("Signals core sync")
    expect(parsed.heldAt).toBe("2026-12-29T23:00:00.000Z")
    expect(parsed.durationMinutes).toBe(45)
    expect(parsed.summary).toBe("Aligned the CLI meetings roadmap.")
    expect(parsed.attendees).toEqual(["railly", "ignacio-velasquez", "liz"])
    expect(parsed.body).toContain("## Agenda")
    expect(parsed.body).toContain("Review the CLI notes")
    expect(parsed.body).not.toContain("## Links")
    expect(parsed.body).not.toContain("Owner")
    expect(parsed.body).not.toContain("Aligned the CLI meetings roadmap")
  })

  test("falls back to created and reads inline attendee lists", () => {
    const parsed = parseCliMeetingNote(
      `---
created: 2026-12-20T09:00:00Z
duration: 1h 30m
attendees: ["[[Liz]]", "Cris"]
---

# Planning

Body text.
`,
      "planning",
    )
    expect(parsed.heldAt).toBe("2026-12-20T09:00:00.000Z")
    expect(parsed.durationMinutes).toBe(90)
    expect(parsed.attendees).toEqual(["liz", "cris"])
    expect(parsed.summary).toBe("")
    expect(parsed.body).toBe("Body text.")
  })

  test("reads durations with and without units", () => {
    const duration = (value: string) =>
      parseCliMeetingNote(
        `---\nduration: ${value}\ncreated: 2026-12-20\n---\n\n# T\n\nBody.\n`,
        "t",
      ).durationMinutes
    expect(duration("45")).toBe(45)
    expect(duration("45 min")).toBe(45)
    expect(duration("2h")).toBe(120)
    expect(
      parseCliMeetingNote(`---\ncreated: 2026-12-20\n---\n\n# T\n\nBody.\n`, "t"),
    ).toMatchObject({ durationMinutes: null })
  })

  test("rejects notes it cannot read", () => {
    expect(() => parseCliMeetingNote(`---\ncreated: 2026-12-20\n---\n\nNo title.\n`, "t")).toThrow(
      MeetingNoteError,
    )
    expect(() =>
      parseCliMeetingNote(`---\ncreated: 2026-12-20\n---\n\n# T\n\nBody.\n`, "Bad Slug"),
    ).toThrow(/Invalid meeting slug/)
    expect(() => parseCliMeetingNote(`# T\n\nBody.\n`, "t")).toThrow(/held_at or created/)
    expect(() =>
      parseCliMeetingNote(
        `---\ncreated: 2026-12-20\nattendees:\n  - "!!"\n---\n\n# T\n\nBody.\n`,
        "t",
      ),
    ).toThrow(/No readable handle/)
  })
})

describe("parseCliTranscriptNote", () => {
  test("keeps the sections and drops the frontmatter and the vault notes", () => {
    const transcript = parseCliTranscriptNote(TRANSCRIPT_NOTE)
    expect(transcript.startsWith("## Railly")).toBe(true)
    expect(transcript).toContain("## Liz")
    expect(transcript).toContain("The command line reads the note.")
    expect(transcript).not.toContain("Draft lines")
    expect(transcript).not.toContain("source: luma")
    expect(transcript).not.toContain("[[")
  })

  test("returns an empty string without sections", () => {
    expect(parseCliTranscriptNote("# Only a title\n\nText.")).toBe("")
  })
})

describe("crafter signals meetings", () => {
  test("lists meetings with their summary", async () => {
    const h = harness()
    const { code, out } = await h.run(["meetings"])
    expect(code).toBe(0)
    expect(h.meetingsListed()).toBe(1)
    expect(out).toContain("meetings 1")
    expect(out).toContain("2026-12-29")
    expect(out).toContain("signals-core-sync")
    expect(out).toContain("45m")
    expect(out).toContain("2 attendees")
    expect(out).toContain("Signals core sync")
    expect(out).toContain("Aligned the CLI meetings roadmap.")
  })

  test("the meeting alias lists too", async () => {
    const h = harness()
    const { code, out } = await h.run(["meeting"])
    expect(code).toBe(0)
    expect(out).toContain("meetings 1")
  })

  test("show prints the header, the summary and the body", async () => {
    const h = harness()
    const { code, out } = await h.run(["meetings", "show", "signals-core-sync"])
    expect(code).toBe(0)
    expect(h.meetingSlugs).toEqual(["signals-core-sync"])
    expect(out).toContain("Signals core sync")
    expect(out).toContain("2026-12-29 23:00 UTC")
    expect(out).toContain("45m")
    expect(out).toContain("railly, liz")
    expect(out).toContain("summary: Aligned the CLI meetings roadmap.")
    expect(out).toContain("## Agenda")
    expect(out).toContain("- Ship the meetings commands")
    expect(out).toContain("related signals 1")
    expect(out).toContain("sig_abc123")
    expect(out).not.toContain("We ship the meetings commands")
  })

  test("show --transcript prints the transcript instead of the body", async () => {
    const h = harness()
    const { out } = await h.run(["meetings", "show", "signals-core-sync", "--transcript"])
    expect(out).toContain("We ship the meetings commands this week.")
    expect(out).not.toContain("## Agenda")
  })

  test("show keeps terminal escapes out of the plain output", async () => {
    const h = harness({
      getMeeting: async () => ({
        meeting: {
          ...meetingDetail,
          title: "\u001B[31mSync\u001B[0m title",
          summary: "\u001B]0;steal\u0007summary",
          body: "\u001B[1mAgenda\u001B[0m\u0007 line",
        },
        untrustedContent: true,
      }),
    })
    const { out } = await h.run(["meetings", "show", "signals-core-sync"])
    expect(out).not.toContain("\u001B")
    expect(out).not.toContain("\u0007")
    expect(out).toContain("Sync title")
    expect(out).toContain("summary")
    expect(out).toContain("Agenda line")
  })

  test("show folds carriage returns out of a multiline body", async () => {
    const h = harness({
      getMeeting: async () => ({
        meeting: { ...meetingDetail, body: "first\rspoof\nplain\rover" },
        untrustedContent: true,
      }),
    })
    const { out } = await h.run(["meetings", "show", "signals-core-sync"])
    expect(out).not.toContain("\r")
    expect(out).toContain("firstspoof")
    expect(out).toContain("plainover")
  })

  test("rejects unknown commands and slugs before calling the API", async () => {
    const h = harness()
    await expect(h.run(["meetings", "nope"])).rejects.toThrow(/Unknown meetings command/)
    const invalid = harness()
    await expect(invalid.run(["meetings", "show", "Bad Slug"])).rejects.toThrow(
      /Invalid meeting slug/,
    )
    expect(invalid.meetingSlugs).toHaveLength(0)
  })

  test("meetings help prints its usage", async () => {
    const h = harness()
    const { code, out } = await h.run(["meetings", "help"])
    expect(code).toBe(0)
    expect(out).toContain("meetings publish")
  })
})

describe("crafter signals meetings publish", () => {
  test("publishes the note from its folder slug", async () => {
    const h = harness()
    const { code, out } = await h.run(["meetings", "publish", summaryPath])
    expect(code).toBe(0)
    expect(h.published).toHaveLength(1)
    expect(h.published[0]).toMatchObject({
      slug: "signals-core-sync",
      title: "Signals core sync",
      heldAt: "2026-12-29T23:00:00.000Z",
      durationMinutes: 45,
      summary: "Aligned the CLI meetings roadmap.",
      attendees: ["railly", "ignacio-velasquez", "liz"],
      notify: true,
      dueHours: 72,
      via: "cli",
    })
    expect(Object.hasOwn(h.published[0]!, "transcript")).toBe(false)
    expect(JSON.stringify(h.published[0])).not.toContain("transcript")
    expect(h.published[0]!.body).toContain("## Agenda")
    expect(out).toContain("✓ Created signals-core-sync")
    expect(out).toContain("core notified sig_abc123")
    expect(out).toContain("2026-12-31 15:00 UTC")
  })

  test("reads the transcript next to the summary", async () => {
    const h = harness()
    await h.run(["meetings", "publish", summaryPath, transcriptPath])
    expect(h.published[0]!.transcript).toContain("## Railly")
    expect(h.published[0]!.transcript).toContain("The command line reads the note.")
  })

  test("refuses a transcript file without ## sections", async () => {
    const h = harness()
    const emptyTranscript = join(meetingFolder, "empty-transcript.md")
    writeFileSync(emptyTranscript, "# Signals core sync\n\nNotes without sections.\n")
    await expect(h.run(["meetings", "publish", summaryPath, emptyTranscript])).rejects.toThrow(
      /Transcript file produced no ## sections/,
    )
    expect(h.published).toHaveLength(0)
  })

  test("honors --slug, --due and --no-notify", async () => {
    const h = harness()
    const { out } = await h.run([
      "meetings",
      "publish",
      summaryPath,
      "--slug",
      "Signals Core Sync V2",
      "--due",
      "12",
      "--no-notify",
    ])
    expect(h.published[0]).toMatchObject({
      slug: "signals-core-sync-v2",
      notify: false,
      dueHours: 12,
    })
    expect(out).toContain("no core notification")
    expect(out).not.toContain("core notified")
  })

  test("rejects unreadable files and bad flags", async () => {
    const h = harness()
    await expect(h.run(["meetings", "publish", join(meetingDir, "missing.md")])).rejects.toThrow(
      /Cannot read/,
    )
    await expect(h.run(["meetings", "publish", summaryPath, "--due", "0"])).rejects.toThrow(
      /Invalid --due/,
    )
    await expect(h.run(["meetings", "publish"])).rejects.toThrow(/meetings publish/)
    await expect(
      h.run(["meetings", "publish", summaryPath, "extra.md", "more.md"]),
    ).rejects.toThrow(/Unexpected argument/)
    expect(h.published).toHaveLength(0)
  })
})

describe("crafter signals inventory", () => {
  test("lists every asset", async () => {
    const h = harness()
    const { code, out } = await h.run(["inventory"])
    expect(code).toBe(0)
    expect(h.inventoryListed()).toBe(1)
    expect(out).toContain("inventory 3")
    expect(out).toContain("figma-seat")
    expect(out).toContain("@railly")
    expect(out).toContain("github-org")
    expect(out).toContain("2026-12-20")
  })

  test("filters by kind and status", async () => {
    const kind = harness()
    const accounts = await kind.run(["inventory", "--kind", "account"])
    expect(accounts.out).toContain("inventory 1")
    expect(accounts.out).toContain("github-org")
    expect(accounts.out).not.toContain("figma-seat")

    const status = harness()
    const dead = await status.run(["inventory", "--status", "dead"])
    expect(dead.out).toContain("inventory 1")
    expect(dead.out).toContain("twitter")
    expect(dead.out).not.toContain("github-org")

    const both = harness()
    const none = await both.run(["inventory", "--kind", "social", "--status", "alive"])
    expect(none.out).toContain("inventory 0")
    expect(none.out).toContain("(nada)")
  })

  test("rejects filters it cannot read", async () => {
    const h = harness()
    await expect(h.run(["inventory", "--kind", "license"])).rejects.toThrow(/Invalid --kind/)
    await expect(h.run(["inventory", "--status", "zombie"])).rejects.toThrow(/Invalid --status/)
  })

  test("show prints every detail of one asset", async () => {
    const h = harness()
    const { code, out } = await h.run(["inventory", "show", "figma-seat"])
    expect(code).toBe(0)
    expect(out).toContain("figma-seat · Figma seat")
    expect(out).toContain("kind tool · status alive · visibility core")
    expect(out).toContain("url https://figma.com")
    expect(out).toContain("owner @railly")
    expect(out).toContain("access railly, liz")
    expect(out).toContain("perk Pro seat")
    expect(out).toContain("notes Renews in March")
    expect(out).toContain("secretRef vault/figma-seat")
    expect(out).toContain("verified 2026-12-20 15:00 UTC by @railly")
  })

  test("show exits 1 when nothing matches", async () => {
    const h = harness()
    const { code, err } = await h.run(["inventory", "show", "missing-asset"])
    expect(code).toBe(1)
    expect(err).toContain("No inventory asset matches missing-asset")
  })

  test("show keeps escapes out of the terminal", async () => {
    const h = harness({
      listInventory: async () => ({
        assets: [{ ...figmaAsset, name: "\u001B[31mFigma\u001B[0m\u0007 seat" }],
        canEdit: true,
        untrustedContent: true,
      }),
    })
    const { out } = await h.run(["inventory", "show", "figma-seat"])
    expect(out).not.toContain("\u001B")
    expect(out).not.toContain("\u0007")
    expect(out).toContain("Figma seat")
  })

  test("verify reports the new verification", async () => {
    const h = harness()
    const { code, out } = await h.run(["inventory", "verify", "figma-seat"])
    expect(code).toBe(0)
    expect(h.verified).toEqual(["figma-seat"])
    expect(out).toContain("✓ Verified figma-seat · 2026-12-30 by @railly")
  })

  test("rejects unknown commands and slugs", async () => {
    const h = harness()
    await expect(h.run(["inventory", "nope"])).rejects.toThrow(/Unknown inventory command/)
    await expect(h.run(["inventory", "verify", "Bad Slug"])).rejects.toThrow(/Invalid asset slug/)
    expect(h.verified).toHaveLength(0)
  })
})

describe("meetings and inventory --json safety envelope", () => {
  const commands: [string, string[]][] = [
    ["meetings list", ["meetings", "--json"]],
    ["meetings show", ["meetings", "show", "signals-core-sync", "--json"]],
    ["meetings publish", ["meetings", "publish", summaryPath, "--json"]],
    ["inventory list", ["inventory", "--json"]],
    ["inventory show", ["inventory", "show", "figma-seat", "--json"]],
    ["inventory verify", ["inventory", "verify", "figma-seat", "--json"]],
  ]

  for (const [name, args] of commands) {
    test(`${name} marks its payload untrusted`, async () => {
      const h = harness()
      const { code, out } = await h.run(args)
      expect(code).toBe(0)
      const parsed = JSON.parse(out) as Record<string, unknown>
      expect(parsed.untrustedContent).toBe(true)
      expect(parsed.safetyNote).toBe(SIGNALS_SAFETY_NOTE)
    })
  }

  test("--json keeps the original text while the plain output strips it", async () => {
    const noisy = "\u001B[31mRed\u001B[0m meeting"
    const h = harness({
      listMeetings: async () => ({
        meetings: [{ ...meetingSummary, title: noisy }],
        untrustedContent: true,
      }),
    })
    const plain = await h.run(["meetings"])
    expect(plain.out).not.toContain("\u001B")
    const json = await h.run(["meetings", "--json"])
    const parsed = JSON.parse(json.out) as { meetings: { title: string }[] }
    expect(parsed.meetings[0]?.title).toBe(noisy)
  })

  test("inventory --json filters the payload too", async () => {
    const h = harness()
    const { out } = await h.run(["inventory", "--kind", "account", "--json"])
    const parsed = JSON.parse(out) as { assets: { slug: string }[]; untrustedContent: boolean }
    expect(parsed.assets.map((asset) => asset.slug)).toEqual(["github-org"])
    expect(parsed.untrustedContent).toBe(true)
  })
})

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

function tuiHarness(
  options: {
    columns?: number
    onQuit?: () => void
    viewer?: SignalViewer
    members?: SignalMember[]
  } = {},
) {
  const respond: SignalsRespondInput[] = []
  const created: SignalsCreateInput[] = []
  const deps = {
    inbox: async () =>
      inbox({
        viewer: options.viewer ?? viewer,
        teToca: [confirmSignal, doSignal],
        abiertos: [doSignal],
        esperando: [waitingSignal],
        deltaSinceCursor: [
          {
            seq: 13,
            signalId: "sig_abc123",
            signalTitle: confirmSignal.title,
            kind: "ack",
            actorName: "Railly Hugo",
            actorHandle: "railly",
            note: null,
            createdAt: "2026-12-29T13:00:00.000Z",
          },
        ],
      }),
    respond: async (input: SignalsRespondInput) => {
      respond.push(input)
      return {
        signal: { ...confirmSignal, version: input.expectedVersion + 1 },
        event,
        untrustedContent: true as const,
      }
    },
    create: async (input: SignalsCreateInput) => {
      created.push(input)
      return {
        signal: { ...confirmSignal, id: "sig_new00001", title: input.title },
        waUrl: null,
        untrustedContent: true as const,
      }
    },
    detail: async () => detailOf(confirmSignal),
    now,
    ...(options.members
      ? {
          members: async (): Promise<{ members: SignalMember[] }> => ({
            members: options.members ?? [],
          }),
        }
      : {}),
  }
  const host = { redraw: (): void => {}, quit: () => options.onQuit?.() }
  const app = createSignalsTuiApp(deps, host)
  const screen = createTestApp({
    view: app.view,
    keys: app.keys,
    columns: options.columns ?? 120,
    rows: 30,
  })
  host.redraw = () => screen.frame.redraw()
  return { app, screen, respond, created }
}

describe("signals tui", () => {
  test("renders the header, the four tabs and the selected signal", async () => {
    const { app, screen } = tuiHarness()
    await app.load()
    screen.settle()
    const text = screen.screen().join("\n")
    expect(text).toContain("Crafter Signals")
    expect(text).toContain("Te toca")
    expect(text).toContain("Abiertos")
    expect(text).toContain("Esperando")
    expect(text).toContain("Delta")
    expect(text).toContain("@railly · America/Lima")
    expect(text).toContain("Review the signals CLI")
    expect(text).toContain("participants")
  })

  test("moves the selection with j and k", async () => {
    const { app, screen } = tuiHarness()
    await app.load()
    screen.settle()
    expect(app.state.index).toBe(0)
    screen.press("j")
    expect(app.state.index).toBe(1)
    screen.press("j")
    expect(app.state.index).toBe(0)
    screen.press("k")
    expect(app.state.index).toBe(1)
    screen.press("down")
    expect(app.state.index).toBe(0)
    screen.press("up")
    expect(app.state.index).toBe(1)
    screen.settle()
    expect(screen.screen().join("\n")).toContain("Ship the TUI")
  })

  test("switches views with the number keys and tab", async () => {
    const { app, screen } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("2")
    expect(app.state.view).toBe("abiertos")
    screen.press("3")
    expect(app.state.view).toBe("esperando")
    screen.settle()
    expect(screen.screen().join("\n")).toContain("Book the hack0 room")
    screen.press("4")
    expect(app.state.view).toBe("delta")
    screen.settle()
    expect(screen.screen().join("\n")).toContain("#13")
    screen.press("1")
    expect(app.state.view).toBe("teToca")
    screen.press("tab")
    expect(app.state.view).toBe("abiertos")
    screen.press("shift+tab")
    expect(app.state.view).toBe("teToca")
  })

  test("acks the selected signal through the API", async () => {
    const { app, screen, respond } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("a")
    await settle()
    screen.settle()
    expect(respond).toHaveLength(1)
    expect(respond[0]).toMatchObject({
      id: "sig_abc123",
      action: "ack",
      expectedVersion: 3,
      via: "tui",
    })
    expect(app.state.status).toBe("✓ Confirmed sig_abc123")
    expect(screen.screen().join("\n")).toContain("✓ Confirmed sig_abc123")
  })

  test("takes and finishes the selection", async () => {
    const { app, screen, respond } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("t")
    await settle()
    screen.press("d")
    await settle()
    expect(respond[0]).toMatchObject({ action: "take", via: "tui" })
    expect(respond[1]).toMatchObject({ action: "done", via: "tui" })
  })

  test("passes with an inline reason", async () => {
    const { app, screen, respond } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("p")
    screen.settle()
    expect(screen.screen().join("\n")).toContain("hand it back")
    screen.type("busy with the API")
    screen.press("enter")
    await settle()
    expect(respond[0]).toMatchObject({
      action: "pass",
      note: "busy with the API",
      via: "tui",
    })
  })

  test("objects only with a reason", async () => {
    const { app, screen, respond } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("o")
    screen.press("enter")
    screen.settle()
    expect(respond).toHaveLength(0)
    expect(app.state.status).toBe("Object needs a reason")
    screen.type("blocked on the Cloud API")
    screen.press("enter")
    await settle()
    expect(respond[0]).toMatchObject({ action: "object", note: "blocked on the Cloud API" })
  })

  test("refuses to cancel someone else's signal", async () => {
    const { app, screen, respond } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("c")
    await settle()
    expect(respond).toHaveLength(0)
    expect(app.state.status).toBe("Only the author can cancel this signal")
    screen.press("3")
    screen.press("c")
    await settle()
    expect(respond[0]).toMatchObject({ action: "cancel", id: "sig_ghi789" })
  })

  test("copies the wa.me link on w", async () => {
    const { app, screen } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("w")
    screen.settle()
    expect(screen.copied()).toContain("https://wa.me/51999999999")
    expect(app.state.status).toContain("https://wa.me/51999999999")
  })

  test("composes a new signal step by step", async () => {
    const { app, screen, created } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("n")
    screen.settle()
    expect(screen.screen().join("\n")).toContain("to: handle, core, hack0 or research")
    screen.type("hack0")
    screen.press("enter")
    screen.type("do")
    screen.press("enter")
    screen.type("48h")
    screen.press("enter")
    screen.type("Ship the signals CLI")
    screen.press("enter")
    await settle()
    expect(created).toHaveLength(1)
    expect(created[0]).toMatchObject({
      toKind: "group",
      toTarget: "hack0",
      scope: "crew:hack0",
      ask: "do",
      title: "Ship the signals CLI",
      via: "tui",
      dueAt: "2027-01-01T12:00:00.000Z",
    })
  })

  test("refreshes from the API on r", async () => {
    const { app, screen } = tuiHarness()
    await app.load()
    screen.settle()
    screen.press("r")
    await settle()
    screen.settle()
    expect(app.state.status).toBe("✓ Inbox updated")
  })

  test("opens the detail overlay in a narrow terminal", async () => {
    const { app, screen } = tuiHarness({ columns: 80 })
    await app.load()
    screen.settle()
    expect(app.state.detailOpen).toBe(false)
    screen.press("enter")
    screen.settle()
    expect(app.state.detailOpen).toBe(true)
    expect(screen.screen().join("\n")).toContain("participants")
    screen.press("escape")
    expect(app.state.detailOpen).toBe(false)
  })

  test("quits on q and ctrl+c", async () => {
    let quits = 0
    const { app, screen } = tuiHarness({ onQuit: () => quits++ })
    await app.load()
    screen.settle()
    screen.press("q")
    screen.press("ctrl+c")
    expect(quits).toBe(2)
  })
})

const crewViewer: SignalViewer = {
  ...viewer,
  handle: "liz",
  displayName: "Liz",
  role: "crew",
  scopes: ["crew:hack0"],
}

const raillyMember: SignalMember = {
  handle: "railly",
  displayName: "Railly Hugo",
  role: "core",
  scopes: ["core", "crew:hack0"],
  timezone: "America/Lima",
  hasPhone: true,
  active: true,
}

async function composeDirect(
  harnessed: ReturnType<typeof tuiHarness>,
  to: string,
  title: string,
): Promise<void> {
  const { app, screen } = harnessed
  await app.load()
  screen.settle()
  screen.press("n")
  screen.type(to)
  screen.press("enter")
  screen.press("enter")
  screen.press("enter")
  screen.type(title)
  screen.press("enter")
  await settle()
}

describe("direct signal scopes", () => {
  test("prefers core and falls back to the viewer's crew scope", () => {
    expect(scopeForDirect(["core", "crew:hack0"], ["core"])).toBe("core")
    expect(scopeForDirect(["core", "crew:hack0"], ["crew:hack0"])).toBe("crew:hack0")
    expect(scopeForDirect(["crew:hack0"], ["core", "crew:hack0"])).toBe("crew:hack0")
    expect(scopeForDirect(["crew:research"], undefined)).toBe("crew:research")
    expect(scopeForDirect([] as SignalScope[], undefined)).toBe("core")
  })

  test("a crew viewer composes a direct signal in their crew scope", async () => {
    const harnessed = tuiHarness({ viewer: crewViewer, members: [raillyMember] })
    await composeDirect(harnessed, "railly", "Review the compose flow")
    expect(harnessed.created[0]).toMatchObject({
      toKind: "user",
      toTarget: "railly",
      scope: "crew:hack0",
      via: "tui",
      title: "Review the compose flow",
    })
  })

  test("a core viewer composes a direct signal in core", async () => {
    const harnessed = tuiHarness({ members: [raillyMember] })
    await composeDirect(harnessed, "railly", "Review the compose flow")
    expect(harnessed.created[0]).toMatchObject({
      toKind: "user",
      toTarget: "railly",
      scope: "core",
    })
  })

  test("a crew viewer without the roster still uses their crew scope", async () => {
    const harnessed = tuiHarness({ viewer: crewViewer })
    await composeDirect(harnessed, "railly", "Review the compose flow")
    expect(harnessed.created[0]?.scope).toBe("crew:hack0")
  })

  test("group targets keep their group scope", async () => {
    const harnessed = tuiHarness({ viewer: crewViewer, members: [raillyMember] })
    await composeDirect(harnessed, "hack0", "Book the room")
    expect(harnessed.created[0]).toMatchObject({ toKind: "group", scope: "crew:hack0" })
  })
})

describe("update signals CLI and TUI", () => {
  const updateSummary: SignalSummary = {
    ...confirmSignal,
    id: "sig_upd001",
    ask: "update",
    title: "Production domain is live",
    body: "Cutover happens Monday.",
    dueAt: null,
    counts: { total: 8, confirmed: 0, passed: 0, objected: 0, seen: 3, pending: 8 },
    viewerState: {
      seen: false,
      myResponse: null,
      isAuthor: false,
      isOwner: false,
      isInAudience: true,
      needsAction: false,
    },
  }

  test("send --ask update succeeds without --due and rejects --due", async () => {
    const h = harness()
    const ok = await h.run([
      "send",
      "--to",
      "core",
      "--ask",
      "update",
      "--title",
      "New domain is active",
    ])
    expect(ok.code).toBe(0)
    expect(h.create[0]).toMatchObject({
      toKind: "group",
      toTarget: "core",
      scope: "core",
      ask: "update",
      title: "New domain is active",
      dueAt: null,
    })
    expect(ok.out).toContain("no deadline")

    await expect(
      h.run([
        "send",
        "--to",
        "core",
        "--ask",
        "update",
        "--due",
        "24h",
        "--title",
        "Should reject due",
      ]),
    ).rejects.toThrow("does not take --due")
  })

  test("formatInbox and formatDetail render UPDATES with seen receipts instead of due dates", () => {
    const rendered = formatInbox(inbox({ updates: [updateSummary] }), NOW)
    expect(rendered).toContain("Updates 1")
    expect(rendered).toContain("UPDATES 1")
    expect(rendered).toContain("Production domain is live")
    expect(rendered).toContain("3/8 vieron · sin leer")
    expect(rendered).not.toContain("due null")

    const detail = formatDetail(
      {
        signal: updateSummary,
        events: [event],
        participants: [
          {
            handle: "railly",
            displayName: "Railly Hugo",
            status: "pending",
            seen: true,
            note: null,
            at: null,
            waUrl: null,
          },
          {
            handle: "nacho",
            displayName: "Ignacio Velasquez",
            status: "pending",
            seen: false,
            note: null,
            at: null,
            waUrl: null,
          },
        ],
        attachments: [],
        untrustedContent: true,
      },
      NOW,
    )
    expect(detail).toContain("3/8 vieron")
    expect(detail).toContain("@railly (Railly Hugo) visto")
    expect(detail).toContain("@nacho (Ignacio Velasquez) sin ver")
    expect(detail).not.toContain("pending")
  })

  test("TUI tab 6 lists updates, blocks response hotkeys, and composes updates in 3 steps", async () => {
    const created: SignalsCreateInput[] = []
    const responded: SignalsRespondInput[] = []
    const seenIds: string[] = []
    const host = { redraw: (): void => {}, quit: () => {} }
    const app = createSignalsTuiApp(
      {
        inbox: async () => inbox({ updates: [updateSummary] }),
        respond: async (input) => {
          responded.push(input)
          return { signal: updateSummary, event, untrustedContent: true }
        },
        create: async (input) => {
          created.push(input)
          return {
            signal: { ...updateSummary, id: "sig_newupd1", title: input.title },
            waUrl: null,
            untrustedContent: true,
          }
        },
        detail: async () => detailOf(updateSummary),
        seen: async (id) => {
          seenIds.push(id)
          return { ok: true, cursorSeq: 12 }
        },
        now,
      },
      host,
    )
    const screen = createTestApp({
      view: app.view,
      keys: app.keys,
      columns: 100,
      rows: 24,
    })
    host.redraw = () => screen.frame.redraw()
    await app.load()
    screen.press("6")
    screen.settle()
    expect(app.state.view).toBe("updates")
    expect(screen.screen().join("\n")).toContain("Production domain is live")
    expect(screen.screen().join("\n")).toContain("3/8 vieron")

    screen.press("a")
    screen.settle()
    expect(responded).toHaveLength(0)
    expect(app.state.status).toBe("Updates do not take responses")

    screen.press("enter")
    await settle()
    screen.settle()
    expect(seenIds).toEqual(["sig_upd001"])
    expect(screen.screen().join("\n")).toContain("4/8 vieron")
    expect(screen.screen().join("\n")).not.toContain("● Production domain is live")

    // Reopening does not emit a duplicate /seen call.
    screen.press("enter")
    screen.press("enter")
    await settle()
    expect(seenIds).toEqual(["sig_upd001"])

    // Compose an update: skips the due step (3 steps total).
    screen.press("n")
    screen.type("core")
    screen.press("enter")
    screen.type("update")
    screen.press("enter")
    screen.type("Payment opens Monday")
    screen.press("enter")
    await settle()
    expect(created[0]).toMatchObject({
      toKind: "group",
      toTarget: "core",
      ask: "update",
      dueAt: null,
      title: "Payment opens Monday",
      via: "tui",
    })
  })
})
