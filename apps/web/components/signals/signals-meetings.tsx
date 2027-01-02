"use client"

import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import type {
  SignalMeetingDetail,
  SignalMeetingDetailResponse,
  SignalMeetingSummary,
  SignalMeetingsListResponse,
  SignalMember,
  SignalSummary,
  SignalViewer,
} from "@crafter/contracts"
import { ClipboardCopy, Plus } from "lucide-react"

import { inlineText, meetingDocument, parseInline } from "@/components/signals/meeting-markdown"
import { InlineMarkdown, MeetingReader } from "@/components/signals/meeting-reader"
import {
  SectionMessage,
  type SectionSearchHandle,
  SectionSkeleton,
  SectionToolbar,
} from "@/components/signals/section-parts"
import { SignalSheet } from "@/components/signals/signal-sheet"
import { isLiveSignal, signalAccent } from "@/components/signals/signal-state"
import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"
import {
  type SectionHandle,
  type SignalsCall,
  useSectionResource,
} from "@/components/signals/use-section-resource"
import type { SignalsCopy } from "@/lib/signals-copy"
import type { SectionFilters } from "@/lib/signals-route"
import { dateParts, longDay, shortDay } from "@/lib/signals-time"

type View = "summary" | "transcript"

const plain = (text: string) => inlineText(parseInline(text))

/**
 * Meetings, the same shape as the inbox: a list on one side and the note on the other, or a
 * sheet over the list on a narrow screen. Nothing is fetched until the section opens.
 */
