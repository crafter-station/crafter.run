"use client"

import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react"
import {
  MAIL_BODY_MAX,
  MAIL_PREHEADER_MAX,
  MAIL_SUBJECT_MAX,
  type CreateMailCampaignRequest,
  type MailCampaign,
  type MailCampaignDetailResponse,
  type MailCampaignResponse,
  type MailCampaignStatus,
  type MailLocale,
  type MailStatusResponse,
  type MailTestResponse,
} from "@crafter/contracts"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Mail,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Send,
} from "lucide-react"

import { SectionMessage, SectionSkeleton } from "@/components/signals/section-parts"
import { SignalSheet } from "@/components/signals/signal-sheet"
import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"
import { type SignalsCall, useSectionResource } from "@/components/signals/use-section-resource"
import type { SignalsCopy } from "@/lib/signals-copy"
import { formatInZone } from "@/lib/signals-launches"
import {
  type MailFields,
  canCancelMail,
  canSendMail,
  isMailTested,
  mailErrorCode,
  mailFields,
  mailPatch,
  mailPreviewDocument,
  upsertMailCampaign,
} from "@/lib/signals-mail"
import type { MailCopy } from "@/lib/signals-mail-copy"

const ROOT = "/v1/signals/mail"
const RECENT = 3
const POLL_MS = 10_000

const languages: Record<MailLocale, string> = { es: "Español", en: "English" }
const stageTone: Record<MailCampaignStatus, string> = {
  draft: "draft",
  sending: "teaser",
  paused: "paused",
  sent: "live",
  cancelled: "dropped",
}

type Notify = { success: (message: string) => void; error: (message: string) => void }
type MailTarget = { id: string | null; locale?: MailLocale }
type Confirmable = "send" | "resume" | "cancel"

const campaignPath = (id: string, action?: string) =>
  `${ROOT}/campaigns/${encodeURIComponent(id)}${action ? `/${action}` : ""}`

function errorText(cause: unknown, t: MailCopy) {
  const code = cause instanceof SignalsApiError ? mailErrorCode(cause.code) : null
  return code ? t.errors[code] : t.failed
}

export function useSignalsMail({
  active,
  enabled,
  call,
}: {
  active: boolean
  enabled: boolean
  call: SignalsCall
}) {
  const resource = useSectionResource<MailStatusResponse>({
    path: ROOT,
    active: active && enabled,
    call,
  })
  const [open, setOpen] = useState<MailTarget | null>(null)
  const status = enabled ? resource.data : null
  const { reload } = resource
  const refresh = useCallback(async () => {
    if (enabled) await reload()
  }, [enabled, reload])
  const close = useCallback(() => setOpen(null), [])
  return {
    status,
    open: status ? open : null,
    setOpen,
    close,
    refresh,
    reload,
    mutate: resource.mutate,
  }
}

type MailState = ReturnType<typeof useSignalsMail>

function Counts({
  values,
  labels,
}: {
  values: Record<string, number>
  labels: Record<string, string>
}) {
  return (
    <dl className="sig-mail-counts">
      {Object.keys(labels).map((key) => (
        <div key={key}>
          <dt>{labels[key]}</dt>
          <dd className="sig-num">{values[key] ?? 0}</dd>
        </div>
      ))}
    </dl>
  )
}

function sendingNote(status: MailStatusResponse, t: MailCopy) {
  if (status.sending.enabled) return null
  return status.sending.reason ? t.reasons[status.sending.reason] : t.errors.sending_disabled
}

