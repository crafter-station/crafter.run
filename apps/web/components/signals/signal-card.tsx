"use client"

import { type FormEvent, useState } from "react"
import type {
  SignalAction,
  SignalDetailResponse,
  SignalEventKind,
  SignalMember,
  SignalParticipantStatus,
  SignalScope,
  SignalSummary,
} from "@crafter/contracts"

import type { SignalsCopy } from "@/lib/signals-copy"

export type SignalRespond = (
  signal: SignalSummary,
  action: SignalAction,
  extra?: { note?: string; assignToHandle?: string },
) => Promise<boolean>

const scopeLabels: Record<SignalScope, keyof SignalsCopy["groupLabels"]> = {
  core: "core",
  "crew:hack0": "hack0",
  "crew:research": "research",
}

const participantOrder: SignalParticipantStatus[] = ["confirmed", "passed", "objected", "pending"]

/** Relative countdown in the viewer's own zone, plus the exact local date for the tooltip. */
export function formatSignalDeadline(dueAt: string, locale: string, copy: SignalsCopy) {
  const date = new Date(dueAt)
  const now = new Date()
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const dayKey = (value: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: zone,
    }).format(value)
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
  }).format(date)
  const exact = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  }).format(date)
  const hours = (date.getTime() - now.getTime()) / 3_600_000
  const tomorrow = new Date(now.getTime() + 86_400_000)
  const todayKey = dayKey(now)

  let relative: string
  if (hours < 0) relative = copy.deadline.expired
  else if (dayKey(date) === todayKey) relative = copy.deadline.today(time)
  else if (dayKey(date) === dayKey(tomorrow)) relative = copy.deadline.tomorrow(time)
  else if (hours <= 72) relative = copy.deadline.inHours(Math.max(1, Math.round(hours)))
  else
    relative = copy.deadline.on(
      new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: zone }).format(
        date,
      ),
    )

  return { relative, exact, overdue: hours < 0 }
}

function eventTime(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso))
}

