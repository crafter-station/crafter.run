"use client"

import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import type {
  SignalAsset,
  SignalAssetResponse,
  SignalInventoryListResponse,
  SignalMember,
  SignalViewer,
  UpsertSignalAssetRequest,
} from "@crafter/contracts"
import { ArrowUpRight, BadgeCheck, CircleDashed, KeyRound, Pencil, Plus } from "lucide-react"

import { AssetForm } from "@/components/signals/asset-form"
import {
  SectionMessage,
  type SectionSearchHandle,
  SectionSkeleton,
  SectionToolbar,
} from "@/components/signals/section-parts"
import { SignalSheet } from "@/components/signals/signal-sheet"
import { hostLabel } from "@/components/signals/signal-state"
import { SignalsSessionError } from "@/components/signals/signals-api"
import { revealRow } from "@/components/signals/signals-meetings"
import {
  type SectionHandle,
  type SignalsCall,
  useSectionResource,
} from "@/components/signals/use-section-resource"
import { assetKinds, safeHttpUrl } from "@/lib/signals-inventory"
import type { SectionFilters } from "@/lib/signals-route"
import type { SignalsCopy } from "@/lib/signals-copy"
import { dayKey, shortDay } from "@/lib/signals-time"

/** What the team owns and who can open it. Core edits; Crew reads what it may see. */
export function SignalsInventory({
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
  notify,
  onRequest,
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
  now: Date
  call: SignalsCall
  notify: { success: (message: string) => void; error: (message: string) => void }
  onRequest: (asset: SignalAsset) => void
  rail: (facts: ReactNode) => ReactNode
}) {
  const t = copy.hub.inventory
  const list = useSectionResource<SignalInventoryListResponse>({
    path: "/v1/signals/inventory",
    active,
    call,
  })
  const { q: query, kind } = filters
  const [lastSlug, setLastSlug] = useState(slug)
  const [verifying, setVerifying] = useState<string | null>(null)
  const [form, setForm] = useState<{ open: boolean; asset: SignalAsset | null }>({
    open: false,
    asset: null,
  })
  const search = useRef<SectionSearchHandle>(null)
  const inspector = useRef<HTMLElement>(null)

  const assets = list.data?.assets
  // The API decides; the role only keeps a stale answer from offering what it would refuse.
  const canEdit = Boolean(list.data?.canEdit) && viewer.role === "core"
  // Losing the right to edit also drops the copy an open form keeps, secret reference included.
  if (!canEdit && (form.open || form.asset)) setForm({ open: false, asset: null })
  const needle = query.trim().toLowerCase()
  const unverified = assets?.filter((asset) => !asset.verifiedAt).length ?? 0
  // Its button leaves with the last unverified asset, and so does the filter.
  const onlyUnverified = filters.unverified && unverified > 0
  const staleFilter = Boolean(assets) && filters.unverified && unverified === 0
  useEffect(() => {
    if (staleFilter) onFilters({ unverified: false })
  }, [onFilters, staleFilter])
  const items = useMemo(
    () =>
      (assets ?? []).filter(
        (asset) =>
          (kind === "all" || asset.kind === kind) &&
          (!onlyUnverified || !asset.verifiedAt) &&
          (!needle || matches(asset, needle)),
      ),
    [assets, kind, needle, onlyUnverified],
  )
  if (slug && slug !== lastSlug) setLastSlug(slug)
  const openSlug = split ? (slug ?? items[0]?.slug ?? null) : (slug ?? lastSlug)
  const current = assets?.find((asset) => asset.slug === openSlug)
  // Filtering never blanks the inspector: what someone chose stays until they choose again.
  const missing = Boolean(assets && openSlug && !current)

  function choose(next: string, fromKeyboard = false) {
    onSlug(next)
    if (split && fromKeyboard)
      window.requestAnimationFrame(() => inspector.current?.focus({ preventScroll: true }))
  }

  function filter(change: Partial<SectionFilters>) {
    onFilters(change)
    if (split) onSlug(null)
  }

  useImperativeHandle(ref, () => ({
    move(step) {
      if (!split || !items.length) return false
      const index = items.findIndex((asset) => asset.slug === openSlug)
      const next = items[Math.min(items.length - 1, Math.max(0, index + step))]
      onSlug(next.slug)
      revealRow(next.slug)
      return true
    },
    focusSearch: () => search.current?.focus(),
    busy: () => form.open || (!split && slug !== null),
    escape: () => search.current?.close(),
    refresh: () => list.reload(),
  }))

  const put = (asset: SignalAsset) =>
    list.mutate((data) => {
      const known = data.assets.some((entry) => entry.slug === asset.slug)
      return {
        ...data,
        assets: known
          ? data.assets.map((entry) => (entry.slug === asset.slug ? asset : entry))
          : [...data.assets, asset].sort((a, b) => a.name.localeCompare(b.name)),
      }
    })

  async function verify(asset: SignalAsset) {
    setVerifying(asset.slug)
    try {
      const data = await call<SignalAssetResponse>(
        `/v1/signals/inventory/${encodeURIComponent(asset.slug)}/verify`,
        { method: "POST" },
      )
      // Keeps the row under the reader even when "unverified" is the filter that showed it.
      onSlug(asset.slug)
      put(data.asset)
      notify.success(t.toasts.verified)
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      notify.error(t.saveFailed)
    } finally {
      setVerifying((busy) => (busy === asset.slug ? null : busy))
    }
  }

  async function save(input: UpsertSignalAssetRequest, editing: string | null) {
    const data = await call<SignalAssetResponse>(
      editing ? `/v1/signals/inventory/${encodeURIComponent(editing)}` : "/v1/signals/inventory",
      { method: editing ? "PATCH" : "POST", body: JSON.stringify(input) },
    )
    put(data.asset)
    onSlug(data.asset.slug)
    notify.success(editing ? t.toasts.saved : t.toasts.created)
  }

  const renderAsset = () =>
    current ? (
      <AssetDetail
        key={current.slug}
        asset={current}
        copy={copy}
        locale={locale}
        viewer={viewer}
        now={now}
        canEdit={canEdit}
        verifying={verifying === current.slug}
        onVerify={() => void verify(current)}
        onEdit={() => setForm({ open: true, asset: current })}
        onRequest={() => onRequest(current)}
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
              {unverified ? (
                <button
                  type="button"
                  className="sig-fact sig-fact-button sig-num"
                  aria-pressed={onlyUnverified}
                  onClick={() => filter({ unverified: !onlyUnverified })}
                >
                  <CircleDashed size={15} aria-hidden="true" />
                  {t.unverified(unverified)}
                </button>
              ) : assets?.length ? (
                <span className="sig-fact" data-tone="ok">
                  <BadgeCheck size={16} aria-hidden="true" />
                  {t.allVerified}
                </span>
              ) : null}
              <span className="sig-fact sig-rail-end">{t.promise}</span>
            </>,
          )
        : null}
      {active ? (
        <div
          className="sig-workspace"
          data-section="inventory"
          data-layout={split && openSlug ? "split" : "single"}
        >
          <section className="sig-stream" aria-label={copy.nav.inventory}>
            <SectionToolbar
              ref={search}
              title={copy.nav.inventory}
              count={assets ? items.length : null}
              label={t.search}
              copy={copy}
              query={query}
              onQuery={(q) => filter({ q })}
              searchable={Boolean(assets?.length)}
              tabs={
                <div className="sig-tabs sig-kinds" role="group" aria-label={t.filters}>
                  {(["all", ...assetKinds] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="sig-tab"
                      aria-pressed={kind === value}
                      onClick={() => filter({ kind: value })}
                    >
                      {value === "all" ? t.all : t.kinds[value]}
                      <span className="sig-tab-count sig-num">
                        {value === "all"
                          ? (assets?.length ?? 0)
                          : (assets?.filter((asset) => asset.kind === value).length ?? 0)}
                      </span>
                    </button>
                  ))}
                </div>
              }
            >
              {canEdit ? (
                <button
                  type="button"
                  className="sig-cta sig-asset-new"
                  aria-label={t.create}
                  onClick={() => setForm({ open: true, asset: null })}
                >
                  <Plus size={17} aria-hidden="true" />
                  <span className="sig-wide">{t.create}</span>
                  <span className="sig-narrow">{t.createShort}</span>
                </button>
              ) : null}
            </SectionToolbar>
            <div className="sig-feed">
              {items.map((asset) => {
                const selected = split && asset.slug === openSlug
                return (
                  <article
                    key={asset.slug}
                    className="sig-row sig-asset-row"
                    data-row={asset.slug}
                    data-selected={selected || undefined}
                    data-status={asset.status}
                  >
                    <span
                      className="sig-status-dot"
                      data-status={asset.status}
                      aria-hidden="true"
                    />
                    <div className="sig-asset-copy">
                      <h3 className="sig-row-title">
                        <button
                          type="button"
                          className="sig-row-open"
                          aria-current={selected || undefined}
                          onClick={(event) => choose(asset.slug, event.detail === 0)}
                        >
                          {asset.name}
                          <span className="sr-only">. {t.statuses[asset.status]}</span>
                        </button>
                      </h3>
                      <p className="sig-asset-meta">
                        <span>{t.kind[asset.kind]}</span>
                        <span>{asset.owner ? `@${asset.owner}` : t.noOwner}</span>
                      </p>
                    </div>
                    <span
                      className="sig-verified"
                      data-ok={asset.verifiedAt ? "" : undefined}
                      title={asset.verifiedAt ? t.verified : t.notVerified}
                    >
                      {asset.verifiedAt ? (
                        <>
                          <BadgeCheck size={16} aria-hidden="true" />
                          <span className="sr-only">{t.verified}</span>
                          <span className="sig-num">
                            {shortDay(new Date(asset.verifiedAt), locale, viewer.timezone)}
                          </span>
                        </>
                      ) : (
                        t.notVerified
                      )}
                    </span>
                  </article>
                )
              })}
              {!assets && !list.failed ? <SectionSkeleton label={copy.loading} /> : null}
              {!assets && list.failed ? (
                <SectionMessage alert title={t.failed} action={copy.retry} onAction={list.retry} />
              ) : null}
              {assets && !items.length ? (
                <SectionMessage
                  title={assets.length ? t.none : t.empty}
                  body={assets.length ? undefined : t.promise}
                />
              ) : null}
            </div>
          </section>
          {split && openSlug && assets ? (
            <aside
              ref={inspector}
              className="sig-inspector"
              aria-label={current?.name ?? t.label}
              tabIndex={-1}
            >
              {renderAsset()}
            </aside>
          ) : null}
        </div>
      ) : null}
      <SignalSheet
        open={active && !split && slug !== null && !form.open}
        onOpenChange={(next) => {
          if (!next) onSlug(null)
        }}
        title={t.label}
        hideHeading
        closeLabel={copy.common.close}
      >
        {openSlug ? renderAsset() : null}
      </SignalSheet>
      <SignalSheet
        open={active && canEdit && form.open}
        onOpenChange={(open) => setForm((state) => ({ ...state, open }))}
        title={form.asset ? t.editTitle(form.asset.name) : t.create}
        closeLabel={copy.common.close}
        initialFocus="[data-autofocus]"
      >
        <AssetForm
          key={`${form.open}-${form.asset?.slug ?? ""}`}
          asset={form.asset}
          kind={kind === "all" ? "tool" : kind}
          copy={copy}
          members={members}
          save={save}
          onDone={() => setForm((state) => ({ ...state, open: false }))}
        />
      </SignalSheet>
    </>
  )
}

