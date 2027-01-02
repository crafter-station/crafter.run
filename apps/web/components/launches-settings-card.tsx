"use client"

import { useEffect, useRef, useState } from "react"

import { useLaunchesPrefill } from "@/components/launches-prefill"
import { type Locale, withLocale } from "@/lib/i18n"
import { launchesCtaCopy } from "@/lib/launches-cta-copy"
import { type SubscribeOutcome, subscribeOutcome } from "@/lib/launches-mail-client"
import { launchesMailCopy } from "@/lib/launches-mail-copy"

type CardOutcome = "idle" | "submitting" | SubscribeOutcome

function LaunchesSettingsOptIn({ locale, email }: { locale: Locale; email: string }) {
  const copy = launchesCtaCopy[locale].settings
  const form = launchesMailCopy[locale].form
  const [outcome, setOutcome] = useState<CardOutcome>("idle")
  const inFlight = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      inFlight.current?.abort()
      inFlight.current = null
    }
  }, [])

  const done = outcome === "queued" || outcome === "deferred"

  async function subscribe() {
    if (outcome === "submitting" || done) return
    inFlight.current?.abort()
    const controller = new AbortController()
    inFlight.current = controller
    setOutcome("submitting")
    try {
      const response = await fetch("/api/launches/subscribe", {
        method: "POST",
        keepalive: true,
        redirect: "error",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale, ref: "settings" }),
      })
      const payload = await response.json().catch(() => null)
      if (controller.signal.aborted || inFlight.current !== controller) return
      setOutcome(subscribeOutcome(response.status, payload))
    } catch {
      if (controller.signal.aborted || inFlight.current !== controller) return
      setOutcome("unavailable")
    }
  }

  const message =
    outcome === "idle" || outcome === "submitting"
      ? null
      : outcome === "rate_limited"
        ? form.rateLimited
        : form[outcome]
  const tone = done ? "subscribed" : outcome === "rate_limited" ? "unavailable" : outcome

  return (
    <>
      <p className="newsletter-status launches-links">
        {copy.subscribeAs} <strong>{email}</strong>
      </p>
      <p className="newsletter-status">{form.consent}</p>
      <div className="newsletter-row">
        <button
          className="station-button"
          type="button"
          onClick={() => void subscribe()}
          disabled={outcome === "submitting" || done}
        >
          {outcome === "submitting" ? copy.submitting : form.submit}
        </button>
      </div>
      <p className="newsletter-status launches-status" role="status" data-state={tone}>
        {message}
      </p>
      <p className="newsletter-status">{copy.note}</p>
    </>
  )
}

/**
 * The one-click opt-in on the profile settings page. The address comes from Clerk in the browser, so a
 * Clerk backend hiccup can never break the profile editor, and nothing is stored.
 */
export function LaunchesSettingsCard({ locale }: { locale: Locale }) {
  const email = useLaunchesPrefill()
  const copy = launchesCtaCopy[locale].settings

  return (
    <section className="newsletter-card home-frame" aria-labelledby="settings-launches">
      <h2 id="settings-launches" className="newsletter-heading">
        {copy.title}
      </h2>
      <p className="newsletter-status">{copy.body}</p>
      {email ? (
        <LaunchesSettingsOptIn key={email} locale={locale} email={email} />
      ) : (
        <p className="newsletter-status launches-links">
          <a href={withLocale("/launches?ref=settings", locale)}>{copy.openPage}</a>
        </p>
      )}
    </section>
  )
}
