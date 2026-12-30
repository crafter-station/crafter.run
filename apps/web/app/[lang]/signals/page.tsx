import type { Metadata, Viewport } from "next"
import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import Link from "next/link"
import { notFound } from "next/navigation"

import { SignalsClient } from "@/components/signals/signals-client"
import { SignalsLoading, SignalsScreen } from "@/components/signals/signals-screen"
import { isLocale } from "@/lib/i18n"
import { signalsCopy } from "@/lib/signals-copy"
import { readSignalsRoute, signalsHref } from "@/lib/signals-route"

import "@/app/station-signals.css"
import "@/app/station-signals-hub.css"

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

/** The installed app draws under the notch and the home bar, so the safe areas have to exist. */
export const viewport: Viewport = { viewportFit: "cover" }

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const { userId } = await auth()
  const copy = signalsCopy[lang]

  if (!userId) {
    // A deep link from WhatsApp or email has to survive the Clerk round trip. Only values that
    // validate travel, so the address someone returns to is always one of ours.
    const query = await searchParams
    const target = signalsHref(
      lang,
      readSignalsRoute((key) => {
        const value = query[key]
        return Array.isArray(value) ? value[0] : value
      }),
    )
    return (
      <SignalsScreen title={copy.signedOutTitle} body={copy.signedOutBody}>
        <Link
          className="sig-cta sig-cta-lg"
          href={`/${lang}/sign-in?redirect_url=${encodeURIComponent(target)}`}
        >
          {copy.signIn}
        </Link>
        <Link className="sig-screen-home" href={`/${lang}`}>
          <span aria-hidden="true">←</span> {copy.account.home}
        </Link>
      </SignalsScreen>
    )
  }

  return (
    <Suspense fallback={<SignalsLoading brand={copy.brand} label={copy.loading} />}>
      <SignalsClient locale={lang} />
    </Suspense>
  )
}
