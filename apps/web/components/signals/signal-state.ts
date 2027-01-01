import type {
  SignalAction,
  SignalMember,
  SignalScope,
  SignalSummary,
  SignalViewer,
} from "@crafter/contracts"

import type { SignalsCopy } from "@/lib/signals-copy"
import { dayKey, deviceZone, shortDay, shortMoment, zoneTime } from "@/lib/signals-time"

export type SignalRespond = (
  signal: SignalSummary,
  action: SignalAction,
  extra?: { note?: string; assignToHandle?: string },
) => Promise<boolean>

/** Which one-line note the detail is asking for before it sends the answer. */
export type SignalNoteKind = "ack" | "pass" | "reason" | "object"

export type SignalButton = {
  id: string
  label: string
  tone: "primary" | "quiet" | "danger"
  pressed?: boolean
  /** A button either answers right away or asks for a note first. */
  run?: SignalAction
  note?: SignalNoteKind
}

const scopeLabels: Record<SignalScope, keyof SignalsCopy["groupLabels"]> = {
  core: "core",
  "crew:hack0": "hack0",
  "crew:research": "research",
}

export function scopeLabel(signal: SignalSummary, copy: SignalsCopy) {
  return copy.groupLabels[scopeLabels[signal.scope]] ?? signal.scope
}

export function isActiveSignal(signal: SignalSummary) {
  return signal.effectiveStatus === "open" || signal.effectiveStatus === "accepted"
}

/** Overdue work is still live: the API keeps expired signals in the open lists. */
export function isLiveSignal(signal: SignalSummary) {
  return isActiveSignal(signal) || signal.effectiveStatus === "expired"
}

function groupOf(target: string): keyof SignalsCopy["groupLabels"] {
  if (target.includes("hack0")) return "hack0"
  if (target.includes("research")) return "research"
  return "core"
}

export function targetName(
  signal: SignalSummary,
  members: readonly SignalMember[],
  copy: SignalsCopy,
  viewerHandle: string,
) {
  if (signal.toKind === "group") return copy.groupLabels[groupOf(signal.toTarget)]
  if (signal.toTarget === viewerHandle) return copy.you
  return (
    members.find((member) => member.handle === signal.toTarget)?.displayName ??
    `@${signal.toTarget}`
  )
}

export type SignalDeadline = {
  label: string
  exact: string
  tone: "late" | "soon" | "calm" | "closed"
}

/** The shortest honest answer to "how long do I have", in the viewer's own zone. */
export function signalDeadline(
  signal: Pick<SignalSummary, "dueAt" | "createdAt" | "effectiveStatus" | "updatedAt">,
  locale: string,
  copy: SignalsCopy,
  now: Date = new Date(),
  zone: string = deviceZone(),
): SignalDeadline {
  if (signal.dueAt === null) {
    const created = new Date(signal.createdAt)
    const exact = shortMoment(created, locale, zone)
    const active = signal.effectiveStatus === "open" || signal.effectiveStatus === "accepted"
    if (!active)
      return { label: shortDay(new Date(signal.updatedAt), locale, zone), exact, tone: "closed" }
    const elapsed = Math.max(1, Math.round((now.getTime() - created.getTime()) / 60_000))
    const label =
      elapsed < 60
        ? copy.deadline.agoMinutes(elapsed)
        : elapsed < 48 * 60
          ? copy.deadline.agoHours(Math.floor(elapsed / 60))
          : elapsed < 7 * 1440
            ? copy.deadline.agoDays(Math.floor(elapsed / 1440))
            : shortDay(created, locale, zone)
    return { label, exact, tone: "calm" }
  }
  const due = new Date(signal.dueAt)
  const exact = shortMoment(due, locale, zone)
  const live =
    signal.effectiveStatus === "open" ||
    signal.effectiveStatus === "accepted" ||
    signal.effectiveStatus === "expired"
  if (!live)
    return { label: shortDay(new Date(signal.updatedAt), locale, zone), exact, tone: "closed" }

  const minutes = Math.round((due.getTime() - now.getTime()) / 60_000)
  if (due.getTime() < now.getTime()) {
    const late = Math.max(1, -minutes)
    const label =
      late < 60
        ? copy.deadline.lateMinutes(late)
        : late < 48 * 60
          ? copy.deadline.lateHours(Math.floor(late / 60))
          : copy.deadline.lateDays(Math.floor(late / 1440))
    return { label, exact, tone: "late" }
  }
  if (minutes < 60)
    return { label: copy.deadline.inMinutes(Math.max(1, minutes)), exact, tone: "soon" }
  if (minutes < 12 * 60)
    return { label: copy.deadline.inHours(Math.round(minutes / 60)), exact, tone: "soon" }
  if (dayKey(due, zone) === dayKey(now, zone) || minutes < 18 * 60)
    return { label: copy.deadline.inHours(Math.round(minutes / 60)), exact, tone: "calm" }
  if (dayKey(due, zone) === dayKey(new Date(now.getTime() + 86_400_000), zone))
    return { label: copy.deadline.tomorrow(zoneTime(due, zone)), exact, tone: "calm" }
  if (minutes <= 72 * 60)
    return { label: copy.deadline.inHours(Math.round(minutes / 60)), exact, tone: "calm" }
  return { label: shortDay(due, locale, zone), exact, tone: "calm" }
}

