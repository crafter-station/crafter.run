import { notFound, redirect } from "next/navigation"

import { isLocale } from "@/lib/i18n"
import { isHubSlug, signalsHref } from "@/lib/signals-route"

export const metadata = { robots: { index: false, follow: false } }

/** Keeps every meeting link already sent on WhatsApp alive. */
export default async function Page({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>
}) {
  const { lang, slug } = await params
  if (!isLocale(lang) || !isHubSlug(slug)) notFound()
  redirect(signalsHref(lang, { section: "meetings", meeting: slug }))
}
