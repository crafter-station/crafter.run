"use client"

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import type {
  CreateSignalAttachmentUploadResponse,
  CreateSignalRequest,
  CreateSignalResponse,
  DeleteSignalAttachmentResponse,
  RespondSignalResponse,
  SignalAsset,
  SignalAttachment,
  SignalAttachmentContext,
  SignalAttachmentDownloadUrlResponse,
  SignalAttachmentResponse,
  SignalDetailResponse,
  SignalInboxResponse,
  SignalLaunchSummary,
  SignalMeResponse,
  SignalMeetingSummary,
  SignalMember,
  SignalMembersResponse,
  SignalPushConfigResponse,
  SignalPushSubscriptionResponse,
  SignalPushTestResponse,
  SignalSummary,
  SignalViewer,
  UpdateSignalMeRequest,
} from "@crafter/contracts"
import { put as putBlobClient } from "@vercel/blob/client"
import { useAuth } from "@clerk/nextjs"
import { createToaster, Toast, ToastRegion, ToastTitle } from "@ui-sdk/react/toast"
import { Check, Megaphone, Search, Terminal, TriangleAlert, X } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { AgentOnboardingSheet } from "@/components/signals/agent-onboarding-sheet"
import { type ComposerPrefill, NewSignalDrawer } from "@/components/signals/new-signal-drawer"
import {
  attachmentUploadMode,
  hashFileSha256,
  type AttachmentUploadFn,
} from "@/components/signals/signal-attachments"
import { SignalCard, type SignalOpenOptions } from "@/components/signals/signal-card"
import { type HubTarget, SignalDetail } from "@/components/signals/signal-detail"
import { SignalSettingsDialog } from "@/components/signals/signal-settings-dialog"
import { SignalSheet } from "@/components/signals/signal-sheet"
import {
  isActiveSignal,
  isLiveSignal,
  nextAfterAnswer,
  signalDeadline,
  type SignalNoteKind,
  type SignalRespond,
  viewerAccessKey,
} from "@/components/signals/signal-state"
import {
  requestSignals,
  requestSignalsBlob,
  SignalsApiError,
  SignalsSessionError,
} from "@/components/signals/signals-api"
import {
  QueueFacts,
  SectionRail,
  SectionTabBar,
  SignalsTabBar,
  SignalsTopbar,
} from "@/components/signals/signals-chrome"
import { SignalsEmpty } from "@/components/signals/signals-empty"
import { SignalsInventory } from "@/components/signals/signals-inventory"
import { SignalsLaunches } from "@/components/signals/signals-launches"
import { SignalsMeetings } from "@/components/signals/signals-meetings"
import { SignalsTreasury } from "@/components/signals/signals-treasury"
import { SignalsLoading, SignalsScreen } from "@/components/signals/signals-screen"
import { SIDE_SHEET_QUERY, SPLIT_QUERY, useMediaQuery } from "@/components/signals/use-media-query"
import type { SectionHandle } from "@/components/signals/use-section-resource"
import type { Locale } from "@/lib/i18n"
import { agentPrompt, copyText, ONBOARDING_KEY, TERMINAL_COMMAND } from "@/lib/signals-onboarding"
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
  signalsCopy,
  signalTabs,
} from "@/lib/signals-copy"
import {
  assetUrl,
  type HubSection,
  hubSections,
  hubTargetFromUrl,
  launchUrl,
  meetingUrl,
  noFilters,
  readSignalsRoute,
  type SectionFilters,
  signalsHref,
  type SignalsRoute,
} from "@/lib/signals-route"
import { dayKey, shortDay, teamZones } from "@/lib/signals-time"

type ViewState = "loading" | "ready" | "signed-out" | "restricted" | "unavailable" | "failed"

/** Passing over a row with `j` is not reading it; staying on it is. */
const SEEN_DWELL_MS = 450
const DETAIL_SETTLE_MS = 120

/** An installed app comes back from the background with an old inbox. */
const STALE_AFTER_MS = 60_000

const PUSH_PROMPT_KEY = "crafter-signals:push-prompt-snoozed-until"
const PUSH_PROMPT_SNOOZE_MS = 14 * 86_400_000

const emptyBuckets: Record<SignalTab, SignalSummary[]> = {
  teToca: [],
  updates: [],
  abiertos: [],
  esperando: [],
  cerradas: [],
}

const ADDRESS_SETTLE_MS = 200

function addressSignal() {
  const shown = new URLSearchParams(window.location.search)
  return readSignalsRoute((key) => shown.get(key)).signal
}

