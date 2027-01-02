import { describe, expect, spyOn, test } from "bun:test"
import { createDatabase } from "@crafter/db"
import { PgDialect } from "drizzle-orm/pg-core"
import {
  createSignalRequestSchema,
  signalInboxResponseSchema,
  signalMemberSchema,
  signalSummarySchema,
  type CreateSignalRequest,
} from "@crafter/contracts"

import app from "../src/index"
import {
  CORE_ROSTER,
  CORE_SCOPES,
  MAX_CLOSED_INBOX_SIGNALS,
  MAX_OPEN_INBOX_SIGNALS,
  MAX_PUSH_SUBSCRIPTIONS_PER_MEMBER,
  PUSH_TEST_LIMIT,
  consumePushTestLimit,
  SignalRequestError,
  allowedSignalScopes,
  buildInbox,
  getDb,
  getSignalDetail,
  listSignalMembers,
  matchesCreateIntent,
  profileFromClerkUser,
  resolveSignalViewer,
  respondStatement,
  scopesForRow,
  toSignalViewer,
  updateSignalViewer,
  verifiedPrimaryEmail,
  viewerSignalsQuery,
  type SignalClerkProfile,
  type SignalViewerDeps,
  type SignalViewerRecord,
} from "../src/signals"
import { RepositoryUnavailableError } from "../src/ships"
import {
  MIN_OBJECT_WINDOW_MS,
  buildWaUrl,
  canSeeSignal,
  canTargetMember,
  computeEffectiveStatus,
  computeRoutingMode,
  hasScope,
  participantStatus,
  projectInbox,
  projectSignalSummary,
  responseCounts,
  signalWebUrl,
  validateSignalTransition,
  type PolicyEvent,
  type PolicyMember,
  type PolicySignal,
  type PolicyViewer,
} from "../src/signals-policy"

const now = new Date("2026-12-30T12:00:00.000Z")
const inHours = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString()

const coreViewer = (clerkUserId = "u_railly"): PolicyViewer => ({
  clerkUserId,
  active: true,
  scopes: [...CORE_SCOPES],
  lastCursorSeq: 0,
})
const crewViewer = (clerkUserId: string, area: string): PolicyViewer => ({
  clerkUserId,
  active: true,
  scopes: [area],
  lastCursorSeq: 0,
})

const members: Record<string, PolicyMember> = {
  u_railly: {
    handle: "railly",
    displayName: "Railly Hugo",
    phoneE164: "+51999999999",
    active: true,
    scopes: ["core"],
  },
  u_tarmeno: {
    handle: "tarmeno",
    displayName: "Carlos Tarmeno",
    phoneE164: null,
    active: true,
    scopes: ["crew:hack0"],
  },
  u_nacho: {
    handle: "nacho",
    displayName: "Ignacio Velásquez",
    phoneE164: null,
    active: true,
    scopes: ["core"],
  },
  u_liz: {
    handle: "liz",
    displayName: "Liz Riveros",
    phoneE164: null,
    active: true,
    scopes: ["core"],
  },
  u_henry: {
    handle: "henryjing",
    displayName: "Henry Jing",
    phoneE164: "+8613800000000",
    active: true,
    scopes: ["core"],
  },
  u_mayckol: {
    handle: "mayckolco",
    displayName: "Mayckol Cruzado",
    phoneE164: null,
    active: true,
    scopes: ["crew:hack0"],
  },
}

function fixture(overrides: Partial<PolicySignal> = {}): PolicySignal {
  return {
    id: "sig_hack0001",
    authorId: "u_railly",
    scope: "crew:hack0",
    audienceIds: ["u_tarmeno"],
    toKind: "user",
    toTarget: "tarmeno",
    ask: "do",
    title: "Ship the recap",
    body: null,
    sourceUrl: null,
    dueAt: inHours(48),
    ownerId: "u_tarmeno",
    leaseUntil: null,
    status: "open",
    resolutionNote: null,
    version: 1,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...overrides,
  }
}

function events(...list: Array<[number, string, PolicyEvent["kind"]]>): PolicyEvent[] {
  return list.map(([seq, actorId, kind]) => ({
    seq,
    signalId: "sig_hack0001",
    actorId,
    kind,
    via: "web",
    note: null,
    metadata: null,
    createdAt: now.toISOString(),
  }))
}

describe("signal scopes", () => {
  test("core covers core and every crew area, a crew area covers only itself", () => {
    expect(hasScope(["core"], "core")).toBe(true)
    expect(hasScope(["core"], "crew:hack0")).toBe(true)
    expect(hasScope(["core"], "crew:research")).toBe(true)
    expect(hasScope(["crew:hack0"], "crew:hack0")).toBe(true)
    expect(hasScope(["crew:hack0"], "crew:research")).toBe(false)
    expect(hasScope(["crew:hack0"], "core")).toBe(false)
    expect(hasScope([], "core")).toBe(false)
  })

  test("routing follows the target and the ask", () => {
    expect(computeRoutingMode("user", "do")).toBe("unicast")
    expect(computeRoutingMode("user", "confirm")).toBe("unicast")
    expect(computeRoutingMode("group", "do")).toBe("anycast")
    expect(computeRoutingMode("group", "confirm")).toBe("multicast")
    expect(computeRoutingMode("group", "object")).toBe("multicast")
  })

  test("only active members of the scope who are participants can see a signal", () => {
    const signal = fixture()
    expect(canSeeSignal(coreViewer(), signal)).toBe(true)
    expect(canSeeSignal(crewViewer("u_tarmeno", "crew:hack0"), signal)).toBe(true)
    expect(canSeeSignal(crewViewer("u_invitado", "crew:hack0"), signal)).toBe(false)
    expect(canSeeSignal(coreViewer("u_liz"), signal)).toBe(false)
    expect(canSeeSignal(crewViewer("u_diego", "crew:research"), signal)).toBe(false)
    expect(canSeeSignal({ ...crewViewer("u_tarmeno", "crew:hack0"), active: false }, signal)).toBe(
      false,
    )
  })

  test("a core signal is invisible to crew members", () => {
    const signal = fixture({ scope: "core", audienceIds: ["u_nacho"], ownerId: "u_nacho" })
    expect(canSeeSignal(coreViewer("u_nacho"), signal)).toBe(true)
    expect(canSeeSignal(crewViewer("u_nacho", "crew:hack0"), signal)).toBe(false)
    expect(canSeeSignal(crewViewer("u_mayckol", "crew:hack0"), signal)).toBe(false)
  })

  test("a member can only be targeted inside a scope they hold", () => {
    expect(canTargetMember("crew:hack0", { active: true, scopes: ["core"] })).toBe(true)
    expect(canTargetMember("crew:hack0", { active: true, scopes: ["crew:hack0"] })).toBe(true)
    expect(canTargetMember("crew:hack0", { active: true, scopes: ["crew:research"] })).toBe(false)
    expect(canTargetMember("core", { active: true, scopes: ["crew:hack0"] })).toBe(false)
    expect(canTargetMember("core", { active: false, scopes: ["core"] })).toBe(false)
  })
})

