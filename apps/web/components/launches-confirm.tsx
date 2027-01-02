"use client"

import Link from "next/link"
import { useState } from "react"
import { StationPageHero } from "@/components/station-page-hero"
import { type ConfirmOutcome, confirmOutcome } from "@/lib/launches-mail-client"
import type { LaunchesConfirmCopy } from "@/lib/launches-mail-copy"

export function LaunchesConfirm({
  token,
  copy,
  signupHref,
  homeHref,
}: {
  token: string | null
  copy: LaunchesConfirmCopy
  signupHref: string
  homeHref: string
}) {
  const [state, setState] = useState<"ready" | ConfirmOutcome>(token ? "ready" : "invalid")
  const [pending, setPending] = useState(false)

  async function confirm() {
    if (!token || pending) return
    setPending(true)
    try {
      const response = await fetch("/api/launches/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ token }),
      })
      setState(confirmOutcome(response.status, await response.json().catch(() => null)))
    } catch {
      setState("unavailable")
    } finally {
      setPending(false)
    }
  }

  const view = copy[state]
  const canConfirm = state === "ready" || state === "unavailable"

  return (
    <div aria-live="polite">
      <StationPageHero
        eyebrow={copy.eyebrow}
        title={view.title}
        description={view.body}
        actions={
          canConfirm ? (
            <button
              type="button"
              className="hero-cta"
              disabled={pending}
              onClick={() => void confirm()}
            >
              {pending ? copy.submitting : state === "ready" ? copy.submit : copy.retry}
            </button>
          ) : state === "confirmed" ? (
            <Link href={homeHref} className="hero-cta">
              {copy.home}
            </Link>
          ) : (
            <Link href={signupHref} className="hero-cta">
              {copy.again}
            </Link>
          )
        }
      />
    </div>
  )
}
