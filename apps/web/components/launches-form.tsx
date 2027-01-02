"use client"

import { type FormEvent, useId, useState } from "react"
import { useLaunchesPrefill } from "@/components/launches-prefill"
import type { Locale } from "@/lib/i18n"
import {
  type SubscribeOutcome,
  sourceCandidates,
  subscribeOutcome,
} from "@/lib/launches-mail-client"
import type { LaunchesFormCopy } from "@/lib/launches-mail-copy"

export function LaunchesForm({ locale, copy }: { locale: Locale; copy: LaunchesFormCopy }) {
  const id = useId()
  // Derived, not copied: signing out clears the field instead of leaving a stale Clerk address behind.
  const prefill = useLaunchesPrefill()
  const [manualEmail, setManualEmail] = useState<string | null>(null)
  const email = manualEmail ?? prefill ?? ""
  const [state, setState] = useState<"idle" | "submitting" | SubscribeOutcome>("idle")

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (state === "submitting") return
    const data = new FormData(event.currentTarget)
    setState("submitting")
    try {
      const response = await fetch("/api/launches/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.get("email"),
          company: data.get("company"),
          locale,
          ...sourceCandidates(window.location.search),
        }),
      })
      setState(subscribeOutcome(response.status, await response.json().catch(() => null)))
    } catch {
      setState("unavailable")
    }
  }

  const done = state === "queued" || state === "deferred"
  const message =
    state === "idle" || state === "submitting"
      ? null
      : state === "rate_limited"
        ? copy.rateLimited
        : copy[state]
  const tone = done ? "subscribed" : state === "rate_limited" ? "unavailable" : state

  return (
    <form className="newsletter-form" method="post" onSubmit={onSubmit} noValidate>
      <label htmlFor={`${id}-email`}>{copy.emailLabel}</label>
      <div className="newsletter-row">
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setManualEmail(event.target.value)}
          placeholder={copy.emailPlaceholder}
          aria-invalid={state === "invalid"}
          aria-describedby={`${id}-status ${id}-consent`}
          disabled={done}
        />
        <button className="station-button" type="submit" disabled={state === "submitting" || done}>
          {state === "submitting" ? copy.submitting : copy.submit}
        </button>
      </div>
      <div className="newsletter-trap" aria-hidden="true">
        <label htmlFor={`${id}-company`}>Company</label>
        <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <p
        id={`${id}-status`}
        role="status"
        data-state={tone}
        className="newsletter-status launches-status"
      >
        {message}
      </p>
      <p id={`${id}-consent`} className="newsletter-status">
        {copy.consent}
      </p>
    </form>
  )
}
