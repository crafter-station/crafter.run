"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type {
  CreateSignalRequest,
  CreateSignalResponse,
  RespondSignalResponse,
  SignalDetailResponse,
  SignalInboxResponse,
  SignalMeResponse,
  SignalMember,
  SignalMembersResponse,
  SignalSummary,
  UpdateSignalMeRequest,
} from "@crafter/contracts"
import { useAuth } from "@clerk/nextjs"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { CoreNav } from "@/components/core/core-parts"
import { Container } from "@/components/grid-container"
import { NewSignalDrawer } from "@/components/signals/new-signal-drawer"
import { SignalCard, type SignalRespond } from "@/components/signals/signal-card"
import { SignalSettingsDialog } from "@/components/signals/signal-settings-dialog"
import type { Locale } from "@/lib/i18n"
import { signalTabs, type SignalTab, type SignalsCopy, signalsCopy } from "@/lib/signals-copy"

/** Signals reach the browser only through apps/api, never through the database. */
const apiUrl =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "production" ? "https://api.crafter.run" : "http://localhost:3001")

class SignalsApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message)
    this.name = "SignalsApiError"
  }
}

async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(new URL(path, apiUrl), {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new SignalsApiError(
      body?.error?.message ?? `Signals API returned ${response.status}.`,
      response.status,
      body?.error?.code ?? null,
    )
  }
  return body as T
}

type ViewState = "loading" | "ready" | "signed-out" | "restricted" | "unavailable" | "failed"

