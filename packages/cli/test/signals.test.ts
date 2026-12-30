import { describe, expect, test } from "bun:test"
import type {
  RespondSignalResponse,
  SignalDetailResponse,
  SignalEvent,
  SignalInboxResponse,
  SignalMember,
  SignalScope,
  SignalSummary,
  SignalViewer,
  UpdateSignalMeRequest,
} from "@crafter/contracts"
import { createTestApp } from "tui"
import { createSignalsTuiApp } from "../src/signals-tui"
import {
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
  untrustedContent: true,
})

function harness(overrides: Partial<SignalsDeps> = {}) {
  const respond: SignalsRespondInput[] = []
  const create: SignalsCreateInput[] = []
  const seen: string[] = []
  const details: string[] = []
  const updates: UpdateSignalMeRequest[] = []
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

  return { run, respond, create, seen, details, updates, tuiOpened: () => tuiOpened }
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
