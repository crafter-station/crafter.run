"use client"

import {
  type FormEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  LAUNCH_DEFAULT_TEASER_DAYS,
  type CreateSignalLaunchRequest,
  type LaunchSettings,
  type LaunchSyncResponse,
  type SignalLaunchDetailResponse,
  type SignalLaunchListResponse,
  type SignalLaunchMutationResponse,
  type SignalLaunchSettingsMutationResponse,
  type SignalLaunchSettingsResponse,
  type SignalLaunchSummary,
  type SignalMember,
  type SignalViewer,
  type UpdateSignalLaunchRequest,
} from "@crafter/contracts"
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Pause,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react"

import { LaunchForm } from "@/components/signals/launch-form"
import {
  SectionMessage,
  type SectionSearchHandle,
  SectionSkeleton,
  SectionToolbar,
} from "@/components/signals/section-parts"
import { SignalSheet } from "@/components/signals/signal-sheet"
import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"
import {
  SignalsMailPanel,
  SignalsMailSheet,
  useSignalsMail,
} from "@/components/signals/signals-mail"
import { revealRow } from "@/components/signals/signals-meetings"
import {
  type SectionHandle,
  type SignalsCall,
  useSectionResource,
} from "@/components/signals/use-section-resource"
import type { SignalsCopy } from "@/lib/signals-copy"
import {
  effectiveLaunchTeaserDays,
  formatInZone,
  launchTimelinePhases,
  parseTeaserDaysInput,
  safeHttpsUrl,
  safeRasterImageUrl,
} from "@/lib/signals-launches"
import type { SectionFilters } from "@/lib/signals-route"

const statusFilters: readonly SectionFilters["status"][] = [
  "all",
  "published",
  "draft",
  "paused",
  "dropped",
]

