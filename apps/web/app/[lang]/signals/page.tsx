import type { Metadata } from "next"
import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import Link from "next/link"
import { notFound } from "next/navigation"

import { SignalsClient } from "@/components/signals/signals-client"
import { BRAND_MARK_PATH } from "@/lib/brand"
import { isLocale } from "@/lib/i18n"
import { signalsCopy } from "@/lib/signals-copy"

import "@/app/station-signals.css"

/**
 * Generic on purpose: a signal link travels through WhatsApp, so the preview card
 * must never carry a title, a body or a participant name.
 */
export const metadata: Metadata = {
  title: "Crafter Signals",
  description: "Private team coordination",
  robots: { index: false, follow: false },
  openGraph: { title: "Crafter Signals", description: "Private team coordination" },
  manifest: "/signals-manifest.json",
  appleWebApp: { capable: true, title: "Crafter Signals", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
}

/** Same shape the API accepts, so a shared link can only ever point at a real signal. */
const SIGNAL_ID = /^sig_[a-z0-9]{6,24}$/

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>
  searchParams: Promise<{ signal?: string | string[] }>
}) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const { userId } = await auth()
  const copy = signalsCopy[lang]

  if (!userId) {
    // A deep link from WhatsApp or email has to survive the Clerk round trip.
    const { signal } = await searchParams
    const candidate = Array.isArray(signal) ? signal[0] : signal
    const target =
      candidate && SIGNAL_ID.test(candidate)
        ? `/${lang}/signals?signal=${candidate}`
        : `/${lang}/signals`
    return (
      <main className="sig-screen">
        <div className="sig-screen-card">
          <span className="sig-screen-mark" aria-hidden="true">
            <svg viewBox="0 0 257 257" width={36} height={36}>
              <path d={BRAND_MARK_PATH} fill="currentColor" />
            </svg>
          </span>
          <h1>{copy.signedOutTitle}</h1>
          <p>{copy.signedOutBody}</p>
          <Link
            className="sig-cta sig-cta-lg"
            href={`/${lang}/sign-in?redirect_url=${encodeURIComponent(target)}`}
          >
            {copy.signIn}
          </Link>
          <Link className="sig-screen-home" href={`/${lang}`}>
            ← crafter.run
          </Link>
        </div>
      </main>
    )
  }

  return (
    <Suspense fallback={<SignalsLoading brand={copy.brand} label={copy.loading} />}>
      <SignalsClient locale={lang} />
    </Suspense>
  )
}

function SignalsLoading({ brand, label }: { brand: string; label: string }) {
  return (
    <main className="sig-screen">
      <div className="sig-screen-card">
        <span className="sig-screen-mark" aria-hidden="true">
          <svg viewBox="0 0 257 257" width={34} height={34}>
            <path d={BRAND_MARK_PATH} fill="currentColor" />
          </svg>
        </span>
        <h1>{brand}</h1>
        <p role="status">{label}</p>
      </div>
    </main>
  )
}
