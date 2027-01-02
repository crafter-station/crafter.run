import type { Locale } from "@/lib/i18n"

/** The five places inside the Signals app. The address bar names one, so a link opens it again. */
export const hubSections = ["signals", "launches", "meetings", "inventory", "treasury"] as const
export type HubSection = (typeof hubSections)[number]

export type SignalsRoute = {
  section: HubSection
  signal: string | null
  launch: string | null
  meeting: string | null
  asset: string | null
}

/** Same shapes the API accepts, so a shared link can only ever point at something real. */
const SIGNAL_ID = /^sig_[a-z0-9]{6,24}$/
const HUB_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function isHubSlug(value: string | null | undefined): value is string {
  return Boolean(value) && value!.length >= 2 && value!.length <= 120 && HUB_SLUG.test(value!)
}

/** Reads a query string and keeps only what validates. Everything else falls back to the inbox. */
export function readSignalsRoute(read: (key: string) => string | null | undefined): SignalsRoute {
  const wanted = read("section")
  const signal = read("signal")
  const launch = read("launch")
  const meeting = read("meeting")
  const asset = read("asset")
  const section = hubSections.find((value) => value === wanted) ?? "signals"
  return {
    section,
    signal: section === "signals" && signal && SIGNAL_ID.test(signal) ? signal : null,
    launch: section === "launches" && isHubSlug(launch) ? launch : null,
    meeting: section === "meetings" && isHubSlug(meeting) ? meeting : null,
    asset: section === "inventory" && isHubSlug(asset) ? asset : null,
  }
}

/** The one address of a place in the app. The inbox stays bare, the way links to it always were. */
export function signalsHref(locale: Locale | string, route: Partial<SignalsRoute> = {}) {
  const query = new URLSearchParams()
  if (route.section === "launches") {
    query.set("section", "launches")
    if (route.launch) query.set("launch", route.launch)
  } else if (route.section === "meetings") {
    query.set("section", "meetings")
    if (route.meeting) query.set("meeting", route.meeting)
  } else if (route.section === "inventory") {
    query.set("section", "inventory")
    if (route.asset) query.set("asset", route.asset)
  } else if (route.section === "treasury") {
    query.set("section", "treasury")
  } else if (route.signal) query.set("signal", route.signal)
  const search = query.toString()
  return `/${locale}/signals${search ? `?${search}` : ""}`
}

const SITE = "https://crafter.run"

/** Absolute and canonical: this is what a signal stores as its source and what WhatsApp carries. */
export function launchUrl(locale: Locale | string, slug: string) {
  return `${SITE}${signalsHref(locale, { section: "launches", launch: slug })}`
}

export function meetingUrl(locale: Locale | string, slug: string) {
  return `${SITE}${signalsHref(locale, { section: "meetings", meeting: slug })}`
}

export function assetUrl(locale: Locale | string, slug: string) {
  return `${SITE}${signalsHref(locale, { section: "inventory", asset: slug })}`
}

/**
 * A signal's source link, when it points back into this app: opening it is a change of section,
 * not a new tab. Understands the addresses meetings had before they moved here.
 */
export function hubTargetFromUrl(
  value: string | null,
  origin: string | null,
): { section: "launches" | "meetings" | "inventory"; slug: string } | null {
  if (!value) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (![SITE, "https://www.crafter.run", origin].includes(url.origin)) return null
  const legacy = /^(?:\/[a-z]{2})?\/core\/meetings\/([a-z0-9-]+)\/?$/.exec(url.pathname)
  if (legacy) return isHubSlug(legacy[1]) ? { section: "meetings", slug: legacy[1] } : null
  if (!/^(?:\/[a-z]{2})?\/signals\/?$/.test(url.pathname)) return null
  const route = readSignalsRoute((key) => url.searchParams.get(key))
  if (route.launch) return { section: "launches", slug: route.launch }
  if (route.meeting) return { section: "meetings", slug: route.meeting }
  if (route.asset) return { section: "inventory", slug: route.asset }
  return null
}