export function SignalsMailPanel({
  mail,
  copy,
  locale,
  call,
  notify,
}: {
  mail: MailState
  copy: SignalsCopy
  locale: string
  call: SignalsCall
  notify: Notify
}) {
  const t = copy.hub.mail
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const [all, setAll] = useState(false)
  const [language, setLanguage] = useState<MailLocale>(
    locale === "es" || locale === "pt" ? "es" : "en",
  )
  const [creating, setCreating] = useState(false)
  const status = mail.status
  if (!status) return null

  async function create() {
    setCreating(true)
    try {
      const res = await call<MailCampaignResponse>(`${ROOT}/campaigns`, {
        method: "POST",
        body: JSON.stringify({ locale: language } satisfies CreateMailCampaignRequest),
      })
      mail.mutate((current) => upsertMailCampaign(current, res.campaign))
      notify.success(t.toasts.created)
      mail.setOpen({ id: res.campaign.id })
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      notify.error(errorText(cause, t))
      if (cause instanceof SignalsApiError && cause.code === "no_launches")
        mail.setOpen({ id: null, locale: language })
    } finally {
      setCreating(false)
    }
  }

  const shown = all ? status.campaigns : status.campaigns.slice(0, RECENT)
  const note = sendingNote(status, t)

  return (
    <section className="sig-mail" aria-label={t.title} data-expanded={expanded || undefined}>
      <button
        type="button"
        className="sig-mail-toggle"
        aria-expanded={expanded}
        aria-controls={`${id}-body`}
        onClick={() => setExpanded((value) => !value)}
      >
        <Mail size={16} aria-hidden="true" />
        <span className="sig-updates-copy">
          <strong>{t.title}</strong>
          <span className="sig-num">
            {t.summary(status.subscribers.active, status.subscribers.pending)}
          </span>
        </span>
        <span
          className="sig-launch-stage-pill"
          data-stage={status.sending.enabled ? "live" : "teaser"}
        >
          {status.sending.enabled ? t.sendingOn : t.sendingOff}
        </span>
        <ChevronDown size={16} aria-hidden="true" className="sig-mail-chevron" />
      </button>

      {expanded ? (
        <div id={`${id}-body`} className="sig-mail-body">
          {note ? <p className="sig-quiet">{note}</p> : null}
          <Counts values={status.subscribers} labels={t.subscribers} />

          {shown.length > 0 ? (
            <ul className="sig-updates-list">
              {shown.map((campaign) => (
                <li key={campaign.id} className="sig-updates-item">
                  <button
                    type="button"
                    className="sig-updates-open"
                    onClick={() => mail.setOpen({ id: campaign.id })}
                  >
                    <span className="sig-updates-copy">
                      <strong>{campaign.subject}</strong>
                      <span className="sig-num">
                        {formatInZone(
                          campaign.startedAt ?? campaign.createdAt,
                          locale,
                          "America/Lima",
                        )}
                        {campaign.startedAt
                          ? ` · ${campaign.stats.sent}/${campaign.stats.recipients}`
                          : campaign.status === "draft" && isMailTested(campaign)
                            ? ` · ${t.tested}`
                            : ""}
                      </span>
                    </span>
                    <span className="sig-launch-stage-pill" data-stage={stageTone[campaign.status]}>
                      {t.statuses[campaign.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sig-quiet">{t.empty}</p>
          )}
          {status.campaigns.length > RECENT ? (
            <button type="button" className="sig-updates-all" onClick={() => setAll(!all)}>
              {all ? t.less : t.more}
            </button>
          ) : null}

          <div className="sig-mail-create">
            <select
              className="sig-input"
              aria-label={t.language}
              value={language}
              onChange={(event) => setLanguage(event.target.value as MailLocale)}
            >
              <option value="es">{languages.es}</option>
              <option value="en">{languages.en}</option>
            </select>
            <button
              type="button"
              className="sig-button"
              data-tone="primary"
              disabled={creating}
              onClick={() => void create()}
            >
              <Plus size={15} aria-hidden="true" />
              {creating ? t.creating : t.create}
            </button>
            <button
              type="button"
              className="sig-button"
              data-tone="quiet"
              disabled={creating}
              onClick={() => mail.setOpen({ id: null, locale: language })}
            >
              {t.manual}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}

type SheetProps = { mail: MailState; copy: SignalsCopy; call: SignalsCall; notify: Notify }

export function SignalsMailSheet({ active, ...props }: SheetProps & { active: boolean }) {
  const { mail, copy } = props
  const target = mail.open
  const status = mail.status
  return (
    <SignalSheet
      open={active && target !== null}
      onOpenChange={(open) => {
        if (!open) mail.close()
      }}
      title={target?.id === null ? copy.hub.mail.create : copy.hub.mail.title}
      closeLabel={copy.common.close}
      tall
    >
      {!target || !status ? null : target.id === null ? (
        <MailForm
          campaign={null}
          locale={target.locale ?? "es"}
          t={copy.hub.mail}
          onBack={mail.close}
          onSave={async (fields) => {
            const res = await props.call<MailCampaignResponse>(`${ROOT}/campaigns`, {
              method: "POST",
              body: JSON.stringify({ ...fields, launches: [] } satisfies CreateMailCampaignRequest),
            })
            mail.mutate((current) => upsertMailCampaign(current, res.campaign))
            props.notify.success(copy.hub.mail.toasts.created)
            mail.setOpen({ id: res.campaign.id })
          }}
        />
      ) : (
        <MailCampaignView key={target.id} id={target.id} status={status} {...props} />
      )}
    </SignalSheet>
  )
}

function MailCampaignView({
  id,
  status,
  mail,
  copy,
  call,
  notify,
}: SheetProps & { id: string; status: MailStatusResponse }) {
  const t = copy.hub.mail
  const { mutate, reload } = mail
  const [detail, setDetail] = useState<
    (MailCampaignDetailResponse & { previewVersion: number }) | null
  >(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editing, setEditing] = useState<MailCampaign | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<{
    action: Confirmable
    version: number
    recipients: number
  } | null>(null)
  const seq = useRef(0)
  const onLoaded = useRef<(campaign: MailCampaign) => void>(() => {})
  useEffect(() => {
    onLoaded.current = (campaign) => {
      const listed = status.campaigns.find((item) => item.id === campaign.id)
      if (listed && JSON.stringify(listed) !== JSON.stringify(campaign))
        mutate((current) => upsertMailCampaign(current, campaign))
    }
  })

  const load = useCallback(async () => {
    const mine = ++seq.current
    try {
      const next = await call<MailCampaignDetailResponse>(campaignPath(id))
      if (mine !== seq.current) return null
      setDetail({ ...next, previewVersion: next.campaign.version })
      setLoadFailed(false)
      onLoaded.current(next.campaign)
      return next.campaign
    } catch (cause) {
      if (mine === seq.current && !(cause instanceof SignalsSessionError)) setLoadFailed(true)
      return null
    }
  }, [call, id])

  useEffect(() => {
    void load()
    return () => {
      seq.current += 1
    }
  }, [load])

  const sending = detail?.campaign.status === "sending"
  useEffect(() => {
    if (!sending) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [sending, load])

  function apply(campaign: MailCampaign) {
    seq.current += 1
    setDetail((current) => (current ? { ...current, campaign } : current))
    mutate((current) => upsertMailCampaign(current, campaign))
  }

  async function run(action: string, work: () => Promise<void>) {
    setBusy(action)
    setFailure(null)
    try {
      await work()
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      setFailure(errorText(cause, t))
      if (!(cause instanceof SignalsApiError) || cause.status === 409 || cause.status >= 500)
        await load()
      await reload()
    } finally {
      setBusy(null)
    }
  }

  if (!detail)
    return loadFailed ? (
      <SectionMessage
        title={t.loadFailed}
        alert
        action={copy.retry}
        onAction={() => {
          setLoadFailed(false)
          void load()
        }}
      />
    ) : (
      <SectionSkeleton label={copy.loading} />
    )

  const { campaign, preview } = detail

  if (editing)
    return (
      <MailForm
        campaign={editing}
        locale={editing.locale}
        t={t}
        onBack={() => setEditing(null)}
        onSave={async (fields) => {
          const patch = mailPatch(editing, fields)
          if (!patch) {
            setEditing(null)
            return
          }
          try {
            const res = await call<MailCampaignResponse>(campaignPath(id), {
              method: "PATCH",
              body: JSON.stringify(patch),
            })
            apply(res.campaign)
            notify.success(t.toasts.saved)
            setFailure(null)
            await load()
            setEditing(null)
          } catch (cause) {
            if (cause instanceof SignalsApiError && cause.status === 409) {
              const fresh = await load()
              if (fresh) {
                setEditing(null)
                setFailure(errorText(cause, t))
              }
            }
            throw cause
          }
        }}
      />
    )

  const post = <T,>(action: string, body?: { version: number }) =>
    call<T>(campaignPath(id, action), {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    })

  const sendTest = () =>
    run("test", async () => {
      const res = await post<MailTestResponse>("test", { version: campaign.version })
      apply(res.campaign)
      notify.success(t.toasts.tested(res.to))
    })

  const ask = (action: Confirmable) => {
    setFailure(null)
    if (action !== "send") {
      setConfirming({ action, version: campaign.version, recipients: 0 })
      return
    }
    void run("ask", async () => {
      const fresh = await call<MailStatusResponse>(ROOT)
      mutate(() => fresh)
      if (!fresh.sending.enabled) setFailure(t.errors.sending_disabled)
      else if (fresh.subscribers.active === 0) setFailure(t.errors.no_subscribers)
      else
        setConfirming({
          action,
          version: campaign.version,
          recipients: fresh.subscribers.active,
        })
    })
  }

  const confirm = () => {
    if (!confirming) return
    const { action, version } = confirming
    void run(action, async () => {
      const res = await post<MailCampaignResponse>(
        action,
        action === "send" ? { version } : undefined,
      )
      apply(res.campaign)
      notify.success(
        action === "send"
          ? t.toasts.sent
          : action === "resume"
            ? t.toasts.resumed
            : t.toasts.cancelled,
      )
      void reload()
    }).finally(() => setConfirming(null))
  }

  const draft = campaign.status === "draft"
  const tested = isMailTested(campaign)
  const note = draft ? sendingNote(status, t) : null
  const locked = busy !== null
  const stale = detail.previewVersion !== campaign.version
  const sendable = !stale && canSendMail(campaign, status)

  return (
    <div className="sig-detail sig-mail-detail">
      <div className="sig-detail-scroll" tabIndex={-1}>
        <div className="sig-detail-in">
          <header className="sig-mail-head">
            <div className="sig-launch-badges">
              <span className="sig-launch-stage-pill" data-stage={stageTone[campaign.status]}>
                {t.statuses[campaign.status]}
              </span>
              <span className="sig-quiet sig-num">
                v{campaign.version} · {languages[campaign.locale]} · @
                {campaign.sentBy ?? campaign.createdBy}
              </span>
            </div>
            <h2 className="sig-detail-title">{campaign.subject}</h2>
            {campaign.preheader ? <p className="sig-quiet">{campaign.preheader}</p> : null}
          </header>

          {draft ? (
            <section className="sig-launch-gate" data-ready={(tested && !note) || undefined}>
              <p>
                {tested && !note ? (
                  <CheckCircle2 size={16} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} aria-hidden="true" />
                )}
                {note ??
                  (!tested
                    ? t.needsTest
                    : status.subscribers.active === 0
                      ? t.errors.no_subscribers
                      : t.tested)}
              </p>
            </section>
          ) : null}
          {campaign.status === "paused" && campaign.pauseReason ? (
            <section className="sig-launch-gate">
              <p>
                <AlertTriangle size={16} aria-hidden="true" />
                {t.pausedFor(campaign.pauseReason)}
              </p>
            </section>
          ) : null}
          {campaign.startedAt ? <Counts values={campaign.stats} labels={t.stats} /> : null}

          {stale ? (
            <SectionMessage
              title={t.loadFailed}
              alert
              action={copy.retry}
              onAction={() => void load()}
            />
          ) : (
            <iframe
              className="sig-mail-preview"
              title={t.preview}
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={mailPreviewDocument(preview.html)}
            />
          )}
        </div>
      </div>

      <footer className="sig-detail-foot sig-mail-foot">
        {failure ? (
          <p className="sig-error" role="alert">
            {failure}
          </p>
        ) : null}
        {confirming ? (
          <div className="sig-mail-confirm">
            <p role="alert">
              {confirming.action === "send"
                ? t.confirmSend(confirming.recipients)
                : confirming.action === "resume"
                  ? t.confirmResume
                  : t.confirmCancel}
            </p>
            <div className="sig-launch-actions">
              <button
                type="button"
                className="sig-button"
                data-tone="quiet"
                autoFocus
                disabled={locked}
                onClick={() => setConfirming(null)}
              >
                {t.back}
              </button>
              <button
                type="button"
                className="sig-button"
                data-tone={confirming.action === "cancel" ? "danger" : "primary"}
                data-solid=""
                disabled={locked || (confirming.action === "send" && !sendable)}
                onClick={confirm}
              >
                {locked
                  ? t.working
                  : confirming.action === "send"
                    ? t.confirmSendAction(confirming.recipients)
                    : confirming.action === "resume"
                      ? t.confirmResumeAction
                      : t.confirmCancelAction}
              </button>
            </div>
          </div>
        ) : (
          <>
            {draft ? (
              <>
                <button
                  type="button"
                  className="sig-button"
                  data-tone="primary"
                  data-solid=""
                  disabled={locked || !sendable}
                  onClick={() => ask("send")}
                >
                  <Send size={15} aria-hidden="true" />
                  {busy === "ask" ? t.working : t.send}
                </button>
                <button
                  type="button"
                  className="sig-button"
                  data-tone={tested ? "quiet" : "primary"}
                  disabled={locked || !status.sending.enabled}
                  onClick={() => void sendTest()}
                >
                  {busy === "test" ? t.testing : t.test}
                </button>
                <button
                  type="button"
                  className="sig-button"
                  data-tone="quiet"
                  disabled={locked}
                  onClick={() => setEditing(campaign)}
                >
                  <Pencil size={15} aria-hidden="true" />
                  {t.edit}
                </button>
              </>
            ) : null}
            {campaign.status === "paused" ? (
              <button
                type="button"
                className="sig-button"
                data-tone="primary"
                disabled={locked || !status.sending.enabled}
                onClick={() => ask("resume")}
              >
                <Play size={15} aria-hidden="true" />
                {t.resume}
              </button>
            ) : null}
            {!draft ? (
              <button
                type="button"
                className="sig-button"
                data-tone="quiet"
                disabled={locked}
                onClick={() => void load()}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {t.refresh}
              </button>
            ) : null}
            {canCancelMail(campaign) ? (
              <button
                type="button"
                className="sig-button"
                data-tone="quiet"
                disabled={locked}
                onClick={() => ask("cancel")}
              >
                {t.cancel}
              </button>
            ) : null}
          </>
        )}
      </footer>
    </div>
  )
}

function MailForm({
  campaign,
  locale,
  t,
  onSave,
  onBack,
}: {
  campaign: MailCampaign | null
  locale: MailLocale
  t: MailCopy
  onSave: (fields: MailFields) => Promise<void>
  onBack: () => void
}) {
  const id = useId()
  const [fields, setFields] = useState(() => mailFields(campaign, locale))
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const set = (key: keyof MailFields, value: string) =>
    setFields((current) => ({ ...current, [key]: value }))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!fields.subject.trim() || !fields.body.trim()) {
      setFailure(t.errors.validation_error)
      return
    }
    setPending(true)
    setFailure(null)
    try {
      await onSave({
        ...fields,
        subject: fields.subject.trim(),
        preheader: fields.preheader.trim(),
        body: fields.body.trim(),
      })
    } catch (cause) {
      if (!(cause instanceof SignalsSessionError)) setFailure(errorText(cause, t))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="sig-sheet-form" onSubmit={submit} noValidate>
      <div className="sig-sheet-body">
        <div className="sig-field">
          <label htmlFor={`${id}-subject`}>{t.subject}</label>
          <input
            id={`${id}-subject`}
            className="sig-input"
            type="text"
            maxLength={MAIL_SUBJECT_MAX}
            value={fields.subject}
            onChange={(event) => set("subject", event.target.value)}
            required
          />
        </div>
        <div className="sig-field">
          <label htmlFor={`${id}-preheader`}>{t.preheader}</label>
          <input
            id={`${id}-preheader`}
            className="sig-input"
            type="text"
            maxLength={MAIL_PREHEADER_MAX}
            value={fields.preheader}
            onChange={(event) => set("preheader", event.target.value)}
          />
        </div>
        <div className="sig-field">
          <label htmlFor={`${id}-locale`}>{t.language}</label>
          <select
            id={`${id}-locale`}
            className="sig-input"
            value={fields.locale}
            onChange={(event) => set("locale", event.target.value)}
          >
            <option value="es">{languages.es}</option>
            <option value="en">{languages.en}</option>
          </select>
        </div>
        <div className="sig-field">
          <label htmlFor={`${id}-body`}>{t.body}</label>
          <textarea
            id={`${id}-body`}
            className="sig-input"
            rows={14}
            maxLength={MAIL_BODY_MAX}
            aria-describedby={`${id}-hint`}
            value={fields.body}
            onChange={(event) => set("body", event.target.value)}
            required
          />
          <p id={`${id}-hint`} className="sig-quiet">
            {t.bodyHint}
          </p>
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
          disabled={pending}
          onClick={onBack}
        >
          {t.back}
        </button>
      </footer>
    </form>
  )
}