export function SignalsClient({ locale }: { locale: Locale }) {
  const copy = signalsCopy[locale]
  const { getToken } = useAuth()
  const params = useSearchParams()
  const focusParam = params.get("signal")
  const toParam = params.get("to")?.toLowerCase() ?? null

  const [view, setView] = useState<ViewState>("loading")
  const [inbox, setInbox] = useState<SignalInboxResponse | null>(null)
  const [members, setMembers] = useState<SignalMember[]>([])
  const [tab, setTab] = useState<SignalTab>("teToca")
  const [deltaHidden, setDeltaHidden] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [details, setDetails] = useState<Record<string, SignalDetailResponse>>({})
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
  const [detailLoading, setDetailLoading] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [focusSignal, setFocusSignal] = useState<SignalSummary | null>(null)
  const [focusError, setFocusError] = useState<string | null>(null)

  const markedSeen = useRef(new Set<string>())
  const autoOpened = useRef(false)
  const focusHandled = useRef<string | null>(null)
  const loaded = useRef(false)

  /** A revoked session or a member losing access must take every private row off the screen. */
  const clearPrivateState = useCallback(() => {
    setInbox(null)
    setMembers([])
    setDetails({})
    setDetailErrors({})
    setDetailLoading(null)
    setExpanded(null)
    setFocusSignal(null)
    setFocusError(null)
    setNotice(null)
    markedSeen.current.clear()
  }, [])

  const load = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (!options.silent) setView("loading")
      const token = await getToken()
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        return
      }
      try {
        const inboxData = await request<SignalInboxResponse>("/v1/signals/inbox", token)
        const membersData = await request<SignalMembersResponse>(
          "/v1/signals/members",
          token,
        ).catch(() => null)
        setInbox(inboxData)
        if (membersData) setMembers(membersData.members)
        setView("ready")
        setNotice(null)
      } catch (cause) {
        const status = cause instanceof SignalsApiError ? cause.status : 0
        if (status === 401 || status === 403 || status === 404) {
          clearPrivateState()
          setView(status === 401 ? "signed-out" : "restricted")
          return
        }
        if (options.silent) {
          setNotice(cause instanceof Error ? cause.message : copy.failedBody)
          return
        }
        setView(status === 503 ? "unavailable" : "failed")
      }
    },
    [clearPrivateState, copy, getToken],
  )

  useEffect(() => {
    if (loaded.current) return
    loaded.current = true
    void load()
  }, [load])

  const markSeen = useCallback(
    async (id: string) => {
      if (markedSeen.current.has(id)) return
      markedSeen.current.add(id)
      const token = await getToken()
      if (!token) return
      try {
        await request(`/v1/signals/${encodeURIComponent(id)}/seen`, token, {
          method: "POST",
          body: JSON.stringify({ via: "web" }),
        })
      } catch {
        // A signal the viewer can no longer read stays unread; the refresh shows why.
      }
    },
    [getToken],
  )

  const loadDetail = useCallback(
    async (id: string) => {
      const token = await getToken()
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        return
      }
      setDetailLoading(id)
      try {
        const data = await request<SignalDetailResponse>(
          `/v1/signals/${encodeURIComponent(id)}`,
          token,
        )
        setDetails((current) => ({ ...current, [id]: data }))
        setDetailErrors((current) => {
          if (!(id in current)) return current
          const next = { ...current }
          delete next[id]
          return next
        })
      } catch (cause) {
        const status = cause instanceof SignalsApiError ? cause.status : 0
        if (status === 401) {
          clearPrivateState()
          setView("signed-out")
          return
        }
        // Recording the failure is what keeps the effect from retrying the same id forever.
        setDetailErrors((current) => ({
          ...current,
          [id]:
            status === 404
              ? copy.detail.notFoundError
              : status === 503
                ? copy.detail.unavailableError
                : copy.failedBody,
        }))
      } finally {
        setDetailLoading((current) => (current === id ? null : current))
      }
    },
    [clearPrivateState, copy, getToken],
  )

  const retryDetail = useCallback(
    (id: string) => {
      setDetailErrors((current) => {
        if (!(id in current)) return current
        const next = { ...current }
        delete next[id]
        return next
      })
      void loadDetail(id)
    },
    [loadDetail],
  )

  useEffect(() => {
    if (view !== "ready" || !toParam || autoOpened.current) return
    autoOpened.current = true
    setComposerOpen(true)
  }, [view, toParam])

  useEffect(() => {
    if (!expanded) return
    if (details[expanded] || detailLoading === expanded || detailErrors[expanded]) return
    void loadDetail(expanded)
  }, [expanded, details, detailErrors, detailLoading, loadDetail])

  useEffect(() => {
    if (view !== "ready" || !inbox || !focusParam) return
    if (focusHandled.current === focusParam) return
    focusHandled.current = focusParam
    const groups: Record<SignalTab, SignalSummary[]> = {
      teToca: inbox.teToca,
      abiertos: inbox.abiertos,
      esperando: inbox.esperando,
      cerradas: inbox.cerradas,
    }
    const found = signalTabs.find((key) => groups[key].some((signal) => signal.id === focusParam))
    if (found) {
      setTab(found)
      setExpanded(focusParam)
      return
    }
    void (async () => {
      const token = await getToken()
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        return
      }
      try {
        const data = await request<SignalDetailResponse>(
          `/v1/signals/${encodeURIComponent(focusParam)}`,
          token,
        )
        setFocusSignal(data.signal)
        setDetails((current) => ({ ...current, [focusParam]: data }))
        setExpanded(focusParam)
      } catch (cause) {
        const status = cause instanceof SignalsApiError ? cause.status : 0
        if (status === 401) {
          clearPrivateState()
          setView("signed-out")
          return
        }
        if (status === 403 || status === 404) {
          setFocusError(copy.common.focusMissing)
          return
        }
        setFocusError(copy.common.focusUnavailable)
      }
    })()
  }, [view, inbox, focusParam, getToken, clearPrivateState, copy])

  const respond: SignalRespond = useCallback(
    async (signal, action, extra) => {
      setPendingId(signal.id)
      setNotice(null)
      const token = await getToken()
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        setPendingId(null)
        return false
      }
      try {
        await request<RespondSignalResponse>(
          `/v1/signals/${encodeURIComponent(signal.id)}/respond`,
          token,
          {
            method: "POST",
            body: JSON.stringify({
              action,
              expectedVersion: signal.version,
              note: extra?.note ?? null,
              assignToHandle: extra?.assignToHandle ?? null,
              via: "web",
            }),
          },
        )
        await load({ silent: true })
        if (expanded === signal.id) await loadDetail(signal.id)
        return true
      } catch (cause) {
        if (cause instanceof SignalsApiError && cause.status === 409) {
          setNotice(copy.common.conflict)
          await load({ silent: true })
        } else if (cause instanceof SignalsApiError && cause.status === 401) {
          clearPrivateState()
          setView("signed-out")
        } else {
          setNotice(cause instanceof Error ? cause.message : copy.failedBody)
        }
        return false
      } finally {
        setPendingId(null)
      }
    },
    [clearPrivateState, copy, expanded, getToken, load, loadDetail],
  )

  const create = useCallback(
    async (input: CreateSignalRequest, idempotencyKey: string) => {
      const token = await getToken()
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        throw new Error(copy.signedOutBody)
      }
      try {
        const response = await request<CreateSignalResponse>("/v1/signals", token, {
          method: "POST",
          headers: { "Idempotency-Key": idempotencyKey },
          body: JSON.stringify(input),
        })
        await load({ silent: true })
        return response
      } catch (cause) {
        if (cause instanceof SignalsApiError && cause.status === 401) {
          clearPrivateState()
          setView("signed-out")
        }
        throw cause
      }
    },
    [clearPrivateState, copy, getToken, load],
  )

  const saveMe = useCallback(
    async (input: UpdateSignalMeRequest) => {
      const token = await getToken()
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        throw new Error(copy.signedOutBody)
      }
      try {
        const data = await request<SignalMeResponse>("/v1/signals/me", token, {
          method: "PATCH",
          body: JSON.stringify(input),
        })
        setInbox((current) => (current ? { ...current, viewer: data.viewer } : current))
      } catch (cause) {
        if (cause instanceof SignalsApiError && cause.status === 401) {
          clearPrivateState()
          setView("signed-out")
        }
        throw cause
      }
    },
    [clearPrivateState, copy, getToken],
  )

  function toggleDetail(id: string) {
    setExpanded((current) => (current === id ? null : id))
    void markSeen(id)
  }

  if (view !== "ready" || !inbox)
    return <SignalsStatus locale={locale} view={view} copy={copy} onRetry={load} />

  const buckets: Record<SignalTab, SignalSummary[]> = {
    teToca: inbox.teToca,
    abiertos: inbox.abiertos,
    esperando: inbox.esperando,
    cerradas: inbox.cerradas,
  }
  const list = buckets[tab]
  const openCount = inbox.teToca.length + inbox.abiertos.length + inbox.esperando.length
  const delta = deltaHidden ? [] : inbox.deltaSinceCursor
  const focusInList = focusSignal
    ? [...inbox.teToca, ...inbox.abiertos, ...inbox.esperando, ...inbox.cerradas].some(
        (signal) => signal.id === focusSignal.id,
      )
    : false

  return (
    <main className="sig-page flex-1">
      <Container innerClassName="sig-hero">
        <p className="station-label sig-eyebrow">
          {copy.core} <span aria-hidden="true">/</span> {copy.brand}
        </p>
        <h1>{copy.title}</h1>
        <p className="sig-lede">{copy.description}</p>
        <div className="sig-toolbar">
          <button
            type="button"
            className="station-button sig-new"
            onClick={() => setComposerOpen(true)}
          >
            {copy.newSignal}
          </button>
          <button type="button" className="sig-ghost" onClick={() => setSettingsOpen(true)}>
            {copy.settings}
          </button>
          <button type="button" className="sig-ghost" onClick={() => void load({ silent: true })}>
            {copy.refresh}
          </button>
          <span className="station-label sig-toolbar-count">{copy.count(openCount)}</span>
        </div>
        <CoreNav locale={locale} active="signals" />
      </Container>

      <Container>
        {delta.length ? (
          <div className="sig-delta">
            <p>{copy.deltaTitle(delta.length)}</p>
            <ul>
              {delta.slice(0, 4).map((item) => (
                <li key={`${item.seq}-${item.signalId}`}>
                  {item.actorName} · {copy.events[item.kind]}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setDeltaHidden(true)}>
              {copy.deltaDismiss}
            </button>
          </div>
        ) : null}

        <div className="sig-tabs" role="tablist" aria-label={copy.common.tabsLabel}>
          {signalTabs.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`sig-tab-${key}`}
              aria-selected={tab === key}
              aria-controls="sig-panel"
              className="sig-tab"
              data-tab={key}
              onClick={() => setTab(key)}
            >
              {copy.tabLabels[key]}
              <span className="sig-tab-count" data-active={buckets[key].length > 0}>
                {buckets[key].length}
              </span>
            </button>
          ))}
        </div>
        <p className="sig-tab-hint">{copy.tabHints[tab]}</p>

        {notice ? (
          <p className="sig-error" role="alert">
            {notice}
          </p>
        ) : null}

        <div className="sig-feed" id="sig-panel" role="tabpanel" aria-labelledby={`sig-tab-${tab}`}>
          {focusSignal && !focusInList ? (
            <div className="sig-focus">
              <SignalCard
                signal={focusSignal}
                members={members}
                copy={copy}
                locale={locale}
                pending={pendingId === focusSignal.id}
                expanded={expanded === focusSignal.id}
                detail={details[focusSignal.id]}
                detailError={detailErrors[focusSignal.id]}
                loadingDetail={detailLoading === focusSignal.id}
                authorControls={focusSignal.viewerState.isAuthor}
                onToggleDetail={toggleDetail}
                onRetryDetail={retryDetail}
                onRespond={respond}
              />
            </div>
          ) : null}
          {focusError ? (
            <p className="sig-hint" role="status">
              {focusError}
            </p>
          ) : null}

          {list.length === 0 ? (
            <div className="sig-empty">
              <h2>{copy.empty[tab].title}</h2>
              <p>{copy.empty[tab].body}</p>
            </div>
          ) : (
            list.map((signal) => (
              <div className="sig-feed-item" key={signal.id}>
                <SignalCard
                  signal={signal}
                  members={members}
                  copy={copy}
                  locale={locale}
                  pending={pendingId === signal.id}
                  expanded={expanded === signal.id}
                  detail={details[signal.id]}
                  detailError={detailErrors[signal.id]}
                  loadingDetail={detailLoading === signal.id}
                  authorControls={tab === "esperando"}
                  onToggleDetail={toggleDetail}
                  onRetryDetail={retryDetail}
                  onRespond={respond}
                />
              </div>
            ))
          )}
        </div>
      </Container>

      <NewSignalDrawer
        open={composerOpen}
        onOpenChange={setComposerOpen}
        copy={copy}
        locale={locale}
        members={members}
        viewer={inbox.viewer}
        defaultTarget={toParam}
        create={create}
      />
      <SignalSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        copy={copy}
        viewer={inbox.viewer}
        save={saveMe}
      />
    </main>
  )
}

