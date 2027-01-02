"use client"

import { type ReactNode, type Ref, useImperativeHandle, useMemo, useRef, useState } from "react"
import {
  TREASURY_ENTRY_KINDS,
  TREASURY_ENTRY_RULES,
  TREASURY_ENTRY_STATUSES,
  TREASURY_REQUEST_CATEGORIES,
  TREASURY_SOURCES,
  type CreateTreasuryEntryRequest,
  type CreateTreasuryRequest,
  type SignalMember,
  type SignalViewer,
  type TreasuryEntryKind,
  type TreasuryEntryMutationResponse,
  type TreasuryEntryRule,
  type TreasuryEntryStatus,
  type TreasuryOverviewResponse,
  type TreasuryRequestCategory,
  type TreasuryRequestMutationResponse,
  type TreasurySource,
  type TreasuryVoteChoice,
} from "@crafter/contracts"
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Coins,
  Plus,
  Search,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react"

import { SectionMessage, SectionSkeleton } from "@/components/signals/section-parts"
import { SignalSheet } from "@/components/signals/signal-sheet"
import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"
import {
  type SectionHandle,
  type SignalsCall,
  useSectionResource,
} from "@/components/signals/use-section-resource"
import type { SignalsCopy } from "@/lib/signals-copy"
import type { SectionFilters } from "@/lib/signals-route"