export function SignalCard({
  signal,
  members,
  copy,
  locale,
  pending,
  expanded,
  detail,
  detailError,
  loadingDetail,
  authorControls = false,
  onToggleDetail,
  onRetryDetail,
  onRespond,
}: {
  signal: SignalSummary
  members: SignalMember[]
  copy: SignalsCopy
  locale: string
  pending: boolean
  expanded: boolean
  detail?: SignalDetailResponse
  detailError?: string
  loadingDetail: boolean
  authorControls?: boolean
  onToggleDetail: (id: string) => void
  onRetryDetail: (id: string) => void
  onRespond: SignalRespond
}) {
  const [noteKind, setNoteKind] = useState<null | "ack" | "pass" | "reason" | "object">(null)
  const [note, setNote] = useState("")
  const [assignTo, setAssignTo] = useState("")
  const [cancelAsk, setCancelAsk] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const deadline = formatSignalDeadline(signal.dueAt, locale, copy)
  const active = signal.effectiveStatus === "open" || signal.effectiveStatus === "accepted"
  const isOwner = signal.viewerState.isOwner
  // A signal sent to one person arrives with an owner, so ownership alone does not mean "taken".
  const acceptedByMe = isOwner && signal.status === "accepted"
  const assignedToMe = isOwner && signal.toKind === "user" && signal.status === "open" && active
  const claimable = signal.ask === "do" && !signal.ownerHandle && active
  const response = signal.viewerState.myResponse
  const targetName =
    signal.toKind === "user"
      ? (members.find((member) => member.handle === signal.toTarget)?.displayName ??
        `@${signal.toTarget}`)
      : (copy.groupLabels[groupOf(signal.toTarget)] ?? signal.toTarget)
  const ownerLabel = signal.ownerName ?? `@${signal.ownerHandle ?? ""}`

  async function run(action: SignalAction, extra?: { note?: string; assignToHandle?: string }) {
    setError(null)
    const ok = await onRespond(signal, action, extra)
    if (ok) {
      setNoteKind(null)
      setNote("")
      setCancelAsk(false)
    }
    return ok
  }

  async function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!noteKind) return
    const needsReason = noteKind === "reason" || noteKind === "object"
    if (needsReason && !note.trim()) {
      setError(copy.notes.reasonRequired)
      return
    }
    const action: SignalAction =
      noteKind === "object" ? "object" : noteKind === "ack" ? "ack" : "pass"
    await run(action, note.trim() ? { note: note.trim() } : undefined)
  }

  const status: string[] = []
  const badges: { kind: string; label: string }[] = []
  if (signal.ask === "confirm") {
    status.push(
      copy.status.confirmProgress(
        signal.counts.confirmed,
        Math.max(signal.counts.total, signal.counts.confirmed),
      ),
    )
    if (signal.counts.passed) status.push(copy.status.passed(signal.counts.passed))
    if (signal.counts.pending) status.push(copy.status.pending(signal.counts.pending))
  } else if (signal.ask === "object") {
    status.push(
      signal.counts.objected
        ? copy.status.objections(signal.counts.objected)
        : copy.status.objectionsNone,
    )
  } else if (signal.status === "accepted" && signal.ownerHandle) {
    status.push(isOwner ? copy.status.youTook : copy.status.takenBy(ownerLabel))
  } else if (signal.effectiveStatus === "declined" && signal.ownerHandle) {
    status.push(copy.status.declinedBy(ownerLabel))
  } else if (signal.ownerHandle && signal.toKind === "user") {
    status.push(copy.status.assignedTo(ownerLabel))
  } else if (signal.effectiveStatus === "expired") {
    status.push(copy.status.expiredNoOwner)
  } else {
    status.push(copy.status.waitingOwner)
  }
  if (signal.effectiveStatus === "done") badges.push({ kind: "done", label: copy.status.done })
  if (signal.effectiveStatus === "done" && isOwner)
    badges.push({ kind: "confirmed", label: copy.status.youDone })
  if (signal.effectiveStatus === "declined" && signal.ask === "object")
    badges.push({ kind: "objected", label: copy.status.declined })
  if (signal.effectiveStatus === "fixed")
    badges.push({ kind: "confirmed", label: copy.status.fixed })
  if (signal.effectiveStatus === "accepted" && !isOwner)
    badges.push({ kind: "quiet", label: copy.status.inProgress })
  if (signal.effectiveStatus === "cancelled")
    badges.push({ kind: "quiet", label: copy.status.cancelled })
  if (signal.effectiveStatus === "expired")
    badges.push({ kind: "expired", label: copy.deadline.expired })
  if (response === "confirmed") badges.push({ kind: "confirmed", label: copy.status.youConfirmed })
  if (response === "passed" && signal.ask !== "do")
    badges.push({ kind: "quiet", label: copy.status.youCannot })
  if (response === "objected") badges.push({ kind: "objected", label: copy.status.youObjected })

  const canAssign =
    authorControls &&
    signal.viewerState.isAuthor &&
    signal.ask === "do" &&
    signal.effectiveStatus !== "cancelled" &&
    signal.effectiveStatus !== "done" &&
    (!signal.ownerHandle ||
      signal.effectiveStatus === "expired" ||
      signal.effectiveStatus === "declined")

  const grouped = participantOrder
    .map((statusKey) => ({
      statusKey,
      people: detail?.participants.filter((person) => person.status === statusKey) ?? [],
    }))
    .filter((group) => group.people.length > 0)

  const timeline = [...(detail?.events ?? [])].sort((a, b) => b.seq - a.seq)

  return (
    <article
      className="sig-card"
      data-ask={signal.ask}
      data-status={signal.effectiveStatus}
      data-needs={signal.viewerState.needsAction || undefined}
      data-overdue={deadline.overdue || undefined}
      data-open={expanded || undefined}
      aria-busy={pending || undefined}
    >
      <header className="sig-card-head">
        <span className="sig-ask" data-ask={signal.ask}>
          {copy.asks[signal.ask]}
        </span>
        <span className="sig-route">
          <strong>{signal.authorName}</strong>
          <span aria-hidden="true">→</span>
          {targetName}
        </span>
        <span className="sig-scope">
          {copy.groupLabels[scopeLabels[signal.scope]] ?? signal.scope}
        </span>
        <span
          className="sig-due"
          data-overdue={deadline.overdue || undefined}
          title={deadline.exact}
        >
          {deadline.relative}
        </span>
      </header>

      <h2 className="sig-title">{signal.title}</h2>
      {signal.body ? <p className="sig-body">{signal.body}</p> : null}
      {signal.sourceUrl ? (
        <a className="sig-source" href={signal.sourceUrl} target="_blank" rel="noopener noreferrer">
          {hostLabel(signal.sourceUrl)} <span aria-hidden="true">↗</span>
        </a>
      ) : null}

      <p className="sig-state">
        {status.map((line, index) => (
          <span key={`${line}-${index}`} className={index === 0 ? undefined : "sig-state-note"}>
            {line}
          </span>
        ))}
        {badges.map((badge) => (
          <span key={badge.label} className="sig-badge" data-kind={badge.kind}>
            {badge.label}
          </span>
        ))}
      </p>

      {signal.ask === "confirm" && signal.counts.total > 0 ? (
        <div
          className="sig-progress"
          role="img"
          aria-label={copy.status.confirmProgress(signal.counts.confirmed, signal.counts.total)}
        >
          <span
            style={{
              width: `${Math.round(
                (signal.counts.confirmed / Math.max(signal.counts.total, 1)) * 100,
              )}%`,
            }}
          />
        </div>
      ) : null}

      <div className="sig-actions">
        {signal.ask === "confirm" && signal.viewerState.isInAudience && active ? (
          <>
            <button
              type="button"
              className="sig-action"
              data-variant="primary"
              aria-pressed={response === "confirmed"}
              disabled={pending}
              onClick={() => run("ack")}
            >
              {copy.actions.confirm}
            </button>
            <button
              type="button"
              className="sig-action"
              data-variant={response === "passed" ? "danger" : "quiet"}
              aria-pressed={response === "passed"}
              disabled={pending}
              onClick={() => {
                setNoteKind("pass")
                setNote("")
              }}
            >
              {copy.actions.cannot}
            </button>
            {noteKind === null && !response ? (
              <button
                type="button"
                className="sig-note-toggle"
                onClick={() => {
                  setNoteKind("ack")
                  setNote("")
                }}
              >
                {copy.actions.note}
              </button>
            ) : null}
          </>
        ) : null}

        {signal.ask === "do" && acceptedByMe ? (
          <>
            <button
              type="button"
              className="sig-action"
              data-variant="primary"
              disabled={pending}
              onClick={() => run("done")}
            >
              {copy.actions.done}
            </button>
            <button
              type="button"
              className="sig-action"
              data-variant="quiet"
              disabled={pending}
              onClick={() => run("pass")}
            >
              {copy.actions.release}
            </button>
          </>
        ) : null}

        {signal.ask === "do" && assignedToMe ? (
          <>
            <button
              type="button"
              className="sig-action"
              data-variant="primary"
              disabled={pending}
              onClick={() => run("take")}
            >
              {copy.actions.take}
            </button>
            <button
              type="button"
              className="sig-action"
              data-variant="quiet"
              disabled={pending}
              onClick={() => run("done")}
            >
              {copy.actions.done}
            </button>
            <button
              type="button"
              className="sig-action"
              data-variant="quiet"
              disabled={pending}
              onClick={() => {
                setNoteKind("reason")
                setNote("")
              }}
            >
              {copy.actions.cannot}
            </button>
          </>
        ) : null}

        {signal.ask === "do" &&
        claimable &&
        signal.toKind === "group" &&
        signal.viewerState.isInAudience ? (
          <button
            type="button"
            className="sig-action"
            data-variant="primary"
            disabled={pending}
            onClick={() => run("take")}
          >
            {copy.actions.claim}
          </button>
        ) : null}

        {signal.ask === "object" && signal.viewerState.isInAudience && active ? (
          <button
            type="button"
            className="sig-action"
            data-variant={response === "objected" ? "danger" : "primary"}
            aria-pressed={response === "objected"}
            disabled={pending}
            onClick={() => {
              setNoteKind("object")
              setNote("")
            }}
          >
            {copy.actions.object}
          </button>
        ) : null}

        {signal.ask === "object" ? (
          <span className="sig-caption">{copy.notes.noObjection}</span>
        ) : null}

        {noteKind ? (
          <form className="sig-note" onSubmit={submitNote}>
            <label htmlFor={`note-${signal.id}`}>
              {noteKind === "object"
                ? copy.notes.objectPlaceholder
                : noteKind === "ack"
                  ? copy.notes.optional
                  : copy.notes.cannotPlaceholder}
            </label>
            <textarea
              id={`note-${signal.id}`}
              value={note}
              rows={2}
              maxLength={1000}
              required={noteKind === "reason" || noteKind === "object"}
              autoFocus
              onChange={(event) => setNote(event.target.value)}
            />
            {noteKind === "reason" ? <p className="sig-hint">{copy.notes.assignHint}</p> : null}
            <div className="sig-note-row">
              <button
                type="submit"
                className="sig-action"
                data-variant="primary"
                disabled={pending}
              >
                {noteKind === "object"
                  ? copy.actions.object
                  : noteKind === "ack"
                    ? copy.actions.confirm
                    : copy.actions.cannot}
              </button>
              <button
                type="button"
                className="sig-action"
                data-variant="quiet"
                onClick={() => {
                  setNoteKind(null)
                  setNote("")
                  setError(null)
                }}
              >
                {copy.actions.cancel}
              </button>
            </div>
            {error ? (
              <p className="sig-error" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        ) : null}

        {authorControls && signal.viewerState.isAuthor && active ? (
          cancelAsk ? (
            <div className="sig-note-row">
              <button
                type="button"
                className="sig-action"
                data-variant="danger"
                disabled={pending}
                onClick={() => run("cancel")}
              >
                {copy.actions.cancel}
              </button>
              <button
                type="button"
                className="sig-action"
                data-variant="quiet"
                onClick={() => setCancelAsk(false)}
              >
                {copy.actions.back}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="sig-action"
              data-variant="quiet"
              disabled={pending}
              onClick={() => setCancelAsk(true)}
            >
              {copy.actions.cancel}
            </button>
          )
        ) : null}

        {canAssign ? (
          <div className="sig-assign">
            <select
              aria-label={copy.actions.assign}
              value={assignTo}
              onChange={(event) => setAssignTo(event.target.value)}
            >
              <option value="">{copy.actions.assign}</option>
              {members.map((member) => (
                <option key={member.handle} value={member.handle}>
                  {member.displayName}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="sig-action"
              disabled={pending || !assignTo}
              onClick={() => run("assign", { assignToHandle: assignTo })}
            >
              {copy.actions.assignApply}
            </button>
          </div>
        ) : null}
      </div>

      <div className="sig-foot">
        {signal.waUrl ? (
          <a className="sig-wa" href={signal.waUrl} target="_blank" rel="noopener noreferrer">
            {copy.wa.send} <span aria-hidden="true">↗</span>
          </a>
        ) : null}
        <button
          type="button"
          className="sig-detail-toggle"
          aria-expanded={expanded}
          onClick={() => onToggleDetail(signal.id)}
        >
          {expanded ? copy.actions.detailClose : copy.actions.detail}
        </button>
      </div>

      {expanded ? (
        <section className="sig-detail" aria-live="polite">
          {loadingDetail ? (
            <p className="sig-detail-empty">{copy.loading}</p>
          ) : detailError ? (
            <div className="sig-detail-error">
              <p role="status">{detailError}</p>
              <button
                type="button"
                className="sig-action"
                data-variant="quiet"
                onClick={() => onRetryDetail(signal.id)}
              >
                {copy.detail.retry}
              </button>
            </div>
          ) : detail ? (
            <>
              <h3>
                {copy.detail.participants} · {copy.status.seen(detail.signal.counts.seen)}
              </h3>
              {grouped.length ? (
                <div className="sig-participants">
                  {grouped.map((group) => (
                    <div className="sig-person-group" key={group.statusKey}>
                      <span className="station-label">{copy.detail[group.statusKey]}</span>
                      <ul>
                        {group.people.map((person) => (
                          <li
                            key={person.handle}
                            className="sig-person"
                            data-status={person.status}
                          >
                            <span className="sig-person-name">{person.displayName}</span>
                            {person.status === "pending" && person.waUrl ? (
                              <a
                                href={person.waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={copy.wa.ping(person.displayName)}
                              >
                                {copy.actions.ping} <span aria-hidden="true">↗</span>
                              </a>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="sig-detail-empty">{copy.detail.noParticipants}</p>
              )}

              <h3>{copy.detail.timeline}</h3>
              {timeline.length ? (
                <ol className="sig-timeline">
                  {timeline.map((event) => (
                    <li key={event.id}>
                      <time dateTime={event.createdAt}>{eventTime(event.createdAt, locale)}</time>
                      <span>
                        <strong>{event.actorName}</strong>{" "}
                        {copy.events[event.kind as SignalEventKind]}
                        {event.note ? <em>{event.note}</em> : null}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="sig-detail-empty">{copy.detail.noEvents}</p>
              )}
            </>
          ) : null}
        </section>
      ) : null}
    </article>
  )
}

function groupOf(target: string): keyof SignalsCopy["groupLabels"] {
  if (target.includes("hack0")) return "hack0"
  if (target.includes("research")) return "research"
  return "core"
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