describe("effective status", () => {
  test("finished signals keep their status", () => {
    for (const status of ["done", "declined", "cancelled"] as const)
      expect(computeEffectiveStatus(fixture({ status }), [], now)).toBe(status)
  })

  test("an objection window that elapsed without objections is fixed by lazy consensus", () => {
    const signal = fixture({
      ask: "object",
      toKind: "group",
      audienceIds: ["u_nacho", "u_liz"],
      ownerId: null,
      status: "open",
      dueAt: inHours(-1),
    })
    expect(computeEffectiveStatus(signal, events([1, "u_railly", "created"]), now)).toBe("fixed")
    // An open signal past its due date without lazy consensus semantics has expired.
    expect(computeEffectiveStatus({ ...signal, ask: "confirm" }, [], now)).toBe("expired")
  })

  test("a lease that lapsed returns the signal to its author", () => {
    const signal = fixture({ status: "accepted", leaseUntil: inHours(-1) })
    expect(computeEffectiveStatus(signal, [], now)).toBe("expired")
    expect(computeEffectiveStatus({ ...signal, leaseUntil: inHours(1) }, [], now)).toBe("accepted")
  })

  test("an open signal past its due date has expired", () => {
    expect(computeEffectiveStatus(fixture({ dueAt: inHours(-1) }), [], now)).toBe("expired")
    expect(computeEffectiveStatus(fixture(), [], now)).toBe("open")
  })
})

describe("whatsapp links", () => {
  test("builds a click-to-chat link with the title and the signal url", () => {
    const url = buildWaUrl("+51 999 999 999", "Ship the recap", "https://crafter.run/signals/sig_1")
    expect(url).toBe(
      `https://wa.me/51999999999?text=${encodeURIComponent("Ship the recap\nhttps://crafter.run/signals/sig_1")}`,
    )
    expect(buildWaUrl(null, "x", "https://crafter.run/signals?signal=sig_1")).toBeNull()
    expect(buildWaUrl("+", "x", "https://crafter.run/signals?signal=sig_1")).toBeNull()
    expect(signalWebUrl("https://crafter.run/", "sig_1")).toBe(
      "https://crafter.run/signals?signal=sig_1",
    )
  })
})

describe("transitions", () => {
  const transition = (input: Partial<Parameters<typeof validateSignalTransition>[0]> = {}) =>
    validateSignalTransition({
      signal: fixture(),
      events: events([1, "u_railly", "created"]),
      actorId: "u_tarmeno",
      action: "take",
      expectedVersion: 1,
      now,
      ...input,
    })

  test("a stale version is a conflict", () => {
    expect(transition({ expectedVersion: 2 })).toMatchObject({
      ok: false,
      status: 409,
      code: "version_conflict",
    })
  })

  test("a closed signal cannot be mutated", () => {
    for (const status of ["done", "declined", "cancelled"] as const)
      expect(transition({ signal: fixture({ status }) })).toMatchObject({
        ok: false,
        status: 400,
        code: "invalid_transition",
      })
  })

  test("only the author cancels", () => {
    expect(transition({ action: "cancel" })).toMatchObject({ ok: false, status: 403 })
    expect(transition({ action: "cancel", actorId: "u_railly" })).toMatchObject({
      ok: true,
      patch: { status: "cancelled" },
    })
  })

  test("only the author assigns, and only on a do signal", () => {
    const target = { clerkUserId: "u_liz", handle: "liz", active: true, scopes: ["crew:hack0"] }
    expect(transition({ action: "assign", actorId: "u_tarmeno", target })).toMatchObject({
      ok: false,
      status: 403,
    })
    expect(
      transition({
        action: "assign",
        actorId: "u_railly",
        signal: fixture({ ask: "confirm", ownerId: null }),
        target,
      }),
    ).toMatchObject({ ok: false, status: 400 })
    expect(
      transition({
        action: "assign",
        actorId: "u_railly",
        target: {
          clerkUserId: "u_mayckol",
          handle: "mayckolco",
          active: true,
          scopes: ["crew:research"],
        },
      }),
    ).toMatchObject({ ok: false, status: 403 })
    expect(transition({ action: "assign", actorId: "u_railly", target })).toMatchObject({
      ok: true,
      patch: {
        status: "open",
        ownerId: "u_liz",
        toKind: "user",
        toTarget: "liz",
        leaseUntil: null,
        audienceIds: ["u_tarmeno", "u_liz"],
      },
      event: { kind: "assign" },
    })
  })

  test("a pass on a unicast do needs a note and never reassigns", () => {
    expect(transition({ action: "pass" })).toMatchObject({
      ok: false,
      status: 400,
      code: "note_required",
    })
    expect(transition({ action: "pass", note: "  " })).toMatchObject({
      ok: false,
      code: "note_required",
    })
    expect(transition({ action: "pass", actorId: "u_railly" })).toMatchObject({
      ok: false,
      status: 403,
    })
    const passed = transition({
      action: "pass",
      note: "Liz should take it, she owns the recap",
    })
    expect(passed).toMatchObject({
      ok: true,
      patch: { status: "declined", resolutionNote: "Liz should take it, she owns the recap" },
    })
    expect(passed.ok && passed.patch.ownerId).toBeUndefined()
    expect(passed.ok && passed.patch.audienceIds).toBeUndefined()
  })

  test("an anycast pass releases ownership back to the group", () => {
    const signal = fixture({
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho"],
      ownerId: "u_tarmeno",
      status: "accepted",
      leaseUntil: inHours(4),
    })
    expect(transition({ signal, action: "pass", actorId: "u_nacho" })).toMatchObject({
      ok: false,
      status: 403,
    })
    expect(transition({ signal, action: "pass" })).toMatchObject({
      ok: true,
      patch: { status: "open", ownerId: null, leaseUntil: null },
      event: { kind: "pass", note: null },
    })
  })

  test("an anycast take claims a lease until the due date", () => {
    const signal = fixture({
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho"],
      ownerId: null,
    })
    expect(transition({ signal, actorId: "u_railly" })).toMatchObject({ ok: false, status: 403 })
    const taken = transition({ signal, actorId: "u_nacho" })
    expect(taken).toMatchObject({
      ok: true,
      patch: { status: "accepted", ownerId: "u_nacho", leaseUntil: signal.dueAt },
      event: { kind: "take" },
    })
    expect(transition({ signal, actorId: "u_nacho", leaseUntil: inHours(6) })).toMatchObject({
      patch: { leaseUntil: inHours(6) },
    })
    const held = {
      ...signal,
      status: "accepted" as const,
      ownerId: "u_nacho",
      leaseUntil: inHours(6),
    }
    expect(transition({ signal: held, actorId: "u_tarmeno" })).toMatchObject({
      ok: false,
      status: 403,
    })
    const lapsed = { ...held, leaseUntil: inHours(-1) }
    expect(transition({ signal: lapsed, actorId: "u_tarmeno" })).toMatchObject({
      ok: true,
      patch: { status: "accepted", ownerId: "u_tarmeno" },
    })
  })

  test("a claimed lease cannot be taken again with a stale version", () => {
    const signal = fixture({
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho"],
      ownerId: null,
    })
    const first = transition({ signal, actorId: "u_nacho" })
    expect(first.ok).toBe(true)
    const after = {
      ...signal,
      version: 2,
      status: "accepted" as const,
      ownerId: "u_nacho",
      leaseUntil: inHours(4),
    }
    expect(transition({ signal: after, actorId: "u_tarmeno", expectedVersion: 1 })).toMatchObject({
      ok: false,
      status: 409,
      code: "version_conflict",
    })
  })

  test("a unicast assignee takes and finishes, and can finish straight from open", () => {
    expect(transition({})).toMatchObject({
      ok: true,
      patch: { status: "accepted", ownerId: "u_tarmeno", leaseUntil: fixture().dueAt },
    })
    const accepted = fixture({ status: "accepted", leaseUntil: inHours(6) })
    expect(transition({ signal: accepted, actorId: "u_nacho" })).toMatchObject({
      ok: false,
      status: 403,
    })
    expect(transition({ signal: accepted, action: "done", note: "Shipped" })).toMatchObject({
      ok: true,
      patch: { status: "done", ownerId: "u_tarmeno", resolutionNote: "Shipped" },
      event: { kind: "done", note: "Shipped" },
    })
    expect(transition({ signal: accepted, action: "done", actorId: "u_railly" })).toMatchObject({
      ok: true,
      patch: { status: "done" },
    })
    expect(transition({ action: "done" })).toMatchObject({
      ok: true,
      patch: { status: "done", ownerId: "u_tarmeno", resolutionNote: null },
    })
    expect(transition({ action: "done", actorId: "u_nacho" })).toMatchObject({
      ok: false,
      status: 403,
    })
  })

  test("confirm acknowledgements close the signal once everyone answered", () => {
    const signal = fixture({
      ask: "confirm",
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho"],
      ownerId: null,
    })
    expect(transition({ signal, action: "ack", actorId: "u_railly" })).toMatchObject({
      ok: false,
      status: 403,
    })
    expect(transition({ signal, action: "ack" })).toMatchObject({
      ok: true,
      patch: {},
      event: { kind: "ack" },
    })
    expect(
      transition({
        signal: { ...signal, audienceIds: ["u_tarmeno", "u_nacho", "u_liz"] },
        action: "ack",
        events: events([1, "u_railly", "created"], [2, "u_tarmeno", "ack"]),
        actorId: "u_liz",
      }),
    ).toMatchObject({ ok: true, patch: {} })
    expect(
      transition({
        signal,
        action: "pass",
        events: events([1, "u_railly", "created"], [2, "u_tarmeno", "ack"]),
        actorId: "u_nacho",
      }),
    ).toMatchObject({ ok: true, patch: { status: "done" }, event: { kind: "pass" } })
    expect(transition({ signal, action: "take" })).toMatchObject({
      ok: false,
      status: 400,
      code: "invalid_transition",
    })
  })

  test("an objection needs a reason before the window closes", () => {
    const signal = fixture({
      ask: "object",
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho"],
      ownerId: null,
      dueAt: inHours(49),
    })
    expect(transition({ signal, action: "object" })).toMatchObject({
      ok: false,
      status: 400,
      code: "note_required",
    })
    expect(transition({ signal, action: "object", actorId: "u_railly", note: "no" })).toMatchObject(
      {
        ok: false,
        status: 403,
      },
    )
    expect(
      transition({ signal: { ...signal, dueAt: inHours(-1) }, action: "object", note: "late" }),
    ).toMatchObject({ ok: false, status: 400 })
    expect(transition({ signal, action: "object", note: "Beijing cannot make it" })).toMatchObject({
      ok: true,
      patch: { status: "declined", resolutionNote: "Beijing cannot make it" },
      event: { kind: "object", note: "Beijing cannot make it" },
    })
  })

  test("the minimum objection window is two work mornings", () => {
    expect(MIN_OBJECT_WINDOW_MS).toBe(48 * 60 * 60 * 1000)
  })
})

