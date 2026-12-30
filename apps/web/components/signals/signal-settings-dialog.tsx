"use client"

import { type FormEvent, useEffect, useMemo, useState } from "react"
import { useTheme } from "next-themes"
import type {
  SignalEmailMode,
  SignalPushConfigResponse,
  SignalViewer,
  UpdateSignalMeRequest,
} from "@crafter/contracts"

import { SignalSheet } from "@/components/signals/signal-sheet"
import {
  isIOS,
  isStandalone,
  type PushOutcome,
  type PushPermission,
  type PushTestOutcome,
  pushPermission,
  pushSupported,
} from "@/lib/signals-push"
import type { SignalsCopy } from "@/lib/signals-copy"
import { deviceZone, zoneName } from "@/lib/signals-time"

const commonZones = [
  "America/Lima",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "Asia/Shanghai",
  "UTC",
]

const phonePattern = /^\+[1-9]\d{7,14}$/

const emailModes: SignalEmailMode[] = ["digest", "immediate", "off"]

const hours = Array.from({ length: 24 }, (_, hour) => hour)

const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`

/** Three plain labels for the reports people actually send; the API accepts more. */
const feedbackTypes = ["bug", "friction", "feature"] as const

type FeedbackType = (typeof feedbackTypes)[number]

export function SignalSettingsDialog({
  open,
  onOpenChange,
  copy,
  viewer,
  pushConfig,
  localPushSubscribed,
  save,
  enablePush,
  disablePush,
  testPush,
  notify,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  copy: SignalsCopy
  viewer: SignalViewer
  pushConfig: SignalPushConfigResponse | null
  localPushSubscribed: boolean
  save: (input: UpdateSignalMeRequest) => Promise<void>
  enablePush: () => Promise<PushOutcome>
  disablePush: () => Promise<PushOutcome>
  testPush: () => Promise<PushTestOutcome>
  /** Success is a toast; a problem stays next to the control that caused it. */
  notify: (message: string) => void
}) {
  return (
    <SignalSheet
      open={open}
      onOpenChange={onOpenChange}
      title={copy.settingsDialog.title}
      description={`@${viewer.handle} · ${
        viewer.role === "core" ? copy.account.roleCore : copy.account.roleCrew
      }`}
      closeLabel={copy.common.close}
    >
      <SignalSettingsForm
        key={open ? "open" : "closed"}
        copy={copy}
        viewer={viewer}
        pushConfig={pushConfig}
        localPushSubscribed={localPushSubscribed}
        save={save}
        enablePush={enablePush}
        disablePush={disablePush}
        testPush={testPush}
        notify={notify}
      />
    </SignalSheet>
  )
}

function SignalSettingsForm({
  copy,
  viewer,
  pushConfig,
  localPushSubscribed,
  save,
  enablePush,
  disablePush,
  testPush,
  notify,
}: {
  copy: SignalsCopy
  viewer: SignalViewer
  pushConfig: SignalPushConfigResponse | null
  localPushSubscribed: boolean
  save: (input: UpdateSignalMeRequest) => Promise<void>
  enablePush: () => Promise<PushOutcome>
  disablePush: () => Promise<PushOutcome>
  testPush: () => Promise<PushTestOutcome>
  notify: (message: string) => void
}) {
  const [emailMode, setEmailMode] = useState<SignalEmailMode>(viewer.emailMode)
  const [quietEnabled, setQuietEnabled] = useState(viewer.quietHoursEnabled)
  const [quietStart, setQuietStart] = useState(viewer.quietStartHour)
  const [quietEnd, setQuietEnd] = useState(viewer.quietEndHour)
  const [hidePreview, setHidePreview] = useState(viewer.hidePushPreview)
  const [phone, setPhone] = useState(viewer.phoneE164 ?? "")
  const [timezone, setTimezone] = useState(viewer.timezone)
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pushBusy, setPushBusy] = useState<null | "enable" | "disable" | "test">(null)
  const [pushError, setPushError] = useState<string | null>(null)
  const [supported, setSupported] = useState(false)
  const [permission, setPermission] = useState<PushPermission>("unsupported")
  const [iosTip, setIosTip] = useState(false)
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("friction")
  const [feedbackNote, setFeedbackNote] = useState("")
  const [feedbackBusy, setFeedbackBusy] = useState(false)
  const [feedbackReceipt, setFeedbackReceipt] = useState<string | null>(null)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => {
    setSupported(pushSupported())
    setPermission(pushPermission())
    setIosTip(isIOS() && !isStandalone())
  }, [])

  async function persist(patch: UpdateSignalMeRequest) {
    setPending(true)
    setError(null)
    setSaved(false)
    try {
      await save(patch)
      setSaved(true)
      notify(copy.toasts.settingsSaved)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.settingsDialog.failed)
      return false
    } finally {
      setPending(false)
    }
  }

  function pickEmailMode(mode: SignalEmailMode) {
    if (mode === emailMode) return
    const previous = emailMode
    setEmailMode(mode)
    void persist({ emailMode: mode }).then((ok) => {
      if (!ok) setEmailMode(previous)
    })
  }

  function toggleQuiet(enabled: boolean) {
    setQuietEnabled(enabled)
    void persist({ quietHoursEnabled: enabled }).then((ok) => {
      if (!ok) setQuietEnabled(!enabled)
    })
  }

  function toggleHidePreview(hidden: boolean) {
    setHidePreview(hidden)
    void persist({ hidePushPreview: hidden }).then((ok) => {
      if (!ok) setHidePreview(!hidden)
    })
  }

  function changeQuiet(next: { start?: number; end?: number }) {
    if (next.start !== undefined) setQuietStart(next.start)
    if (next.end !== undefined) setQuietEnd(next.end)
    void persist({
      ...(next.start !== undefined ? { quietStartHour: next.start } : {}),
      ...(next.end !== undefined ? { quietEndHour: next.end } : {}),
    })
  }

  async function runPush(kind: "enable" | "disable" | "test") {
    setPushBusy(kind)
    setPushError(null)
    if (kind === "enable") {
      const outcome = await enablePush()
      setPermission(pushPermission())
      if (outcome.ok) notify(copy.toasts.pushOn)
      else
        setPushError(
          outcome.reason === "denied"
            ? copy.settingsDialog.pushDenied
            : outcome.reason === "unavailable"
              ? copy.settingsDialog.pushUnavailable
              : copy.settingsDialog.pushError,
        )
    } else if (kind === "disable") {
      const outcome = await disablePush()
      if (outcome.ok) notify(copy.toasts.pushOff)
      else setPushError(copy.settingsDialog.pushError)
    } else {
      const outcome = await testPush()
      if (outcome.ok && outcome.delivered > 0) notify(copy.toasts.pushTest)
      else
        setPushError(outcome.ok ? copy.settingsDialog.pushTestNone : copy.settingsDialog.pushError)
    }
    setPushBusy(null)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = phone.trim()
    if (trimmed && !phonePattern.test(trimmed)) {
      setError(copy.settingsDialog.invalidPhone)
      return
    }
    await persist({ phoneE164: trimmed || null, timezone: timezone.trim() })
  }

  /** Feedback is not a setting: it sends its own request and keeps its own receipt. */
  async function sendFeedback() {
    const note = feedbackNote.trim()
    if (note.length < 5) {
      setFeedbackError(copy.settingsDialog.feedback.tooShort)
      return
    }
    setFeedbackBusy(true)
    setFeedbackError(null)
    setFeedbackReceipt(null)
    try {
      const response = await fetch("/api/signals/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: feedbackType, note }),
      })
      const body = (await response.json().catch(() => null)) as { id?: string } | null
      if (response.ok && body?.id) {
        setFeedbackReceipt(copy.settingsDialog.feedback.sent(body.id))
        setFeedbackNote("")
      } else if (response.status === 429) {
        setFeedbackError(copy.settingsDialog.feedback.limited)
      } else {
        setFeedbackError(copy.settingsDialog.feedback.failed)
      }
    } catch {
      setFeedbackError(copy.settingsDialog.feedback.failed)
    } finally {
      setFeedbackBusy(false)
    }
  }

  const canEnablePush =
    supported &&
    Boolean(pushConfig?.enabled && pushConfig.vapidPublicKey) &&
    permission !== "denied"
  const pushStatus = !supported
    ? copy.settingsDialog.pushUnsupported
    : viewer.pushSubscriptionCount > 0
      ? copy.settingsDialog.pushActive(viewer.pushSubscriptionCount)
      : !pushConfig?.enabled
        ? copy.settingsDialog.pushUnavailable
        : copy.settingsDialog.pushOff
  const emailHints: Record<SignalEmailMode, string> = {
    digest: copy.settingsDialog.emailDigestHint,
    immediate: copy.settingsDialog.emailImmediateHint,
    off: copy.settingsDialog.emailOffHint,
  }
  const emailLabels: Record<SignalEmailMode, string> = {
    digest: copy.settingsDialog.emailDigestMode,
    immediate: copy.settingsDialog.emailImmediateMode,
    off: copy.settingsDialog.emailOffMode,
  }

  const zones = useMemo(() => {
    const all =
      typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []
    const common = [...new Set([timezone, deviceZone(), ...commonZones])].filter(Boolean)
    return { common, rest: all.filter((zone) => !common.includes(zone)) }
  }, [timezone])

  function pickZone(zone: string) {
    setTimezone(zone)
    setSaved(false)
  }

  return (
    <form className="sig-sheet-form" onSubmit={submit}>
      <div className="sig-sheet-body">
        <section className="sig-section" aria-labelledby="sig-push-title">
          <div className="sig-section-head">
            <h3 id="sig-push-title">{copy.settingsDialog.pushTitle}</h3>
            <p className="sig-quiet">{pushStatus}</p>
          </div>
          {permission === "denied" ? (
            <p className="sig-quiet">{copy.settingsDialog.pushDenied}</p>
          ) : null}
          {iosTip ? <p className="sig-tip">{copy.settingsDialog.pushIosTip}</p> : null}
          <div className="sig-section-actions">
            {localPushSubscribed ? (
              <button
                type="button"
                className="sig-button"
                data-tone="quiet"
                disabled={pushBusy !== null}
                onClick={() => void runPush("disable")}
              >
                {copy.settingsDialog.pushDisable}
              </button>
            ) : (
              <button
                type="button"
                className="sig-button"
                data-tone="primary"
                disabled={pushBusy !== null || !canEnablePush}
                onClick={() => void runPush("enable")}
              >
                {pushBusy === "enable"
                  ? copy.settingsDialog.pushEnabling
                  : copy.settingsDialog.pushEnable}
              </button>
            )}
            {viewer.pushSubscriptionCount > 0 || localPushSubscribed ? (
              <button
                type="button"
                className="sig-button"
                data-tone="quiet"
                disabled={pushBusy !== null}
                onClick={() => void runPush("test")}
              >
                {pushBusy === "test"
                  ? copy.settingsDialog.pushTesting
                  : copy.settingsDialog.pushTest}
              </button>
            ) : null}
          </div>
          {pushError ? (
            <p className="sig-error" role="alert">
              {pushError}
            </p>
          ) : null}
        </section>

        <section className="sig-section" aria-labelledby="sig-email-title">
          <div className="sig-section-head">
            <h3 id="sig-email-title">{copy.settingsDialog.emailTitle}</h3>
            <p className="sig-quiet">{viewer.email ?? copy.settingsDialog.emailMissing}</p>
          </div>
          <div className="sig-segmented" role="group" aria-labelledby="sig-email-title">
            {emailModes.map((mode) => (
              <button
                key={mode}
                type="button"
                className="sig-segment"
                aria-pressed={emailMode === mode}
                disabled={pending}
                onClick={() => pickEmailMode(mode)}
              >
                {emailLabels[mode]}
              </button>
            ))}
          </div>
          <p className="sig-quiet">{emailHints[emailMode]}</p>
        </section>

        <section className="sig-section" aria-labelledby="sig-quiet-title">
          <div className="sig-section-head">
            <h3 id="sig-quiet-title">{copy.settingsDialog.quietTitle}</h3>
          </div>
          <label className="sig-switch-row">
            <span>
              {copy.settingsDialog.quietToggle}
              <span className="sig-quiet">{copy.settingsDialog.quietHint}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="sig-switch"
              checked={quietEnabled}
              disabled={pending}
              onChange={(event) => toggleQuiet(event.target.checked)}
            />
          </label>
          {quietEnabled ? (
            <div className="sig-hours">
              <label>
                <span>{copy.settingsDialog.quietFrom}</span>
                <select
                  className="sig-input"
                  value={quietStart}
                  disabled={pending}
                  onChange={(event) => changeQuiet({ start: Number(event.target.value) })}
                >
                  {hours.map((hour) => (
                    <option key={hour} value={hour}>
                      {hourLabel(hour)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{copy.settingsDialog.quietTo}</span>
                <select
                  className="sig-input"
                  value={quietEnd}
                  disabled={pending}
                  onChange={(event) => changeQuiet({ end: Number(event.target.value) })}
                >
                  {hours.map((hour) => (
                    <option key={hour} value={hour}>
                      {hourLabel(hour)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
          <label className="sig-switch-row">
            <span>{copy.settingsDialog.hidePreview}</span>
            <input
              type="checkbox"
              role="switch"
              className="sig-switch"
              checked={hidePreview}
              disabled={pending}
              onChange={(event) => toggleHidePreview(event.target.checked)}
            />
          </label>
        </section>

        <section className="sig-section" aria-labelledby="sig-contact-title">
          <div className="sig-section-head">
            <h3 id="sig-contact-title">{copy.settingsDialog.contactTitle}</h3>
          </div>
          <div className="sig-field">
            <label className="sig-label" htmlFor="sig-phone">
              {copy.settingsDialog.phone}
            </label>
            <input
              id="sig-phone"
              className="sig-input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              aria-describedby="sig-phone-hint"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                setSaved(false)
              }}
              placeholder={copy.settingsDialog.phonePlaceholder}
            />
            <p className="sig-quiet" id="sig-phone-hint">
              {copy.settingsDialog.phoneHint}
            </p>
          </div>
          <div className="sig-field">
            <label className="sig-label" htmlFor="sig-timezone">
              {copy.settingsDialog.timezone}
            </label>
            <select
              id="sig-timezone"
              className="sig-input"
              value={timezone}
              onChange={(event) => pickZone(event.target.value)}
            >
              <optgroup label={copy.settingsDialog.zonesTeam}>
                {zones.common.map((zone) => (
                  <option key={zone} value={zone}>
                    {zoneName(zone, copy.cities)}
                  </option>
                ))}
              </optgroup>
              {zones.rest.length ? (
                <optgroup label={copy.settingsDialog.zonesAll}>
                  {zones.rest.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replace(/_/g, " ")}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
            {timezone !== deviceZone() ? (
              <button
                type="button"
                className="sig-text-button"
                onClick={() => pickZone(deviceZone())}
              >
                {copy.settingsDialog.useDevice}
              </button>
            ) : null}
          </div>
        </section>

        {/* A phone header has no room for the switch the wide one shows. */}
        <section className="sig-section sig-phone-only">
          <label className="sig-switch-row">
            <span>{copy.hub.darkTheme}</span>
            <input
              type="checkbox"
              role="switch"
              className="sig-switch"
              checked={resolvedTheme !== "light"}
              onChange={(event) => setTheme(event.target.checked ? "dark" : "light")}
            />
          </label>
        </section>

        <details className="sig-feedback">
          <summary>{copy.settingsDialog.feedback.title}</summary>
          <div className="sig-feedback-body">
            <p className="sig-quiet">{copy.settingsDialog.feedback.hint}</p>
            <div
              className="sig-segmented"
              role="group"
              aria-label={copy.settingsDialog.feedback.title}
            >
              {feedbackTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  className="sig-segment"
                  aria-pressed={feedbackType === type}
                  disabled={feedbackBusy}
                  onClick={() => setFeedbackType(type)}
                >
                  {type === "bug"
                    ? copy.settingsDialog.feedback.typeBug
                    : type === "friction"
                      ? copy.settingsDialog.feedback.typeFriction
                      : copy.settingsDialog.feedback.typeIdea}
                </button>
              ))}
            </div>
            <div className="sig-field">
              <label className="sig-label" htmlFor="sig-feedback-note">
                {copy.settingsDialog.feedback.noteLabel}
              </label>
              <textarea
                id="sig-feedback-note"
                className="sig-input"
                rows={3}
                maxLength={2000}
                value={feedbackNote}
                disabled={feedbackBusy}
                placeholder={copy.settingsDialog.feedback.notePlaceholder}
                onChange={(event) => {
                  setFeedbackNote(event.target.value)
                  setFeedbackReceipt(null)
                  setFeedbackError(null)
                }}
              />
            </div>
            <div className="sig-section-actions">
              <button
                type="button"
                className="sig-button"
                disabled={feedbackBusy}
                onClick={() => void sendFeedback()}
              >
                {feedbackBusy
                  ? copy.settingsDialog.feedback.sending
                  : copy.settingsDialog.feedback.send}
              </button>
              {feedbackReceipt ? (
                <p className="sig-quiet" role="status">
                  {feedbackReceipt}
                </p>
              ) : null}
            </div>
            {feedbackError ? (
              <p className="sig-error" role="alert">
                {feedbackError}
              </p>
            ) : null}
          </div>
        </details>
      </div>

      <footer className="sig-sheet-foot">
        {error ? (
          <p className="sig-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="sig-cta sig-cta-lg" disabled={pending}>
          {pending
            ? copy.settingsDialog.saving
            : saved
              ? copy.settingsDialog.saved
              : copy.settingsDialog.save}
        </button>
      </footer>
    </form>
  )
}
