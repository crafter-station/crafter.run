"use client"

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react"
import type {
  SignalAction,
  SignalAttachmentDownloadUrlResponse,
  SignalDetailResponse,
  SignalMember,
  SignalParticipantStatus,
  SignalSummary,
} from "@crafter/contracts"
import {
  ArrowUpRight,
  Boxes,
  CalendarDays,
  CheckCheck,
  Link2,
  MessageCircle,
  Rocket,
} from "lucide-react"

import { SignalBody } from "@/components/signals/meeting-reader"
import {
  SignalAttachmentsSection,
  type AttachmentUploadFn,
} from "@/components/signals/signal-attachments"
import { SignalProgress } from "@/components/signals/signal-card"
import {
  canAssignSignal,
  canCancelSignal,
  hostLabel,
  isLiveSignal,
  type SignalNoteKind,
  type SignalRespond,
  scopeLabel,
  signalAccent,
  signalButtons,
  signalDeadline,
  signalStatus,
  targetName,
  viewerAnswer,
} from "@/components/signals/signal-state"
import type { SignalsCopy } from "@/lib/signals-copy"
import type { hubTargetFromUrl } from "@/lib/signals-route"
import { deviceZone, shortMoment } from "@/lib/signals-time"

export type HubTarget = NonNullable<ReturnType<typeof hubTargetFromUrl>>

const participantOrder: SignalParticipantStatus[] = ["objected", "passed", "pending", "confirmed"]

/**
 * The whole signal: context, people and history in one scroll, with the answer pinned
 * under it. The desktop inspector and the phone sheet render this same component.
 */
