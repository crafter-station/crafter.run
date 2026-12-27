import { accessEvents } from "@/lib/access-events"
import { hotReloadArchive, hotReloadUrl } from "@/lib/hot-reload-links"
import type { Locale } from "@/lib/i18n"

export const adminEvents = [...accessEvents].sort((a, b) => b.startsAt.localeCompare(a.startsAt))

export const adminEventsUrl = (lang: Locale, slug: string) => `/${lang}/admin/events/${slug}`

export function hotReloadAdminLinks(lang: Locale) {
  return [
    { title: "Hot Reload", href: hotReloadUrl(lang, "/admin") },
    { title: "Hot Reload Tour", href: hotReloadUrl(lang, "/admin/tour") },
    ...hotReloadArchive.map(({ number }) => ({
      title: `Hot Reload #${String(number).padStart(2, "0")}`,
      href: hotReloadUrl(lang, `/admin/${number}`),
    })),
  ]
}

export const adminEventsCopy: Record<
  Locale,
  { events: string; approved: string; unannounced: string }
> = {
  en: { events: "Events", approved: "approved on Luma", unannounced: "Date to be announced" },
  es: { events: "Eventos", approved: "aprobados en Luma", unannounced: "Fecha por anunciar" },
  pt: { events: "Eventos", approved: "aprovados no Luma", unannounced: "Data a anunciar" },
  zh: { events: "活动", approved: "名已在 Luma 获批", unannounced: "日期待定" },
  ja: { events: "イベント", approved: "名が Luma で承認済み", unannounced: "日程未定" },
}
