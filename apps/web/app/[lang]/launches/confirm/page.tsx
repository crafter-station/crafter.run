import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { SectionGap } from "@/components/grid-container"
import { LaunchesConfirm } from "@/components/launches-confirm"
import { isLocale, withLocale } from "@/lib/i18n"
import { parseConfirmToken } from "@/lib/launches-mail"
import { launchesMailCopy } from "@/lib/launches-mail-copy"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>
}): Promise<Metadata> {
  const { lang } = await params
  if (!isLocale(lang)) return {}
  const t = launchesMailCopy[lang].confirm
  return {
    title: `${t.ready.title} | Crafter Station`,
    description: t.ready.body,
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  }
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const token = parseConfirmToken((await searchParams).token)

  return (
    <main className="flex-1">
      <LaunchesConfirm
        token={token}
        copy={launchesMailCopy[lang].confirm}
        signupHref={withLocale("/launches", lang)}
        homeHref={withLocale("/", lang)}
      />
      <SectionGap />
    </main>
  )
}