/** One line of state for a row. `null` when the buttons already say it. */
export function signalStatus(signal: SignalSummary, copy: SignalsCopy): string | null {
  const owner = signal.ownerName ?? `@${signal.ownerHandle ?? ""}`
  const mine = signal.viewerState.isOwner
  switch (signal.effectiveStatus) {
    case "done":
      return mine ? copy.status.youDone : copy.status.done
    case "fixed":
      return copy.status.fixed
    case "cancelled":
      return copy.status.cancelled
    case "declined":
      return signal.ask === "do" && signal.ownerHandle && !mine
        ? copy.status.declinedBy(owner)
        : copy.status.declined
  }
  if (signal.ask === "update") {
    const total = Math.max(signal.counts.total, signal.counts.seen)
    return total > 0
      ? copy.status.seenOf(signal.counts.seen, total)
      : copy.status.seen(signal.counts.seen)
  }
  if (signal.ask === "confirm")
    return copy.status.confirmProgress(
      signal.counts.confirmed,
      Math.max(signal.counts.total, signal.counts.confirmed),
    )
  if (signal.ask === "object")
    return signal.counts.objected
      ? copy.status.objections(signal.counts.objected)
      : copy.status.objectionsNone
  if (signal.status === "accepted" && signal.ownerHandle)
    return mine ? copy.status.youTook : copy.status.takenBy(owner)
  if (signal.effectiveStatus === "expired" && !signal.ownerHandle) return copy.status.expiredNoOwner
  if (signal.ownerHandle) return mine ? null : copy.status.assignedTo(owner)
  return copy.status.waitingOwner
}

/** What the viewer already answered, when they answered. */
export function viewerAnswer(signal: SignalSummary, copy: SignalsCopy) {
  switch (signal.viewerState.myResponse) {
    case "confirmed":
      return { kind: "confirmed", label: copy.status.youConfirmed } as const
    case "objected":
      return { kind: "objected", label: copy.status.youObjected } as const
    case "passed":
      return signal.ask === "do" ? null : ({ kind: "quiet", label: copy.status.youCannot } as const)
    default:
      return null
  }
}

/** The answers the viewer can give now, most likely one first. */
export function signalButtons(signal: SignalSummary, copy: SignalsCopy): SignalButton[] {
  if (signal.ask === "update") return []
  const active = isActiveSignal(signal)
  const { isOwner, isInAudience, myResponse } = signal.viewerState

  if (signal.ask === "confirm") {
    if (!isInAudience || !active) return []
    return [
      {
        id: "ack",
        label: copy.actions.confirm,
        tone: "primary",
        run: "ack",
        pressed: myResponse === "confirmed",
      },
      {
        id: "pass",
        label: copy.actions.cannot,
        tone: myResponse === "passed" ? "danger" : "quiet",
        note: "pass",
        pressed: myResponse === "passed",
      },
    ]
  }

  if (signal.ask === "object") {
    if (!isInAudience || !active) return []
    return [
      {
        id: "object",
        label: copy.actions.object,
        tone: myResponse === "objected" ? "danger" : "quiet",
        note: "object",
        pressed: myResponse === "objected",
      },
    ]
  }

  if (isOwner && signal.status === "accepted")
    return [
      { id: "done", label: copy.actions.done, tone: "primary", run: "done" },
      { id: "release", label: copy.actions.release, tone: "quiet", run: "pass" },
    ]

  // A signal sent to one person arrives with an owner, so ownership alone does not mean "taken".
  if (isOwner && signal.toKind === "user" && signal.status === "open" && active)
    return [
      { id: "take", label: copy.actions.take, tone: "primary", run: "take" },
      { id: "done", label: copy.actions.done, tone: "quiet", run: "done" },
      { id: "reason", label: copy.actions.cannot, tone: "quiet", note: "reason" },
    ]

  // The API lets the group take open work even after its date: late is better than never.
  if (!signal.ownerHandle && signal.status === "open" && signal.toKind === "group" && isInAudience)
    return [{ id: "claim", label: copy.actions.claim, tone: "primary", run: "take" }]

  return []
}

/** Who someone is and what they may read. When it changes, nothing read before still counts. */
export function viewerAccessKey(
  viewer: Pick<SignalViewer, "handle" | "role" | "scopes"> | null | undefined,
) {
  return viewer ? `${viewer.handle}:${viewer.role}:${viewer.scopes.join(",")}` : ""
}

const SIGNALS_BOT_HANDLE = "kekito"

export function canCancelSignal(signal: SignalSummary) {
  if (signal.authorHandle === SIGNALS_BOT_HANDLE && signal.viewerState.isInAudience)
    return isLiveSignal(signal)
  return signal.viewerState.isAuthor && isActiveSignal(signal)
}

export function canAssignSignal(signal: SignalSummary) {
  return (
    signal.viewerState.isAuthor &&
    signal.ask === "do" &&
    signal.effectiveStatus !== "cancelled" &&
    signal.effectiveStatus !== "done" &&
    (!signal.ownerHandle ||
      signal.effectiveStatus === "expired" ||
      signal.effectiveStatus === "declined")
  )
}

/** The accent a row and its detail share. Lateness always wins over the kind of ask. */
export function signalAccent(signal: SignalSummary, late: boolean) {
  if (late || signal.effectiveStatus === "expired") return "late"
  if (!isActiveSignal(signal)) return "closed"
  return signal.ask
}

/**
 * Where to go once `answeredId` left the list: the closest row after it that the refreshed
 * list still has, then the closest before it, then whatever is on top now.
 */
export function nextAfterAnswer(
  before: readonly Pick<SignalSummary, "id">[],
  answeredId: string,
  after: readonly Pick<SignalSummary, "id">[],
): string | null {
  const left = new Set(after.map((entry) => entry.id))
  const index = before.findIndex((entry) => entry.id === answeredId)
  const closest =
    before.slice(index + 1).find((entry) => left.has(entry.id)) ??
    before.slice(0, Math.max(index, 0)).findLast((entry) => left.has(entry.id))
  return closest?.id ?? after[0]?.id ?? null
}

export function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