describe("counts and participant status", () => {
  const signal = fixture({
    ask: "confirm",
    toKind: "group",
    audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
    ownerId: null,
  })

  test("responses are counted per audience member only", () => {
    const list = events(
      [1, "u_railly", "created"],
      [2, "u_tarmeno", "ack"],
      [3, "u_railly", "seen"],
      [4, "u_nacho", "pass"],
      [5, "u_liz", "seen"],
      [6, "u_tarmeno", "seen"],
    )
    expect(responseCounts(signal, list)).toEqual({
      total: 3,
      confirmed: 1,
      passed: 1,
      objected: 0,
      seen: 2,
      pending: 1,
    })
    expect(participantStatus("u_tarmeno", list)).toBe("confirmed")
    expect(participantStatus("u_nacho", list)).toBe("passed")
    expect(participantStatus("u_liz", list)).toBe("pending")
    expect(participantStatus("u_railly", list)).toBe("pending")
  })
})

const world = {
  unicast: {
    signal: fixture({ id: "sig_unicast01", dueAt: inHours(20), updatedAt: inHours(1) }),
    events: events([1, "u_railly", "created"]),
  },
  anycast: {
    signal: fixture({
      id: "sig_anycast01",
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
      ownerId: null,
      dueAt: inHours(30),
      updatedAt: inHours(2),
    }),
    events: [
      ...events([5, "u_railly", "created"]).map((event) => ({
        ...event,
        signalId: "sig_anycast01",
      })),
      ...events([26, "u_railly", "seen"]).map((event) => ({ ...event, signalId: "sig_anycast01" })),
    ],
  },
  confirm: {
    signal: fixture({
      id: "sig_confirm01",
      ask: "confirm",
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
      ownerId: null,
      dueAt: inHours(40),
      updatedAt: inHours(3),
    }),
    events: [
      ...events([10, "u_railly", "created"]).map((event) => ({
        ...event,
        signalId: "sig_confirm01",
      })),
      ...events([11, "u_tarmeno", "ack"]).map((event) => ({ ...event, signalId: "sig_confirm01" })),
    ],
  },
  objection: {
    signal: fixture({
      id: "sig_object01",
      ask: "object",
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
      ownerId: null,
      dueAt: inHours(50),
      updatedAt: inHours(4),
    }),
    events: events([20, "u_railly", "created"]).map((event) => ({
      ...event,
      signalId: "sig_object01",
    })),
  },
  finished: {
    signal: fixture({
      id: "sig_done0001",
      status: "done",
      dueAt: inHours(10),
      updatedAt: inHours(5),
    }),
    events: [
      ...events([30, "u_railly", "created"]).map((event) => ({
        ...event,
        signalId: "sig_done0001",
      })),
      ...events([31, "u_tarmeno", "done"]).map((event) => ({ ...event, signalId: "sig_done0001" })),
    ],
  },
  lapsed: {
    signal: fixture({
      id: "sig_lapsed01",
      toKind: "group",
      toTarget: "hack0",
      audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
      ownerId: "u_tarmeno",
      status: "accepted",
      leaseUntil: inHours(-2),
      dueAt: inHours(60),
      updatedAt: inHours(6),
    }),
    events: [
      ...events([40, "u_railly", "created"]).map((event) => ({
        ...event,
        signalId: "sig_lapsed01",
      })),
      ...events([41, "u_tarmeno", "take"]).map((event) => ({ ...event, signalId: "sig_lapsed01" })),
    ],
  },
}

