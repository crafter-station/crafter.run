import { notFound, redirect } from "next/navigation"

import { isLocale } from "@/lib/i18n"
import { signalsHref } from "@/lib/signals-route"

export const metadata = { robots: { index: false, follow: false } }

/** The inventory lives inside Signals now, readable by Crew and editable by Core. */
export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  redirect(signalsHref(lang, { section: "inventory" }))
}
