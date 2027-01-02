"use client"

import type { MouseEvent } from "react"
import type { SignalMember, SignalSummary } from "@crafter/contracts"
import { Paperclip } from "lucide-react"

import {
  isActiveSignal,
  type SignalNoteKind,
  type SignalRespond,
  signalAccent,
  signalButtons,
  signalDeadline,
  signalStatus,
  targetName,
  viewerAnswer,
} from "@/components/signals/signal-state"
import type { SignalsCopy } from "@/lib/signals-copy"

export type SignalOpenOptions = { note?: SignalNoteKind; fromKeyboard?: boolean }

/** Confirmed answers over the whole group, drawn as one thin line. */
export function SignalProgress({ signal, copy }: { signal: SignalSummary; copy: SignalsCopy }) {
  const total = Math.max(signal.counts.total, signal.counts.confirmed, 1)
  return (
    <span
      className="sig-progress"
      role="img"
      aria-label={copy.status.confirmProgress(signal.counts.confirmed, total)}
    >
      <span style={{ width: `${Math.round((signal.counts.confirmed / total) * 100)}%` }} />
    </span>
  )
}

/**
 * One row of the stream. It never grows: anything that needs a note, a list of people
 * or a link opens in the detail, so the list keeps its place while you triage.
 */
export function SignalCard({
  signal,
  members,
  copy,
  locale,
  viewerHandle,
  now,
  pending,
  selected,
  onOpen,
  onRespond,
}: {
  signal: SignalSummary
  members: SignalMember[]
  copy: SignalsCopy
  locale: string
  viewerHandle: string
  now?: Date
  pending: boolean
  selected: boolean
  onOpen: (id: string, options?: SignalOpenOptions) => void
  onRespond: SignalRespond
}) {
  const deadline = signalDeadline(signal, locale, copy, now)
  const status = signalStatus(signal, copy)
  const answer = viewerAnswer(signal, copy)
  const buttons = signalButtons(signal, copy)
  const unread =
    !signal.viewerState.seen &&
    (signal.viewerState.needsAction ||
      (signal.ask === "update" && !signal.viewerState.isAuthor && isActiveSignal(signal)))
  const hasFoot =
    Boolean(status) || Boolean(answer) || buttons.length > 0 || signal.attachmentCount > 0

  return (
    <article
      className="sig-row"
      data-signal={signal.id}
      data-accent={signalAccent(signal, deadline.tone === "late")}
      data-selected={selected || undefined}
      data-unread={unread || undefined}
      aria-busy={pending || undefined}
    >
      <div className="sig-row-meta">
        <span className="sig-ask">{copy.asks[signal.ask]}</span>
        <span className="sig-route">
          <strong>{signal.authorName}</strong>
          <span className="sig-arrow" aria-hidden="true">
            →
          </span>
          {targetName(signal, members, copy, viewerHandle)}
        </span>
        <time
          className="sig-due"
          dateTime={signal.dueAt ?? signal.createdAt}
          data-tone={deadline.tone}
          title={`${signal.dueAt === null ? copy.deadline.published : deadline.tone === "late" ? copy.deadline.was : copy.deadline.due}: ${deadline.exact}`}
        >
          {deadline.label}
        </time>
      </div>

      <h2 className="sig-row-title">
        <button
          type="button"
          className="sig-row-open"
          aria-current={selected || undefined}
          onClick={(event: MouseEvent<HTMLButtonElement>) =>
            onOpen(signal.id, { fromKeyboard: event.detail === 0 })
          }
        >
          {signal.title}
          {unread ? <span className="sr-only">. {copy.detail.unseen}</span> : null}
        </button>
      </h2>
      {signal.body ? <p className="sig-row-body">{signal.body}</p> : null}

      {hasFoot ? (
        <div className="sig-row-foot">
          <span className="sig-row-state">
            {signal.ask === "confirm" && signal.counts.total > 0 ? (
              <SignalProgress signal={signal} copy={copy} />
            ) : null}
            {status ? (
              <span className="sig-num">
                {signal.ask === "confirm" && buttons.length
                  ? `${signal.counts.confirmed}/${Math.max(signal.counts.total, signal.counts.confirmed)}`
                  : status}
              </span>
            ) : null}
            {answer ? (
              <span className="sig-answer" data-kind={answer.kind}>
                {answer.label}
              </span>
            ) : null}
            {signal.attachmentCount > 0 ? (
              <span
                className="sig-att-badge sig-num"
                aria-label={copy.attachments.count(signal.attachmentCount)}
                title={copy.attachments.count(signal.attachmentCount)}
              >
                <Paperclip size={13} aria-hidden="true" />
                {signal.attachmentCount}
              </span>
            ) : null}
          </span>
          {buttons.length ? (
            <span className="sig-row-actions">
              {buttons.map((button) => (
                <button
                  key={button.id}
                  type="button"
                  className="sig-button"
                  data-tone={button.tone}
                  aria-pressed={button.pressed}
                  disabled={pending}
                  onClick={() =>
                    button.run
                      ? void onRespond(signal, button.run)
                      : onOpen(signal.id, { note: button.note })
                  }
                >
                  {button.label}
                </button>
              ))}
            </span>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