export function SignalsLaunches({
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
  call,
  notify,
  onCompose,
  onOpenSignal,
  rail,
}: {
  ref: Ref<SectionHandle>
  active: boolean
  split: boolean
  slug: string | null
  onSlug: (slug: string | null) => void
  filters: SectionFilters
  onFilters: (change: Partial<SectionFilters>) => void
  copy: SignalsCopy
  locale: string
  viewer: SignalViewer
  members: SignalMember[]
  call: SignalsCall
  notify: { success: (message: string) => void; error: (message: string) => void }
  onCompose: (launch: SignalLaunchSummary) => void
  onOpenSignal: (id: string) => void
  rail: (facts: ReactNode) => ReactNode
}) {
  const t = copy.hub.launches
  const { q: query, scope } = filters
  const list = useSectionResource<SignalLaunchListResponse>({
    path: `/v1/signals/launches?scope=${scope}`,
    active,
    call,
  })
  const [lastSlug, setLastSlug] = useState(slug)
  const [details, setDetails] = useState<Record<string, SignalLaunchDetailResponse>>({})
  const [missingSlugs, setMissingSlugs] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState<{ open: boolean; launch: SignalLaunchSummary | null }>({
    open: false,
    launch: null,
  })
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const search = useRef<SectionSearchHandle>(null)
  const inspector = useRef<HTMLElement>(null)
  const detailSeqRef = useRef<Record<string, number>>({})
  const prevScopeRef = useRef(scope)

  const { reload: reloadList } = list

  // Reload whenever the user switches between upcoming and all launches.
  useEffect(() => {
    if (!active) return
    if (prevScopeRef.current !== scope) {
      prevScopeRef.current = scope
      void reloadList()
    }
  }, [active, reloadList, scope])

  const launches = list.data?.launches
  const launchSettings = list.data?.settings ?? null
  const defaultTeaserDays = launchSettings?.defaultTeaserDays ?? LAUNCH_DEFAULT_TEASER_DAYS
  const canEdit = Boolean(list.data?.canEdit) && viewer.role === "core"
  const visibleFilters = canEdit ? statusFilters : (["all", "published"] as const)
  // A shared link can name a filter this viewer has no button for.
  const statusFilter = visibleFilters.find((value) => value === filters.status) ?? "all"
  const formOpen = form.open && canEdit
  const settingsOpen = settingsSheetOpen && canEdit
  const mail = useSignalsMail({ active, enabled: viewer.role === "core", call })
  const { refresh: refreshMail, close: closeMail } = mail
  const mailOpen = mail.open !== null

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (launches ?? []).filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false
      if (!q) return true
      return [
        item.name,
        item.slug,
        item.copy.taglineEs,
        item.copy.taglineEn,
        item.owner?.handle,
        item.owner?.displayName,
      ].some((field) => field?.toLowerCase().includes(q))
    })
  }, [launches, query, statusFilter])

  const openSlug = slug ?? (split ? (items[0]?.slug ?? null) : null)
  const listMatch =
    items.find((item) => item.slug === openSlug) ??
    launches?.find((item) => item.slug === openSlug) ??
    null
  // Deep links to archived or dropped launches resolve through the authorized detail response.
  const current = listMatch ?? (openSlug ? (details[openSlug]?.launch ?? null) : null)
  const missing = Boolean(openSlug && missingSlugs[openSlug] && !current)

  if (openSlug && openSlug !== lastSlug) setLastSlug(openSlug)
  const sheetSlug = openSlug ?? lastSlug
  const sheetLaunch =
    launches?.find((item) => item.slug === sheetSlug) ??
    (sheetSlug ? (details[sheetSlug]?.launch ?? null) : null)

  const loadDetail = useCallback(
    async (targetSlug: string): Promise<SignalLaunchSummary | null> => {
      const seq = (detailSeqRef.current[targetSlug] ?? 0) + 1
      detailSeqRef.current[targetSlug] = seq
      try {
        const data = await call<SignalLaunchDetailResponse>(
          `/v1/signals/launches/${encodeURIComponent(targetSlug)}`,
        )
        if (detailSeqRef.current[targetSlug] !== seq) return null
        setDetails((prev) => ({ ...prev, [targetSlug]: data }))
        setMissingSlugs((prev) => {
          if (!prev[targetSlug]) return prev
          const { [targetSlug]: _, ...rest } = prev
          return rest
        })
        return data.launch
      } catch (cause) {
        if (cause instanceof SignalsSessionError) return null
        if (detailSeqRef.current[targetSlug] !== seq) return null
        if (cause instanceof SignalsApiError && (cause.status === 404 || cause.status === 403)) {
          setMissingSlugs((prev) => ({ ...prev, [targetSlug]: true }))
          setDetails((prev) => {
            if (!(targetSlug in prev)) return prev
            const { [targetSlug]: _, ...rest } = prev
            return rest
          })
        }
        return null
      }
    },
    [call],
  )

  useEffect(() => {
    if (!active || !openSlug) return
    void loadDetail(openSlug)
  }, [active, openSlug, loadDetail])

  const choose = useCallback(
    (nextSlug: string, focusDetail = false) => {
      onSlug(nextSlug)
      if (focusDetail && split) window.requestAnimationFrame(() => inspector.current?.focus())
    },
    [onSlug, split],
  )

  useImperativeHandle(
    ref,
    () => ({
      refresh: async () => {
        const [ok] = await Promise.all([
          list.reload(),
          openSlug ? loadDetail(openSlug) : Promise.resolve(null),
          refreshMail(),
        ])
        return ok
      },
      move: (step: 1 | -1) => {
        if (!split || items.length === 0) return false
        const index = items.findIndex((item) => item.slug === openSlug)
        const next = items[Math.min(items.length - 1, Math.max(0, index + step))]
        if (!next) return false
        choose(next.slug)
        revealRow(next.slug)
        return true
      },
      focusSearch: () => search.current?.focus(),
      escape: () => {
        if (mailOpen) closeMail()
        else if (formOpen) setForm({ open: false, launch: null })
        else if (settingsOpen) setSettingsSheetOpen(false)
        else if (query) onFilters({ q: "" })
        else if (!split && slug) onSlug(null)
      },
      busy: () => mailOpen || formOpen || settingsOpen || (!split && Boolean(slug)),
    }),
    [
      choose,
      closeMail,
      formOpen,
      items,
      list,
      loadDetail,
      mailOpen,
      onFilters,
      onSlug,
      openSlug,
      query,
      refreshMail,
      settingsOpen,
      slug,
      split,
    ],
  )

  function patchList(updated: SignalLaunchSummary) {
    list.mutate((data) => {
      const exists = data.launches.some((item) => item.id === updated.id)
      const next = exists
        ? data.launches.map((item) => (item.id === updated.id ? updated : item))
        : [updated, ...data.launches]
      return { ...data, launches: next }
    })
  }

  async function handleCreate(input: CreateSignalLaunchRequest) {
    const res = await call<SignalLaunchMutationResponse>("/v1/signals/launches", {
      method: "POST",
      body: JSON.stringify(input),
    })
    patchList(res.launch)
    onSlug(res.launch.slug)
    notify.success(t.toasts.created)
    void loadDetail(res.launch.slug)
  }

  async function handleUpdate(oldSlug: string, input: UpdateSignalLaunchRequest) {
    const res = await call<SignalLaunchMutationResponse>(
      `/v1/signals/launches/${encodeURIComponent(oldSlug)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    )
    if (oldSlug !== res.launch.slug) {
      setDetails((prev) => {
        if (!(oldSlug in prev)) return prev
        const { [oldSlug]: _, ...rest } = prev
        return rest
      })
    }
    patchList(res.launch)
    onSlug(res.launch.slug)
    notify.success(t.toasts.saved)
    void loadDetail(res.launch.slug)
  }

  async function handleConflict(targetSlug: string): Promise<SignalLaunchSummary | null> {
    const fresh = await loadDetail(targetSlug)
    if (fresh) patchList(fresh)
    return fresh
  }

  async function runAction(
    target: SignalLaunchSummary,
    action: "publish" | "pause" | "drop" | "restore" | "ship",
    body: Record<string, unknown>,
    successToast: string,
  ) {
    setBusyAction(action)
    try {
      const res = await call<SignalLaunchMutationResponse>(
        `/v1/signals/launches/${encodeURIComponent(target.slug)}/${action}`,
        {
          method: "POST",
          body: JSON.stringify({ expectedVersion: target.version, via: "web", ...body }),
        },
      )
      patchList(res.launch)
      notify.success(successToast)
      void loadDetail(res.launch.slug)
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      if (cause instanceof SignalsApiError && cause.status === 409) {
        void handleConflict(target.slug)
      }
      notify.error(cause instanceof SignalsApiError ? cause.message : t.saveFailed)
    } finally {
      setBusyAction(null)
    }
  }

  async function runSync() {
    setSyncing(true)
    try {
      const res = await call<LaunchSyncResponse>("/v1/signals/launches/sync", { method: "POST" })
      if (res.run.status === "failed") {
        notify.error(res.run.error ?? t.toasts.syncFailed)
      } else {
        const created = res.run.counts.lumaCreated ?? 0
        const updated = res.run.counts.lumaUpdated ?? 0
        notify.success(t.toasts.synced(created, updated))
      }
      await list.reload()
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      notify.error(cause instanceof SignalsApiError ? cause.message : t.toasts.syncFailed)
    } finally {
      setSyncing(false)
    }
  }

  async function handleSaveSettings(nextDays: number, expectedVersion: number) {
    const res = await call<SignalLaunchSettingsMutationResponse>("/v1/signals/launches/settings", {
      method: "PATCH",
      body: JSON.stringify({
        expectedVersion,
        defaultTeaserDays: nextDays,
        via: "web",
      }),
    })
    list.mutate((data) => ({ ...data, settings: res.settings }))
    notify.success(t.toasts.settingsSaved)
    await Promise.all([list.reload(), openSlug ? loadDetail(openSlug) : Promise.resolve(null)])
  }

  async function handleSettingsConflict(): Promise<LaunchSettings | null> {
    const res = await call<SignalLaunchSettingsResponse>("/v1/signals/launches/settings")
    list.mutate((data) => ({ ...data, settings: res.settings }))
    void Promise.all([list.reload(), openSlug ? loadDetail(openSlug) : Promise.resolve(null)])
    return res.settings
  }

  const publishedCount = (launches ?? []).filter((item) => item.status === "published").length

  const renderDetail = (target: SignalLaunchSummary | null) =>
    target ? (
      <LaunchDetail
        key={target.id}
        launch={target}
        detail={details[target.slug] ?? null}
        defaultTeaserDays={defaultTeaserDays}
        copy={copy}
        locale={locale}
        canEdit={canEdit}
        busyAction={busyAction}
        onEdit={() => setForm({ open: true, launch: target })}
        onPublish={() => void runAction(target, "publish", {}, t.toasts.published)}
        onPause={() => void runAction(target, "pause", {}, t.toasts.paused)}
        onDrop={(reason) => void runAction(target, "drop", { reason }, t.toasts.dropped)}
        onRestore={() => void runAction(target, "restore", {}, t.toasts.restored)}
        onLinkShip={(shipSlug) => void runAction(target, "ship", { shipSlug }, t.toasts.shipLinked)}
        onCompose={() => onCompose(target)}
        onOpenSignal={onOpenSignal}
      />
    ) : missing ? (
      <SectionMessage title={t.missing} />
    ) : (
      <SectionSkeleton label={copy.loading} />
    )

  return (
    <>
      {active
        ? rail(
            <>
              <span className="sig-fact sig-num" data-tone={publishedCount > 0 ? "ok" : undefined}>
                <Rocket size={15} aria-hidden="true" />
                {t.publishedCount(publishedCount)}
              </span>
              {canEdit ? (
                <button
                  type="button"
                  className="sig-fact sig-fact-button sig-num"
                  onClick={() => setSettingsSheetOpen(true)}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  {t.settingsChip(defaultTeaserDays)}
                </button>
              ) : (
                <span className="sig-fact sig-num">{t.settingsChip(defaultTeaserDays)}</span>
              )}
              <button
                type="button"
                className="sig-fact sig-fact-button"
                aria-pressed={scope === "all"}
                onClick={() => onFilters({ scope: scope === "all" ? "upcoming" : "all" })}
              >
                {t.showAll}
              </button>
              <span className="sig-fact sig-rail-end">{t.promise}</span>
            </>,
          )
        : null}

      {active ? (
        <div
          className="sig-workspace"
          data-section="launches"
          data-layout={split && openSlug ? "split" : "single"}
        >
          <section className="sig-stream" aria-label={copy.nav.launches}>
            <SectionToolbar
              ref={search}
              title={copy.nav.launches}
              count={launches ? items.length : null}
              label={t.search}
              copy={copy}
              query={query}
              onQuery={(q) => onFilters({ q })}
              searchable={Boolean(launches?.length)}
              tabs={
                <div className="sig-tabs sig-kinds" role="group" aria-label={t.filters}>
                  {visibleFilters.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="sig-tab"
                      aria-pressed={statusFilter === value}
                      onClick={() => onFilters({ status: value })}
                    >
                      {value === "all" ? t.all : t.statuses[value]}
                      <span className="sig-tab-count sig-num">
                        {value === "all"
                          ? (launches?.length ?? 0)
                          : (launches?.filter((item) => item.status === value).length ?? 0)}
                      </span>
                    </button>
                  ))}
                </div>
              }
            >
              {canEdit ? (
                <div className="sig-launch-toolbar-actions">
                  <button
                    type="button"
                    className="sig-button"
                    data-tone="quiet"
                    disabled={syncing}
                    onClick={() => void runSync()}
                  >
                    <RefreshCw
                      size={15}
                      aria-hidden="true"
                      className={syncing ? "sig-spin" : undefined}
                    />
                    <span className="sig-wide">{syncing ? t.syncing : t.sync}</span>
                  </button>
                  <button
                    type="button"
                    className="sig-cta sig-asset-new"
                    aria-label={t.create}
                    onClick={() => setForm({ open: true, launch: null })}
                  >
                    <Plus size={17} aria-hidden="true" />
                    <span className="sig-wide">{t.create}</span>
                    <span className="sig-narrow">{t.createShort}</span>
                  </button>
                </div>
              ) : null}
            </SectionToolbar>

            <div className="sig-feed">
              {query ? null : (
                <SignalsMailPanel
                  mail={mail}
                  copy={copy}
                  locale={locale}
                  call={call}
                  notify={notify}
                />
              )}
              {items.map((item) => {
                const selected = split && item.slug === openSlug
                const logo = safeRasterImageUrl(item.media.logoUrl)
                return (
                  <article
                    key={item.id}
                    className="sig-row sig-launch-row"
                    data-row={item.slug}
                    data-selected={selected || undefined}
                    data-stage={item.stage}
                  >
                    <div className="sig-launch-thumb" aria-hidden="true">
                      {logo ? (
                        <img src={logo} alt="" referrerPolicy="no-referrer" />
                      ) : (
                        <span
                          className="sig-launch-monogram"
                          style={
                            item.media.accentColor
                              ? { borderColor: item.media.accentColor }
                              : undefined
                          }
                        >
                          {item.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="sig-asset-copy">
                      <h3 className="sig-row-title">
                        <button
                          type="button"
                          className="sig-row-open"
                          aria-current={selected || undefined}
                          onClick={(event) => choose(item.slug, event.detail === 0)}
                        >
                          {item.name}
                          <span className="sr-only">. {t.stages[item.stage]}</span>
                        </button>
                      </h3>
                      <p className="sig-asset-meta">
                        <span className="sig-num">{item.dates.targetDate ?? t.noDate}</span>
                        <span>{t.stages[item.stage]}</span>
                        {item.owner ? <span>@{item.owner.handle}</span> : null}
                        {item.flags.drift ? (
                          <span className="sig-launch-drift">{t.drift}</span>
                        ) : null}
                      </p>
                    </div>
                    <span className="sig-launch-stage-pill" data-stage={item.stage}>
                      {t.stages[item.stage]}
                    </span>
                  </article>
                )
              })}

              {!launches && !list.failed ? <SectionSkeleton label={copy.loading} /> : null}
              {list.failed && !launches ? (
                <SectionMessage title={t.failed} alert action={copy.retry} onAction={list.retry} />
              ) : null}
              {launches && launches.length === 0 ? <SectionMessage title={t.empty} /> : null}
              {launches && launches.length > 0 && items.length === 0 ? (
                <SectionMessage title={t.none} />
              ) : null}
            </div>
          </section>

          {split && openSlug ? (
            <aside
              ref={inspector}
              tabIndex={-1}
              className="sig-inspector"
              aria-label={current?.name ?? t.label}
            >
              {renderDetail(current)}
            </aside>
          ) : null}
        </div>
      ) : null}

      <SignalSheet
        open={active && !split && slug !== null && !formOpen && !settingsOpen}
        onOpenChange={(open) => {
          if (!open) onSlug(null)
        }}
        title={sheetLaunch?.name ?? t.label}
        hideHeading
        closeLabel={copy.common.close}
      >
        {openSlug ? renderDetail(sheetLaunch) : null}
      </SignalSheet>

      <SignalsMailSheet active={active} mail={mail} copy={copy} call={call} notify={notify} />

      <SignalSheet
        open={active && formOpen}
        onOpenChange={(open) => {
          if (!open) setForm({ open: false, launch: null })
        }}
        title={form.launch ? t.editTitle(form.launch.name) : t.create}
        closeLabel={copy.common.close}
        initialFocus="[data-autofocus]"
      >
        {formOpen ? (
          <LaunchForm
            key={`${form.open}-${form.launch?.id ?? "new"}`}
            launch={form.launch}
            defaultTeaserDays={defaultTeaserDays}
            copy={copy}
            members={members}
            call={call}
            notify={notify}
            onCreate={handleCreate}
            onUpdate={handleUpdate}
            onConflict={handleConflict}
            onDone={() => setForm({ open: false, launch: null })}
          />
        ) : null}
      </SignalSheet>

      <SignalSheet
        open={active && settingsOpen}
        onOpenChange={(open) => {
          if (!open) setSettingsSheetOpen(false)
        }}
        title={t.settingsTitle}
        description={t.settingsDescription}
        closeLabel={copy.common.close}
        initialFocus="[data-autofocus]"
      >
        {settingsOpen ? (
          <LaunchSettingsForm
            settings={launchSettings}
            copy={copy}
            onSave={handleSaveSettings}
            onConflict={handleSettingsConflict}
            onDone={() => setSettingsSheetOpen(false)}
          />
        ) : null}
      </SignalSheet>
    </>
  )
}

function LaunchDetail({
  launch,
  detail,
  defaultTeaserDays,
  copy,
  locale,
  canEdit,
  busyAction,
  onEdit,
  onPublish,
  onPause,
  onDrop,
  onRestore,
  onLinkShip,
  onCompose,
  onOpenSignal,
}: {
  launch: SignalLaunchSummary
  detail: SignalLaunchDetailResponse | null
  defaultTeaserDays: number
  copy: SignalsCopy
  locale: string
  canEdit: boolean
  busyAction: string | null
  onEdit: () => void
  onPublish: () => void
  onPause: () => void
  onDrop: (reason: string) => void
  onRestore: () => void
  onLinkShip: (shipSlug: string | null) => void
  onCompose: () => void
  onOpenSignal: (id: string) => void
}) {
  const t = copy.hub.launches
  const [dropOpen, setDropOpen] = useState(false)
  const [dropReason, setDropReason] = useState("")
  const [shipSlugInput, setShipSlugInput] = useState(launch.links.ship?.slug ?? "")

  const logo = safeRasterImageUrl(launch.media.logoUrl)
  const cover = safeRasterImageUrl(launch.media.coverUrl)
  const missingLabels = launch.missingForPublish.map((key) => t.gateField[key] ?? key)
  const currentPhaseIndex = launch.phase ? launchTimelinePhases.indexOf(launch.phase) : -1

  const externalLinks = [
    { label: t.websiteUrl, url: safeHttpsUrl(launch.links.websiteUrl) },
    { label: t.productHuntUrl, url: safeHttpsUrl(launch.links.productHuntUrl) },
    { label: t.teaserUrl, url: safeHttpsUrl(launch.links.teaserUrl) },
    { label: t.eventUrl, url: safeHttpsUrl(launch.links.eventUrl) },
    { label: t.repoUrl, url: safeHttpsUrl(launch.links.repoUrl) },
  ].filter((entry): entry is { label: string; url: string } => entry.url !== null)

  return (
    <div className="sig-detail sig-launch-detail">
      <div className="sig-detail-scroll" tabIndex={-1}>
        <div className="sig-detail-in">
          {cover ? (
            <div className="sig-launch-cover">
              <img src={cover} alt={launch.name} referrerPolicy="no-referrer" />
            </div>
          ) : null}

          <header className="sig-launch-head">
            {logo ? (
              <img className="sig-launch-logo" src={logo} alt="" referrerPolicy="no-referrer" />
            ) : null}
            <div>
              <div className="sig-launch-badges">
                <span className="sig-launch-stage-pill" data-stage={launch.stage}>
                  {t.stages[launch.stage]}
                </span>
                <span className="sig-mono">/{launch.slug}</span>
                {launch.media.accentColor ? (
                  <span className="sig-launch-accent">
                    <span
                      className="sig-launch-swatch"
                      style={{ backgroundColor: launch.media.accentColor }}
                      aria-hidden="true"
                    />
                    {launch.media.accentColor}
                  </span>
                ) : null}
              </div>
              <h2 className="sig-detail-title">{launch.name}</h2>
            </div>
          </header>

          <section className="sig-launch-section" aria-label={t.timeline}>
            <h3>{t.timeline}</h3>
            <ol className="sig-launch-timeline">
              {launchTimelinePhases.map((phase, idx) => {
                const state =
                  currentPhaseIndex === -1
                    ? "idle"
                    : idx < currentPhaseIndex
                      ? "done"
                      : idx === currentPhaseIndex
                        ? "active"
                        : "upcoming"
                return (
                  <li key={phase} data-state={state}>
                    <span>{t.phases[phase]}</span>
                  </li>
                )
              })}
            </ol>
          </section>

          {launch.status !== "published" && launch.status !== "dropped" ? (
            <section
              className="sig-launch-gate"
              data-ready={missingLabels.length === 0 || undefined}
            >
              {missingLabels.length === 0 ? (
                <p>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  {t.gateReady}
                </p>
              ) : (
                <p>
                  <AlertTriangle size={16} aria-hidden="true" />
                  {t.gateMissing(missingLabels.join(", "))}
                </p>
              )}
            </section>
          ) : null}

          <dl className="sig-facts">
            <div>
              <dt>{t.pacificTime}</dt>
              <dd className="sig-num">
                {formatInZone(launch.dates.launchAt, locale, "America/Los_Angeles") ?? t.noDate}
              </dd>
            </div>
            <div>
              <dt>{t.limaTime}</dt>
              <dd className="sig-num">
                {formatInZone(launch.dates.launchAt, locale, "America/Lima") ?? t.noDate}
              </dd>
            </div>
            {launch.dates.teaserAt ? (
              <div>
                <dt>{t.teaserFrom}</dt>
                <dd className="sig-num">
                  {formatInZone(launch.dates.teaserAt, locale, "America/Lima")} ·{" "}
                  {t.teaserDaysBadge(
                    effectiveLaunchTeaserDays(launch.dates, defaultTeaserDays),
                    launch.dates.teaserDays !== null,
                  )}
                </dd>
              </div>
            ) : null}
            {launch.dates.eventAt ? (
              <div>
                <dt>{t.meetTime}</dt>
                <dd className="sig-num">
                  {formatInZone(launch.dates.eventAt, locale, "America/Lima")}
                  {launch.flags.drift ? ` · ${t.drift}` : ""}
                </dd>
              </div>
            ) : null}
            <div>
              <dt>{t.owner}</dt>
              <dd>
                {launch.owner ? `${launch.owner.displayName} (@${launch.owner.handle})` : t.noOwner}
              </dd>
            </div>
            {launch.copy.taglineEs ? (
              <div>
                <dt>{t.copyEs}</dt>
                <dd>{launch.copy.taglineEs}</dd>
              </div>
            ) : null}
            {launch.copy.taglineEn ? (
              <div>
                <dt>{t.copyEn}</dt>
                <dd>{launch.copy.taglineEn}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t.ship}</dt>
              <dd>
                {launch.links.ship ? (
                  <a
                    href={`/${locale}/ships/${encodeURIComponent(launch.links.ship.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sig-inline-link"
                  >
                    /ships/{launch.links.ship.slug} ({launch.links.ship.status})
                  </a>
                ) : (
                  t.noShip
                )}
              </dd>
            </div>
            {launch.notes ? (
              <div>
                <dt>{t.notes}</dt>
                <dd>{launch.notes}</dd>
              </div>
            ) : null}
          </dl>

          {externalLinks.length > 0 ? (
            <section className="sig-launch-section">
              <h3>{t.links}</h3>
              <div className="sig-launch-links">
                {externalLinks.map((entry) => (
                  <a
                    key={entry.label}
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sig-link"
                  >
                    <span>{entry.label}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          {canEdit ? (
            <section className="sig-launch-section">
              <h3>{t.ship}</h3>
              <div className="sig-launch-ship-row">
                <input
                  className="sig-input sig-mono"
                  type="text"
                  value={shipSlugInput}
                  placeholder={t.linkShipPlaceholder}
                  onChange={(event) => setShipSlugInput(event.target.value)}
                />
                <button
                  type="button"
                  className="sig-button"
                  data-tone="quiet"
                  disabled={busyAction !== null || !shipSlugInput.trim()}
                  onClick={() => onLinkShip(shipSlugInput.trim().toLowerCase())}
                >
                  {t.linkShip}
                </button>
                {launch.links.ship ? (
                  <button
                    type="button"
                    className="sig-button"
                    data-tone="quiet"
                    disabled={busyAction !== null}
                    onClick={() => {
                      setShipSlugInput("")
                      onLinkShip(null)
                    }}
                  >
                    {t.unlinkShip}
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {detail && detail.relatedSignals.length > 0 ? (
            <section className="sig-related">
              <h3>{t.related}</h3>
              <ul>
                {detail.relatedSignals.map((sig) => (
                  <li key={sig.id}>
                    <button type="button" onClick={() => onOpenSignal(sig.id)}>
                      <span>{sig.title}</span>
                      <span className="sig-mono">{sig.effectiveStatus}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {canEdit && detail && detail.events.length > 0 ? (
            <section className="sig-launch-section">
              <h3>{t.history}</h3>
              <ul className="sig-launch-events">
                {detail.events.slice(0, 8).map((ev) => (
                  <li key={ev.id}>
                    <span className="sig-mono">{ev.kind}</span>
                    <span>@{ev.actorHandle}</span>
                    <span className="sig-num">
                      {formatInZone(ev.createdAt, locale, "America/Lima")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {dropOpen ? (
            <div className="sig-launch-drop-box">
              <input
                className="sig-input"
                type="text"
                value={dropReason}
                placeholder={t.dropPlaceholder}
                onChange={(event) => setDropReason(event.target.value)}
              />
              <div className="sig-launch-actions">
                <button
                  type="button"
                  className="sig-button"
                  data-tone="quiet"
                  onClick={() => {
                    setDropOpen(false)
                    setDropReason("")
                  }}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  className="sig-button"
                  data-tone="danger"
                  disabled={dropReason.trim().length < 3 || busyAction !== null}
                  onClick={() => {
                    onDrop(dropReason.trim())
                    setDropOpen(false)
                    setDropReason("")
                  }}
                >
                  {t.dropConfirm}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <footer className="sig-detail-foot sig-launch-actions">
        {canEdit && (launch.status === "draft" || launch.status === "paused") ? (
          <button
            type="button"
            className="sig-button"
            data-tone="primary"
            disabled={missingLabels.length > 0 || busyAction !== null}
            onClick={onPublish}
          >
            <Rocket size={15} aria-hidden="true" />
            {busyAction === "publish" ? t.publishing : t.publish}
          </button>
        ) : null}
        {canEdit && launch.status === "published" ? (
          <button
            type="button"
            className="sig-button"
            data-tone="quiet"
            disabled={busyAction !== null}
            onClick={onPause}
          >
            <Pause size={15} aria-hidden="true" />
            {busyAction === "pause" ? t.pausing : t.pause}
          </button>
        ) : null}
        {canEdit ? (
          <button type="button" className="sig-button" data-tone="quiet" onClick={onEdit}>
            <Pencil size={15} aria-hidden="true" />
            {t.edit}
          </button>
        ) : null}
        <button type="button" className="sig-button" data-tone="quiet" onClick={onCompose}>
          <Plus size={15} aria-hidden="true" />
          {t.signal}
        </button>
        {canEdit && launch.status !== "dropped" ? (
          <button
            type="button"
            className="sig-button"
            data-tone="quiet"
            disabled={busyAction !== null}
            onClick={() => setDropOpen((open) => !open)}
          >
            <Trash2 size={15} aria-hidden="true" />
            {t.drop}
          </button>
        ) : null}
        {canEdit && launch.status === "dropped" ? (
          <button
            type="button"
            className="sig-button"
            data-tone="quiet"
            disabled={busyAction !== null}
            onClick={onRestore}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {t.restore}
          </button>
        ) : null}
      </footer>
    </div>
  )
}

function LaunchSettingsForm({
  settings,
  copy,
  onSave,
  onConflict,
  onDone,
}: {
  settings: LaunchSettings | null
  copy: SignalsCopy
  onSave: (defaultTeaserDays: number, expectedVersion: number) => Promise<void>
  onConflict: () => Promise<LaunchSettings | null>
  onDone: () => void
}) {
  const t = copy.hub.launches
  const id = useId()
  const [value, setValue] = useState(
    String(settings?.defaultTeaserDays ?? LAUNCH_DEFAULT_TEASER_DAYS),
  )
  const [baseVersion, setBaseVersion] = useState(settings?.version ?? 1)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseTeaserDaysInput(value)
    if (parsed === null) {
      setValidationError(t.errors.teaserDays)
      document.getElementById(`${id}-teaser-days`)?.focus()
      return
    }
    setPending(true)
    setValidationError(null)
    setFailure(null)
    try {
      await onSave(parsed, baseVersion)
      onDone()
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      if (cause instanceof SignalsApiError && cause.status === 409) {
        const fresh = await onConflict().catch(() => null)
        if (fresh) {
          setBaseVersion(fresh.version)
          setValue(String(fresh.defaultTeaserDays))
        }
        setFailure(t.settingsConflict)
      } else {
        setFailure(cause instanceof SignalsApiError ? cause.message : t.saveFailed)
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="sig-sheet-form" onSubmit={submit} noValidate>
      <div className="sig-sheet-body">
        <div className="sig-field">
          <label htmlFor={`${id}-teaser-days`}>{t.settingsLabel}</label>
          <input
            id={`${id}-teaser-days`}
            className="sig-input sig-num"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            data-autofocus=""
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setValidationError(null)
              setFailure(null)
            }}
          />
          {validationError ? (
            <p className="sig-error" role="alert">
              {validationError}
            </p>
          ) : null}
        </div>
      </div>
      <footer className="sig-sheet-foot">
        {failure ? (
          <p className="sig-error" role="alert">
            {failure}
          </p>
        ) : null}
        <button type="submit" className="sig-cta sig-cta-lg" disabled={pending}>
          {pending ? t.saving : t.save}
        </button>
        <button
          type="button"
          className="sig-button"
          data-tone="quiet"
          onClick={onDone}
          disabled={pending}
        >
          {t.cancel}
        </button>
      </footer>
    </form>
  )
}