function fmtUsd(cents: number): string {
  const sign = cents < 0 ? "-" : ""
  return `${sign}$${(Math.abs(cents) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function fmtPct(bps: number): string {
  return `${(bps / 100).toFixed(1)}%`
}

function parseUsdInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/^\$/, "")
  const match = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned)
  if (!match) return null
  const sign = match[1] === "-" ? -1 : 1
  const whole = Number(match[2])
  const frac = Number((match[3] ?? "").padEnd(2, "0"))
  const cents = sign * (whole * 100 + frac)
  return Number.isSafeInteger(cents) ? cents : null
}

function safeHttps(url: string | null): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" ? parsed.toString() : null
  } catch {
    return null
  }
}

export function SignalsTreasury({
  ref,
  active,
  filters,
  onFilters,
  copy,
  viewer,
  members,
  call,
  notify,
  onOpenSignal,
  rail,
}: {
  ref: Ref<SectionHandle>
  active: boolean
  filters: SectionFilters
  onFilters: (change: Partial<SectionFilters>) => void
  copy: SignalsCopy
  viewer: SignalViewer
  members: SignalMember[]
  call: SignalsCall
  notify: { success: (message: string) => void; error: (message: string) => void }
  onOpenSignal: (id: string) => void
  rail: (facts: ReactNode) => ReactNode
}) {
  const t = copy.hub.treasury
  const resource = useSectionResource<TreasuryOverviewResponse>({
    path: "/v1/signals/treasury",
    active,
    call,
  })

  const query = filters.q
  const [requestOpen, setRequestOpen] = useState(false)
  const [recordOpen, setRecordOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [reqTitle, setReqTitle] = useState("")
  const [reqAmount, setReqAmount] = useState("")
  const [reqCategory, setReqCategory] = useState<TreasuryRequestCategory>("infra")
  const [reqPurpose, setReqPurpose] = useState("")
  const [reqEvidence, setReqEvidence] = useState("")

  const [recKind, setRecKind] = useState<TreasuryEntryKind>("inflow")
  const [recStatus, setRecStatus] = useState<TreasuryEntryStatus>("settled")
  const [recInitiative, setRecInitiative] = useState("")
  const [recRule, setRecRule] = useState<TreasuryEntryRule>("individual_90_10")
  const [recSource, setRecSource] = useState<TreasurySource>("stripe")
  const [recAmount, setRecAmount] = useState("")
  const [recNet, setRecNet] = useState("")
  const [recBy, setRecBy] = useState(viewer.handle)
  const [recRef, setRecRef] = useState("")
  const [recNote, setRecNote] = useState("")
  const recordIdemKeyRef = useRef<string | null>(null)
  const recordSigRef = useRef<string>("")

  const searchRef = useRef<HTMLInputElement>(null)

  useImperativeHandle(
    ref,
    () => ({
      refresh: () => resource.refresh(),
      step: () => undefined,
      focusSearch: () => searchRef.current?.focus(),
      busy: () => requestOpen || recordOpen,
    }),
    [recordOpen, requestOpen, resource],
  )

  const data = resource.data
  const canRecord = Boolean(data?.viewer.canRecord) && viewer.role === "core"
  const coreMembers = useMemo(() => members.filter((m) => m.active && m.role === "core"), [members])

  const needle = query.trim().toLowerCase()
  const filteredEntries = useMemo(() => {
    const entries = data?.entries ?? []
    if (!needle) return entries
    return entries.filter((entry) => {
      const hay = [
        entry.initiative,
        entry.note ?? "",
        entry.evidenceRef ?? "",
        entry.recordedBy,
        ...entry.credits.map((c) => `${c.memberHandle} ${c.displayName}`),
      ]
        .join(" ")
        .toLowerCase()
      return hay.includes(needle)
    })
  }, [data?.entries, needle])

  function explainError(error: unknown): string {
    if (error instanceof SignalsSessionError) return copy.failedBody
    if (error instanceof SignalsApiError && error.message) return error.message
    return t.actionFailed
  }

  async function submitRequest(event: React.FormEvent) {
    event.preventDefault()
    setFormError(null)
    const cents = parseUsdInput(reqAmount)
    if (cents === null || cents < 100) {
      setFormError(t.invalidAmount)
      return
    }
    const payload: CreateTreasuryRequest = {
      title: reqTitle.trim(),
      purpose: reqPurpose.trim(),
      category: reqCategory,
      amountUsdCents: cents,
      evidenceUrl: reqEvidence.trim() ? reqEvidence.trim() : undefined,
      notifyCore: true,
    }
    setSubmitting(true)
    try {
      await call<TreasuryRequestMutationResponse>("/v1/signals/treasury/requests", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      setRequestOpen(false)
      setReqTitle("")
      setReqAmount("")
      setReqPurpose("")
      setReqEvidence("")
      notify.success(t.requestedToast)
      await resource.refresh()
    } catch (error) {
      setFormError(explainError(error))
    } finally {
      setSubmitting(false)
    }
  }

  async function submitRecord(event: React.FormEvent) {
    event.preventDefault()
    setFormError(null)
    const rawCents = parseUsdInput(recAmount)
    if (rawCents === null || rawCents === 0) {
      setFormError(t.invalidAmount)
      return
    }
    const amountUsdCents = recKind === "outflow" ? -Math.abs(rawCents) : rawCents
    const netCents = recNet.trim() ? parseUsdInput(recNet) : 0
    if (netCents === null || netCents < 0) {
      setFormError(t.invalidAmount)
      return
    }
    const initiative = recInitiative.trim().toLowerCase()
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(initiative) || initiative.length < 2) {
      setFormError(t.invalidInitiative)
      return
    }
    const credits =
      recKind !== "outflow" && amountUsdCents > 0 && recBy
        ? [{ memberHandle: recBy, amountUsdCents, initiativeNetUsdCents: netCents }]
        : undefined

    const payload: CreateTreasuryEntryRequest = {
      kind: recKind,
      status: recKind === "inflow" ? recStatus : "settled",
      amountUsdCents,
      initiativeNetUsdCents: recKind === "outflow" ? 0 : netCents,
      initiative,
      rule: recRule,
      source: recSource,
      note: recNote.trim() || undefined,
      evidenceRef: recRef.trim() || undefined,
      credits,
    }
    const sig = JSON.stringify(payload)
    if (!recordIdemKeyRef.current || recordSigRef.current !== sig) {
      recordIdemKeyRef.current = crypto.randomUUID()
      recordSigRef.current = sig
    }
    setSubmitting(true)
    try {
      await call<TreasuryEntryMutationResponse>("/v1/signals/treasury/entries", {
        method: "POST",
        headers: { "Idempotency-Key": recordIdemKeyRef.current },
        body: sig,
      })
      recordIdemKeyRef.current = null
      recordSigRef.current = ""
      setRecordOpen(false)
      setRecInitiative("")
      setRecAmount("")
      setRecNet("")
      setRecRef("")
      setRecNote("")
      notify.success(t.recordedToast)
      await resource.refresh()
    } catch (error) {
      setFormError(explainError(error))
    } finally {
      setSubmitting(false)
    }
  }

  async function castVote(requestId: string, vote: TreasuryVoteChoice) {
    setBusyId(requestId)
    try {
      await call<TreasuryRequestMutationResponse>(
        `/v1/signals/treasury/requests/${encodeURIComponent(requestId)}/vote`,
        {
          method: "POST",
          body: JSON.stringify({ vote }),
        },
      )
      notify.success(t.votedToast)
      await resource.refresh()
    } catch (error) {
      notify.error(explainError(error))
    } finally {
      setBusyId(null)
    }
  }

  async function runDisburse(requestId: string) {
    setBusyId(requestId)
    try {
      await call<TreasuryRequestMutationResponse>(
        `/v1/signals/treasury/requests/${encodeURIComponent(requestId)}/disburse`,
        {
          method: "POST",
          body: JSON.stringify({ source: "mercury" }),
        },
      )
      notify.success(t.disbursedToast)
      await resource.refresh()
    } catch (error) {
      notify.error(explainError(error))
    } finally {
      setBusyId(null)
    }
  }

  async function runCancel(requestId: string) {
    setBusyId(requestId)
    try {
      await call<TreasuryRequestMutationResponse>(
        `/v1/signals/treasury/requests/${encodeURIComponent(requestId)}/cancel`,
        { method: "POST" },
      )
      notify.success(t.cancelledToast)
      await resource.refresh()
    } catch (error) {
      notify.error(explainError(error))
    } finally {
      setBusyId(null)
    }
  }

  async function runSettle(entryId: string) {
    setBusyId(entryId)
    try {
      await call<TreasuryEntryMutationResponse>(
        `/v1/signals/treasury/entries/${encodeURIComponent(entryId)}/settle`,
        { method: "POST", body: JSON.stringify({}) },
      )
      notify.success(t.settledToast)
      await resource.refresh()
    } catch (error) {
      notify.error(explainError(error))
    } finally {
      setBusyId(null)
    }
  }

  if (!active) return null

  const facts = data ? (
    <>
      <span className="sig-fact sig-num">
        <Coins size={15} aria-hidden="true" />
        {fmtUsd(data.totals.availableUsdCents)}
      </span>
      <span className="sig-fact">{t.privacy}</span>
    </>
  ) : (
    <span className="sig-fact">{t.privacy}</span>
  )

  return (
    <>
      {rail(facts)}

      <div className="sig-tr-scroll" data-section="treasury">
        <div className="sig-tr-wrap">
          {resource.loading && !data ? (
            <SectionSkeleton rows={5} />
          ) : resource.error && !data ? (
            <SectionMessage
              title={t.failed}
              body={copy.failedBody}
              action={copy.retry}
              onAction={() => void resource.refresh()}
            />
          ) : data ? (
            <>
              <header className="sig-tr-head">
                <div>
                  <p className="sig-tr-eyebrow">{data.entity.name}</p>
                  <h2 className="sig-tr-title">{t.title}</h2>
                </div>
                <div className="sig-tr-actions">
                  <button
                    type="button"
                    className="sig-button"
                    data-tone="primary"
                    onClick={() => {
                      setFormError(null)
                      setRequestOpen(true)
                    }}
                  >
                    <Plus size={16} aria-hidden="true" />
                    {t.requestAction}
                  </button>
                  {canRecord ? (
                    <button
                      type="button"
                      className="sig-button"
                      onClick={() => {
                        setFormError(null)
                        setRecordOpen(true)
                      }}
                    >
                      {t.recordAction}
                    </button>
                  ) : null}
                </div>
              </header>

              <section className="sig-tr-kpis" aria-label={t.title}>
                <article className="sig-tr-kpi" data-emphasis="primary">
                  <span className="sig-tr-kpi-label">{t.available}</span>
                  <strong className="sig-tr-kpi-value sig-num">
                    {fmtUsd(data.totals.availableUsdCents)}
                  </strong>
                  <div className="sig-tr-kpi-meta sig-num">
                    <span>{t.balance(fmtUsd(data.totals.balanceUsdCents))}</span>
                    {data.totals.committedUsdCents > 0 ? (
                      <span>{t.committed(fmtUsd(data.totals.committedUsdCents))}</span>
                    ) : null}
                    {data.totals.pendingInflowUsdCents > 0 ? (
                      <span className="sig-tr-pill" data-tone="pending">
                        {t.pendingInflow(fmtUsd(data.totals.pendingInflowUsdCents))}
                      </span>
                    ) : null}
                  </div>
                  {data.stripeLive ? (
                    <p className="sig-tr-kpi-foot sig-num">
                      {t.stripeLive(
                        fmtUsd(data.stripeLive.availableUsdCents),
                        fmtUsd(data.stripeLive.pendingUsdCents),
                      )}
                    </p>
                  ) : null}
                </article>

                <article className="sig-tr-kpi">
                  <span className="sig-tr-kpi-label">{t.ecosystemVolume}</span>
                  <strong className="sig-tr-kpi-value sig-num">
                    {fmtUsd(data.totals.ecosystemVolumeUsdCents)}
                  </strong>
                  <div className="sig-tr-kpi-meta">
                    <span>{t.ecosystemSub}</span>
                    {data.totals.pendingEcosystemVolumeUsdCents > 0 ? (
                      <span className="sig-tr-pill sig-num" data-tone="pending">
                        {t.pendingVolume(fmtUsd(data.totals.pendingEcosystemVolumeUsdCents))}
                      </span>
                    ) : null}
                  </div>
                </article>

                <article className="sig-tr-kpi">
                  <span className="sig-tr-kpi-label">{t.yourWeight}</span>
                  <strong className="sig-tr-kpi-value sig-num">
                    {fmtPct(data.viewer.weightShareBps)}
                  </strong>
                  <p className="sig-tr-kpi-meta">
                    {data.viewer.weightUsdCents > 0
                      ? `${fmtUsd(data.viewer.weightUsdCents)} · ${t.weightExplain}`
                      : t.weightZero}
                  </p>
                </article>
              </section>

              <section className="sig-tr-block">
                <div className="sig-tr-block-head">
                  <h3>{t.scoreboardTitle}</h3>
                  <p>{t.scoreboardSub}</p>
                </div>
                <div className="sig-tr-table-wrap">
                  <table className="sig-tr-table">
                    <thead>
                      <tr>
                        <th>{t.colMember}</th>
                        <th>{t.colInitiatives}</th>
                        <th className="sig-tr-right">{t.colVolume}</th>
                        <th className="sig-tr-right">{t.colContributed}</th>
                        <th className="sig-tr-right">{t.colWeight}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.contributors.map((member) => {
                        const isZero =
                          member.contributedUsdCents === 0 &&
                          member.pendingContributedUsdCents === 0
                        return (
                          <tr
                            key={member.handle}
                            data-zero={isZero || undefined}
                            data-me={member.handle === viewer.handle || undefined}
                          >
                            <td>
                              <span className="sig-tr-member-name">{member.displayName}</span>
                              <span className="sig-tr-handle">@{member.handle}</span>
                            </td>
                            <td>
                              {member.initiatives.length > 0 ? (
                                <div className="sig-tr-chips">
                                  {member.initiatives.map((slug) => (
                                    <span key={slug} className="sig-tr-chip">
                                      {slug}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="sig-tr-muted">{t.noInitiatives}</span>
                              )}
                            </td>
                            <td className="sig-tr-right sig-num">
                              <div>{fmtUsd(member.ecosystemVolumeUsdCents)}</div>
                              {member.pendingEcosystemVolumeUsdCents > 0 ? (
                                <div className="sig-tr-sub-pending">
                                  {t.pendingTag(fmtUsd(member.pendingEcosystemVolumeUsdCents))}
                                </div>
                              ) : null}
                            </td>
                            <td className="sig-tr-right sig-num">
                              <strong className={isZero ? "sig-tr-zero-amt" : undefined}>
                                {fmtUsd(member.contributedUsdCents)}
                              </strong>
                              {member.pendingContributedUsdCents > 0 ? (
                                <div className="sig-tr-sub-pending">
                                  {t.pendingTag(fmtUsd(member.pendingContributedUsdCents))}
                                </div>
                              ) : null}
                            </td>
                            <td className="sig-tr-right sig-num">
                              <div className="sig-tr-weight-cell">
                                <span>{fmtPct(member.weightShareBps)}</span>
                                <div className="sig-tr-bar" aria-hidden="true">
                                  <span
                                    style={{
                                      width: `${Math.min(100, member.weightShareBps / 100)}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <div className="sig-tr-grid">
                <section className="sig-tr-block">
                  <div className="sig-tr-block-head">
                    <h3>{t.requestsTitle}</h3>
                  </div>
                  {data.requests.length === 0 ? (
                    <p className="sig-tr-empty">{t.requestsEmpty}</p>
                  ) : (
                    <ul className="sig-tr-requests">
                      {data.requests.map((req) => {
                        const safeUrl = safeHttps(req.evidenceUrl)
                        const isBusy = busyId === req.id
                        const canVote =
                          req.status === "open" &&
                          req.totalWeightSnapshotUsdCents > 0 &&
                          data.viewer.weightUsdCents > 0
                        const canCancel =
                          (req.status === "open" &&
                            (req.requesterHandle === viewer.handle || canRecord)) ||
                          (req.status === "approved" && canRecord)
                        return (
                          <li key={req.id} className="sig-tr-req" data-status={req.status}>
                            <div className="sig-tr-req-top">
                              <div>
                                <div className="sig-tr-req-badges">
                                  <span className="sig-tr-pill" data-tone={req.status}>
                                    {t.requestStatuses[req.status]}
                                  </span>
                                  <span className="sig-tr-chip">{t.categories[req.category]}</span>
                                  <span className="sig-tr-handle">@{req.requesterHandle}</span>
                                </div>
                                <h4>{req.title}</h4>
                              </div>
                              <strong className="sig-tr-req-amt sig-num">
                                {fmtUsd(req.amountUsdCents)}
                              </strong>
                            </div>

                            <p className="sig-tr-req-purpose">{req.purpose}</p>

                            {req.totalWeightSnapshotUsdCents > 0 ? (
                              <div className="sig-tr-quorum">
                                <div className="sig-tr-quorum-bar" aria-hidden="true">
                                  <span
                                    data-vote="approve"
                                    style={{
                                      width: `${Math.min(100, req.approveShareBps / 100)}%`,
                                    }}
                                  />
                                  <span
                                    data-vote="reject"
                                    style={{
                                      width: `${Math.min(100, req.rejectShareBps / 100)}%`,
                                    }}
                                  />
                                </div>
                                <span className="sig-tr-quorum-label sig-num">
                                  {t.quorum(
                                    fmtUsd(req.approveWeightUsdCents),
                                    fmtUsd(req.requiredWeightUsdCents),
                                    fmtPct(req.approveShareBps),
                                  )}
                                </span>
                              </div>
                            ) : (
                              <p className="sig-tr-hint">{t.noSettledHint}</p>
                            )}

                            {req.votes.length > 0 ? (
                              <div className="sig-tr-votes">
                                {req.votes.map((v) => (
                                  <span
                                    key={v.memberHandle}
                                    className="sig-tr-vote-chip sig-num"
                                    data-vote={v.vote}
                                  >
                                    @{v.memberHandle} · {fmtUsd(v.weightUsdCents)}
                                  </span>
                                ))}
                              </div>
                            ) : null}

                            <div className="sig-tr-req-actions">
                              {canVote ? (
                                <>
                                  <button
                                    type="button"
                                    className="sig-button"
                                    data-tone={req.viewerVote === "approve" ? "primary" : undefined}
                                    disabled={isBusy}
                                    onClick={() => void castVote(req.id, "approve")}
                                  >
                                    <ThumbsUp size={14} aria-hidden="true" />
                                    {req.viewerVote === "approve" ? t.votedApprove : t.approve}
                                  </button>
                                  <button
                                    type="button"
                                    className="sig-button"
                                    disabled={isBusy}
                                    onClick={() => void castVote(req.id, "reject")}
                                  >
                                    <ThumbsDown size={14} aria-hidden="true" />
                                    {req.viewerVote === "reject" ? t.votedReject : t.reject}
                                  </button>
                                </>
                              ) : req.status === "open" && data.viewer.weightUsdCents === 0 ? (
                                <span className="sig-tr-hint">{t.noWeightHint}</span>
                              ) : null}

                              {req.status === "approved" && canRecord ? (
                                <button
                                  type="button"
                                  className="sig-button"
                                  data-tone="primary"
                                  disabled={isBusy}
                                  onClick={() => void runDisburse(req.id)}
                                >
                                  <Check size={14} aria-hidden="true" />
                                  {t.disburse}
                                </button>
                              ) : null}

                              {canCancel ? (
                                <button
                                  type="button"
                                  className="sig-button"
                                  disabled={isBusy}
                                  onClick={() => void runCancel(req.id)}
                                >
                                  <X size={14} aria-hidden="true" />
                                  {t.cancel}
                                </button>
                              ) : null}

                              {req.signalId ? (
                                <button
                                  type="button"
                                  className="sig-link-button"
                                  onClick={() => onOpenSignal(req.signalId!)}
                                >
                                  {t.openSignal}
                                </button>
                              ) : null}

                              {safeUrl ? (
                                <a
                                  className="sig-link-button"
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {t.evidence}
                                  <ArrowUpRight size={14} aria-hidden="true" />
                                </a>
                              ) : null}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>

                <section className="sig-tr-block">
                  <div className="sig-tr-block-head sig-tr-block-head-row">
                    <h3>{t.ledgerTitle}</h3>
                    <label className="sig-tr-search">
                      <Search size={15} aria-hidden="true" />
                      <input
                        ref={searchRef}
                        type="search"
                        value={query}
                        onChange={(e) => onFilters({ q: e.target.value })}
                        placeholder={t.ledgerSearch}
                      />
                    </label>
                  </div>
                  {filteredEntries.length === 0 ? (
                    <p className="sig-tr-empty">{t.ledgerEmpty}</p>
                  ) : (
                    <ul className="sig-tr-ledger">
                      {filteredEntries.map((entry) => {
                        const positive = entry.amountUsdCents > 0
                        return (
                          <li
                            key={entry.id}
                            className="sig-tr-entry"
                            data-status={entry.status}
                            data-kind={entry.kind}
                          >
                            <div className="sig-tr-entry-top">
                              <div className="sig-tr-entry-id">
                                {positive ? (
                                  <ArrowUpRight size={16} aria-hidden="true" />
                                ) : (
                                  <ArrowDownRight size={16} aria-hidden="true" />
                                )}
                                <strong>{entry.initiative}</strong>
                                <span className="sig-tr-pill" data-tone={entry.status}>
                                  {t.entryStatuses[entry.status]}
                                </span>
                              </div>
                              <strong
                                className="sig-tr-entry-amt sig-num"
                                data-sign={positive ? "pos" : "neg"}
                              >
                                {positive ? "+" : ""}
                                {fmtUsd(entry.amountUsdCents)}
                              </strong>
                            </div>

                            <div className="sig-tr-entry-meta">
                              <span>{t.rules[entry.rule]}</span>
                              <span>{t.sources[entry.source]}</span>
                              {entry.initiativeNetUsdCents > 0 ? (
                                <span className="sig-num">
                                  {t.volumeTag(fmtUsd(entry.initiativeNetUsdCents))}
                                </span>
                              ) : null}
                              {entry.credits.map((c) => (
                                <span key={c.memberHandle} className="sig-tr-handle">
                                  @{c.memberHandle}
                                </span>
                              ))}
                              <time className="sig-num">{entry.occurredAt.slice(0, 10)}</time>
                            </div>

                            {entry.note ? <p className="sig-tr-entry-note">{entry.note}</p> : null}

                            {entry.evidenceRef || (entry.status === "pending" && canRecord) ? (
                              <div className="sig-tr-entry-foot">
                                {entry.evidenceRef ? (
                                  <span className="sig-tr-ref">
                                    {t.evidence}: {entry.evidenceRef}
                                  </span>
                                ) : (
                                  <span />
                                )}
                                {entry.status === "pending" && canRecord ? (
                                  <button
                                    type="button"
                                    className="sig-button"
                                    disabled={busyId === entry.id}
                                    onClick={() => void runSettle(entry.id)}
                                  >
                                    <Check size={14} aria-hidden="true" />
                                    {t.settle}
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <SignalSheet
        open={requestOpen}
        onOpenChange={setRequestOpen}
        title={t.requestSheet.title}
        closeLabel={copy.common.close}
      >
        <form className="sig-tr-form" onSubmit={(e) => void submitRequest(e)}>
          <label>
            <span>{t.requestSheet.fieldTitle}</span>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder={t.requestSheet.placeholderTitle}
            />
          </label>
          <div className="sig-tr-form-row">
            <label>
              <span>{t.requestSheet.fieldAmount}</span>
              <input
                type="text"
                inputMode="decimal"
                required
                value={reqAmount}
                onChange={(e) => setReqAmount(e.target.value)}
                placeholder="30.00"
              />
            </label>
            <label>
              <span>{t.requestSheet.fieldCategory}</span>
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as TreasuryRequestCategory)}
              >
                {TREASURY_REQUEST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            <span>{t.requestSheet.fieldPurpose}</span>
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={4}
              value={reqPurpose}
              onChange={(e) => setReqPurpose(e.target.value)}
              placeholder={t.requestSheet.placeholderPurpose}
            />
          </label>
          <label>
            <span>{t.requestSheet.fieldEvidence}</span>
            <input
              type="url"
              value={reqEvidence}
              onChange={(e) => setReqEvidence(e.target.value)}
              placeholder="https://..."
            />
          </label>
          {formError ? <p className="sig-error">{formError}</p> : null}
          <button type="submit" className="sig-button" data-tone="primary" disabled={submitting}>
            {submitting ? t.requestSheet.submitting : t.requestSheet.submit}
          </button>
        </form>
      </SignalSheet>

      <SignalSheet
        open={recordOpen && canRecord}
        onOpenChange={setRecordOpen}
        title={t.recordSheet.title}
        closeLabel={copy.common.close}
      >
        <form className="sig-tr-form" onSubmit={(e) => void submitRecord(e)}>
          <div className="sig-tr-form-row">
            <label>
              <span>{t.recordSheet.fieldKind}</span>
              <select
                value={recKind}
                onChange={(e) => {
                  const next = e.target.value as TreasuryEntryKind
                  setRecKind(next)
                  if (next === "outflow") {
                    setRecStatus("settled")
                    setRecRule("expense")
                  } else if (next === "inflow") {
                    setRecRule("individual_90_10")
                  }
                }}
              >
                {TREASURY_ENTRY_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t.kinds[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.recordSheet.fieldStatus}</span>
              <select
                value={recKind === "inflow" ? recStatus : "settled"}
                disabled={recKind !== "inflow"}
                onChange={(e) => setRecStatus(e.target.value as TreasuryEntryStatus)}
              >
                {TREASURY_ENTRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t.entryStatuses[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            <span>{t.recordSheet.fieldInitiative}</span>
            <input
              type="text"
              required
              value={recInitiative}
              onChange={(e) => setRecInitiative(e.target.value)}
              placeholder={t.recordSheet.placeholderInitiative}
            />
          </label>

          <div className="sig-tr-form-row">
            <label>
              <span>{t.recordSheet.fieldRule}</span>
              <select
                value={recRule}
                onChange={(e) => setRecRule(e.target.value as TreasuryEntryRule)}
              >
                {TREASURY_ENTRY_RULES.map((r) => (
                  <option key={r} value={r}>
                    {t.rules[r]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t.recordSheet.fieldSource}</span>
              <select
                value={recSource}
                onChange={(e) => setRecSource(e.target.value as TreasurySource)}
              >
                {TREASURY_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {t.sources[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="sig-tr-form-row">
            <label>
              <span>{t.recordSheet.fieldAmount}</span>
              <input
                type="text"
                inputMode="decimal"
                required
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder="47.00"
              />
            </label>
            {recKind !== "outflow" ? (
              <label>
                <span>{t.recordSheet.fieldNet}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={recNet}
                  onChange={(e) => setRecNet(e.target.value)}
                  placeholder="470.00"
                />
              </label>
            ) : null}
          </div>

          {recKind !== "outflow" ? (
            <label>
              <span>{t.recordSheet.fieldContributor}</span>
              <select value={recBy} onChange={(e) => setRecBy(e.target.value)}>
                <option value="">{t.recordSheet.noContributor}</option>
                {coreMembers.map((m) => (
                  <option key={m.handle} value={m.handle}>
                    {m.displayName} (@{m.handle})
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label>
            <span>{t.recordSheet.fieldEvidenceRef}</span>
            <input
              type="text"
              maxLength={500}
              value={recRef}
              onChange={(e) => setRecRef(e.target.value)}
              placeholder="sig_a5625cb2343f / ch_..."
            />
          </label>
          <label>
            <span>{t.recordSheet.fieldNote}</span>
            <textarea
              maxLength={500}
              rows={2}
              value={recNote}
              onChange={(e) => setRecNote(e.target.value)}
            />
          </label>

          {formError ? <p className="sig-error">{formError}</p> : null}
          <button type="submit" className="sig-button" data-tone="primary" disabled={submitting}>
            {submitting ? t.recordSheet.submitting : t.recordSheet.submit}
          </button>
        </form>
      </SignalSheet>
    </>
  )
}