export function SignalDetail({
  signal,
  members,
  copy,
  locale,
  viewerHandle,
  now,
  pending,
  detail,
  detailError,
  note,
  onNote,
  onRetryDetail,
  onRespond,
  onCopyLink,
  hubTarget,
  onOpenHub,
  fetchBlob,
  onUploadAttachment,
  onDeleteAttachment,
  onAttachmentDownloadUrl,
}: {
  signal: SignalSummary
  members: SignalMember[]
  copy: SignalsCopy
  locale: string
  viewerHandle: string
  now?: Date
  pending: boolean
  detail?: SignalDetailResponse
  detailError?: string
  note: SignalNoteKind | null
  onNote: (kind: SignalNoteKind | null) => void
  onRetryDetail: (id: string) => void
  onRespond: SignalRespond
  onCopyLink: (id: string) => void
  /** Set when the source link is a meeting or an asset this viewer can open right here. */
  hubTarget: HubTarget | null
  onOpenHub: (target: HubTarget) => void
  fetchBlob: (path: string, init?: RequestInit) => Promise<Blob>
  onUploadAttachment: AttachmentUploadFn
  onDeleteAttachment: (signalId: string, attachmentId: string) => Promise<boolean>
  onAttachmentDownloadUrl: (
    signalId: string,
    attachmentId: string,
  ) => Promise<SignalAttachmentDownloadUrlResponse>
}) {
  const [cancelAsk, setCancelAsk] = useState(false)
  const [assignTo, setAssignTo] = useState("")

  const deadline = signalDeadline(signal, locale, copy, now)
  const status = signalStatus(signal, copy)
  const answer = viewerAnswer(signal, copy)
  const buttons = signalButtons(signal, copy)
  const canCancel = canCancelSignal(signal)
  const canAssign = canAssignSignal(signal)
  const canAnnotate =
    signal.ask === "confirm" && signal.viewerState.isInAudience && isLiveSignal(signal) && !answer
  const late = deadline.tone === "late"
  const target = targetName(signal, members, copy, viewerHandle)
  const scope = scopeLabel(signal, copy)

  async function run(action: SignalAction, extra?: { note?: string; assignToHandle?: string }) {
    const ok = await onRespond(signal, action, extra)
    if (ok) {
      onNote(null)
      setCancelAsk(false)
      setAssignTo("")
    }
    return ok
  }

  const people = [...(detail?.participants ?? [])].sort((a, b) =>
    signal.ask === "update"
      ? Number(b.seen) - Number(a.seen) || a.displayName.localeCompare(b.displayName)
      : participantOrder.indexOf(a.status) - participantOrder.indexOf(b.status) ||
        a.displayName.localeCompare(b.displayName),
  )
  const timeline = [...(detail?.events ?? [])].sort((a, b) => b.seq - a.seq)

  return (
    <div className="sig-detail" data-accent={signalAccent(signal, late)}>
      <div className="sig-detail-scroll" tabIndex={-1}>
        <div className="sig-detail-in">
          <div className="sig-detail-meta">
            <span className="sig-ask">{copy.asks[signal.ask]}</span>
            <span className="sig-route">
              <strong>{signal.authorName}</strong>
              <span className="sig-arrow" aria-hidden="true">
                →
              </span>
              {target}
            </span>
            {scope === target ? null : <span className="sig-scope">{scope}</span>}
          </div>

          <h2 className="sig-detail-title">{signal.title}</h2>

          <p className="sig-detail-facts">
            <span className="sig-num" data-tone={deadline.tone}>
              {signal.dueAt === null
                ? copy.deadline.published
                : late
                  ? copy.deadline.was
                  : copy.deadline.due}{" "}
              {deadline.exact}
              {deadline.tone === "closed" || signal.dueAt === null ? null : (
                <span> · {deadline.label}</span>
              )}
            </span>
            {status && signal.ask !== "confirm" ? <span>{status}</span> : null}
            {answer ? (
              <span className="sig-answer" data-kind={answer.kind}>
                {answer.label}
              </span>
            ) : null}
          </p>

          {signal.body ? <SignalBody source={signal.body} copy={copy} /> : null}
          {signal.resolutionNote ? (
            <blockquote className="sig-detail-resolution">{signal.resolutionNote}</blockquote>
          ) : null}

          {detail && !detailError ? (
            <SignalAttachmentsSection
              signalId={signal.id}
              attachments={detail.attachments}
              canAttach={
                signal.status !== "cancelled" &&
                (signal.viewerState.isAuthor ||
                  signal.viewerState.isOwner ||
                  signal.viewerState.isInAudience)
              }
              copy={copy}
              fetchBlob={fetchBlob}
              onUpload={onUploadAttachment}
              onDelete={onDeleteAttachment}
              onDownloadUrl={onAttachmentDownloadUrl}
            />
          ) : null}
          <div className="sig-detail-links">
            {hubTarget ? (
              <button
                type="button"
                className="sig-link sig-link-hub"
                onClick={() => onOpenHub(hubTarget)}
              >
                {hubTarget.section === "launches" ? (
                  <Rocket size={16} aria-hidden="true" />
                ) : hubTarget.section === "meetings" ? (
                  <CalendarDays size={16} aria-hidden="true" />
                ) : (
                  <Boxes size={16} aria-hidden="true" />
                )}
                <span>
                  {hubTarget.section === "launches"
                    ? copy.hub.launches.open
                    : hubTarget.section === "meetings"
                      ? copy.hub.meetings.open
                      : copy.hub.inventory.open}
                </span>
              </button>
            ) : signal.sourceUrl ? (
              <a
                className="sig-link"
                href={signal.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{hostLabel(signal.sourceUrl)}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            ) : null}
            {signal.waUrl ? (
              <a className="sig-link" href={signal.waUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={15} aria-hidden="true" className="sig-wa-icon" />
                <span>{copy.wa.send}</span>
              </a>
            ) : null}
            <button
              type="button"
              className="sig-link sig-copy"
              title={copy.wa.copyLink}
              onClick={() => onCopyLink(signal.id)}
            >
              <Link2 size={15} aria-hidden="true" />
              <span className="sr-only">{copy.wa.copyLink}</span>
            </button>
          </div>

          {canAssign || canCancel ? (
            <div className="sig-detail-author">
              {canAssign ? (
                <div className="sig-assign">
                  <select
                    className="sig-input"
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
                    className="sig-button"
                    disabled={pending || !assignTo}
                    onClick={() => void run("assign", { assignToHandle: assignTo })}
                  >
                    {copy.actions.assignApply}
                  </button>
                </div>
              ) : null}
              {canCancel ? (
                cancelAsk ? (
                  <div className="sig-detail-confirm">
                    <button
                      type="button"
                      className="sig-button"
                      data-tone="danger"
                      disabled={pending}
                      onClick={() => void run("cancel")}
                    >
                      {copy.actions.cancelConfirm}
                    </button>
                    <button
                      type="button"
                      className="sig-button"
                      data-tone="quiet"
                      onClick={() => setCancelAsk(false)}
                    >
                      {copy.actions.back}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="sig-button"
                    data-tone="quiet"
                    disabled={pending}
                    onClick={() => setCancelAsk(true)}
                  >
                    {copy.actions.cancelSignal}
                  </button>
                )
              ) : null}
            </div>
          ) : null}

          <section className="sig-block" aria-label={copy.detail.participants}>
            <h3 className="sig-block-title">
              {copy.detail.participants}
              <span className="sig-num">
                {signal.ask === "confirm"
                  ? `${signal.counts.confirmed}/${Math.max(signal.counts.total, signal.counts.confirmed)}`
                  : signal.ask === "update"
                    ? `${(detail?.signal ?? signal).counts.seen}/${Math.max((detail?.signal ?? signal).counts.total, (detail?.signal ?? signal).counts.seen)}`
                    : null}
              </span>
              {detail ? (
                <span className="sig-block-aside sig-num">
                  {copy.status.seen(detail.signal.counts.seen)}
                </span>
              ) : null}
            </h3>
            {signal.ask === "confirm" && signal.counts.total > 0 ? (
              <SignalProgress signal={signal} copy={copy} />
            ) : null}
            {detailError ? (
              <div className="sig-detail-error">
                <p role="alert">{detailError}</p>
                <button
                  type="button"
                  className="sig-button"
                  onClick={() => onRetryDetail(signal.id)}
                >
                  {copy.detail.retry}
                </button>
              </div>
            ) : !detail ? (
              <DetailSkeleton label={copy.loading} />
            ) : people.length ? (
              <ul className="sig-people">
                {people.map((person) => (
                  <li
                    key={person.handle}
                    className="sig-person"
                    data-status={
                      signal.ask === "update"
                        ? person.seen
                          ? "confirmed"
                          : "pending"
                        : ownerProgress(signal, person.handle, copy)
                          ? "confirmed"
                          : person.status
                    }
                  >
                    <span className="sig-person-dot" aria-hidden="true" />
                    <span className="sig-person-name">
                      {person.displayName}
                      {person.note ? <em>{person.note}</em> : null}
                    </span>
                    <span className="sig-person-state">
                      {signal.ask === "update"
                        ? person.seen
                          ? copy.detail.seen
                          : copy.detail.unseen
                        : (ownerProgress(signal, person.handle, copy) ??
                          copy.detail[person.status])}
                    </span>
                    <span
                      className="sig-person-seen"
                      data-seen={person.seen || undefined}
                      title={person.seen ? copy.detail.seen : copy.detail.unseen}
                    >
                      <CheckCheck size={16} aria-hidden="true" />
                      <span className="sr-only">
                        {person.seen ? copy.detail.seen : copy.detail.unseen}
                      </span>
                    </span>
                    {signal.ask !== "update" &&
                    person.status === "pending" &&
                    person.waUrl &&
                    person.handle !== viewerHandle &&
                    signal.status !== "done" ? (
                      <a
                        className="sig-person-ping"
                        href={person.waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={copy.wa.ping(person.displayName)}
                        title={copy.wa.ping(person.displayName)}
                      >
                        <MessageCircle size={16} aria-hidden="true" />
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sig-quiet">{copy.detail.noParticipants}</p>
            )}
          </section>

          {detail && !detailError ? (
            <section className="sig-block" aria-label={copy.detail.timeline}>
              <h3 className="sig-block-title">{copy.detail.timeline}</h3>
              {timeline.length ? (
                <ol className="sig-timeline">
                  {timeline.map((event) => (
                    <li key={event.id} data-kind={event.kind}>
                      <span>
                        <strong>{event.actorName}</strong> {copy.events[event.kind]}
                        {event.note ? <em>{event.note}</em> : null}
                      </span>
                      <time className="sig-num" dateTime={event.createdAt}>
                        {shortMoment(new Date(event.createdAt), locale, deviceZone(), false)}
                      </time>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="sig-quiet">{copy.detail.noEvents}</p>
              )}
            </section>
          ) : null}
        </div>
      </div>

      {note ? (
        <NoteForm
          key={`${signal.id}-${note}`}
          kind={note}
          copy={copy}
          pending={pending}
          onCancel={() => onNote(null)}
          onSubmit={(text) =>
            run(
              note === "object" ? "object" : note === "ack" ? "ack" : "pass",
              text ? { note: text } : undefined,
            )
          }
        />
      ) : buttons.length ? (
        <footer className="sig-detail-foot">
          {buttons.map((button) => (
            <button
              key={button.id}
              type="button"
              className="sig-button"
              data-tone={button.tone}
              data-solid={button.tone === "primary" || undefined}
              aria-pressed={button.pressed}
              disabled={pending}
              onClick={() => (button.run ? void run(button.run) : onNote(button.note ?? null))}
            >
              {button.label}
            </button>
          ))}
          {canAnnotate ? (
            <button type="button" className="sig-text-button" onClick={() => onNote("ack")}>
              {copy.actions.note}
            </button>
          ) : null}
          {signal.ask === "object" ? (
            <span className="sig-quiet">{copy.notes.noObjection}</span>
          ) : null}
        </footer>
      ) : null}
    </div>
  )
}

/** Work is taken and finished, not answered, so its owner reads by progress. */
function ownerProgress(signal: SignalSummary, handle: string, copy: SignalsCopy) {
  if (signal.ask !== "do" || signal.ownerHandle !== handle) return null
  if (signal.status === "accepted") return copy.status.inProgress
  return signal.status === "done" ? copy.status.done : null
}

/** Takes the place of the answer bar, so the reason is written where the decision is made. */
function NoteForm({
  kind,
  copy,
  pending,
  onCancel,
  onSubmit,
}: {
  kind: SignalNoteKind
  copy: SignalsCopy
  pending: boolean
  onCancel: () => void
  onSubmit: (text: string) => Promise<boolean>
}) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const required = kind === "reason" || kind === "object"

  useEffect(() => {
    field.current?.focus({ preventScroll: true })
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (required && !text.trim()) {
      setError(copy.notes.reasonRequired)
      field.current?.focus()
      return
    }
    setError(null)
    void onSubmit(text.trim())
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      onCancel()
    }
  }

  const placeholder =
    kind === "object"
      ? copy.notes.objectPlaceholder
      : kind === "ack"
        ? copy.notes.optional
        : copy.notes.cannotPlaceholder

  return (
    <form className="sig-detail-foot sig-note" onSubmit={submit} noValidate>
      <textarea
        ref={field}
        className="sig-input"
        rows={2}
        maxLength={1000}
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-invalid={error ? true : undefined}
        required={required}
        enterKeyHint="send"
        onChange={(event) => {
          setText(event.target.value)
          setError(null)
        }}
        onKeyDown={onKeyDown}
      />
      {error ? (
        <p className="sig-error" role="alert">
          {error}
        </p>
      ) : kind === "reason" ? (
        <p className="sig-quiet">{copy.notes.assignHint}</p>
      ) : null}
      <div className="sig-note-row">
        <button
          type="submit"
          className="sig-button"
          data-tone={kind === "ack" ? "primary" : "danger"}
          data-solid=""
          disabled={pending}
        >
          {kind === "object"
            ? copy.actions.object
            : kind === "ack"
              ? copy.actions.confirm
              : copy.actions.cannot}
        </button>
        <button type="button" className="sig-button" data-tone="quiet" onClick={onCancel}>
          {copy.actions.back}
        </button>
      </div>
    </form>
  )
}

function DetailSkeleton({ label }: { label: string }) {
  return (
    <div className="sig-skeleton" role="status">
      <span className="sr-only">{label}</span>
      {[62, 48, 70].map((width) => (
        <span key={width} style={{ width: `${width}%` }} aria-hidden="true" />
      ))}
    </div>
  )
}