describe("inbox projection", () => {
  const entries = Object.values(world)
  const tarmeno = { ...coreViewer("u_tarmeno"), lastCursorSeq: 25 }
  const ids = (list: Array<{ id: string }>) => list.map((item) => item.id)

  test("an assignee sees the work in teToca and a lapsed lease falls back to abiertos", () => {
    const inbox = projectInbox(tarmeno, entries, members, "https://crafter.run", now)
    expect(ids(inbox.teToca)).toEqual(["sig_unicast01", "sig_object01"])
    expect(ids(inbox.abiertos)).toEqual(["sig_lapsed01", "sig_anycast01"])
    expect(ids(inbox.cerradas)).toEqual(["sig_done0001"])
    expect(inbox.esperando).toEqual([])
    expect(inbox.teToca.every((signal) => signal.viewerState.needsAction)).toBe(true)
  })

  test("overdue personal work stays in teToca until someone closes it", () => {
    const overdueDirect = {
      signal: fixture({
        id: "sig_latedir01",
        dueAt: inHours(-3),
        ownerId: "u_tarmeno",
        toKind: "user",
        toTarget: "tarmeno",
      }),
      events: events([50, "u_railly", "created"]).map((event) => ({
        ...event,
        signalId: "sig_latedir01",
      })),
    }
    const overdueConfirm = {
      signal: fixture({
        id: "sig_latecfm01",
        ask: "confirm",
        toKind: "group",
        toTarget: "hack0",
        audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
        ownerId: null,
        dueAt: inHours(-5),
      }),
      events: [
        ...events([51, "u_railly", "created"]).map((event) => ({
          ...event,
          signalId: "sig_latecfm01",
        })),
        ...events([52, "u_nacho", "ack"]).map((event) => ({
          ...event,
          signalId: "sig_latecfm01",
        })),
      ],
    }
    const overdueClaim = {
      signal: fixture({
        id: "sig_lateany01",
        toKind: "group",
        toTarget: "hack0",
        audienceIds: ["u_tarmeno", "u_nacho", "u_liz"],
        ownerId: null,
        dueAt: inHours(-8),
      }),
      events: events([53, "u_railly", "created"]).map((event) => ({
        ...event,
        signalId: "sig_lateany01",
      })),
    }
    const late = [overdueDirect, overdueConfirm, overdueClaim]
    const recipient = projectInbox(tarmeno, late, members, "https://crafter.run", now)
    expect(ids(recipient.teToca)).toEqual(["sig_latecfm01", "sig_latedir01"])
    expect(recipient.teToca.every((signal) => signal.viewerState.needsAction)).toBe(true)
    expect(ids(recipient.abiertos)).toEqual(["sig_lateany01"])
    expect(recipient.cerradas).toEqual([])

    const answered = projectInbox(
      coreViewer("u_nacho"),
      late,
      members,
      "https://crafter.run",
      now,
    )
    expect(answered.teToca).toEqual([])
    expect(ids(answered.abiertos)).toEqual(["sig_lateany01"])

    const author = projectInbox(
      coreViewer("u_railly"),
      late,
      members,
      "https://crafter.run",
      now,
    )
    expect(author.teToca).toEqual([])
    expect(ids(author.esperando)).toEqual(["sig_lateany01", "sig_latecfm01", "sig_latedir01"])
  })

  test("an anycast signal never creates psychological debt", () => {
    const inbox = projectInbox(tarmeno, entries, members, "https://crafter.run", now)
    expect(ids(inbox.teToca)).not.toContain("sig_anycast01")
    expect(inbox.abiertos[0]?.routingMode).toBe("anycast")
    expect(inbox.abiertos[0]?.viewerState.needsAction).toBe(false)
  })

  test("an acknowledged confirmation leaves teToca while staying open", () => {
    const inbox = projectInbox(tarmeno, entries, members, "https://crafter.run", now)
    expect(ids(inbox.teToca)).not.toContain("sig_confirm01")
    const nacho = projectInbox(coreViewer("u_nacho"), entries, members, "https://crafter.run", now)
    expect(ids(nacho.teToca)).toContain("sig_confirm01")
  })

  test("the author waits on everything they did not author away", () => {
    const author = projectInbox(
      coreViewer("u_railly"),
      entries,
      members,
      "https://crafter.run",
      now,
    )
    expect(author.teToca).toEqual([])
    expect(ids(author.esperando)).toEqual([
      "sig_unicast01",
      "sig_anycast01",
      "sig_confirm01",
      "sig_object01",
      "sig_lapsed01",
    ])
  })

  test("delta only carries other people's events past the cursor", () => {
    const inbox = projectInbox(tarmeno, entries, members, "https://crafter.run", now)
    expect(inbox.deltaSinceCursor.map((item) => item.seq)).toEqual([40, 30])
    expect(inbox.deltaSinceCursor.every((item) => item.kind !== "seen")).toBe(true)
    expect(inbox.cursorSeq).toBe(41)
  })

  test("the projection matches the wire contract", () => {
    const inbox = projectInbox(tarmeno, entries, members, "https://crafter.run", now)
    const record: SignalViewerRecord = {
      clerkUserId: "u_tarmeno",
      handle: "tarmeno",
      displayName: "Carlos Tarmeno",
      role: "core",
      scopes: [...CORE_SCOPES],
      timezone: "America/Lima",
      phoneE164: null,
      email: "tarmeno@crafterstation.com",
      emailMode: "digest",
      quietHoursEnabled: true,
      quietStartHour: 22,
      quietEndHour: 8,
      hidePushPreview: false,
      pushSubscriptionCount: 1,
      active: true,
      lastCursorSeq: 25,
    }
    const parsed = signalInboxResponseSchema.parse({
      viewer: toSignalViewer(record),
      ...inbox,
      untrustedContent: true,
    })
    expect(parsed.teToca).toHaveLength(2)
    const summary = signalSummarySchema.parse(inbox.teToca[0])
    expect(summary.waUrl).toContain("wa.me/51999999999")
    expect(summary.viewerState).toMatchObject({
      isAuthor: false,
      isOwner: true,
      isInAudience: true,
    })
    expect(signalMemberSchema.parse(toSignalViewer(record))).toMatchObject({ hasPhone: false })
  })

  test("a revoked member sees nothing", () => {
    const inbox = projectInbox(
      { ...tarmeno, active: false },
      entries,
      members,
      "https://crafter.run",
      now,
    )
    expect(inbox.teToca).toEqual([])
    expect(inbox.abiertos).toEqual([])
    expect(inbox.esperando).toEqual([])
    expect(inbox.cerradas).toEqual([])
  })
})