function matches(asset: SignalAsset, needle: string) {
  return [asset.name, asset.slug, asset.owner, asset.url, asset.perk, asset.notes, ...asset.access]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(needle)
}

function AssetDetail({
  asset,
  copy,
  locale,
  viewer,
  now,
  canEdit,
  verifying,
  onVerify,
  onEdit,
  onRequest,
}: {
  asset: SignalAsset
  copy: SignalsCopy
  locale: string
  viewer: SignalViewer
  now: Date
  canEdit: boolean
  verifying: boolean
  onVerify: () => void
  onEdit: () => void
  onRequest: () => void
}) {
  const t = copy.hub.inventory
  const href = safeHttpUrl(asset.url)
  const today =
    asset.verifiedAt !== null &&
    dayKey(new Date(asset.verifiedAt), viewer.timezone) === dayKey(now, viewer.timezone)
  const mine = asset.owner === viewer.handle || asset.access.includes(viewer.handle)

  return (
    <div className="sig-detail">
      <div className="sig-detail-scroll" tabIndex={-1}>
        <div className="sig-detail-in">
          <p className="sig-detail-meta">
            <span>{t.kind[asset.kind]}</span>
            <span className="sig-scope">
              {t.visibleTo} {t.visibilities[asset.visibility]}
            </span>
          </p>
          <h2 className="sig-detail-title">{asset.name}</h2>
          <div className="sig-asset-state">
            <span className="sig-badge" data-status={asset.status}>
              <span className="sig-status-dot" data-status={asset.status} aria-hidden="true" />
              {t.statuses[asset.status]}
            </span>
            {href ? (
              <a className="sig-link" href={href} target="_blank" rel="noopener noreferrer">
                <span>{hostLabel(href)}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <dl className="sig-facts">
            <div>
              <dt>{t.owner}</dt>
              <dd>{asset.owner ? `@${asset.owner}` : t.noOwner}</dd>
            </div>
            <div>
              <dt>{t.access}</dt>
              <dd>
                {asset.access.length ? (
                  <ul className="sig-attendees">
                    {asset.access.map((handle) => (
                      <li key={handle} data-you={handle === viewer.handle || undefined}>
                        @{handle}
                      </li>
                    ))}
                  </ul>
                ) : (
                  t.noAccess
                )}
              </dd>
            </div>
            {asset.perk ? (
              <div>
                <dt>{t.perk}</dt>
                <dd>{asset.perk}</dd>
              </div>
            ) : null}
            {asset.notes ? (
              <div>
                <dt>{t.notes}</dt>
                <dd>{asset.notes}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t.verified}</dt>
              <dd className="sig-verified-line" data-ok={asset.verifiedAt ? "" : undefined}>
                {asset.verifiedAt
                  ? t.verifiedOn(
                      shortDay(new Date(asset.verifiedAt), locale, viewer.timezone),
                      asset.verifiedBy,
                    )
                  : t.notVerifiedHint}
              </dd>
            </div>
          </dl>

          {asset.secretRef ? (
            <section className="sig-secret" aria-label={t.secretRef}>
              <KeyRound size={18} aria-hidden="true" />
              <div>
                <h3>{t.secretRef}</h3>
                <code>{asset.secretRef}</code>
                <p>{t.secretNote}</p>
              </div>
            </section>
          ) : null}
        </div>
      </div>
      <footer className="sig-detail-foot">
        {mine ? (
          <span className="sig-has-access">
            <BadgeCheck size={17} aria-hidden="true" />
            {t.hasAccess}
          </span>
        ) : (
          <button
            type="button"
            className="sig-button"
            data-tone="primary"
            data-solid=""
            onClick={onRequest}
          >
            {t.request}
          </button>
        )}
        {canEdit ? (
          <>
            <button
              type="button"
              className="sig-button"
              data-tone="primary"
              disabled={verifying || today}
              onClick={onVerify}
            >
              <BadgeCheck size={16} aria-hidden="true" />
              {verifying ? t.verifying : today ? t.verifiedToday : t.verify}
            </button>
            <button
              type="button"
              className="sig-button sig-asset-edit"
              title={t.edit}
              onClick={onEdit}
            >
              <Pencil size={15} aria-hidden="true" />
              <span>{t.edit}</span>
            </button>
          </>
        ) : null}
      </footer>
    </div>
  )
}