/** Loading, signed out, restricted and unavailable all answer without any team data. */
function SignalsStatus({
  locale,
  view,
  copy,
  onRetry,
}: {
  locale: Locale
  view: ViewState
  copy: SignalsCopy
  onRetry: () => void
}) {
  const title =
    view === "signed-out"
      ? copy.signedOutTitle
      : view === "restricted"
        ? copy.restrictedTitle
        : view === "unavailable"
          ? copy.unavailableTitle
          : view === "failed"
            ? copy.failedTitle
            : copy.brand
  const body =
    view === "signed-out"
      ? copy.signedOutBody
      : view === "restricted"
        ? copy.restrictedBody
        : view === "unavailable"
          ? copy.unavailableBody
          : view === "failed"
            ? copy.failedBody
            : copy.loading

  return (
    <main className="sig-page flex-1">
      <Container innerClassName="sig-hero">
        <p className="station-label sig-eyebrow">
          {copy.core} <span aria-hidden="true">/</span> {copy.brand}
        </p>
        <h1>{title}</h1>
        <p className="sig-lede" role="status">
          {body}
        </p>
        {view === "signed-out" ? (
          <Link
            className="station-button station-button-yellow"
            href={`/${locale}/sign-in?redirect_url=${encodeURIComponent(`/${locale}/signals`)}`}
          >
            {copy.signIn} <span aria-hidden="true">→</span>
          </Link>
        ) : null}
        {view === "failed" || view === "unavailable" ? (
          <button type="button" className="station-button" onClick={onRetry}>
            {copy.retry}
          </button>
        ) : null}
      </Container>
    </main>
  )
}