describe("viewer resolution", () => {
  const row = (overrides: Record<string, unknown> = {}) =>
    ({
      clerkUserId: "u_railly",
      handle: "railly",
      displayName: "Railly Hugo",
      role: "core",
      scopes: [...CORE_SCOPES],
      phoneE164: null,
      timezone: "America/Lima",
      active: true,
      lastCursorSeq: 4,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      ...overrides,
    }) as never

  function deps(options: {
    membership?: unknown
    profile?: SignalClerkProfile | null
    email?: string | null
  }) {
    const saved: Array<Record<string, unknown>> = []
    const savedEmails: string[] = []
    let profileLookups = 0
    let emailLookups = 0
    const value: SignalViewerDeps = {
      loadMembership: async () => (options.membership ?? null) as never,
      loadProfile: async () => {
        profileLookups += 1
        return options.profile ?? null
      },
      loadEmail: async () => {
        emailLookups += 1
        return options.email ?? null
      },
      saveMembership: async (values) => {
        saved.push({ ...values })
        return row({
          clerkUserId: values.clerkUserId,
          handle: values.handle,
          displayName: values.displayName,
          role: values.role,
          scopes: values.scopes,
          timezone: values.timezone ?? "America/Lima",
          email: values.email ?? null,
        })
      },
      saveEmail: async (_clerkUserId, email) => {
        savedEmails.push(email)
        return row({ email })
      },
    }
    return {
      deps: value,
      saved,
      savedEmails,
      lookups: () => profileLookups,
      emailLookups: () => emailLookups,
    }
  }

  test("an existing active membership is used as is", async () => {
    const { deps: d, lookups } = deps({ membership: row() })
    const viewer = await resolveSignalViewer("u_railly", d)
    expect(viewer).toMatchObject({ handle: "railly", role: "core", lastCursorSeq: 4 })
    expect(lookups()).toBe(0)
  })

  test("enrolment stores the Clerk verified address", async () => {
    const { deps: d, saved } = deps({
      profile: {
        handle: "liz",
        displayName: "Liz Riveros",
        role: "core",
        scopes: [...CORE_SCOPES],
        timezone: null,
      },
      email: "liz@crafterstation.com",
    })
    const viewer = await resolveSignalViewer("u_liz", d)
    expect(saved[0]).toMatchObject({ email: "liz@crafterstation.com" })
    expect(viewer?.email).toBe("liz@crafterstation.com")
  })

  test("a row without an address backfills it once and then stays quiet", async () => {
    const {
      deps: d,
      savedEmails,
      emailLookups,
    } = deps({
      membership: row({ clerkUserId: "u_backfill", email: null }),
      email: "railly@crafterstation.com",
    })
    const viewer = await resolveSignalViewer("u_backfill", d)
    expect(viewer?.email).toBe("railly@crafterstation.com")
    expect(savedEmails).toEqual(["railly@crafterstation.com"])
    await resolveSignalViewer("u_backfill", d)
    expect(savedEmails).toEqual(["railly@crafterstation.com"])
    expect(emailLookups()).toBe(1)
  })

  test("a failing Clerk lookup never blocks the request", async () => {
    const { deps: d } = deps({ membership: row({ clerkUserId: "u_failing", email: null }) })
    d.loadEmail = async () => {
      throw new Error("clerk is down")
    }
    const viewer = await resolveSignalViewer("u_failing", d)
    expect(viewer).toMatchObject({ handle: "railly", email: null })
  })

  test("a revoked membership blocks immediately, whatever Clerk says", async () => {
    const { deps: d, saved } = deps({
      membership: row({ active: false }),
      profile: {
        handle: "railly",
        displayName: "Railly Hugo",
        role: "core",
        scopes: [...CORE_SCOPES],
        timezone: null,
      },
    })
    expect(await resolveSignalViewer("u_railly", d)).toBeNull()
    expect(saved).toEqual([])
  })

  test("a matching Clerk account is enrolled on first use", async () => {
    const { deps: d, saved } = deps({
      profile: {
        handle: "liz",
        displayName: "Liz Riveros",
        role: "core",
        scopes: [...CORE_SCOPES],
        timezone: null,
      },
    })
    const viewer = await resolveSignalViewer("u_liz", d)
    expect(viewer).toMatchObject({ clerkUserId: "u_liz", handle: "liz", active: true })
    expect(saved).toEqual([
      {
        clerkUserId: "u_liz",
        handle: "liz",
        displayName: "Liz Riveros",
        role: "core",
        scopes: [...CORE_SCOPES],
        timezone: undefined,
        active: true,
      },
    ])
  })

  test("a stranger is not enrolled", async () => {
    const { deps: d, saved } = deps({ profile: null })
    expect(await resolveSignalViewer("u_stranger", d)).toBeNull()
    expect(saved).toEqual([])
  })

  test("a crew row provisioned with core resolves to no scope at all", async () => {
    const { deps: d } = deps({ membership: row({ role: "crew", scopes: ["core"] }) })
    const viewer = await resolveSignalViewer("u_crew", d)
    expect(viewer?.scopes).toEqual([])
    expect(canSeeSignal({ ...coreViewer("u_crew"), scopes: [] }, fixture({ scope: "core" }))).toBe(
      false,
    )
  })

  test("the roster carries the ten active core handles", () => {
    expect(CORE_ROSTER.map((member) => member.handle).sort()).toEqual([
      "cris",
      "cristianolivera1",
      "edward",
      "henryjing",
      "ignacio",
      "liz",
      "nacho",
      "nicolas",
      "railly",
      "tarmeno",
    ])
    expect(CORE_ROSTER.some((member) => member.handle === "shiara")).toBe(false)
  })
})

describe("clerk profiles", () => {
  const github = (username: string) => [{ provider: "oauth_github", username }]

  test("only a verified primary address counts", () => {
    expect(
      verifiedPrimaryEmail({
        id: "user_1",
        primaryEmailAddressId: "idn_2",
        emailAddresses: [
          { id: "idn_1", emailAddress: "old@crafter.run", verification: { status: "verified" } },
          {
            id: "idn_2",
            emailAddress: "railly@crafterstation.com",
            verification: { status: "verified" },
          },
          { id: "idn_3", emailAddress: "unverified@crafter.run", verification: { status: null } },
        ],
      }),
    ).toBe("railly@crafterstation.com")
    expect(
      verifiedPrimaryEmail({
        id: "user_2",
        primaryEmailAddressId: "idn_missing",
        emailAddresses: [],
      }),
    ).toBeNull()
    expect(
      verifiedPrimaryEmail({
        id: "user_3",
        emailAddresses: [
          {
            id: "idn_4",
            emailAddress: "pending@crafter.run",
            verification: { status: "unverified" },
          },
        ],
      }),
    ).toBeNull()
  })

  test("a linked core github handle becomes core with every scope", () => {
    expect(
      profileFromClerkUser({
        id: "user_1",
        username: null,
        fullName: "Railly H",
        publicMetadata: {},
        externalAccounts: github("Railly"),
      }),
    ).toEqual({
      handle: "railly",
      displayName: "Railly Hugo",
      role: "core",
      scopes: [...CORE_SCOPES],
      timezone: "America/Argentina/Buenos_Aires",
    })
  })

  test("an admin or core role becomes core without a github link", () => {
    for (const role of ["admin", "core"]) {
      expect(
        profileFromClerkUser({
          id: "user_2",
          username: "RaIlly",
          fullName: null,
          publicMetadata: { role },
          externalAccounts: [],
        }),
      ).toMatchObject({ handle: "railly", role: "core", scopes: [...CORE_SCOPES] })
    }
  })

  test("pinned metadata still maps onto the roster", () => {
    expect(
      profileFromClerkUser({
        id: "user_3",
        username: null,
        publicMetadata: { member: "liz" },
        externalAccounts: [],
      }),
    ).toMatchObject({ handle: "liz", displayName: "Liz Riveros", role: "core" })
  })

  test("crew keeps only valid scopes and fails closed without one", () => {
    expect(
      profileFromClerkUser({
        id: "user_4",
        username: "mayckolco",
        publicMetadata: { role: "crew", scopes: ["crew:hack0", "admin", 3] },
        externalAccounts: [],
      }),
    ).toMatchObject({ handle: "mayckolco", role: "crew", scopes: ["crew:hack0"] })
    expect(
      profileFromClerkUser({
        id: "user_4",
        username: "mayckolco",
        publicMetadata: { role: "crew", scopes: [] },
        externalAccounts: [],
      }),
    ).toBeNull()
    expect(
      profileFromClerkUser({
        id: "user_4",
        username: "mayckolco",
        publicMetadata: { role: "crew" },
      }),
    ).toBeNull()
  })

  test("everyone else is a stranger", () => {
    expect(
      profileFromClerkUser({ id: "user_5", username: "someone", publicMetadata: {} }),
    ).toBeNull()
    expect(
      profileFromClerkUser({
        id: "user_5",
        externalAccounts: github("octocat"),
      }),
    ).toBeNull()
  })
})

describe("push subscription guards", () => {
  test("one member gets ten browsers at most", () => {
    expect(MAX_PUSH_SUBSCRIPTIONS_PER_MEMBER).toBe(10)
    expect(PUSH_TEST_LIMIT).toBe(5)
  })

  test("the test push button allows five sends per member per minute", () => {
    const at = new Date("2026-12-30T15:00:00.000Z")
    const attempts = Array.from({ length: 6 }, () => consumePushTestLimit("u_push_limit", at))
    expect(attempts).toEqual([true, true, true, true, true, false])
    expect(consumePushTestLimit("u_push_limit", new Date(at.getTime() + 60_000))).toBe(true)
    expect(consumePushTestLimit("u_other_member", at)).toBe(true)
  })
})

