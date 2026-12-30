"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type {
  CreateSignalRequest,
  CreateSignalResponse,
  RespondSignalResponse,
  SignalDetailResponse,
  SignalInboxResponse,
  SignalMeResponse,
  SignalMember,
  SignalMembersResponse,
  SignalPushConfigResponse,
  SignalPushSubscriptionResponse,
  SignalPushTestResponse,
  SignalSummary,
  UpdateSignalMeRequest,
} from "@crafter/contracts"
import { useAuth } from "@clerk/nextjs"
import { Plus, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { NewSignalDrawer } from "@/components/signals/new-signal-drawer"
import { SignalCard, type SignalRespond } from "@/components/signals/signal-card"
import { SignalSettingsDialog } from "@/components/signals/signal-settings-dialog"
import { requestSignals, SignalsApiError } from "@/components/signals/signals-api"
import { BRAND_MARK_PATH } from "@/lib/brand"
import type { Locale } from "@/lib/i18n"
import {
  dropSignalsSubscription,
  getCurrentSignalsEndpoint,
  pushPermission,
  type PushOutcome,
  type PushTestOutcome,
  registerSignalsServiceWorker,
  subscribeSignalsPush,
} from "@/lib/signals-push"
import {
  type SignalIntention,
  type SignalTab,
  type SignalsCopy,
  signalIntentions,
  signalsCopy,
  signalTabs,
} from "@/lib/signals-copy"

type ViewState = "loading" | "ready" | "signed-out" | "restricted" | "unavailable" | "failed"

const activeStatuses = new Set(["open", "accepted"])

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
  const [query, setQuery] = useState("")
  const [deltaHidden, setDeltaHidden] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [composerTarget, setComposerTarget] = useState<string | null>(null)
  const [composerIntent, setComposerIntent] = useState<SignalIntention | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [details, setDetails] = useState<Record<string, SignalDetailResponse>>({})
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
  const [detailLoading, setDetailLoading] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [focusSignal, setFocusSignal] = useState<SignalSummary | null>(null)
  const [focusError, setFocusError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState<Date | null>(null)
  const [pushConfig, setPushConfig] = useState<SignalPushConfigResponse | null>(null)
  const [pushPermissionState, setPushPermissionState] = useState(() => pushPermission())
  const [pushPromptHidden, setPushPromptHidden] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  /** This browser only. The account count can be non-zero from another device. */
  const [localPushSubscribed, setLocalPushSubscribed] = useState(false)

  const accountPushCount = inbox?.viewer.pushSubscriptionCount ?? 0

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
        const inboxData = await requestSignals<SignalInboxResponse>("/v1/signals/inbox", token)
        const membersData = await requestSignals<SignalMembersResponse>(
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

  /** The team strip reads the clock, so it keeps ticking while the tab is open. */
  useEffect(() => {
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (view !== "ready") return
    void registerSignalsServiceWorker()
    void (async () => {
      const token = await getToken()
      if (!token) return
      try {
        const config = await requestSignals<SignalPushConfigResponse>(
          "/v1/signals/push/config",
          token,
        )
        setPushConfig(config)
      } catch {
        setPushConfig(null)
      }
      setPushPermissionState(pushPermission())
    })()
  }, [view, getToken])

  /**
   * "Subscribed here" means this browser holds an endpoint the account already
   * knows about, so a second device never hides the enable button on this one.
   */
  useEffect(() => {
    if (view !== "ready") return
    let cancelled = false
    void (async () => {
      const endpoint = await getCurrentSignalsEndpoint()
      if (cancelled) return
      setLocalPushSubscribed(Boolean(endpoint) && accountPushCount > 0)
    })()
    return () => {
      cancelled = true
    }
  }, [view, accountPushCount])

  const markSeen = useCallback(
    async (id: string) => {
      if (markedSeen.current.has(id)) return
      markedSeen.current.add(id)
      const token = await getToken()
      if (!token) return
      try {
        await requestSignals(`/v1/signals/${encodeURIComponent(id)}/seen`, token, {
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
        const data = await requestSignals<SignalDetailResponse>(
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
    setComposerTarget(toParam)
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
        const data = await requestSignals<SignalDetailResponse>(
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
        await requestSignals<RespondSignalResponse>(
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
        const response = await requestSignals<CreateSignalResponse>("/v1/signals", token, {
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
        const data = await requestSignals<SignalMeResponse>("/v1/signals/me", token, {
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

  const setPushCount = useCallback((count: number) => {
    setInbox((current) =>
      current
        ? { ...current, viewer: { ...current.viewer, pushSubscriptionCount: count } }
        : current,
    )
  }, [])

  const enablePush = useCallback(async (): Promise<PushOutcome> => {
    const vapidPublicKey = pushConfig?.vapidPublicKey ?? null
    if (!pushConfig?.enabled || !vapidPublicKey) return { ok: false, reason: "unavailable" }
    const keys = await subscribeSignalsPush(vapidPublicKey)
    setPushPermissionState(pushPermission())
    if (!keys) return { ok: false, reason: pushPermission() === "denied" ? "denied" : "failed" }
    const token = await getToken()
    if (!token) return { ok: false, reason: "failed" }
    try {
      const data = await requestSignals<SignalPushSubscriptionResponse>(
        "/v1/signals/push/subscribe",
        token,
        {
          method: "POST",
          body: JSON.stringify({ ...keys, userAgent: navigator.userAgent.slice(0, 256) }),
        },
      )
      setPushCount(data.subscriptionCount)
      setLocalPushSubscribed(true)
      setPushPromptHidden(true)
      return { ok: true, count: data.subscriptionCount }
    } catch (cause) {
      if (cause instanceof SignalsApiError && cause.status === 401) {
        clearPrivateState()
        setView("signed-out")
      }
      return { ok: false, reason: "failed" }
    }
  }, [clearPrivateState, getToken, pushConfig, setPushCount])

  const disablePush = useCallback(async (): Promise<PushOutcome> => {
    const endpoint = await getCurrentSignalsEndpoint()
    const token = await getToken()
    if (!endpoint || !token) return { ok: false, reason: "failed" }
    try {
      const data = await requestSignals<SignalPushSubscriptionResponse>(
        "/v1/signals/push/subscribe",
        token,
        { method: "DELETE", body: JSON.stringify({ endpoint }) },
      )
      setPushCount(data.subscriptionCount)
      // The API forgot the endpoint first; the browser drops it only now.
      await dropSignalsSubscription()
      setLocalPushSubscribed(false)
      return { ok: true, count: data.subscriptionCount }
    } catch {
      return { ok: false, reason: "failed" }
    }
  }, [getToken, setPushCount])

  const testPush = useCallback(async (): Promise<PushTestOutcome> => {
    const token = await getToken()
    if (!token) return { ok: false, reason: "failed" }
    try {
      const data = await requestSignals<SignalPushTestResponse>("/v1/signals/push/test", token, {
        method: "POST",
      })
      return { ok: true, delivered: data.delivered, removed: data.removed }
    } catch {
      return { ok: false, reason: "failed" }
    }
  }, [getToken])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    await load({ silent: true })
    setRefreshing(false)
  }, [load])

  const openComposer = useCallback((target: string | null, intent: SignalIntention | null) => {
    setComposerTarget(target)
    setComposerIntent(intent)
    setComposerOpen(true)
  }, [])

  function toggleDetail(id: string) {
    setExpanded((current) => (current === id ? null : id))
    void markSeen(id)
  }

  /** Shortcuts stay out of the way of typing and of the two open surfaces. */
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (composerOpen || settingsOpen) {
        if (event.key === "Escape") {
          setComposerOpen(false)
          setSettingsOpen(false)
        }
        return
      }
      const target = event.target as HTMLElement | null
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return
      const slot = Number(event.key)
      if (slot >= 1 && slot <= signalTabs.length) {
        setTab(signalTabs[slot - 1])
        return
      }
      if (event.key === "n" || event.key === "N") {
        event.preventDefault()
        openComposer(null, null)
      } else if (event.key === "r" || event.key === "R") {
        void refresh()
      } else if (event.key === "s" || event.key === "S") {
        setSettingsOpen(true)
      } else if (event.key === "Escape") {
        setExpanded(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [composerOpen, openComposer, refresh, settingsOpen])

  const zones = useMemo(() => {
    if (!inbox) return []
    const seen = new Set<string>()
    const list: string[] = []
    const candidates = [
      inbox.viewer.timezone,
      ...members.filter((m) => m.active).map((m) => m.timezone),
    ]
    for (const zone of candidates) {
      if (!zone || seen.has(zone)) continue
      seen.add(zone)
      list.push(zone)
      if (list.length === 3) break
    }
    return list
  }, [inbox, members])

  const peers = useMemo(
    () =>
      members
        .filter((member) => member.active && member.handle !== inbox?.viewer.handle)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [members, inbox],
  )

  const queue = useMemo(() => {
    if (!inbox || !now) return { dueToday: 0, overdue: 0 }
    const seen = new Set<string>()
    const zone = inbox.viewer.timezone
    const today = dayKey(now, zone)
    let dueToday = 0
    let overdue = 0
    for (const signal of [...inbox.teToca, ...inbox.esperando, ...inbox.abiertos]) {
      if (!activeStatuses.has(signal.effectiveStatus) || seen.has(signal.id)) continue
      seen.add(signal.id)
      const due = new Date(signal.dueAt)
      if (due.getTime() < now.getTime()) overdue += 1
      else if (dayKey(due, zone) === today) dueToday += 1
    }
    return { dueToday, overdue }
  }, [inbox, now])

  if (view !== "ready" || !inbox)
    return <SignalsStatus locale={locale} view={view} copy={copy} onRetry={() => void load()} />

  const buckets: Record<SignalTab, SignalSummary[]> = {
    teToca: inbox.teToca,
    abiertos: inbox.abiertos,
    esperando: inbox.esperando,
    cerradas: inbox.cerradas,
  }
  const total = signalTabs.reduce((sum, key) => sum + buckets[key].length, 0)
  const needle = query.trim().toLowerCase()
  const list = needle ? buckets[tab].filter((signal) => matches(signal, needle)) : buckets[tab]
  const delta = deltaHidden ? [] : inbox.deltaSinceCursor
  const viewer = inbox.viewer
  const pushOn = viewer.pushSubscriptionCount > 0
  const statusLabel = pushOn
    ? copy.notifications.pushOn(viewer.pushSubscriptionCount)
    : viewer.emailMode === "immediate"
      ? copy.notifications.emailImmediate
      : viewer.emailMode === "digest"
        ? copy.notifications.emailDigest
        : copy.notifications.label
  const showPushBanner =
    Boolean(pushConfig?.enabled && pushConfig.vapidPublicKey) &&
    !localPushSubscribed &&
    !pushPromptHidden &&
    pushPermissionState !== "denied" &&
    pushPermissionState !== "unsupported"
  const focusInList = focusSignal
    ? [...inbox.teToca, ...inbox.abiertos, ...inbox.esperando, ...inbox.cerradas].some(
        (signal) => signal.id === focusSignal.id,
      )
    : false

  return (
    <main className="sig-app">
      <header className="sig-topbar">
        <div className="sig-topbar-in">
          <div className="sig-topbar-left">
            <Link
              className="sig-mark"
              href={`/${locale}`}
              title={copy.account.home}
              aria-label={copy.account.home}
            >
              <svg viewBox="0 0 257 257" width={20} height={20} aria-hidden="true">
                <path d={BRAND_MARK_PATH} fill="currentColor" />
              </svg>
            </Link>
            <span className="sig-brand">{copy.brand}</span>
            <nav className="sig-nav" aria-label={copy.core}>
              <Link href={`/${locale}/core/meetings`}>{copy.nav.meetings}</Link>
              <Link href={`/${locale}/core/inventory`}>{copy.nav.inventory}</Link>
            </nav>
          </div>
          <div className="sig-topbar-right">
            <button
              type="button"
              className="sig-status"
              data-on={pushOn || undefined}
              onClick={() => setSettingsOpen(true)}
              title={copy.settings}
              aria-label={`${copy.notifications.label}: ${statusLabel}`}
            >
              <span className="sig-dot" aria-hidden="true" />
              {statusLabel}
            </button>
            <span className="sig-viewer">
              @{viewer.handle}
              <span className="sig-role">
                {viewer.role === "core" ? copy.account.roleCore : copy.account.roleCrew}
              </span>
            </span>
            <button
              type="button"
              className="sig-icon-button"
              onClick={() => void refresh()}
              aria-label={copy.refresh}
              title={`${copy.refresh} (R)`}
              data-loading={refreshing || undefined}
            >
              <RefreshCw size={15} aria-hidden="true" className="sig-icon" />
              <span className="sig-icon-text">{copy.refresh}</span>
            </button>
            <button
              type="button"
              className="sig-icon-button"
              onClick={() => setSettingsOpen(true)}
              aria-label={copy.settings}
              title={`${copy.settings} (S)`}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span className="sig-icon-text">{copy.settings}</span>
            </button>
            <button type="button" className="sig-cta" onClick={() => openComposer(null, null)}>
              <Plus size={15} aria-hidden="true" />
              {copy.newSignal}
              <kbd className="sig-kbd">{copy.kbd.newSignal}</kbd>
            </button>
          </div>
        </div>
      </header>

      <div className="sig-shell">
        <section className="sig-strip" aria-label={copy.pulse.label}>
          <div className="sig-strip-block">
            <span className="sig-strip-label">{copy.pulse.label}</span>
            <ul className="sig-pulse">
              <li>
                <button
                  type="button"
                  className="sig-metric"
                  data-tone={buckets.teToca.length > 0 ? "warm" : "calm"}
                  onClick={() => setTab("teToca")}
                >
                  <span className="sig-dot" aria-hidden="true" />
                  {copy.pulse.teToca}
                  <strong>{buckets.teToca.length}</strong>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="sig-metric"
                  data-tone="calm"
                  onClick={() => setTab("abiertos")}
                >
                  {copy.pulse.abiertos}
                  <strong>{buckets.abiertos.length}</strong>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className="sig-metric"
                  data-tone="calm"
                  onClick={() => setTab("esperando")}
                >
                  {copy.pulse.esperando}
                  <strong>{buckets.esperando.length}</strong>
                </button>
              </li>
              <li>
                <span
                  className="sig-metric"
                  data-tone={queue.overdue > 0 ? "alert" : queue.dueToday > 0 ? "warm" : "calm"}
                >
                  <span className="sig-dot" aria-hidden="true" />
                  {queue.overdue > 0
                    ? copy.pulse.overdue
                    : queue.dueToday > 0
                      ? copy.pulse.dueToday
                      : copy.pulse.clear}
                  {queue.overdue > 0 || queue.dueToday > 0 ? (
                    <strong>{queue.overdue > 0 ? queue.overdue : queue.dueToday}</strong>
                  ) : null}
                </span>
              </li>
            </ul>
          </div>

          {zones.length ? (
            <div className="sig-strip-block sig-strip-zones">
              <span className="sig-strip-label">{copy.team.zones}</span>
              <ul className="sig-zones">
                {zones.map((zone) => {
                  const time = now ? zoneTime(now, zone) : null
                  const night = now ? isNight(now, zone) : false
                  return (
                    <li key={zone} title={zone}>
                      <span className="sig-zone-name">{zoneName(zone)}</span>
                      <span className="sig-zone-time" data-night={night || undefined}>
                        {time ?? "--:--"}
                      </span>
                      <span className="sig-zone-glyph" aria-hidden="true">
                        {night ? "☾" : "☀"}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}

          {peers.length ? (
            <div className="sig-strip-block sig-roster">
              <span className="sig-strip-label">
                {copy.team.label} · {copy.team.active(peers.length)}
              </span>
              <div className="sig-roster-row">
                <span className="sig-roster-ask">{copy.team.quickAsk}</span>
                {peers.map((member) => (
                  <button
                    key={member.handle}
                    type="button"
                    className="sig-chip"
                    title={member.displayName}
                    onClick={() => openComposer(member.handle, "ask")}
                  >
                    @{member.handle}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {showPushBanner ? (
          <div className="sig-banner">
            <p>{copy.pushBanner.body}</p>
            <button
              type="button"
              className="sig-banner-cta"
              disabled={pushBusy}
              onClick={() => {
                setPushBusy(true)
                void enablePush()
                  .then((outcome) => {
                    if (!outcome.ok && outcome.reason === "denied")
                      setNotice(copy.settingsDialog.pushDenied)
                  })
                  .finally(() => setPushBusy(false))
              }}
            >
              {pushBusy ? copy.pushBanner.activating : copy.pushBanner.activate}
            </button>
            <button
              type="button"
              className="sig-banner-close"
              onClick={() => setPushPromptHidden(true)}
              aria-label={copy.pushBanner.dismiss}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {delta.length ? (
          <div className="sig-delta">
            <details>
              <summary>{copy.deltaTitle(delta.length)}</summary>
              <ul>
                {delta.slice(0, 4).map((item) => (
                  <li key={`${item.seq}-${item.signalId}`}>
                    <strong>{item.actorName}</strong> {copy.events[item.kind]}
                  </li>
                ))}
              </ul>
            </details>
            <button
              type="button"
              className="sig-delta-close sig-link-btn"
              onClick={() => setDeltaHidden(true)}
            >
              {copy.deltaDismiss}
            </button>
          </div>
        ) : null}

        <div className="sig-toolbar">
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
          {total > 0 ? (
            <div className="sig-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.search.placeholder}
                aria-label={copy.search.label}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={copy.search.clear}
                  title={copy.search.clear}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}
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
              <p className="sig-empty-line">{copy.empty[tab].title}</p>
              <p className="sig-empty-body">{copy.empty[tab].body}</p>
              {needle ? <p className="sig-hint">{copy.search.none(query.trim())}</p> : null}
              {!needle ? (
                <div className="sig-quick">
                  <p className="sig-quick-title">
                    {copy.quickStart.title}
                    <span>{copy.quickStart.hint}</span>
                  </p>
                  <div className="sig-quick-grid">
                    {signalIntentions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        className="sig-quick-card"
                        onClick={() => openComposer(null, option.id)}
                      >
                        <strong>{copy.intentionLabels[option.id]}</strong>
                        <span>{copy.intentionHints[option.id]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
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
      </div>

      <NewSignalDrawer
        open={composerOpen}
        onOpenChange={setComposerOpen}
        copy={copy}
        locale={locale}
        members={members}
        viewer={viewer}
        defaultTarget={composerTarget ?? toParam}
        initialIntent={composerIntent}
        create={create}
      />
      <SignalSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        copy={copy}
        viewer={viewer}
        pushConfig={pushConfig}
        localPushSubscribed={localPushSubscribed}
        save={saveMe}
        enablePush={enablePush}
        disablePush={disablePush}
        testPush={testPush}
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
    view === "restricted"
      ? copy.restrictedTitle
      : view === "unavailable"
        ? copy.unavailableTitle
        : view === "failed"
          ? copy.failedTitle
          : copy.signedOutTitle
  const body =
    view === "restricted"
      ? copy.restrictedBody
      : view === "unavailable"
        ? copy.unavailableBody
        : view === "failed"
          ? copy.failedBody
          : view === "signed-out"
            ? copy.signedOutBody
            : copy.loading

  return (
    <main className="sig-screen">
      <div className="sig-screen-card">
        <span className="sig-screen-mark" aria-hidden="true">
          <svg viewBox="0 0 257 257" width={34} height={34}>
            <path d={BRAND_MARK_PATH} fill="currentColor" />
          </svg>
        </span>
        <h1>{title}</h1>
        <p role="status">{body}</p>
        {view === "signed-out" ? (
          <Link
            className="sig-cta sig-cta-lg"
            href={`/${locale}/sign-in?redirect_url=${encodeURIComponent(`/${locale}/signals`)}`}
          >
            {copy.signIn}
          </Link>
        ) : null}
        {view === "failed" || view === "unavailable" ? (
          <button type="button" className="sig-ghost" onClick={onRetry}>
            {copy.retry}
          </button>
        ) : null}
        {view !== "loading" ? (
          <Link className="sig-screen-home" href={`/${locale}`}>
            ← {copy.account.home}
          </Link>
        ) : null}
      </div>
    </main>
  )
}

function matches(signal: SignalSummary, needle: string) {
  return [
    signal.title,
    signal.body ?? "",
    signal.authorHandle,
    signal.authorName,
    signal.toTarget,
    signal.scope,
  ]
    .join(" ")
    .toLowerCase()
    .includes(needle)
}

function dayKey(date: Date, zone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zone,
  }).format(date)
}

function zoneTime(date: Date, zone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: zone,
  }).format(date)
}

function isNight(date: Date, zone: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: zone }).format(
      date,
    ),
  )
  return hour >= 22 || hour < 8
}

function zoneName(zone: string) {
  const parts = zone.split("/")
  return (parts[parts.length - 1] ?? zone).replace(/_/g, " ")
}
