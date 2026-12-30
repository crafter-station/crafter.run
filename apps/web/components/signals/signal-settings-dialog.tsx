"use client"

import { type FormEvent, useState } from "react"
import type { SignalViewer, UpdateSignalMeRequest } from "@crafter/contracts"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import type { SignalsCopy } from "@/lib/signals-copy"

const commonZones = [
  "America/Lima",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "Asia/Shanghai",
  "UTC",
]

const phonePattern = /^\+[1-9]\d{7,14}$/

export function SignalSettingsDialog({
  open,
  onOpenChange,
  copy,
  viewer,
  save,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  copy: SignalsCopy
  viewer: SignalViewer
  save: (input: UpdateSignalMeRequest) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sig-settings">
        <SignalSettingsForm
          key={open ? "open" : "closed"}
          copy={copy}
          viewer={viewer}
          save={save}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function SignalSettingsForm({
  copy,
  viewer,
  save,
  onClose,
}: {
  copy: SignalsCopy
  viewer: SignalViewer
  save: (input: UpdateSignalMeRequest) => Promise<void>
  onClose: () => void
}) {
  const [phone, setPhone] = useState(viewer.phoneE164 ?? "")
  const [timezone, setTimezone] = useState(viewer.timezone)
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSaved(false)
    const trimmed = phone.trim()
    if (trimmed && !phonePattern.test(trimmed)) {
      setError(copy.settingsDialog.invalidPhone)
      return
    }
    setPending(true)
    try {
      await save({ phoneE164: trimmed || null, timezone: timezone.trim() })
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.settingsDialog.failed)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <DialogTitle className="sig-form-title">{copy.settingsDialog.title}</DialogTitle>
      <DialogDescription className="sig-form-description">
        {copy.settingsDialog.description}
      </DialogDescription>

      <form className="sig-form" onSubmit={submit}>
        <label className="sig-field">
          <span className="station-label">{copy.settingsDialog.phone}</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder={copy.settingsDialog.phonePlaceholder}
          />
          <span className="sig-hint">{copy.settingsDialog.phoneHint}</span>
        </label>

        <div className="sig-field">
          <label className="station-label" htmlFor="sig-timezone">
            {copy.settingsDialog.timezone}
          </label>
          <input
            id="sig-timezone"
            value={timezone}
            maxLength={64}
            onChange={(event) => setTimezone(event.target.value)}
          />
          <div className="sig-presets">
            <button
              type="button"
              className="sig-preset"
              onClick={() => setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)}
            >
              {copy.settingsDialog.useDevice}
            </button>
            {commonZones.map((zone) => (
              <button
                key={zone}
                type="button"
                className="sig-preset"
                aria-pressed={timezone === zone}
                onClick={() => setTimezone(zone)}
              >
                {zone}
              </button>
            ))}
          </div>
        </div>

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