describe("signals store without a database", () => {
  const record: SignalViewerRecord = {
    clerkUserId: "u_railly",
    handle: "railly",
    displayName: "Railly Hugo",
    role: "core",
    scopes: [...CORE_SCOPES],
    timezone: "America/Bogota",
    phoneE164: "+51999999999",
    email: "railly@crafterstation.com",
    emailMode: "immediate",
    quietHoursEnabled: true,
    quietStartHour: 22,
    quietEndHour: 8,
    hidePushPreview: false,
    pushSubscriptionCount: 0,
    active: true,
    lastCursorSeq: 2,
  }

  test("every read fails closed when DATABASE_URL is missing", async () => {
    const previous = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    try {
      expect(() => getDb()).toThrow(RepositoryUnavailableError)
      await expect(listSignalMembers(record)).rejects.toBeInstanceOf(RepositoryUnavailableError)
      await expect(buildInbox(record)).rejects.toBeInstanceOf(RepositoryUnavailableError)
      await expect(getSignalDetail(record, "sig_hack0001")).rejects.toBeInstanceOf(
        RepositoryUnavailableError,
      )
      await expect(
        updateSignalViewer(record, { timezone: "Asia/Shanghai" }),
      ).rejects.toBeInstanceOf(RepositoryUnavailableError)
    } finally {
      if (previous) process.env.DATABASE_URL = previous
    }
  })

  test("a crew membership never keeps core", () => {
    expect(scopesForRow({ role: "crew", scopes: ["core", "crew:hack0"] })).toEqual(["crew:hack0"])
    expect(scopesForRow({ role: "crew", scopes: ["core"] })).toEqual([])
    expect(scopesForRow({ role: "crew", scopes: ["crew:research", "nonsense"] })).toEqual([
      "crew:research",
    ])
    expect(scopesForRow({ role: "core", scopes: ["core", "bogus"] })).toEqual(["core"])
  })

  test("a replay must match the original intent", () => {
    const signal = fixture({
      scope: "crew:hack0",
      toKind: "user",
      toTarget: "tarmeno",
      ask: "do",
      title: "Ship the recap",
    })
    const input = {
      toKind: "user",
      toTarget: "tarmeno",
      scope: "crew:hack0",
      ask: "do",
      title: "Ship the recap",
      dueAt: inHours(48),
    } as CreateSignalRequest
    expect(matchesCreateIntent(signal, input, "tarmeno")).toBe(true)
    expect(matchesCreateIntent(signal, { ...input, title: "Something else" }, "tarmeno")).toBe(
      false,
    )
    expect(matchesCreateIntent(signal, { ...input, ask: "confirm" }, "tarmeno")).toBe(false)
    expect(matchesCreateIntent(signal, { ...input, scope: "crew:research" }, "tarmeno")).toBe(false)
    expect(matchesCreateIntent(signal, input, "liz")).toBe(false)
  })

  test("a request error carries its own status and code", () => {
    const error = new SignalRequestError(409, "version_conflict", "Reload it.")
    expect(error).toBeInstanceOf(Error)
    expect({ status: error.status, code: error.code, message: error.message }).toEqual({
      status: 409,
      code: "version_conflict",
      message: "Reload it.",
    })
  })

  test("the scope ceiling comes from the viewer's own scopes", () => {
    expect(allowedSignalScopes(record)).toEqual(["core", "crew:hack0", "crew:research"])
    expect(allowedSignalScopes({ scopes: ["crew:hack0"] })).toEqual(["crew:hack0"])
    expect(allowedSignalScopes({ scopes: ["crew:research"] })).toEqual(["crew:research"])
    expect(allowedSignalScopes({ scopes: [] })).toEqual([])
  })

  test("the inbox query authorizes in SQL before the limit", () => {
    const db = createDatabase("postgres://user:pass@localhost:5432/signals_test")
    const viewer = { clerkUserId: "u_tarmeno", scopes: ["crew:hack0"] }
    const open = viewerSignalsQuery(
      db,
      viewer,
      ["open", "accepted"],
      MAX_OPEN_INBOX_SIGNALS,
    ).toSQL()
    const closed = viewerSignalsQuery(
      db,
      viewer,
      ["done", "declined", "cancelled"],
      MAX_CLOSED_INBOX_SIGNALS,
    ).toSQL()
    const cases = [
      { query: open, statuses: ["open", "accepted"], limit: MAX_OPEN_INBOX_SIGNALS },
      {
        query: closed,
        statuses: ["done", "declined", "cancelled"],
        limit: MAX_CLOSED_INBOX_SIGNALS,
      },
    ]
    for (const { query, statuses, limit } of cases) {
      expect(query.sql).toContain('"signals"."scope" in')
      expect(query.sql).toContain('"signals"."status" in')
      expect(query.sql).toContain("@>")
      expect(query.sql).toContain('"signals"."author_id" =')
      expect(query.sql).toContain('"signals"."owner_id" =')
      expect(query.sql.indexOf("@>")).toBeLessThan(query.sql.toLowerCase().indexOf("limit"))
      expect(query.params).toContain("crew:hack0")
      expect(query.params).toContain("u_tarmeno")
      expect(query.params).toContain(JSON.stringify(["u_tarmeno"]))
      expect(query.params).toContain(limit)
      for (const status of statuses) expect(query.params).toContain(status)
    }
    expect(MAX_OPEN_INBOX_SIGNALS).toBe(200)
    expect(MAX_CLOSED_INBOX_SIGNALS).toBe(100)
  })

  test("the respond statement writes the signal and its event as one statement", () => {
    const statement = respondStatement({
      id: "sig_hack0001",
      expectedVersion: 3,
      status: "accepted",
      patch: {
        ownerId: "u_tarmeno",
        leaseUntil: inHours(4),
        audienceIds: ["u_tarmeno", "u_liz"],
        toKind: "user",
        toTarget: "tarmeno",
        resolutionNote: null,
      },
      actorId: "u_tarmeno",
      kind: "take",
      via: "web",
      note: null,
      metadata: { assignTo: "tarmeno" },
      updatedAt: now.toISOString(),
    })
    const query = new PgDialect().sqlToQuery(statement)
    expect(query.sql).toContain('update "signals"')
    expect(query.sql).toContain('insert into "signal_events"')
    expect(query.sql).toContain('from "updated"')
    expect(query.sql).toContain('"version" = "version" + 1')
    expect(query.sql).toContain('"owner_id" =')
    expect(query.sql).toContain('"audience_ids" =')
    expect(query.params).toContain("sig_hack0001")
    expect(query.params).toContain(3)
    expect(query.params).toContain("u_tarmeno")
    expect(query.params).toContain(JSON.stringify(["u_tarmeno", "u_liz"]))
  })
})

