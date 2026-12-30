import type { Metadata } from "next"
import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import { notFound } from "next/navigation"

import { CoreLocked } from "@/components/core/core-parts"
import { Container } from "@/components/grid-container"
import { SignalsClient } from "@/components/signals/signals-client"
import { isLocale } from "@/lib/i18n"
import { signalsCopy } from "@/lib/signals-copy"

import "@/app/station-core.css"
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
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const { userId } = await auth()
  if (!userId) return <CoreLocked locale={lang} path={`/${lang}/signals`} />

  const copy = signalsCopy[lang]
  return (
    <Suspense
      fallback={<SignalsLoading brand={copy.brand} core={copy.core} label={copy.loading} />}
    >
      <SignalsClient locale={lang} />
    </Suspense>
  )
}

function SignalsLoading({ brand, core, label }: { brand: string; core: string; label: string }) {
  return (
    <main className="sig-page flex-1">
      <Container innerClassName="sig-hero">
        <p className="station-label sig-eyebrow">
          {core} <span aria-hidden="true">/</span> {brand}
        </p>
        <p className="sig-lede" role="status">
          {label}
        </p>
      </Container>
    </main>
  )
}
