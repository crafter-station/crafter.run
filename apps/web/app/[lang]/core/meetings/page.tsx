import { notFound, redirect } from "next/navigation"

import { isLocale } from "@/lib/i18n"
import { signalsHref } from "@/lib/signals-route"

export const metadata = { robots: { index: false, follow: false } }

/** Meetings live inside Signals now. The app checks who is looking, as this page used to. */
export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  redirect(signalsHref(lang, { section: "meetings" }))
}