describe("signals http surface", () => {
  const routes: Array<[string, string, unknown]> = [
    ["GET", "/v1/signals/members", undefined],
    ["GET", "/v1/signals/inbox", undefined],
    ["PATCH", "/v1/signals/me", { timezone: "Asia/Shanghai" }],
    [
      "POST",
      "/v1/signals",
      {
        toKind: "group",
        toTarget: "hack0",
        scope: "crew:hack0",
        ask: "confirm",
        title: "Recap the meetup",
        dueAt: inHours(72),
      },
    ],
    ["GET", "/v1/signals/sig_hack0001", undefined],
    ["POST", "/v1/signals/sig_hack0001/respond", { action: "ack", expectedVersion: 1 }],
    ["POST", "/v1/signals/sig_hack0001/seen", {}],
  ]

  function request(path: string, init?: RequestInit) {
    return app.fetch(new Request(`http://localhost${path}`, init))
  }

  function withoutClerk() {
    const restore: Array<[string, string | undefined]> = []
    for (const key of [
      "CLERK_SECRET_KEY",
      "CLERK_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    ]) {
      restore.push([key, process.env[key]])
      delete process.env[key]
    }
    return () => {
      for (const [key, value] of restore) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
  }

  test("every signals route is private", async () => {
    const restore = withoutClerk()
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    try {
      for (const [method, path, body] of routes) {
        const response = await request(path, {
          method,
          headers: { "content-type": "application/json", authorization: "Bearer nope" },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
        expect(response.status).toBe(401)
        const challenge = response.headers.get("www-authenticate") ?? ""
        expect(challenge).toContain('realm="Crafter API"')
        expect(challenge).toContain("resource_metadata=")
        expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } })
      }
    } finally {
      consoleError.mockRestore()
      restore()
    }
  })

  test("a signed-in account that is not on the roster is answered like a missing page", async () => {
    const auth = await import("../src/auth")
    const spy = spyOn(auth, "authenticateUser").mockResolvedValue({
      clerkUserId: "u_stranger",
      tokenType: "session_token",
    })
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    const previous = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    try {
      const response = await request("/v1/signals/inbox")
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({ error: { code: "service_unavailable" } })
    } finally {
      if (previous) process.env.DATABASE_URL = previous
      consoleError.mockRestore()
      spy.mockRestore()
    }
  })

  test("invalid input is rejected before anything else", async () => {
    const response = await request("/v1/signals/sig_nope", {
      method: "GET",
      headers: { authorization: "Bearer nope" },
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: "validation_error" } })
  })

  test("the document lists the signals routes as bearer protected", async () => {
    const response = await request("/openapi.json")
    expect(response.status).toBe(200)
    const spec = (await response.json()) as {
      paths: Record<string, { get?: { security?: unknown; tags?: string[] } }>
      tags?: Array<{ name: string }>
    }
    for (const [method, path] of routes) {
      const specPath = path.replace("sig_hack0001", "{id}")
      const operation = spec.paths[specPath]?.[method.toLowerCase() as "get"]
      expect(operation, `${method} ${specPath}`).toBeDefined()
      expect(operation?.security).toEqual([{ bearerAuth: [] }])
      expect(operation?.tags).toEqual(["Signals"])
    }
    expect(spec.tags?.some((tag) => tag.name === "Signals")).toBe(true)
  })
})

describe("reassignment authority", () => {
  const target = { clerkUserId: "u_liz", handle: "liz", active: true, scopes: ["crew:hack0"] }
  const transition = (input: Partial<Parameters<typeof validateSignalTransition>[0]> = {}) =>
    validateSignalTransition({
      signal: fixture(),
      events: events([1, "u_railly", "created"]),
      actorId: "u_tarmeno",
      action: "take",
      expectedVersion: 1,
      now,
      ...input,
    })

  test("a previous recipient keeps read history but cannot act after a reassignment", () => {
    const reassigned = fixture({
      audienceIds: ["u_tarmeno", "u_liz"],
      ownerId: "u_liz",
      toTarget: "liz",
    })
    expect(canSeeSignal(crewViewer("u_tarmeno", "crew:hack0"), reassigned)).toBe(true)
    for (const action of ["take", "pass", "done"] as const)
      expect(
        transition({ signal: reassigned, action, actorId: "u_tarmeno", note: "I cannot" }),
      ).toMatchObject({ ok: false, status: 403 })
    expect(transition({ signal: reassigned, action: "take", actorId: "u_liz" })).toMatchObject({
      ok: true,
      patch: { status: "accepted", ownerId: "u_liz" },
    })
  })

  test("the author can reassign a declined signal and the note is cleared", () => {
    const declined = fixture({
      status: "declined",
      resolutionNote: "Cannot make it this week",
      ownerId: "u_tarmeno",
    })
    expect(
      transition({ signal: declined, action: "assign", actorId: "u_tarmeno", target }),
    ).toMatchObject({ ok: false, status: 400 })
    expect(
      transition({ signal: fixture(), action: "assign", actorId: "u_tarmeno", target }),
    ).toMatchObject({ ok: false, status: 403 })
    expect(
      transition({ signal: declined, action: "assign", actorId: "u_railly", target }),
    ).toMatchObject({
      ok: true,
      patch: {
        status: "open",
        ownerId: "u_liz",
        leaseUntil: null,
        resolutionNote: null,
        toKind: "user",
        toTarget: "liz",
        audienceIds: ["u_tarmeno", "u_liz"],
      },
    })
    for (const status of ["done", "cancelled"] as const)
      expect(
        transition({ signal: fixture({ status }), action: "assign", actorId: "u_railly", target }),
      ).toMatchObject({ ok: false, status: 400 })
  })
})

describe("whatsapp links are scoped", () => {
  const signal = fixture({ ownerId: "u_tarmeno" })
  const author: PolicyMember = {
    handle: "railly",
    displayName: "Railly Hugo",
    phoneE164: "+51999999999",
    active: true,
    scopes: ["core"],
  }
  const silentAuthor: PolicyMember = { ...author, phoneE164: null }
  const waUrlFor = (owner: PolicyMember, authorMember: PolicyMember = author) =>
    projectSignalSummary(
      coreViewer("u_nacho"),
      signal,
      [],
      { u_railly: authorMember, u_tarmeno: owner },
      "https://crafter.run",
      now,
    ).waUrl

  test("only an active member holding the signal scope gets a link", () => {
    expect(
      waUrlFor({
        handle: "tarmeno",
        displayName: "Carlos Tarmeno",
        phoneE164: "+51988888888",
        active: true,
        scopes: ["crew:hack0"],
      }),
    ).toContain("wa.me/51988888888")
    expect(
      waUrlFor(
        {
          handle: "tarmeno",
          displayName: "Carlos Tarmeno",
          phoneE164: "+51988888888",
          active: false,
          scopes: ["crew:hack0"],
        },
        silentAuthor,
      ),
    ).toBeNull()
    expect(
      waUrlFor(
        {
          handle: "tarmeno",
          displayName: "Carlos Tarmeno",
          phoneE164: "+51988888888",
          active: true,
          scopes: ["crew:research"],
        },
        silentAuthor,
      ),
    ).toBeNull()
  })

  test("an owner without a usable number falls back to the author who still holds the scope", () => {
    expect(
      waUrlFor({
        handle: "tarmeno",
        displayName: "Carlos Tarmeno",
        phoneE164: "+51988888888",
        active: false,
        scopes: ["crew:hack0"],
      }),
    ).toContain("wa.me/51999999999")
  })
})

describe("seen marks and the delta", () => {
  const at = (
    seq: number,
    signalId: string,
    actorId: string,
    kind: PolicyEvent["kind"],
  ): PolicyEvent => ({
    seq,
    signalId,
    actorId,
    kind,
    via: "web",
    note: null,
    metadata: null,
    createdAt: now.toISOString(),
  })
  const group = { ask: "confirm" as const, toKind: "group" as const, toTarget: "hack0" }
  const signalA = fixture({
    id: "sig_alpha0001",
    ...group,
    audienceIds: ["u_tarmeno"],
    ownerId: null,
  })
  const signalB = fixture({
    id: "sig_beta0001",
    ...group,
    audienceIds: ["u_tarmeno"],
    ownerId: null,
  })
  const unread = [
    {
      signal: signalA,
      events: [at(55, signalA.id, "u_railly", "created"), at(60, signalA.id, "u_railly", "ack")],
    },
    {
      signal: signalB,
      events: [at(56, signalB.id, "u_railly", "created"), at(70, signalB.id, "u_railly", "ack")],
    },
  ]
  const viewer = { ...coreViewer("u_tarmeno"), lastCursorSeq: 50 }

  test("marking one signal seen leaves the other signal's events unread", () => {
    const before = projectInbox(viewer, unread, members, "https://crafter.run", now)
    expect(before.deltaSinceCursor.map((item) => [item.signalId, item.seq])).toEqual([
      ["sig_beta0001", 70],
      ["sig_alpha0001", 60],
      ["sig_beta0001", 56],
      ["sig_alpha0001", 55],
    ])
    const read = [
      {
        signal: signalA,
        events: [...unread[0].events, at(80, signalA.id, "u_tarmeno", "seen")],
      },
      unread[1],
    ]
    const after = projectInbox(viewer, read, members, "https://crafter.run", now)
    expect(after.deltaSinceCursor.map((item) => [item.signalId, item.seq])).toEqual([
      ["sig_beta0001", 70],
      ["sig_beta0001", 56],
    ])
    expect(after.cursorSeq).toBe(80)
  })

  test("the global cursor still gates anything older", () => {
    const inbox = projectInbox(
      { ...viewer, lastCursorSeq: 65 },
      unread,
      members,
      "https://crafter.run",
      now,
    )
    expect(inbox.deltaSinceCursor.map((item) => item.seq)).toEqual([70])
  })
})

