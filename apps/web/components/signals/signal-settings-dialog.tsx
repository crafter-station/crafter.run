"use client"

import { type FormEvent, useEffect, useState } from "react"
import type {
  SignalEmailMode,
  SignalPushConfigResponse,
  SignalViewer,
  UpdateSignalMeRequest,
} from "@crafter/contracts"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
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
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sig-settings">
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
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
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
  onClose,
}: {
  copy: SignalsCopy
  viewer: SignalViewer
  pushConfig: SignalPushConfigResponse | null
  localPushSubscribed: boolean
  save: (input: UpdateSignalMeRequest) => Promise<void>
  enablePush: () => Promise<PushOutcome>
  disablePush: () => Promise<PushOutcome>
  testPush: () => Promise<PushTestOutcome>
  onClose: () => void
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
  const [pushNote, setPushNote] = useState<string | null>(null)
  const [pushError, setPushError] = useState<string | null>(null)
  const [supported, setSupported] = useState(false)
  const [permission, setPermission] = useState<PushPermission>("unsupported")
  const [iosTip, setIosTip] = useState(false)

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
    setPushNote(null)
    setPushError(null)
    if (kind === "enable") {
      const outcome = await enablePush()
      setPermission(pushPermission())
      if (outcome.ok) setPushNote(copy.settingsDialog.pushActive(outcome.count))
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
      if (outcome.ok) setPushNote(copy.settingsDialog.pushOff)
      else setPushError(copy.settingsDialog.pushError)
    } else {
      const outcome = await testPush()
      if (outcome.ok)
        setPushNote(
          outcome.delivered > 0
            ? copy.settingsDialog.pushTestSent(outcome.delivered)
            : copy.settingsDialog.pushTestNone,
        )
      else setPushError(copy.settingsDialog.pushError)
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

  return (
    <>
      <DialogTitle className="sig-form-title">{copy.settingsDialog.title}</DialogTitle>
      <DialogDescription className="sig-form-description">
        {copy.settingsDialog.description}
      </DialogDescription>

      <form className="sig-form" onSubmit={submit}>
        <section className="sig-section" aria-labelledby="sig-push-title">
          <h3 className="sig-section-title" id="sig-push-title">
            {copy.settingsDialog.pushTitle}
          </h3>
          <p className="sig-hint">{pushStatus}</p>
          {permission === "denied" ? (
            <p className="sig-hint">{copy.settingsDialog.pushDenied}</p>
          ) : null}
          {iosTip ? <p className="sig-hint">{copy.settingsDialog.pushIosTip}</p> : null}
          <div className="sig-form-actions">
            {viewer.pushSubscriptionCount > 0 || localPushSubscribed ? (
              <button
                type="button"
                className="sig-action"
                data-variant={localPushSubscribed ? "primary" : "quiet"}
                disabled={pushBusy !== null}
                onClick={() => void runPush("test")}
              >
                {pushBusy === "test"
                  ? copy.settingsDialog.pushTesting
                  : copy.settingsDialog.pushTest}
              </button>
            ) : null}
            {localPushSubscribed ? (
              <button
                type="button"
                className="sig-action"
                data-variant="quiet"
                disabled={pushBusy !== null}
                onClick={() => void runPush("disable")}
              >
                {copy.settingsDialog.pushDisable}
              </button>
            ) : (
              <button
                type="button"
                className="sig-action"
                data-variant="primary"
                disabled={pushBusy !== null || !canEnablePush}
                onClick={() => void runPush("enable")}
              >
                {pushBusy === "enable"
                  ? copy.settingsDialog.pushEnabling
                  : copy.settingsDialog.pushEnable}
              </button>
            )}
          </div>
          {pushNote ? (
            <p className="sig-hint" role="status">
              {pushNote}
            </p>
          ) : null}
          {pushError ? (
            <p className="sig-error" role="alert">
              {pushError}
            </p>
          ) : null}
        </section>

        <section className="sig-section" aria-labelledby="sig-email-title">
          <h3 className="sig-section-title" id="sig-email-title">
            {copy.settingsDialog.emailTitle}
          </h3>
          <p className="sig-hint">{viewer.email ?? copy.settingsDialog.emailMissing}</p>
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
          <p className="sig-hint">{emailHints[emailMode]}</p>
        </section>

        <section className="sig-section" aria-labelledby="sig-quiet-title">
          <h3 className="sig-section-title" id="sig-quiet-title">
            {copy.settingsDialog.quietTitle}
          </h3>
          <label className="sig-toggle">
            <input
              type="checkbox"
              checked={quietEnabled}
              disabled={pending}
              onChange={(event) => toggleQuiet(event.target.checked)}
            />
            <span>{copy.settingsDialog.quietToggle}</span>
          </label>
          {quietEnabled ? (
            <div className="sig-hours">
              <label>
                <span className="sig-hint">{copy.settingsDialog.quietFrom}</span>
                <select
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
                <span className="sig-hint">{copy.settingsDialog.quietTo}</span>
                <select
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
          <label className="sig-toggle">
            <input
              type="checkbox"
              checked={hidePreview}
              disabled={pending}
              onChange={(event) => toggleHidePreview(event.target.checked)}
            />
            <span>{copy.settingsDialog.hidePreview}</span>
          </label>

          <label className="sig-field">
            <span className="sig-hint">{copy.settingsDialog.phone}</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                setSaved(false)
              }}
              placeholder={copy.settingsDialog.phonePlaceholder}
            />
          </label>

          <div className="sig-field">
            <label className="sig-hint" htmlFor="sig-timezone">
              {copy.settingsDialog.timezone}
            </label>
            <input
              id="sig-timezone"
              value={timezone}
              maxLength={64}
              onChange={(event) => {
                setTimezone(event.target.value)
                setSaved(false)
              }}
            />
            <div className="sig-presets">
              <button
                type="button"
                className="sig-preset"
                onClick={() => {
                  setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
                  setSaved(false)
                }}
              >
                {copy.settingsDialog.useDevice}
              </button>
              {commonZones.map((zone) => (
                <button
                  key={zone}
                  type="button"
                  className="sig-preset"
                  aria-pressed={timezone === zone}
                  onClick={() => {
                    setTimezone(zone)
                    setSaved(false)
                  }}
                >
                  {zone}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error ? (
          <p className="sig-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="sig-form-actions">
          <button type="submit" className="sig-action" data-variant="primary" disabled={pending}>
            {pending
              ? copy.settingsDialog.saving
              : saved
                ? copy.settingsDialog.saved
                : copy.settingsDialog.save}
          </button>
          <button type="button" className="sig-ghost" onClick={onClose}>
            {copy.common.close}
          </button>
        </div>
      </form>
    </>
  )
}