export function SignalsClient({ locale }: { locale: Locale }) {
  const copy = signalsCopy[locale]
  const { getToken, userId } = useAuth()
  const params = useSearchParams()
  const route = readSignalsRoute((key) => params.get(key))
  const focusParam = route.signal
  const toParam = params.get("to")?.toLowerCase() ?? null
  const split = useMediaQuery(SPLIT_QUERY)
  const phone = !useMediaQuery(SIDE_SHEET_QUERY)

  const [view, setView] = useState<ViewState>("loading")
  /** Where the address bar says we are. A section this viewer cannot open falls back below. */
  const [wantedSection, setWantedSection] = useState<HubSection>(route.section)
  const [launchSlug, setLaunchSlug] = useState(route.launch)
  const [meetingSlug, setMeetingSlug] = useState(route.meeting)
  const [assetSlug, setAssetSlug] = useState(route.asset)
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [welcomeHidden, setWelcomeHidden] = useState(true)
  const [inbox, setInbox] = useState<SignalInboxResponse | null>(null)
  const [members, setMembers] = useState<SignalMember[]>([])
  const [tab, setTab] = useState<SignalTab>(route.tab)
  const [query, setQuery] = useState(route.section === "signals" ? route.q : "")
  const [searchOpen, setSearchOpen] = useState(Boolean(query))
  /** The other sections' filters. They live here so the address can carry them. */
  const [hubFilters, setHubFilters] = useState<Partial<Record<HubSection, SectionFilters>>>(() => ({
    [route.section]: route,
  }))
  const [deltaHidden, setDeltaHidden] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [composerTarget, setComposerTarget] = useState<string | null>(null)
  const [composerIntent, setComposerIntent] = useState<SignalIntention | null>(null)
  const [composerPrefill, setComposerPrefill] = useState<ComposerPrefill | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  /** Below the split width the detail is a sheet; the selection outlives its closing animation. */
  const [sheetOpen, setSheetOpen] = useState(false)
  /** The signal the viewer opened themselves. Only this one can turn into a seen mark. */
  const [readingId, setReadingId] = useState<string | null>(null)
  const [note, setNote] = useState<{ id: string; kind: SignalNoteKind } | null>(null)
  const [details, setDetails] = useState<Record<string, SignalDetailResponse>>({})
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
  const [detailLoading, setDetailLoading] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [focusSignal, setFocusSignal] = useState<SignalSummary | null>(null)
  const [focusError, setFocusError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [pushConfig, setPushConfig] = useState<SignalPushConfigResponse | null>(null)
  const [pushPermissionState, setPushPermissionState] = useState(() => pushPermission())
  const [pushPromptHidden, setPushPromptHidden] = useState(true)
  const [pushBusy, setPushBusy] = useState(false)
  /** This browser only. The account count can be non-zero from another device. */
  const [localPushSubscribed, setLocalPushSubscribed] = useState(false)
  const [toaster] = useState(() => createToaster({ duration: 2600 }))

  const viewerRole = inbox?.viewer.role
  const viewerRoleKey = viewerAccessKey(inbox?.viewer)
  const sections = useMemo(
    () =>
      hubSections.filter(
        (key) => (key !== "meetings" && key !== "treasury") || viewerRole === "core",
      ),
    [viewerRole],
  )
  const section = sections.includes(wantedSection) ? wantedSection : "signals"
  const accountPushCount = inbox?.viewer.pushSubscriptionCount ?? 0

  /** Moves on when the session ends, so an answer that lands late belongs to nobody. */
  const sessionGenRef = useRef(0)
  /** The access everything on screen was read with. */
  const accessKeyRef = useRef("")
  const loadAbortRef = useRef<AbortController | null>(null)
  const inFlightLoadRef = useRef<Promise<SignalInboxResponse | null> | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  const seenInFlightRef = useRef(new Set<string>())
  const seenConfirmedRef = useRef(new Set<string>())
  const refetched = useRef(new Set<string>())
  const uploadAbortsRef = useRef(new Set<AbortController>())
  const autoOpened = useRef(false)
  const focusHandled = useRef<string | null>(null)
  const loaded = useRef(false)
  const lastLoad = useRef(0)
  const searchField = useRef<HTMLInputElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const launchesRef = useRef<SectionHandle>(null)
  const meetingsRef = useRef<SectionHandle>(null)
  const inventoryRef = useRef<SectionHandle>(null)
  const treasuryRef = useRef<SectionHandle>(null)
  const revealing = useRef<string | null>(null)

  /** The ref moves with the state, so a request that resolves later reads the current choice. */
  const selectSignal = useCallback((id: string | null) => {
    selectedIdRef.current = id
    setSelectedId(id)
  }, [])

  /**
   * Everything read or half-written under one level of access. Answers still on their way were
   * asked for with that access, so the generation moves on and they reach nobody.
   */
  const dropAccessState = useCallback(() => {
    sessionGenRef.current += 1
    toaster.dismiss()
    setDetails({})
    setDetailErrors({})
    setDetailLoading(null)
    selectSignal(null)
    setReadingId(null)
    setSheetOpen(false)
    setComposerOpen(false)
    setComposerTarget(null)
    setComposerIntent(null)
    setComposerPrefill(null)
    setNote(null)
    setHubFilters({})
    setFocusSignal(null)
    setFocusError(null)
    setPendingId(null)
    setRefreshing(false)
    setPushBusy(false)
    seenInFlightRef.current.clear()
    seenConfirmedRef.current.clear()
    refetched.current.clear()
    for (const controller of uploadAbortsRef.current) controller.abort()
    uploadAbortsRef.current.clear()
    revealing.current = null
  }, [selectSignal, toaster])

  /** A revoked session or a member losing access must take every private row off the screen. */
  const clearPrivateState = useCallback(() => {
    dropAccessState()
    accessKeyRef.current = ""
    loadAbortRef.current?.abort()
    loadAbortRef.current = null
    inFlightLoadRef.current = null
    setInbox(null)
    setMembers([])
    setOnboardingOpen(false)
    setSettingsOpen(false)
    setTab("teToca")
    setQuery("")
    setSearchOpen(false)
    setDeltaHidden(false)
    setNotice(null)
    setPushConfig(null)
    setLocalPushSubscribed(false)
  }, [dropAccessState])

  /**
   * The same account can lose the Core between two answers. Runs before the new viewer is
   * stored, so the first frame with the new access already has nothing of the old one.
   */
  const noteAccess = useCallback(
    (viewer: SignalViewer) => {
      const next = viewerAccessKey(viewer)
      const previous = accessKeyRef.current
      accessKeyRef.current = next
      if (!previous || previous === next) return false
      dropAccessState()
      setMeetingSlug(null)
      setAssetSlug(null)
      return true
    },
    [dropAccessState],
  )

  /**
   * Every API call goes through here. It belongs to the session that started it: if that
   * session is over by the time anything resolves, it rejects with `SignalsSessionError`
   * and the caller touches nothing. A 401 from any endpoint ends the session.
   */
  const call = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const gen = sessionGenRef.current
      const token = await getToken()
      if (gen !== sessionGenRef.current) throw new SignalsSessionError(copy.signedOutBody)
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        throw new SignalsSessionError(copy.signedOutBody)
      }
      try {
        const data = await requestSignals<T>(path, token, init)
        if (gen !== sessionGenRef.current) throw new SignalsSessionError(copy.signedOutBody)
        return data
      } catch (cause) {
        if (gen !== sessionGenRef.current) throw new SignalsSessionError(copy.signedOutBody)
        if (cause instanceof SignalsApiError && cause.status === 401) {
          clearPrivateState()
          setView("signed-out")
          throw new SignalsSessionError(copy.signedOutBody)
        }
        throw cause
      }
    },
    [clearPrivateState, copy, getToken],
  )

  const callBlob = useCallback(
    async (path: string, init?: RequestInit): Promise<Blob> => {
      const gen = sessionGenRef.current
      const token = await getToken()
      if (gen !== sessionGenRef.current) throw new SignalsSessionError(copy.signedOutBody)
      if (!token) {
        clearPrivateState()
        setView("signed-out")
        throw new SignalsSessionError(copy.signedOutBody)
      }
      try {
        const data = await requestSignalsBlob(path, token, init)
        if (gen !== sessionGenRef.current) throw new SignalsSessionError(copy.signedOutBody)
        return data
      } catch (cause) {
        if (gen !== sessionGenRef.current) throw new SignalsSessionError(copy.signedOutBody)
        if (cause instanceof SignalsApiError && cause.status === 401) {
          clearPrivateState()
          setView("signed-out")
          throw new SignalsSessionError(copy.signedOutBody)
        }
        throw cause
      }
    },
    [clearPrivateState, copy, getToken],
  )

  /**
   * `silent` keeps the current screen and joins a load already on its way. `fresh` is for
   * right after a change: an older load may predate it, so that one is dropped instead.
   */
  const load = useCallback(
    (options: { silent?: boolean; fresh?: boolean } = {}): Promise<SignalInboxResponse | null> => {
      if (options.silent && !options.fresh && inFlightLoadRef.current)
        return inFlightLoadRef.current
      loadAbortRef.current?.abort()
      const controller = new AbortController()
      const { signal } = controller
      loadAbortRef.current = controller
      if (!options.silent) setView("loading")

      const run = async (): Promise<SignalInboxResponse | null> => {
        try {
          const [inboxData, membersData] = await Promise.all([
            call<SignalInboxResponse>("/v1/signals/inbox", { signal }),
            call<SignalMembersResponse>("/v1/signals/members", { signal }).catch((cause) => {
              if (cause instanceof SignalsSessionError) throw cause
              return null
            }),
          ])
          if (signal.aborted) return inFlightLoadRef.current
          lastLoad.current = Date.now()
          const accessChanged = noteAccess(inboxData.viewer)
          const reconciled = applyConfirmedSeen(inboxData, seenConfirmedRef.current)
          setInbox(reconciled)
          if (membersData) setMembers(membersData.members)
          else if (accessChanged) setMembers([])
          setNow(new Date())
          setView("ready")
          setNotice(null)
          return reconciled
        } catch (cause) {
          if (cause instanceof SignalsSessionError) return null
          // Replaced by a newer load: whoever waited for this one gets that answer instead.
          if (signal.aborted) return inFlightLoadRef.current
          const status = cause instanceof SignalsApiError ? cause.status : 0
          if (status === 403 || status === 404) {
            clearPrivateState()
            setView("restricted")
            return null
          }
          if (options.silent) {
            setNotice(cause instanceof SignalsApiError ? cause.message : copy.failedBody)
            return null
          }
          setView(status === 503 ? "unavailable" : "failed")
          return null
        } finally {
          if (loadAbortRef.current === controller) {
            loadAbortRef.current = null
            inFlightLoadRef.current = null
          }
        }
      }
      const flight = run()
      inFlightLoadRef.current = flight
      return flight
    },
    [call, clearPrivateState, copy, noteAccess],
  )

  useEffect(() => {
    if (loaded.current) return
    loaded.current = true
    void load()
  }, [load])

  /**
   * Another account in the same tab starts from nothing. Clerk may pass through
   * "unknown" while it switches, so the reload waits until it names the next user.
   */
  const previousUserRef = useRef<string | null>(null)
  const awaitingUserRef = useRef(false)
  useEffect(() => {
    const previous = previousUserRef.current
    previousUserRef.current = userId ?? null
    if (previous && previous !== userId) {
      clearPrivateState()
      setView("loading")
      awaitingUserRef.current = true
    }
    if (!awaitingUserRef.current || userId === undefined) return
    awaitingUserRef.current = false
    if (userId) void load()
    else setView("signed-out")
  }, [clearPrivateState, load, userId])

  /** Clocks and countdowns turn over with the minute, not a minute after the page opened. */
  useEffect(() => {
    let timer = 0
    const tick = () => {
      setNow(new Date())
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000))
    }
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000))
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (view !== "ready") return
    function onVisible() {
      if (document.visibilityState !== "visible") return
      setNow(new Date())
      if (Date.now() - lastLoad.current > STALE_AFTER_MS) void load({ silent: true })
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [view, load])

  useEffect(() => {
    setPushPromptHidden(isPushPromptSnoozed())
    setWelcomeHidden(isOnboardingDone())
  }, [])

  useEffect(() => {
    if (view !== "ready") return
    void registerSignalsServiceWorker()
    const gen = sessionGenRef.current
    void (async () => {
      try {
        setPushConfig(await call<SignalPushConfigResponse>("/v1/signals/push/config"))
      } catch {
        if (gen !== sessionGenRef.current) return
        setPushConfig(null)
      }
      setPushPermissionState(pushPermission())
    })()
    // A change of access drops a request on its way, so it is asked again.
  }, [view, call, viewerRoleKey])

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

  const viewerHandleRef = useRef("")
  viewerHandleRef.current = inbox?.viewer.handle ?? ""

  const markSeen = useCallback(
    async (id: string) => {
      if (seenConfirmedRef.current.has(id) || seenInFlightRef.current.has(id)) return
      const gen = sessionGenRef.current
      seenInFlightRef.current.add(id)
      try {
        await call(`/v1/signals/${encodeURIComponent(id)}/seen`, {
          method: "POST",
          body: JSON.stringify({ via: "web" }),
        })
        seenConfirmedRef.current.add(id)
        setInbox((current) => (current ? withSeen(current, id) : current))
        const handle = viewerHandleRef.current
        setDetails((current) => {
          const entry = current[id]
          if (!entry || entry.signal.viewerState.seen) return current
          return { ...current, [id]: withDetailSeen(entry, handle) }
        })
      } catch {
        // Still unread on the server, so the next time it is opened tries again.
      } finally {
        if (gen === sessionGenRef.current) seenInFlightRef.current.delete(id)
      }
    },
    [call],
  )

  const loadDetail = useCallback(
    async (id: string) => {
      const gen = sessionGenRef.current
      setDetailLoading(id)
      try {
        const raw = await call<SignalDetailResponse>(`/v1/signals/${encodeURIComponent(id)}`)
        const data = seenConfirmedRef.current.has(id)
          ? withDetailSeen(raw, viewerHandleRef.current)
          : raw
        setDetails((current) => ({ ...current, [id]: data }))
        setDetailErrors((current) => {
          if (!(id in current)) return current
          const next = { ...current }
          delete next[id]
          return next
        })
      } catch (cause) {
        if (cause instanceof SignalsSessionError) return
        const status = cause instanceof SignalsApiError ? cause.status : 0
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
        if (gen === sessionGenRef.current)
          setDetailLoading((current) => (current === id ? null : current))
      }
    },
    [call, copy],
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

  const buckets = useMemo<Record<SignalTab, SignalSummary[]>>(
    () =>
      inbox
        ? {
            teToca: inbox.teToca,
            updates: inbox.updates ?? [],
            abiertos: inbox.abiertos,
            esperando: inbox.esperando,
            cerradas: inbox.cerradas,
          }
        : emptyBuckets,
    [inbox],
  )

  const needle = query.trim().toLowerCase()

  /** What the list shows, in order: a deep-linked signal no list holds, then the current tab. */
  const items = useMemo(() => {
    const list = needle ? buckets[tab].filter((signal) => matches(signal, needle)) : buckets[tab]
    if (!focusSignal || findTab(buckets, focusSignal.id)) return list
    return [details[focusSignal.id]?.signal ?? focusSignal, ...list]
  }, [buckets, details, focusSignal, needle, tab])

  const inList = selectedId ? items.find((signal) => signal.id === selectedId) : undefined
  /** With room for both, the detail is never blank: it falls back to the first row. */
  const inspected = inList ?? items[0]
  const sheetSignal = selectedId ? (inList ?? details[selectedId]?.signal) : undefined
  const activeSignal =
    section !== "signals" ? undefined : split ? inspected : sheetOpen ? sheetSignal : undefined
  const activeId = activeSignal?.id ?? null
  const activeVersion = activeSignal?.version ?? 0

  useEffect(() => {
    if (!activeId || detailErrors[activeId] || detailLoading === activeId) return
    const cached = details[activeId]
    if (cached && cached.signal.version >= activeVersion) return
    // One refetch per version, so a lagging read can never turn into a request loop.
    const key = `${activeId}:${activeVersion}`
    if (cached && refetched.current.has(key)) return
    const timer = window.setTimeout(() => {
      refetched.current.add(key)
      void loadDetail(activeId)
    }, DETAIL_SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [activeId, activeVersion, details, detailErrors, detailLoading, loadDetail])

  /**
   * Refreshing or sharing the address opens the same list, with its filters, and the same row.
   * It waits for a pause, because Safari refuses an address rewritten on every keystroke.
   */
  useEffect(() => {
    if (view !== "ready") return
    const timer = window.setTimeout(() => {
      const linked = addressSignal()
      // A link that just arrived has not been opened yet, so it is not ours to replace.
      if (linked && linked !== focusHandled.current) return
      // A search can hide the row someone opened, and then it is not on screen to share.
      const opened = readingId === activeId ? readingId : null
      const signal = section === "signals" ? (opened ?? revealing.current) : null
      const next = signalsHref(locale, {
        ...(section === "signals" ? { tab, q: query } : hubFilters[section]),
        section,
        signal,
        launch: launchSlug,
        meeting: meetingSlug,
        asset: assetSlug,
      })
      try {
        if (`${window.location.pathname}${window.location.search}` !== next)
          window.history.replaceState(null, "", next)
        focusHandled.current = signal
      } catch {
        // Too many changes for Safari: the address stays behind until the next one.
      }
    }, ADDRESS_SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [
    activeId,
    assetSlug,
    focusError,
    focusParam,
    hubFilters,
    launchSlug,
    locale,
    meetingSlug,
    query,
    readingId,
    section,
    tab,
    view,
  ])

  /** Leaving the signal, the tab or the sheet before the dwell is over cancels the mark. */
  useEffect(() => {
    if (!readingId || readingId !== activeId) return
    const timer = window.setTimeout(() => void markSeen(readingId), SEEN_DWELL_MS)
    return () => window.clearTimeout(timer)
  }, [activeId, markSeen, readingId, sheetOpen, tab])

  const openSignal = useCallback(
    (id: string, options: SignalOpenOptions = {}) => {
      revealing.current = null
      selectSignal(id)
      setReadingId(id)
      setNote(options.note ? { id, kind: options.note } : null)
      if (!split) setSheetOpen(true)
      else if (options.fromKeyboard && !options.note)
        window.requestAnimationFrame(() => inspector.current?.focus({ preventScroll: true }))
    },
    [selectSignal, split],
  )

  const changeTab = useCallback(
    (next: SignalTab) => {
      revealing.current = null
      setTab(next)
      selectSignal(null)
      setReadingId(null)
      setNote(null)
      setFocusSignal(null)
      setFocusError(null)
      window.scrollTo({ top: 0 })
    },
    [selectSignal],
  )

  /** Opens a signal wherever it lives: another section, another list, or no list at all. */
  const revealSignal = useCallback(
    async (id: string) => {
      setWantedSection("signals")
      setQuery("")
      setSearchOpen(false)
      const found = findTab(buckets, id)
      if (found) {
        changeTab(found)
        openSignal(id)
        return
      }
      revealing.current = id
      try {
        const data = await call<SignalDetailResponse>(`/v1/signals/${encodeURIComponent(id)}`)
        if (revealing.current !== id) return
        setFocusSignal(data.signal)
        setDetails((current) => ({ ...current, [id]: data }))
        openSignal(id)
      } catch (cause) {
        if (cause instanceof SignalsSessionError || revealing.current !== id) return
        const status = cause instanceof SignalsApiError ? cause.status : 0
        const missing = status === 403 || status === 404
        // A signal that is gone leaves the address; one that failed to load stays for a refresh.
        if (missing) revealing.current = null
        setFocusError(missing ? copy.common.focusMissing : copy.common.focusUnavailable)
      }
    },
    [buckets, call, changeTab, copy, openSignal],
  )

  useEffect(() => {
    if (view !== "ready" || !inbox || !focusParam) return
    // The address also changes when a row is opened here, and that one needs no opening.
    if (focusHandled.current === focusParam || addressSignal() !== focusParam) return
    focusHandled.current = focusParam
    if (section === "signals" && items.some((signal) => signal.id === focusParam))
      openSignal(focusParam)
    else void revealSignal(focusParam)
  }, [view, inbox, focusParam, items, openSignal, revealSignal, section])

  const respond: SignalRespond = useCallback(
    async (signal, action, extra) => {
      const gen = sessionGenRef.current
      setPendingId(signal.id)
      // Answering the row shown by default is choosing it, so "still here?" has an answer later.
      if (activeId === signal.id) selectSignal(signal.id)
      try {
        await call<RespondSignalResponse>(`/v1/signals/${encodeURIComponent(signal.id)}/respond`, {
          method: "POST",
          body: JSON.stringify({
            action,
            expectedVersion: signal.version,
            note: extra?.note ?? null,
            assignToHandle: extra?.assignToHandle ?? null,
            via: "web",
          }),
        })
        toaster.success(
          action === "pass" && signal.status === "accepted"
            ? copy.toasts.release
            : copy.toasts[action],
        )
        const fresh = await load({ silent: true, fresh: true })
        if (gen !== sessionGenRef.current) return false
        // Whoever moved on while this was in flight keeps the place they moved to.
        if (selectedIdRef.current !== signal.id) return true
        const stays =
          !fresh ||
          fresh[tab].some((entry) => entry.id === signal.id) ||
          focusSignal?.id === signal.id
        if (stays) {
          if (activeId === signal.id) await loadDetail(signal.id)
        } else {
          // Answered and gone: hand over the next row, or give the phone its list back.
          if (split) selectSignal(nextAfterAnswer(items, signal.id, fresh[tab]))
          setReadingId(null)
          setSheetOpen(false)
        }
        return gen === sessionGenRef.current
      } catch (cause) {
        if (cause instanceof SignalsSessionError) return false
        if (cause instanceof SignalsApiError && cause.status === 409) {
          toaster.warning(copy.common.conflict)
          await load({ silent: true, fresh: true })
        } else {
          toaster.error(cause instanceof SignalsApiError ? cause.message : copy.failedBody)
        }
        return false
      } finally {
        if (gen === sessionGenRef.current)
          setPendingId((current) => (current === signal.id ? null : current))
      }
    },
    [activeId, call, copy, focusSignal, items, load, loadDetail, selectSignal, split, tab, toaster],
  )

  const create = useCallback(
    async (input: CreateSignalRequest, idempotencyKey: string) => {
      const response = await call<CreateSignalResponse>("/v1/signals", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(input),
      })
      // The meeting or launch it came from lists it from now on.
      if (section === "meetings") void meetingsRef.current?.refresh()
      if (section === "launches") void launchesRef.current?.refresh()
      if (section === "treasury") void treasuryRef.current?.refresh()
      await load({ silent: true, fresh: true })
      return response
    },
    [call, load, section],
  )

  const saveMe = useCallback(
    async (input: UpdateSignalMeRequest) => {
      const data = await call<SignalMeResponse>("/v1/signals/me", {
        method: "PATCH",
        body: JSON.stringify(input),
      })
      if (noteAccess(data.viewer)) {
        // The rows were read with the old access; the inbox comes back with the new one.
        setInbox((current) =>
          current
            ? { ...current, ...emptyBuckets, deltaSinceCursor: [], viewer: data.viewer }
            : current,
        )
        setMembers([])
        void load({ silent: true, fresh: true })
        return
      }
      setInbox((current) => (current ? { ...current, viewer: data.viewer } : current))
    },
    [call, load, noteAccess],
  )

  const setPushCount = useCallback((count: number) => {
    setInbox((current) =>
      current
        ? { ...current, viewer: { ...current.viewer, pushSubscriptionCount: count } }
        : current,
    )
  }, [])

  const enablePush = useCallback(async (): Promise<PushOutcome> => {
    const gen = sessionGenRef.current
    const vapidPublicKey = pushConfig?.vapidPublicKey ?? null
    if (!pushConfig?.enabled || !vapidPublicKey) return { ok: false, reason: "unavailable" }
    const keys = await subscribeSignalsPush(vapidPublicKey)
    if (gen !== sessionGenRef.current) return { ok: false, reason: "failed" }
    setPushPermissionState(pushPermission())
    if (!keys) return { ok: false, reason: pushPermission() === "denied" ? "denied" : "failed" }
    try {
      const data = await call<SignalPushSubscriptionResponse>("/v1/signals/push/subscribe", {
        method: "POST",
        body: JSON.stringify({ ...keys, userAgent: navigator.userAgent.slice(0, 256) }),
      })
      setPushCount(data.subscriptionCount)
      setLocalPushSubscribed(true)
      setPushPromptHidden(true)
      return { ok: true, count: data.subscriptionCount }
    } catch {
      return { ok: false, reason: "failed" }
    }
  }, [call, pushConfig, setPushCount])

  const disablePush = useCallback(async (): Promise<PushOutcome> => {
    const gen = sessionGenRef.current
    const endpoint = await getCurrentSignalsEndpoint()
    if (!endpoint || gen !== sessionGenRef.current) return { ok: false, reason: "failed" }
    try {
      const data = await call<SignalPushSubscriptionResponse>("/v1/signals/push/subscribe", {
        method: "DELETE",
        body: JSON.stringify({ endpoint }),
      })
      setPushCount(data.subscriptionCount)
      // The API forgot the endpoint first; the browser drops it only now.
      await dropSignalsSubscription()
      if (gen !== sessionGenRef.current) return { ok: false, reason: "failed" }
      setLocalPushSubscribed(false)
      return { ok: true, count: data.subscriptionCount }
    } catch {
      return { ok: false, reason: "failed" }
    }
  }, [call, setPushCount])

  const testPush = useCallback(async (): Promise<PushTestOutcome> => {
    try {
      const data = await call<SignalPushTestResponse>("/v1/signals/push/test", { method: "POST" })
      return { ok: true, delivered: data.delivered, removed: data.removed }
    } catch {
      return { ok: false, reason: "failed" }
    }
  }, [call])

  const activatePush = useCallback(async () => {
    const gen = sessionGenRef.current
    setPushBusy(true)
    const outcome = await enablePush()
    if (gen !== sessionGenRef.current) return
    setPushBusy(false)
    if (outcome.ok) toaster.success(copy.toasts.pushOn)
    else
      toaster.error(
        outcome.reason === "denied"
          ? copy.settingsDialog.pushDenied
          : outcome.reason === "unavailable"
            ? copy.settingsDialog.pushUnavailable
            : copy.settingsDialog.pushError,
      )
  }, [copy, enablePush, toaster])

  const snoozePushPrompt = useCallback(() => {
    setPushPromptHidden(true)
    try {
      window.localStorage.setItem(PUSH_PROMPT_KEY, String(Date.now() + PUSH_PROMPT_SNOOZE_MS))
    } catch {
      // Private browsing refuses storage; the strip still leaves for this visit.
    }
  }, [])

  const refresh = useCallback(async () => {
    const gen = sessionGenRef.current
    setRefreshing(true)
    const [fresh, sectionOk] = await Promise.all([
      load({ silent: true }),
      (section === "launches"
        ? launchesRef
        : section === "meetings"
          ? meetingsRef
          : section === "inventory"
            ? inventoryRef
            : section === "treasury"
              ? treasuryRef
              : null
      )?.current?.refresh() ?? true,
    ])
    if (gen !== sessionGenRef.current) return
    if (!sectionOk) toaster.error(copy.failedBody)
    if (fresh) {
      // Seen marks do not change a version, so an explicit refresh reads the detail again too.
      setDetails((current) =>
        activeId && current[activeId] ? { [activeId]: current[activeId] } : {},
      )
      setDetailErrors({})
      if (activeId) await loadDetail(activeId)
      if (gen !== sessionGenRef.current) return
    }
    setRefreshing(false)
  }, [activeId, copy, load, loadDetail, section, toaster])

  const openComposer = useCallback(
    (
      target: string | null,
      intent: SignalIntention | null,
      prefill: ComposerPrefill | null = null,
    ) => {
      toaster.dismiss()
      setComposerTarget(target)
      setComposerIntent(intent)
      setComposerPrefill(prefill)
      setComposerOpen(true)
    },
    [toaster],
  )

  const copyMarkdown = useCallback(
    async (text: string, done: string) => {
      if (await copyText(text)) toaster.success(done)
      else toaster.error(copy.hub.agent.copyFailed)
    },
    [copy, toaster],
  )

  /** Copying the prompt is the whole point of the welcome, so either way out ends it for good. */
  const finishWelcome = useCallback(() => {
    setWelcomeHidden(true)
    try {
      window.localStorage.setItem(ONBOARDING_KEY, "1")
    } catch {
      // Private browsing refuses storage; the strip still leaves for this visit.
    }
  }, [])

  const copyLink = useCallback(
    async (id: string) => {
      try {
        await navigator.clipboard.writeText(
          `${window.location.origin}/${locale}/signals?signal=${id}`,
        )
        toaster.success(copy.toasts.linkCopied)
        return true
      } catch {
        toaster.error(copy.toasts.copyFailed)
        return false
      }
    },
    [copy, locale, toaster],
  )

  const uploadAttachment: AttachmentUploadFn = useCallback(
    async (
      signalId: string,
      file: File,
      context: SignalAttachmentContext,
      options?: { idempotencyKey?: string; onProgress?: (pct: number) => void },
    ): Promise<SignalAttachment> => {
      const gen = sessionGenRef.current
      const access = accessKeyRef.current
      const assertSameSession = () => {
        if (gen !== sessionGenRef.current || access !== accessKeyRef.current) {
          throw new SignalsSessionError(copy.signedOutBody)
        }
      }

      const sha256 = await hashFileSha256(file)
      assertSameSession()

      const headers = options?.idempotencyKey
        ? { "Idempotency-Key": options.idempotencyKey }
        : undefined
      let attachment: SignalAttachment
      if (attachmentUploadMode(file.size) === "direct") {
        const form = new FormData()
        form.append("file", file)
        form.append("context", context)
        form.append("via", "web")
        form.append("sha256", sha256)
        const res = await call<SignalAttachmentResponse>(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments`,
          { method: "POST", body: form, headers },
        )
        assertSameSession()
        attachment = res.attachment
      } else {
        const intent = await call<CreateSignalAttachmentUploadResponse>(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments/uploads`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              name: file.name,
              sizeBytes: file.size,
              sha256,
              context,
              via: "web",
            }),
          },
        )
        assertSameSession()
        if (intent.state === "ready") {
          attachment = intent.attachment
        } else {
          if (intent.state === "upload") {
            const controller = new AbortController()
            uploadAbortsRef.current.add(controller)
            try {
              await putBlobClient(intent.pathname, file, {
                access: "private",
                token: intent.clientToken,
                contentType: intent.contentType,
                multipart: intent.multipart,
                abortSignal: controller.signal,
                onUploadProgress: (progress) => options?.onProgress?.(progress.percentage),
              })
            } catch (cause) {
              assertSameSession()
              throw cause
            } finally {
              uploadAbortsRef.current.delete(controller)
            }
            assertSameSession()
          }
          const done = await call<SignalAttachmentResponse>(
            `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(intent.attachmentId)}/complete`,
            { method: "POST" },
          )
          assertSameSession()
          attachment = done.attachment
        }
      }
      if (context !== "send") toaster.success(copy.attachments.uploaded)
      void loadDetail(signalId)
      void load({ silent: true, fresh: true })
      return attachment
    },
    [call, copy.attachments.uploaded, copy.signedOutBody, load, loadDetail, toaster],
  )

  const deleteAttachment = useCallback(
    async (signalId: string, attachmentId: string): Promise<boolean> => {
      try {
        await call<DeleteSignalAttachmentResponse>(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachmentId)}`,
          { method: "DELETE" },
        )
        toaster.success(copy.attachments.deleted)
        void loadDetail(signalId)
        void load({ silent: true, fresh: true })
        return true
      } catch (cause) {
        if (cause instanceof SignalsSessionError) return false
        toaster.error(cause instanceof SignalsApiError ? cause.message : copy.failedBody)
        return false
      }
    },
    [call, copy, load, loadDetail, toaster],
  )

  const attachmentDownloadUrl = useCallback(
    (signalId: string, attachmentId: string) =>
      call<SignalAttachmentDownloadUrlResponse>(
        `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachmentId)}/download-url`,
        { method: "POST" },
      ),
    [call],
  )

  const focusSearch = useCallback(() => {
    setSearchOpen(true)
    window.requestAnimationFrame(() => searchField.current?.focus())
  }, [])

  const closeSearch = useCallback(() => {
    setQuery("")
    setSearchOpen(false)
    searchField.current?.blur()
  }, [])

  const filtersFor = (key: HubSection) => ({
    filters: hubFilters[key] ?? noFilters,
    onFilters: (change: Partial<SectionFilters>) =>
      setHubFilters((current) => ({
        ...current,
        [key]: { ...(current[key] ?? noFilters), ...change },
      })),
  })

  function goToSection(next: HubSection) {
    revealing.current = null
    setWantedSection(next)
    setFocusError(null)
    // On a phone an open meeting is a sheet, and choosing the section asks for its list.
    if (!split) {
      setLaunchSlug(null)
      setMeetingSlug(null)
      setAssetSlug(null)
    }
    window.scrollTo({ top: 0 })
  }

  function openHub(target: HubTarget) {
    setSheetOpen(false)
    setNote(null)
    setWantedSection(target.section)
    if (target.section === "launches") setLaunchSlug(target.slug)
    else if (target.section === "meetings") setMeetingSlug(target.slug)
    else setAssetSlug(target.slug)
  }

  function moveSelection(step: 1 | -1) {
    if (!split || !items.length) return
    const index = items.findIndex((signal) => signal.id === activeId)
    const next = items[Math.min(items.length - 1, Math.max(0, index + step))]
    if (!next) return
    openSignal(next.id)
    const row = document.querySelector<HTMLElement>(`[data-signal="${next.id}"]`)
    row?.scrollIntoView({ block: "nearest" })
    row?.querySelector<HTMLElement>(".sig-row-open")?.focus({ preventScroll: true })
  }

  /** Shortcuts stay out of the way of typing and of any open sheet, which owns its own Escape. */
  function onShortcut(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
    if (view !== "ready" || composerOpen || settingsOpen || onboardingOpen) return
    const place =
      section === "launches"
        ? launchesRef.current
        : section === "meetings"
          ? meetingsRef.current
          : section === "inventory"
            ? inventoryRef.current
            : section === "treasury"
              ? treasuryRef.current
              : null
    if (place ? place.busy() : sheetOpen && !split) return
    const target = event.target as HTMLElement | null
    if (
      target?.isContentEditable ||
      target?.closest("input, textarea, select, [contenteditable], [role='dialog']")
    )
      return
    const slot = Number(event.key)
    if (!place && slot >= 1 && slot <= signalTabs.length) {
      changeTab(signalTabs[slot - 1])
      return
    }
    switch (event.key) {
      case "j":
      case "k":
      case "ArrowDown":
      case "ArrowUp": {
        // Arrows keep scrolling the detail while the reader is inside it.
        if (event.key.startsWith("Arrow") && target?.closest(".sig-inspector")) return
        if (!split) return
        event.preventDefault()
        const step = event.key === "j" || event.key === "ArrowDown" ? 1 : -1
        if (place) place.move(step)
        else moveSelection(step)
        return
      }
      case "n":
      case "N":
        event.preventDefault()
        openComposer(null, null)
        return
      case "/":
        event.preventDefault()
        if (place) place.focusSearch()
        else focusSearch()
        return
      case "r":
      case "R":
        void refresh()
        return
      case "s":
      case "S":
        setSettingsOpen(true)
        return
      case "Escape":
        if (place) place.escape()
        else if (note) setNote(null)
        else closeSearch()
    }
  }
  const shortcut = useRef(onShortcut)
  useEffect(() => {
    shortcut.current = onShortcut
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => shortcut.current(event)
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const peers = useMemo(
    () =>
      members
        .filter((member) => member.active && member.handle !== inbox?.viewer.handle)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [members, inbox],
  )

  const zones = useMemo(
    () =>
      inbox
        ? teamZones(
            inbox.viewer.timezone,
            peers.map((member) => member.timezone),
            now,
          )
        : [],
    [inbox, now, peers],
  )

  const queue = useMemo(() => {
    const seen = new Set<string>()
    let dueToday = 0
    let overdue = 0
    let first: SignalSummary | null = null
    if (inbox) {
      const today = dayKey(now, inbox.viewer.timezone)
      for (const signal of [...inbox.teToca, ...inbox.esperando, ...inbox.abiertos]) {
        if (!isLiveSignal(signal) || !signal.dueAt || seen.has(signal.id)) continue
        seen.add(signal.id)
        const due = new Date(signal.dueAt)
        const late = signal.effectiveStatus === "expired" || due.getTime() < now.getTime()
        if (late) overdue += 1
        else if (dayKey(due, inbox.viewer.timezone) === today) dueToday += 1
        else continue
        if (!first || (first.dueAt !== null && signal.dueAt < first.dueAt)) first = signal
      }
    }
    return { dueToday, overdue, firstId: first?.id ?? null }
  }, [inbox, now])

  if (view !== "ready" || !inbox)
    return (
      <SignalsStatus
        locale={locale}
        view={view}
        copy={copy}
        route={{
          ...route,
          section: wantedSection,
          signal: focusParam,
          launch: launchSlug,
          meeting: meetingSlug,
          asset: assetSlug,
        }}
        onRetry={() => void load()}
      />
    )

  const total = signalTabs.reduce((sum, key) => sum + buckets[key].length, 0)
  const unreadUpdates = buckets.updates.filter(
    (signal) => !signal.viewerState.seen && !signal.viewerState.isAuthor && isActiveSignal(signal),
  )
  const counts: Record<SignalTab, number> = {
    teToca: buckets.teToca.length,
    updates: buckets.updates.length,
    abiertos: buckets.abiertos.length,
    esperando: buckets.esperando.length,
    cerradas: buckets.cerradas.length,
  }
  const badgeCounts: Record<SignalTab, number> = {
    ...counts,
    updates: unreadUpdates.length,
  }
  const delta = deltaHidden || section !== "signals" ? [] : inbox.deltaSinceCursor
  const viewer = inbox.viewer
  const alertsOn = viewer.pushSubscriptionCount > 0 || viewer.emailMode !== "off"
  const alertsLabel =
    viewer.pushSubscriptionCount > 0
      ? copy.notifications.pushOn(viewer.pushSubscriptionCount)
      : viewer.emailMode === "immediate"
        ? copy.notifications.emailImmediate
        : viewer.emailMode === "digest"
          ? copy.notifications.emailDigest
          : copy.notifications.emailOff
  const core = viewer.role === "core"
  const prompt = agentPrompt({ handle: viewer.handle, locale, core })
  const agent = copy.hub.agent
  const nav = { section, sections, locale, unread: counts.teToca, onSection: goToSection }

  async function copyPrompt() {
    const ok = await copyText(prompt)
    if (ok) {
      finishWelcome()
      toaster.success(agent.copiedToast)
    } else {
      // The text is in the sheet, ready to be selected by hand.
      setOnboardingOpen(true)
      toaster.error(agent.copyFailed)
    }
    return ok
  }

  async function copyCommand() {
    const ok = await copyText(TERMINAL_COMMAND)
    if (ok) toaster.success(agent.terminalToast)
    else toaster.error(agent.copyFailed)
    return ok
  }

  function signalFromLaunch(launch: SignalLaunchSummary) {
    openComposer(null, "confirm", {
      title: copy.hub.launches.signalTitle(launch.name),
      link: launchUrl(locale, launch.slug),
      coreOnly: launch.status !== "published",
    })
  }

  function signalFromMeeting(meeting: SignalMeetingSummary) {
    openComposer(null, null, {
      body: copy.hub.meetings.context(
        meeting.title,
        shortDay(new Date(meeting.heldAt), locale, viewer.timezone),
      ),
      link: meetingUrl(locale, meeting.slug),
      coreOnly: true,
    })
  }

  function requestAccess(asset: SignalAsset) {
    // An owner outside the roster cannot receive a signal, so the sender picks someone.
    const owner = members.find((member) => member.handle === asset.owner && member.active)
    openComposer(owner?.handle ?? null, "ask", {
      title: copy.hub.inventory.requestTitle(asset.name).slice(0, 200),
      link: assetUrl(locale, asset.slug),
    })
  }

  const hubTarget = (signal: SignalSummary) => {
    const target = hubTargetFromUrl(signal.sourceUrl, window.location.origin)
    return target && sections.includes(target.section) ? target : null
  }
  const hubSheetOpen =
    !split &&
    ((section === "meetings" && meetingSlug !== null) ||
      (section === "inventory" && assetSlug !== null))
  const showPushPrompt =
    section === "signals" &&
    welcomeHidden &&
    Boolean(pushConfig?.enabled && pushConfig.vapidPublicKey) &&
    !localPushSubscribed &&
    !pushPromptHidden &&
    pushPermissionState !== "denied" &&
    pushPermissionState !== "unsupported"
  const searchable = total > 0
  const showList = items.length > 0 || Boolean(needle)

  const renderDetail = (signal: SignalSummary) => (
    <SignalDetail
      key={signal.id}
      signal={signal}
      members={members}
      copy={copy}
      locale={locale}
      viewerHandle={viewer.handle}
      now={now}
      pending={pendingId === signal.id}
      detail={details[signal.id]}
      detailError={detailErrors[signal.id]}
      note={note?.id === signal.id ? note.kind : null}
      onNote={(kind) => {
        if (kind) {
          selectSignal(signal.id)
          setNote({ id: signal.id, kind })
        } else {
          // Closing a prompt never chooses a signal: by now the next one may be on screen.
          setNote((current) => (current?.id === signal.id ? null : current))
        }
      }}
      onRetryDetail={retryDetail}
      onRespond={respond}
      onCopyLink={(id) => void copyLink(id)}
      hubTarget={hubTarget(signal)}
      onOpenHub={openHub}
      fetchBlob={callBlob}
      onUploadAttachment={uploadAttachment}
      onDeleteAttachment={deleteAttachment}
      onAttachmentDownloadUrl={attachmentDownloadUrl}
    />
  )

  const notices =
    showPushPrompt || delta.length || notice || focusError || !welcomeHidden ? (
      <>
        {welcomeHidden ? null : (
          <section className="sig-welcome" aria-label={agent.connect}>
            <Terminal size={18} strokeWidth={2} aria-hidden="true" />
            <p>
              <span className="sig-wide">{agent.welcome(core)}</span>
              <span className="sig-narrow">{agent.welcomeShort}</span>
            </p>
            <div>
              <button
                type="button"
                className="sig-button"
                data-solid=""
                onClick={() => void copyPrompt()}
              >
                {agent.copy}
              </button>
              <button
                type="button"
                className="sig-text-button"
                onClick={() => setOnboardingOpen(true)}
              >
                {agent.steps}
              </button>
            </div>
            <button
              type="button"
              className="sig-icon-button"
              onClick={finishWelcome}
              aria-label={agent.dismiss}
              title={agent.dismiss}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </section>
        )}
        {showPushPrompt || delta.length || notice || focusError ? (
          <div className="sig-notices">
            {notice ? (
              <div className="sig-notice" data-tone="alert" role="alert">
                <p>{notice}</p>
                <button type="button" className="sig-text-button" onClick={() => void refresh()}>
                  {copy.retry}
                </button>
              </div>
            ) : null}
            {focusError ? (
              <div className="sig-notice" role="status">
                <p>{focusError}</p>
                <button
                  type="button"
                  className="sig-icon-button"
                  onClick={() => {
                    revealing.current = null
                    setFocusError(null)
                  }}
                  aria-label={copy.common.close}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            ) : null}
            {showPushPrompt ? (
              <div className="sig-notice">
                <p>{copy.pushBanner.body}</p>
                <button
                  type="button"
                  className="sig-text-button"
                  disabled={pushBusy}
                  onClick={() => void activatePush()}
                >
                  {pushBusy ? copy.pushBanner.activating : copy.pushBanner.activate}
                </button>
                <button
                  type="button"
                  className="sig-icon-button"
                  onClick={snoozePushPrompt}
                  aria-label={copy.pushBanner.dismiss}
                  title={copy.pushBanner.dismiss}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            ) : null}
            {delta.length ? (
              <div className="sig-notice sig-delta">
                <details>
                  <summary>{copy.deltaTitle(delta.length)}</summary>
                  <ul>
                    {delta.slice(0, 5).map((item) => (
                      <li key={`${item.seq}-${item.signalId}`}>
                        <span>
                          <strong>{item.actorName}</strong> {copy.events[item.kind]}
                        </span>
                        {findTab(buckets, item.signalId) ? (
                          <button
                            type="button"
                            className="sig-text-button"
                            onClick={() => void revealSignal(item.signalId)}
                          >
                            {item.signalTitle}
                          </button>
                        ) : (
                          <span>{item.signalTitle}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
                <button
                  type="button"
                  className="sig-icon-button"
                  onClick={() => setDeltaHidden(true)}
                  aria-label={copy.deltaDismiss}
                  title={copy.deltaDismiss}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </>
    ) : null

  /** Every section starts the same way: its context line, then whatever needs saying. */
  const sectionRail = (facts: ReactNode) => (
    <>
      <SectionRail
        copy={copy}
        nav={nav}
        label={section === "signals" ? copy.pulse.label : copy.nav[section]}
      >
        {facts}
      </SectionRail>
      {notices}
    </>
  )

  return (
    <main className="sig-app" data-view="inbox">
      <SignalsTopbar
        copy={copy}
        nav={nav}
        zones={zones}
        now={now}
        alertsOn={alertsOn}
        alertsLabel={alertsLabel}
        refreshing={refreshing}
        onConnect={() => setOnboardingOpen(true)}
        onRefresh={() => void refresh()}
        onSettings={() => setSettingsOpen(true)}
        onCompose={() => openComposer(null, null)}
      />

      <SignalsLaunches
        key={`launches:${viewerRoleKey}`}
        ref={launchesRef}
        active={section === "launches"}
        split={split}
        slug={launchSlug}
        onSlug={setLaunchSlug}
        {...filtersFor("launches")}
        copy={copy}
        locale={locale}
        viewer={viewer}
        members={members}
        call={call}
        notify={toaster}
        onCompose={signalFromLaunch}
        onOpenSignal={(id) => void revealSignal(id)}
        rail={sectionRail}
      />
      {sections.includes("meetings") ? (
        // The key is what forgets: other access is another section, with no list, note or draft.
        <SignalsMeetings
          key={`meetings:${viewerRoleKey}`}
          ref={meetingsRef}
          active={section === "meetings"}
          split={split}
          slug={meetingSlug}
          onSlug={setMeetingSlug}
          {...filtersFor("meetings")}
          copy={copy}
          locale={locale}
          viewer={viewer}
          members={members}
          now={now}
          call={call}
          onCopy={(text, done) => void copyMarkdown(text, done)}
          onCompose={signalFromMeeting}
          onOpenSignal={(id) => void revealSignal(id)}
          rail={sectionRail}
        />
      ) : null}
      <SignalsInventory
        key={`inventory:${viewerRoleKey}`}
        ref={inventoryRef}
        active={section === "inventory"}
        split={split}
        slug={assetSlug}
        onSlug={setAssetSlug}
        {...filtersFor("inventory")}
        copy={copy}
        locale={locale}
        viewer={viewer}
        members={members}
        now={now}
        call={call}
        notify={toaster}
        onRequest={requestAccess}
        rail={sectionRail}
      />
      {sections.includes("treasury") ? (
        <SignalsTreasury
          key={`treasury:${viewerRoleKey}`}
          ref={treasuryRef}
          active={section === "treasury"}
          {...filtersFor("treasury")}
          copy={copy}
          viewer={viewer}
          members={members}
          call={call}
          notify={toaster}
          onOpenSignal={(id) => void revealSignal(id)}
          rail={sectionRail}
        />
      ) : null}

      {section === "signals" ? (
        <>
          {sectionRail(
            <QueueFacts
              copy={copy}
              zones={zones}
              now={now}
              overdue={queue.overdue}
              dueToday={queue.dueToday}
              peers={peers}
              onJump={() => {
                if (queue.firstId) void revealSignal(queue.firstId)
              }}
              onAsk={(handle) => openComposer(handle, "ask")}
            />,
          )}

          <div className="sig-workspace" data-layout={showList ? "split" : "single"}>
            <section className="sig-stream">
              <div className="sig-toolbar" data-searching={(searchable && searchOpen) || undefined}>
                <h2 className="sig-list-title">
                  {copy.tabLabels[tab]}
                  <span className="sig-num">{counts[tab]}</span>
                </h2>
                <div className="sig-tabs" role="tablist" aria-label={copy.common.tabsLabel}>
                  {signalTabs.map((key, index) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      id={`sig-tab-${key}`}
                      aria-selected={tab === key}
                      aria-controls="sig-panel"
                      aria-keyshortcuts={String(index + 1)}
                      tabIndex={tab === key ? 0 : -1}
                      title={copy.tabHints[key]}
                      className="sig-tab"
                      onClick={() => changeTab(key)}
                      onKeyDown={(event) => {
                        const step =
                          event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
                        if (!step) return
                        event.preventDefault()
                        const next =
                          signalTabs[(index + step + signalTabs.length) % signalTabs.length]
                        changeTab(next)
                        document.getElementById(`sig-tab-${next}`)?.focus()
                      }}
                    >
                      {copy.tabLabels[key]}
                      <span
                        className="sig-tab-count sig-num"
                        data-hot={(key === "teToca" && counts[key] > 0) || undefined}
                        data-update={(key === "updates" && unreadUpdates.length > 0) || undefined}
                      >
                        {key === "updates" && unreadUpdates.length > 0
                          ? unreadUpdates.length
                          : counts[key]}
                      </span>
                    </button>
                  ))}
                </div>
                {searchable ? (
                  <>
                    <div className="sig-search" role="search">
                      <Search size={16} aria-hidden="true" />
                      <input
                        ref={searchField}
                        type="search"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key !== "Escape") return
                          event.preventDefault()
                          closeSearch()
                        }}
                        placeholder={copy.search.placeholder}
                        aria-label={copy.search.label}
                        aria-keyshortcuts="/"
                      />
                      {query ? (
                        <button
                          type="button"
                          onClick={() => {
                            setQuery("")
                            searchField.current?.focus()
                          }}
                          aria-label={copy.search.clear}
                          title={copy.search.clear}
                        >
                          <X size={15} aria-hidden="true" />
                        </button>
                      ) : (
                        <kbd aria-hidden="true">/</kbd>
                      )}
                    </div>
                    <button
                      type="button"
                      className="sig-icon-button sig-search-toggle"
                      onClick={searchOpen ? closeSearch : focusSearch}
                      aria-label={searchOpen ? copy.search.close : copy.search.label}
                      aria-expanded={searchOpen}
                    >
                      {searchOpen ? (
                        <X size={19} aria-hidden="true" />
                      ) : (
                        <Search size={19} aria-hidden="true" />
                      )}
                    </button>
                  </>
                ) : null}
              </div>

              <div
                className="sig-feed"
                id="sig-panel"
                tabIndex={-1}
                // The desktop tabs are not rendered on a phone, so they cannot name the list there.
                {...(phone
                  ? { role: "region", "aria-label": copy.tabLabels[tab] }
                  : { role: "tabpanel", "aria-labelledby": `sig-tab-${tab}` })}
              >
                {tab === "teToca" && !needle && unreadUpdates.length > 0 ? (
                  <section
                    className="sig-updates-strip"
                    aria-label={copy.updatesStrip.heading(unreadUpdates.length)}
                  >
                    <header className="sig-updates-head">
                      <span className="sig-updates-label">
                        <Megaphone size={15} aria-hidden="true" />
                        <span>{copy.updatesStrip.heading(unreadUpdates.length)}</span>
                      </span>
                      <button
                        type="button"
                        className="sig-updates-all"
                        onClick={() => {
                          changeTab("updates")
                          window.requestAnimationFrame(() => {
                            const target = phone
                              ? document.getElementById("sig-panel")
                              : document.getElementById("sig-tab-updates")
                            target?.focus({ preventScroll: true })
                          })
                        }}
                      >
                        {copy.updatesStrip.viewAll}
                      </button>
                    </header>
                    <ul className="sig-updates-list">
                      {unreadUpdates.slice(0, 3).map((signal, index, visibleStrip) => {
                        const when = signalDeadline(signal, locale, copy, now)
                        const nextId =
                          visibleStrip[index + 1]?.id ?? visibleStrip[index - 1]?.id ?? null
                        return (
                          <li
                            key={signal.id}
                            className="sig-updates-item"
                            data-update-strip={signal.id}
                          >
                            <button
                              type="button"
                              className="sig-updates-open"
                              onClick={() => void revealSignal(signal.id)}
                            >
                              <span className="sig-updates-dot" aria-hidden="true" />
                              <span className="sig-updates-copy">
                                <strong>{signal.title}</strong>
                                <span>
                                  {signal.authorName} · {when.label}
                                  {signal.body ? ` · ${signal.body}` : ""}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              className="sig-icon-button sig-updates-read"
                              aria-label={`${copy.updatesStrip.markRead}: ${signal.title}`}
                              title={copy.updatesStrip.markRead}
                              onClick={() => {
                                void markSeen(signal.id)
                                window.requestAnimationFrame(() => {
                                  const nextEl = nextId
                                    ? document.querySelector<HTMLElement>(
                                        `[data-update-strip="${nextId}"] .sig-updates-open`,
                                      )
                                    : phone
                                      ? document.getElementById("sig-panel")
                                      : document.getElementById("sig-tab-teToca")
                                  nextEl?.focus({ preventScroll: true })
                                })
                              }}
                            >
                              <Check size={16} aria-hidden="true" />
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ) : null}
                {items.map((signal) => (
                  <SignalCard
                    key={signal.id}
                    signal={signal}
                    members={members}
                    copy={copy}
                    locale={locale}
                    viewerHandle={viewer.handle}
                    now={now}
                    pending={pendingId === signal.id}
                    selected={split && activeId === signal.id}
                    onOpen={openSignal}
                    onRespond={respond}
                  />
                ))}
                {items.length === 0 ? (
                  needle ? (
                    <p className="sig-no-results" role="status">
                      {copy.search.none(query.trim())}
                    </p>
                  ) : (
                    <SignalsEmpty
                      copy={copy}
                      tab={tab}
                      peers={peers}
                      now={now}
                      onIntent={(intent) => openComposer(null, intent)}
                      onAsk={(handle) => openComposer(handle, "ask")}
                    />
                  )
                ) : null}
                {items.length > 1 ? (
                  <p className="sig-keys" aria-hidden="true">
                    <span>
                      <kbd>J</kbd>
                      <kbd>K</kbd> {copy.keys.move}
                    </span>
                    <span>
                      <kbd>/</kbd> {copy.keys.search}
                    </span>
                    <span>
                      <kbd>N</kbd> {copy.keys.create}
                    </span>
                  </p>
                ) : null}
              </div>
            </section>

            {split && showList ? (
              <aside
                ref={inspector}
                className="sig-inspector"
                aria-label={copy.detail.title}
                tabIndex={-1}
                // Touching the detail is reading it, even when the row was picked for the viewer.
                onPointerDown={() => {
                  if (activeId) void markSeen(activeId)
                }}
              >
                {activeSignal ? (
                  renderDetail(activeSignal)
                ) : (
                  <div className="sig-pick">
                    <p>{copy.detail.pickTitle}</p>
                    <span>{copy.detail.pickBody}</span>
                  </div>
                )}
              </aside>
            ) : null}
          </div>
        </>
      ) : null}

      {section === "signals" ? (
        <SignalsTabBar
          copy={copy}
          tab={tab}
          counts={counts}
          badgeCounts={badgeCounts}
          hideFab={sheetOpen || composerOpen || settingsOpen || onboardingOpen}
          onTab={changeTab}
          onCompose={() => openComposer(null, null)}
        />
      ) : (
        <SectionTabBar
          copy={copy}
          nav={nav}
          onSearch={() =>
            (section === "meetings"
              ? meetingsRef
              : section === "treasury"
                ? treasuryRef
                : inventoryRef
            ).current?.focusSearch()
          }
          onCompose={() => openComposer(null, null)}
        />
      )}

      <SignalSheet
        open={section === "signals" && sheetOpen && !split && Boolean(sheetSignal)}
        onOpenChange={(open) => {
          setSheetOpen(open)
          if (!open) setNote(null)
        }}
        title={copy.detail.title}
        hideHeading
        closeLabel={copy.common.close}
        initialFocus={note ? ".sig-note textarea" : "content"}
        tall
      >
        {sheetSignal ? renderDetail(sheetSignal) : null}
      </SignalSheet>
      <NewSignalDrawer
        open={composerOpen}
        onOpenChange={setComposerOpen}
        copy={copy}
        locale={locale}
        members={members}
        viewer={viewer}
        now={now}
        defaultTarget={composerTarget}
        initialIntent={composerIntent}
        prefill={composerPrefill}
        create={create}
        uploadAttachment={uploadAttachment}
        copyLink={copyLink}
      />
      <AgentOnboardingSheet
        open={onboardingOpen}
        onOpenChange={setOnboardingOpen}
        copy={copy}
        viewer={viewer}
        prompt={prompt}
        onCopyPrompt={copyPrompt}
        onCopyCommand={copyCommand}
        pushConfig={pushConfig}
        localPushSubscribed={localPushSubscribed}
        pushBusy={pushBusy}
        onEnablePush={() => void activatePush()}
        onOpenSettings={() => {
          setOnboardingOpen(false)
          setSettingsOpen(true)
        }}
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
        notify={(message) => toaster.success(message)}
      />
      <ToastRegion
        toaster={toaster}
        // A phone sheet keeps its answers at the bottom, so the message moves out of their way.
        side={
          phone && (sheetOpen || composerOpen || settingsOpen || onboardingOpen || hubSheetOpen)
            ? "top"
            : "bottom"
        }
        align="center"
        maxVisible={1}
        className="sig-toasts"
        aria-label={copy.toasts.region}
      >
        {(item) => (
          <Toast className="sig-toast">
            {item.type === "success" ? (
              <Check size={17} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <TriangleAlert size={17} aria-hidden="true" />
            )}
            <ToastTitle />
          </Toast>
        )}
      </ToastRegion>
    </main>
  )
}

/** Loading, signed out, restricted and unavailable all answer without any team data. */
function SignalsStatus({
  locale,
  view,
  copy,
  route,
  onRetry,
}: {
  locale: Locale
  view: ViewState
  copy: SignalsCopy
  route: SignalsRoute
  onRetry: () => void
}) {
  if (view === "loading" || view === "ready")
    return <SignalsLoading brand={copy.brand} label={copy.loading} />

  const words = {
    "signed-out": [copy.signedOutTitle, copy.signedOutBody],
    restricted: [copy.restrictedTitle, copy.restrictedBody],
    unavailable: [copy.unavailableTitle, copy.unavailableBody],
    failed: [copy.failedTitle, copy.failedBody],
  } as const
  const [title, body] = words[view]
  // A session can end with something open; signing back in returns to it.
  const target = signalsHref(locale, route)

  return (
    <SignalsScreen title={title} body={body} live>
      {view === "signed-out" ? (
        <Link
          className="sig-cta sig-cta-lg"
          href={`/${locale}/sign-in?redirect_url=${encodeURIComponent(target)}`}
        >
          {copy.signIn}
        </Link>
      ) : null}
      {view === "failed" || view === "unavailable" ? (
        <button type="button" className="sig-cta sig-cta-lg" onClick={onRetry}>
          {copy.retry}
        </button>
      ) : null}
      <Link className="sig-screen-home" href={`/${locale}`}>
        <span aria-hidden="true">←</span> {copy.account.home}
      </Link>
    </SignalsScreen>
  )
}

function isPushPromptSnoozed() {
  try {
    return Number(window.localStorage.getItem(PUSH_PROMPT_KEY) ?? 0) > Date.now()
  } catch {
    return false
  }
}

function isOnboardingDone() {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) !== null
  } catch {
    return false
  }
}

function findTab(buckets: Record<SignalTab, SignalSummary[]>, id: string) {
  return signalTabs.find((key) => buckets[key].some((signal) => signal.id === id))
}

function withDetailSeen(detail: SignalDetailResponse, handle: string): SignalDetailResponse {
  if (detail.signal.viewerState.seen) return detail
  return {
    ...detail,
    signal: {
      ...detail.signal,
      counts: detail.signal.viewerState.isInAudience
        ? { ...detail.signal.counts, seen: detail.signal.counts.seen + 1 }
        : detail.signal.counts,
      viewerState: { ...detail.signal.viewerState, seen: true },
    },
    participants: handle
      ? detail.participants.map((person) =>
          person.handle === handle ? { ...person, seen: true } : person,
        )
      : detail.participants,
  }
}

function applyConfirmedSeen(
  inbox: SignalInboxResponse,
  confirmed: ReadonlySet<string>,
): SignalInboxResponse {
  if (confirmed.size === 0) return inbox
  let next = inbox
  for (const id of confirmed) next = withSeen(next, id)
  return next
}

function withSeen(inbox: SignalInboxResponse, id: string): SignalInboxResponse {
  const mark = (list: SignalSummary[]) =>
    list.map((signal) =>
      signal.id === id && !signal.viewerState.seen
        ? {
            ...signal,
            counts: signal.viewerState.isInAudience
              ? { ...signal.counts, seen: signal.counts.seen + 1 }
              : signal.counts,
            viewerState: { ...signal.viewerState, seen: true },
          }
        : signal,
    )
  return {
    ...inbox,
    teToca: mark(inbox.teToca),
    updates: mark(inbox.updates ?? []),
    abiertos: mark(inbox.abiertos),
    esperando: mark(inbox.esperando),
    cerradas: mark(inbox.cerradas),
  }
}

function matches(signal: SignalSummary, needle: string) {
  return [
    signal.title,
    signal.body ?? "",
    signal.authorHandle,
    signal.authorName,
    signal.toTarget,
    signal.ownerHandle ?? "",
    signal.ownerName ?? "",
    signal.scope,
  ]
    .join(" ")
    .toLowerCase()
    .includes(needle)
}