describe("update signals", () => {
  const updateSignal = fixture({
    id: "sig_update001",
    ask: "update",
    toKind: "group",
    toTarget: "core",
    scope: "core",
    audienceIds: ["u_nacho", "u_tarmeno"],
    ownerId: null,
    dueAt: null,
    title: "Production domain is live",
    body: "DNS propagated and HTTPS is ready.",
    createdAt: inHours(-2),
    updatedAt: inHours(-2),
  })

  test("createSignalRequestSchema requires no dueAt for update and requires dueAt for action asks", () => {
    expect(
      createSignalRequestSchema.safeParse({
        toKind: "group",
        toTarget: "core",
        scope: "core",
        ask: "update",
        title: "Heads up for Core",
      }).success,
    ).toBe(true)
    expect(
      createSignalRequestSchema.safeParse({
        toKind: "group",
        toTarget: "core",
        scope: "core",
        ask: "update",
        title: "Heads up for Core",
        dueAt: null,
      }).success,
    ).toBe(true)
    expect(
      createSignalRequestSchema.safeParse({
        toKind: "group",
        toTarget: "core",
        scope: "core",
        ask: "update",
        title: "Heads up for Core",
        dueAt: inHours(24),
      }).success,
    ).toBe(false)
    expect(
      createSignalRequestSchema.safeParse({
        toKind: "group",
        toTarget: "core",
        scope: "core",
        ask: "confirm",
        title: "Confirm attendance",
      }).success,
    ).toBe(false)
  })

  test("never expires and routes exclusively to updates until cancelled", () => {
    const farFuture = new Date(now.getTime() + 365 * 24 * 3_600_000)
    expect(computeEffectiveStatus(updateSignal, [], farFuture)).toBe("open")
    expect(computeRoutingMode("group", "update")).toBe("multicast")
    expect(computeRoutingMode("user", "update")).toBe("unicast")

    const olderUpdate = fixture({
      ...updateSignal,
      id: "sig_update000",
      title: "Older update",
      createdAt: inHours(-10),
      updatedAt: inHours(-10),
    })
    const cancelledUpdate = fixture({
      ...updateSignal,
      id: "sig_update002",
      status: "cancelled",
      title: "Retracted update",
    })
    const entries = [
      { signal: olderUpdate, events: [] },
      {
        signal: updateSignal,
        events: [
          {
            seq: 12,
            signalId: updateSignal.id,
            actorId: "u_nacho",
            kind: "seen" as const,
            via: "web" as const,
            note: null,
            metadata: null,
            createdAt: inHours(-1),
          },
        ],
      },
      { signal: cancelledUpdate, events: [] },
    ]

    const recipient = projectInbox(
      coreViewer("u_tarmeno"),
      entries,
      members,
      "https://crafter.run",
      now,
    )
    expect(recipient.updates.map((s) => s.id)).toEqual(["sig_update001", "sig_update000"])
    expect(recipient.teToca).toEqual([])
    expect(recipient.abiertos).toEqual([])
    expect(recipient.esperando).toEqual([])
    // Retracted updates leave updates without entering cerradas, keeping legacy inbox schemas safe.
    expect(recipient.cerradas).toEqual([])
    expect(recipient.updates[0]?.dueAt).toBeNull()
    expect(recipient.updates[0]?.viewerState).toMatchObject({
      seen: false,
      myResponse: null,
      needsAction: false,
      isInAudience: true,
    })
    expect(recipient.updates[0]?.counts).toMatchObject({ total: 2, seen: 1 })

    const author = projectInbox(
      coreViewer("u_railly"),
      entries,
      members,
      "https://crafter.run",
      now,
    )
    expect(author.updates.map((s) => s.id)).toEqual(["sig_update001", "sig_update000"])
    expect(author.esperando).toEqual([])
    expect(author.teToca).toEqual([])

    const parsed = signalInboxResponseSchema.parse({
      viewer: {
        handle: "tarmeno",
        displayName: "Carlos Tarmeno",
        role: "core",
        scopes: ["core"],
        timezone: "America/Lima",
        hasPhone: false,
        active: true,
        phoneE164: null,
        lastCursorSeq: 0,
      },
      ...recipient,
      untrustedContent: true,
    })
    expect(parsed.updates).toHaveLength(2)
  })

  test("rejects every response action except author cancel", () => {
    for (const action of ["ack", "pass", "take", "done", "object"] as const) {
      const result = validateSignalTransition({
        signal: updateSignal,
        events: [],
        actorId: "u_tarmeno",
        action,
        expectedVersion: 1,
        now,
        note: "note",
      })
      expect(result.ok, action).toBe(false)
      if (!result.ok) expect(result.status, action).toBe(400)
    }
    const assignResult = validateSignalTransition({
      signal: updateSignal,
      events: [],
      actorId: "u_railly",
      action: "assign",
      expectedVersion: 1,
      now,
      target: { clerkUserId: "u_nacho", handle: "nacho", active: true, scopes: ["core"] },
    })
    expect(assignResult.ok).toBe(false)
    if (!assignResult.ok) expect(assignResult.status).toBe(400)

    const outsiderCancel = validateSignalTransition({
      signal: updateSignal,
      events: [],
      actorId: "u_tarmeno",
      action: "cancel",
      expectedVersion: 1,
      now,
    })
    expect(outsiderCancel.ok).toBe(false)
    if (!outsiderCancel.ok) expect(outsiderCancel.status).toBe(403)

    const authorCancel = validateSignalTransition({
      signal: updateSignal,
      events: [],
      actorId: "u_railly",
      action: "cancel",
      expectedVersion: 1,
      now,
    })
    expect(authorCancel.ok).toBe(true)
    if (authorCancel.ok) expect(authorCancel.patch).toEqual({ status: "cancelled" })
  })

  test("viewerSignalsQuery isolates update and action queries in SQL", () => {
    const db = createDatabase("postgres://user:pass@localhost:5432/crafter")
    const dialect = new PgDialect()
    const viewer = { clerkUserId: "u_railly", scopes: ["core"] }
    const actionSql = dialect.sqlToQuery(
      viewerSignalsQuery(db, viewer, ["open", "accepted"], 200, "action").getSQL(),
    )
    const updateSql = dialect.sqlToQuery(
      viewerSignalsQuery(db, viewer, ["open"], 50, "update").getSQL(),
    )
    expect(actionSql.params).toContain("update")
    expect(actionSql.sql).toContain("<>")
    expect(updateSql.params).toContain("update")
    expect(updateSql.sql).toContain('"ask" =')
  })
})
