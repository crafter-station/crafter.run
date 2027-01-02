import { describe, expect, test } from "bun:test"
import type { SignalSummary } from "@crafter/contracts"

import {
  canAssignSignal,
  canCancelSignal,
  nextAfterAnswer,
  signalAccent,
  signalButtons,
  signalDeadline,
  signalStatus,
} from "../components/signals/signal-state"
import { locales } from "../lib/i18n"
import { signalsCopy } from "../lib/signals-copy"
import { isNight, teamZones, zoneName, zoneTime } from "../lib/signals-time"

const copy = signalsCopy.es
const now = new Date("2026-12-30T15:00:00.000Z")
const lima = "America/Lima"
const later = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString()

function signal(
  patch: Omit<Partial<SignalSummary>, "viewerState"> & {
    viewerState?: Partial<SignalSummary["viewerState"]>
  } = {},
): SignalSummary {
  return {
    id: "sig_abc123",
    authorHandle: "liz",
    authorName: "Liz",
    scope: "core",
    toKind: "group",
    toTarget: "core",
    routingMode: "multicast",
    ask: "confirm",
    title: "Demo",
    body: null,
    sourceUrl: null,
    dueAt: later(4),
    ownerHandle: null,
    ownerName: null,
    leaseUntil: null,
    status: "open",
    effectiveStatus: "open",
    resolutionNote: null,
    version: 1,
    counts: { total: 10, confirmed: 6, passed: 1, objected: 0, seen: 8, pending: 3 },
    attachmentCount: 0,
    waUrl: null,
    createdAt: later(-1),
    updatedAt: later(-1),
    ...patch,
    viewerState: {
      seen: false,
      myResponse: "pending",
      isAuthor: false,
      isOwner: false,
      isInAudience: true,
      needsAction: true,
      ...patch.viewerState,
    },
  }
}

const ids = (value: SignalSummary) => signalButtons(value, copy).map((button) => button.id)

describe("signal answers", () => {
  test("each kind of ask offers its own answers", () => {
    expect(ids(signal())).toEqual(["ack", "pass"])
    expect(ids(signal({ ask: "object" }))).toEqual(["object"])
    expect(ids(signal({ ask: "do" }))).toEqual(["claim"])
    expect(ids(signal({ ask: "update", dueAt: null }))).toEqual([])
  })

  test("a direct ask arrives owned but is not taken yet", () => {
    const direct = { ask: "do", toKind: "user", ownerHandle: "me" } as const
    const viewerState = { isOwner: true }
    expect(ids(signal({ ...direct, viewerState }))).toEqual(["take", "done", "reason"])
    expect(
      ids(signal({ ...direct, viewerState, status: "accepted", effectiveStatus: "accepted" })),
    ).toEqual(["done", "release"])
  })

  test("saying no and objecting ask for a note instead of answering at once", () => {
    const direct = signal({
      ask: "do",
      toKind: "user",
      ownerHandle: "me",
      viewerState: { isOwner: true },
    })
    const reason = signalButtons(direct, copy).find((button) => button.id === "reason")
    expect(reason).toMatchObject({ note: "reason" })
    expect(reason?.run).toBeUndefined()
    expect(signalButtons(signal({ ask: "object" }), copy)[0]?.run).toBeUndefined()
  })

  test("outsiders and finished signals get no buttons", () => {
    expect(ids(signal({ viewerState: { isInAudience: false } }))).toEqual([])
    expect(ids(signal({ status: "done", effectiveStatus: "done" }))).toEqual([])
  })

  test("overdue personal work can still be answered", () => {
    const lateConfirm = {
      ask: "confirm" as const,
      status: "open" as const,
      effectiveStatus: "expired" as const,
      dueAt: later(-6),
    }
    expect(ids(signal(lateConfirm))).toEqual(["ack", "pass"])
    const lateDirect = {
      ask: "do" as const,
      toKind: "user" as const,
      ownerHandle: "me",
      status: "open" as const,
      effectiveStatus: "expired" as const,
      dueAt: later(-6),
      viewerState: { isOwner: true },
    }
    expect(ids(signal(lateDirect))).toEqual(["take", "done", "reason"])
    expect(ids(signal({ ...lateDirect, status: "accepted" }))).toEqual(["done", "release"])
  })

  test("open group work can still be taken after its date", () => {
    const late = { ask: "do", toKind: "group", status: "open", effectiveStatus: "expired" } as const
    expect(signalButtons(signal({ ...late, dueAt: later(-27) }), copy)).toEqual([
      { id: "claim", label: copy.actions.claim, tone: "primary", run: "take" },
    ])
    expect(ids(signal({ ...late, viewerState: { isInAudience: false } }))).toEqual([])
    expect(ids(signal({ ...late, ownerHandle: "nacho" }))).toEqual([])
    for (const status of ["done", "declined", "cancelled"] as const)
      expect(ids(signal({ ...late, status, effectiveStatus: status })), status).toEqual([])
  })

  test("after an answer the closest surviving row is next", () => {
    const rows = (...list: string[]) => list.map((id) => ({ id }))
    expect(nextAfterAnswer(rows("a", "b", "c"), "b", rows("a", "c"))).toBe("c")
    expect(nextAfterAnswer(rows("a", "b", "c"), "b", rows("new", "a"))).toBe("a")
    expect(nextAfterAnswer(rows("a", "b"), "b", rows("new"))).toBe("new")
    expect(nextAfterAnswer(rows("a"), "a", [])).toBeNull()
  })

  test("only the author cancels or reassigns", () => {
    const orphan = { ask: "do", effectiveStatus: "expired" } as const
    expect(canAssignSignal(signal(orphan))).toBe(false)
    expect(canAssignSignal(signal({ ...orphan, viewerState: { isAuthor: true } }))).toBe(true)
    expect(canCancelSignal(signal())).toBe(false)
    expect(canCancelSignal(signal({ viewerState: { isAuthor: true } }))).toBe(true)
    expect(
      canCancelSignal(signal({ effectiveStatus: "expired", viewerState: { isAuthor: true } })),
    ).toBe(true)
  })

  test("the audience can cancel a signal the bot filed", () => {
    const filed = { authorHandle: "kekito" }
    expect(canCancelSignal(signal(filed))).toBe(true)
    expect(canCancelSignal(signal({ ...filed, effectiveStatus: "expired" }))).toBe(true)
    expect(canCancelSignal(signal({ ...filed, effectiveStatus: "done" }))).toBe(false)
    expect(canCancelSignal(signal({ ...filed, viewerState: { isInAudience: false } }))).toBe(false)
    expect(canAssignSignal(signal({ ...filed, ask: "do" }))).toBe(false)
  })
})

