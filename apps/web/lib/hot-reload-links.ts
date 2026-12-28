import type { Hack0Event } from "@/lib/hack0-calendar-data"
import type { Locale } from "@/lib/i18n"

export const hotReloadArchive = [
  { number: 2, lumaCode: "hack0-5u0o" },
  { number: 1, lumaCode: "7o3puw27" },
].map((edition) => ({
  ...edition,
  title: `Hot Reload #${String(edition.number).padStart(2, "0")}`,
}))

export function hotReloadUrl(locale: Locale, path: "" | "#tour" | `/${string}` = "") {
  return `https://hotreload.crafter.run/${locale}${path}`
}

export function linkHotReloadEvent(event: Hack0Event, locale: Locale): Hack0Event {
  const code = /^https:\/\/(?:luma\.com|lu\.ma)\/([^/?#]+)\/?(?:[?#]|$)/.exec(event.url)?.[1]
  const edition = hotReloadArchive.find((item) => item.lumaCode === code)
  return edition ? { ...event, href: hotReloadUrl(locale, `/${edition.number}`) } : event
}