export function SignalsMeetings({
  ref,
  active,
  split,
  slug,
  onSlug,
  filters,
  onFilters,
  copy,
  locale,
  viewer,
  members,
  now,
  call,
  onCopy,
  onCompose,
  onOpenSignal,
  rail,
}: {
  ref: Ref<SectionHandle>
  active: boolean
  split: boolean
  /** The meeting someone chose, or the one a link names. The first row stands in for none. */
  slug: string | null
  onSlug: (slug: string | null) => void
  filters: SectionFilters
  onFilters: (change: Partial<SectionFilters>) => void
  copy: SignalsCopy
  locale: string
  viewer: SignalViewer
  members: SignalMember[]
  now: Date
  call: SignalsCall
  onCopy: (text: string, done: string) => void
  onCompose: (meeting: SignalMeetingSummary) => void
  onOpenSignal: (id: string) => void
  /** The context strip belongs to the shell; what it says belongs to the section. */
  rail: (facts: ReactNode) => ReactNode
}) {
  const t = copy.hub.meetings
  const list = useSectionResource<SignalMeetingsListResponse>({
    path: "/v1/signals/meetings",
    active,
    call,
  })
  const query = filters.q
  const [details, setDetails] = useState<Record<string, SignalMeetingDetail>>({})
  /** `gone` is a 404: deleted, or no longer ours to read. Nothing of it stays on screen. */
  const [errors, setErrors] = useState<Record<string, { text: string; gone: boolean }>>({})
  const [view, setView] = useState<View>("summary")
  /** Keeps the note on screen while its sheet slides away. */
  const [lastSlug, setLastSlug] = useState(slug)
  const search = useRef<SectionSearchHandle>(null)
  const reader = useRef<HTMLElement>(null)
  const requested = useRef(new Set<string>())

  const meetings = list.data?.meetings
  const needle = query.trim().toLowerCase()
  const items = useMemo(
    () => (meetings ?? []).filter((meeting) => !needle || matches(meeting, needle)),
    [meetings, needle],
  )
  // No list means no access or no connection: a note read earlier must not outlive it.
  const lost = list.failed && !list.data
  const openSlug = lost ? null : split ? (slug ?? items[0]?.slug ?? null) : (slug ?? lastSlug)
  const wanted = active ? (split ? openSlug : slug) : null
  const failure = openSlug ? errors[openSlug] : undefined
  const current = failure?.gone
    ? undefined
    : (meetings?.find((meeting) => meeting.slug === openSlug) ?? details[openSlug ?? ""])
  const stamp = current?.updatedAt ?? ""

  if (slug && slug !== lastSlug) setLastSlug(slug)
  if (lost && Object.keys(details).length) setDetails({})

  /** Another meeting opens on its summary, from the top. */
  const [viewSlug, setViewSlug] = useState(openSlug)
  if (openSlug !== viewSlug) {
    setViewSlug(openSlug)
    setView("summary")
  }

  const reloadList = list.reload
  const loadDetail = useCallback(
    async (id: string) => {
      requested.current.add(id)
      try {
        const { meeting } = await call<SignalMeetingDetailResponse>(
          `/v1/signals/meetings/${encodeURIComponent(id)}`,
        )
        setDetails((known) => ({ ...known, [id]: meeting }))
        setErrors(({ [id]: _, ...rest }) => rest)
      } catch (cause) {
        if (cause instanceof SignalsSessionError) return
        const status = cause instanceof SignalsApiError ? cause.status : 0
        const gone = status === 404 || status === 403
        setErrors((known) => ({
          ...known,
          [id]: { text: gone ? t.missing : t.detailFailed, gone },
        }))
        if (!gone) return
        setDetails(({ [id]: _, ...rest }) => rest)
        // The list still names it, so it is out of date or no longer ours either.
        void reloadList()
      } finally {
        requested.current.delete(id)
      }
    },
    [call, reloadList, t],
  )

  const detail = openSlug ? details[openSlug] : undefined
  const outdated = Boolean(detail && stamp && detail.updatedAt < stamp)
  useEffect(() => {
    if (!wanted || failure || (details[wanted] && !outdated)) return
    // Passing over rows with `j` should not ask for every note on the way.
    const timer = window.setTimeout(() => {
      if (!requested.current.has(wanted)) void loadDetail(wanted)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [details, failure, loadDetail, outdated, wanted])

  function open(next: string, fromKeyboard = false) {
    onSlug(next)
    if (split && fromKeyboard)
      window.requestAnimationFrame(() => reader.current?.focus({ preventScroll: true }))
  }

  useImperativeHandle(ref, () => ({
    move(step) {
      if (!split || !items.length) return false
      const index = items.findIndex((meeting) => meeting.slug === openSlug)
      const next = items[Math.min(items.length - 1, Math.max(0, index + step))]
      onSlug(next.slug)
      revealRow(next.slug)
      return true
    },
    focusSearch: () => search.current?.focus(),
    busy: () => !split && slug !== null,
    escape: () => search.current?.close(),
    async refresh() {
      const ok = await list.reload()
      // Links to signals change without touching the meeting, so an explicit refresh reads it again.
      setErrors({})
      if (wanted) await loadDetail(wanted)
      return ok
    },
  }))

  const handle = viewer.handle
  const nameOf = (person: string) =>
    members.find((member) => member.handle === person)?.displayName ?? `@${person}`
  const day = (iso: string) => shortDay(new Date(iso), locale, viewer.timezone)

  function copyMeeting(meeting: SignalMeetingDetail) {
    const facts = [
      longDay(new Date(meeting.heldAt), locale, viewer.timezone),
      meeting.durationMinutes ? t.minutes(meeting.durationMinutes) : "",
      meeting.attendees.map(nameOf).join(", "),
    ]
    onCopy(meetingDocument(meeting, view, facts, t.transcript), t.copied)
  }

  const renderReader = () => (
    <Reader
      key={openSlug}
      copy={copy}
      locale={locale}
      zone={viewer.timezone}
      handle={handle}
      nameOf={nameOf}
      now={now}
      meeting={current}
      detail={detail}
      error={failure?.text}
      view={view}
      onView={setView}
      onRetry={() => {
        if (!openSlug) return
        setErrors(({ [openSlug]: _, ...rest }) => rest)
      }}
      onCopy={copyMeeting}
      onCompose={onCompose}
      onOpenSignal={onOpenSignal}
    />
  )

  return (
    <>
      {active
        ? rail(
            <>
              {meetings?.length ? (
                <span className="sig-fact sig-num">
                  {t.count(meetings.length)} · {t.latest(day(meetings[0].heldAt))}
                </span>
              ) : null}
              <span className="sig-fact sig-rail-end">{t.privacy}</span>
            </>,
          )
        : null}
      {active ? (
        <div
          className="sig-workspace"
          data-section="meetings"
          data-layout={openSlug && split ? "split" : "single"}
        >
          <section className="sig-stream" aria-label={copy.nav.meetings}>
            <SectionToolbar
              ref={search}
              title={copy.nav.meetings}
              count={meetings ? items.length : null}
              label={t.search}
              copy={copy}
              query={query}
              onQuery={(q) => onFilters({ q })}
              searchable={Boolean(meetings?.length)}
            />
            <div className="sig-feed">
              {items.map((meeting) => {
                const date = dateParts(new Date(meeting.heldAt), locale, viewer.timezone)
                const selected = split && meeting.slug === openSlug
                return (
                  <article
                    key={meeting.slug}
                    className="sig-row sig-meeting-row"
                    data-row={meeting.slug}
                    data-selected={selected || undefined}
                  >
                    <time className="sig-date" dateTime={meeting.heldAt} aria-label={date.full}>
                      <span className="sig-num" aria-hidden="true">
                        {date.day}
                      </span>
                      <span aria-hidden="true">{date.month}</span>
                    </time>
                    <div className="sig-meeting-copy">
                      <p className="sig-row-meta sig-num">
                        <span>
                          {[
                            meeting.durationMinutes ? t.minutes(meeting.durationMinutes) : null,
                            t.people(meeting.attendees.length),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {meeting.attendees.includes(handle) ? (
                          <span className="sig-badge" data-tone="mine">
                            {t.attended}
                          </span>
                        ) : null}
                      </p>
                      <h3 className="sig-row-title">
                        <button
                          type="button"
                          className="sig-row-open"
                          aria-current={selected || undefined}
                          onClick={(event) => open(meeting.slug, event.detail === 0)}
                        >
                          {meeting.title}
                        </button>
                      </h3>
                      {meeting.summary ? (
                        <p className="sig-row-body">{plain(meeting.summary)}</p>
                      ) : null}
                    </div>
                  </article>
                )
              })}
              {!list.data && !list.failed ? <SectionSkeleton label={copy.loading} /> : null}
              {!list.data && list.failed ? (
                <SectionMessage alert title={t.failed} action={copy.retry} onAction={list.retry} />
              ) : null}
              {meetings && !items.length ? (
                <SectionMessage title={needle ? t.none(query.trim()) : t.empty} />
              ) : null}
            </div>
          </section>
          {split && openSlug ? (
            <aside
              ref={reader}
              className="sig-inspector"
              aria-label={current?.title ?? t.label}
              tabIndex={-1}
            >
              {renderReader()}
            </aside>
          ) : null}
        </div>
      ) : null}
      <SignalSheet
        open={active && !split && slug !== null}
        onOpenChange={(next) => {
          if (!next) onSlug(null)
        }}
        title={t.label}
        hideHeading
        closeLabel={copy.common.close}
        tall
      >
        {openSlug ? renderReader() : null}
      </SignalSheet>
    </>
  )
}

export function revealRow(id: string) {
  const row = document.querySelector<HTMLElement>(`[data-row="${id}"]`)
  row?.scrollIntoView({ block: "nearest" })
  row?.querySelector<HTMLElement>(".sig-row-open")?.focus({ preventScroll: true })
}

function matches(meeting: SignalMeetingSummary, needle: string) {
  return [meeting.title, meeting.summary, meeting.attendees.join(" ")]
    .join(" ")
    .toLowerCase()
    .includes(needle)
}

function Reader({
  copy,
  locale,
  zone,
  handle,
  nameOf,
  now,
  meeting,
  detail,
  error,
  view,
  onView,
  onRetry,
  onCopy,
  onCompose,
  onOpenSignal,
}: {
  copy: SignalsCopy
  locale: string
  zone: string
  handle: string
  nameOf: (handle: string) => string
  now: Date
  /** What the list already knows, so the header is there before the note arrives. */
  meeting: SignalMeetingSummary | undefined
  detail: SignalMeetingDetail | undefined
  error: string | undefined
  view: View
  onView: (view: View) => void
  onRetry: () => void
  onCopy: (meeting: SignalMeetingDetail) => void
  onCompose: (meeting: SignalMeetingSummary) => void
  onOpenSignal: (id: string) => void
}) {
  const t = copy.hub.meetings
  const summary = useMemo(() => parseInline(meeting?.summary ?? ""), [meeting?.summary])
  const scroll = useRef<HTMLDivElement>(null)

  if (!meeting)
    return error ? (
      <SectionMessage alert title={error} action={copy.retry} onAction={onRetry} />
    ) : (
      <SectionSkeleton label={copy.loading} />
    )

  // The viewer first: "were you there" is the first thing anyone looks for.
  const attendees = [...meeting.attendees].sort(
    (a, b) => Number(b === handle) - Number(a === handle),
  )
  const transcript = view === "transcript"

  return (
    <div className="sig-detail">
      <div className="sig-detail-scroll" ref={scroll} tabIndex={-1}>
        <div className="sig-detail-in sig-reader">
          <p className="sig-detail-meta sig-num">
            <time dateTime={meeting.heldAt}>{longDay(new Date(meeting.heldAt), locale, zone)}</time>
            {meeting.durationMinutes ? (
              <span className="sig-scope">{t.minutes(meeting.durationMinutes)}</span>
            ) : null}
          </p>
          <h2 className="sig-detail-title">{meeting.title}</h2>
          {attendees.length ? (
            <ul className="sig-attendees" aria-label={t.attendees}>
              {attendees.map((person) => (
                <li key={person} data-you={person === handle || undefined}>
                  {person === handle ? t.you : nameOf(person)}
                </li>
              ))}
            </ul>
          ) : null}
          {summary.length ? (
            <p className="sig-lead">
              <InlineMarkdown nodes={summary} />
            </p>
          ) : null}

          {detail?.relatedSignals.length ? (
            <RelatedSignals
              signals={detail.relatedSignals}
              copy={copy}
              now={now}
              onOpen={onOpenSignal}
            />
          ) : null}

          {meeting.hasTranscript ? (
            <div className="sig-reader-bar">
              <div className="sig-segmented" role="group" aria-label={t.label}>
                {(["summary", "transcript"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="sig-segment"
                    aria-pressed={view === value}
                    onClick={() => onView(value)}
                  >
                    {value === "summary" ? t.summary : t.transcript}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {detail ? (
            <>
              {transcript ? <p className="sig-quiet">{t.transcriptNote}</p> : null}
              <MeetingReader
                key={view}
                source={transcript ? (detail.transcript ?? "") : detail.body}
                callouts={t.callouts}
              />
            </>
          ) : error ? (
            <div className="sig-detail-error" role="alert">
              <p>{error}</p>
              <button type="button" className="sig-button" onClick={onRetry}>
                {copy.retry}
              </button>
            </div>
          ) : (
            <SectionSkeleton label={copy.loading} />
          )}
        </div>
      </div>
      <footer className="sig-detail-foot">
        <button type="button" className="sig-cta sig-foot-cta" onClick={() => onCompose(meeting)}>
          <Plus size={17} aria-hidden="true" />
          {t.create}
        </button>
        <button
          type="button"
          className="sig-button"
          disabled={!detail}
          onClick={() => {
            if (detail) onCopy(detail)
          }}
        >
          <ClipboardCopy size={16} aria-hidden="true" />
          {t.copy}
        </button>
      </footer>
    </div>
  )
}

/** What the meeting set in motion. Live ones first; each opens where it can be answered. */
function RelatedSignals({
  signals,
  copy,
  now,
  onOpen,
}: {
  signals: SignalSummary[]
  copy: SignalsCopy
  now: Date
  onOpen: (id: string) => void
}) {
  const sorted = [...signals].sort((a, b) => Number(isLiveSignal(b)) - Number(isLiveSignal(a)))
  return (
    <section className="sig-related" aria-label={copy.hub.meetings.related}>
      <h3>
        {copy.hub.meetings.related} <span className="sig-num">{signals.length}</span>
      </h3>
      <ul>
        {sorted.map((signal) => {
          const live = isLiveSignal(signal)
          const late =
            live && signal.dueAt !== null && new Date(signal.dueAt).getTime() < now.getTime()
          return (
            <li key={signal.id}>
              <button
                type="button"
                data-accent={signalAccent(signal, late)}
                onClick={() => onOpen(signal.id)}
              >
                <span className="sig-ask">{live ? copy.asks[signal.ask] : copy.hub.closed}</span>
                <span>{signal.title}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