describe("signal deadlines", () => {
  const read = (patch: Parameters<typeof signal>[0]) =>
    signalDeadline(signal(patch), "es", copy, now, lima)

  test("counts down, then counts up once it is late", () => {
    expect(read({ dueAt: later(0.5) })).toMatchObject({ label: "en 30 min", tone: "soon" })
    expect(read({ dueAt: later(4) })).toMatchObject({ label: "en 4 h", tone: "soon" })
    expect(read({ dueAt: later(22) })).toMatchObject({ label: "mañana 08:00", tone: "calm" })
    expect(read({ dueAt: later(-3) })).toMatchObject({ label: "hace 3 h", tone: "late" })
  })

  test("a finished signal is never late", () => {
    expect(read({ dueAt: later(-90), effectiveStatus: "done" }).tone).toBe("closed")
  })

  test("a row says nothing its buttons already say", () => {
    const mine = signal({
      ask: "do",
      toKind: "user",
      ownerHandle: "me",
      ownerName: "Me",
      viewerState: { isOwner: true },
    })
    expect(signalStatus(mine, copy)).toBeNull()
    expect(signalStatus(signal(), copy)).toBe("6/10 confirmaron")
    expect(signalStatus(signal({ ask: "update", dueAt: null }), copy)).toBe("8/10 vieron")
  })

  test("an update signal never goes late and shows when it was posted in every locale", () => {
    const update = signal({
      ask: "update",
      dueAt: null,
      createdAt: later(-3),
      viewerState: { needsAction: false, myResponse: null },
    })
    expect(signalDeadline(update, "es", copy, now, lima)).toMatchObject({
      label: "hace 3 h",
      tone: "calm",
    })
    expect(signalDeadline(update, "ja", signalsCopy.ja, now, lima)).toMatchObject({
      label: "3 時間前",
      tone: "calm",
    })
    expect(signalAccent(update, false)).toBe("update")
    expect(canAssignSignal(signal({ ...update, viewerState: { isAuthor: true } }))).toBe(false)
    expect(canCancelSignal(signal({ ...update, viewerState: { isAuthor: true } }))).toBe(true)
    for (const locale of locales) {
      expect(signalsCopy[locale].asks.update.length).toBeGreaterThan(0)
      expect(signalsCopy[locale].tabLabels.updates.length).toBeGreaterThan(0)
      expect(signalsCopy[locale].updatesStrip.viewAll.length).toBeGreaterThan(0)
      expect(signalsCopy[locale].intentionLabels.update).not.toMatch(/[\u2013\u2014]/)
    }
  })
})

describe("team clocks", () => {
  test("night is the default quiet window", () => {
    expect(zoneTime(now, lima)).toBe("10:00")
    expect(isNight(now, lima)).toBe(false)
    expect(isNight(now, "Asia/Shanghai")).toBe(true)
  })

  test("zones that read the same collapse into one, the viewer's first", () => {
    expect(teamZones(lima, ["America/Bogota", "Asia/Shanghai", lima], now)).toEqual([
      lima,
      "Asia/Shanghai",
    ])
  })

  test("a broken zone never throws", () => {
    expect(zoneTime(now, "Mars/Olympus")).toBe("15:00")
    expect(zoneName("Mars/Olympus_Mons", {})).toBe("Olympus Mons")
  })

  test("every locale names the team's cities", () => {
    for (const locale of locales) {
      expect(signalsCopy[locale].cities["Asia/Shanghai"]?.length, locale).toBeGreaterThan(0)
    }
  })
})
