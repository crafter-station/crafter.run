import type { LaunchStatus, SignalAssetKind } from "@crafter/contracts"

import type { Locale } from "@/lib/i18n"
import type { SignalTab } from "@/lib/signals-copy"
import { assetKinds } from "@/lib/signals-inventory"

/** The five places inside the Signals app. The address bar names one, so a link opens it again. */
export const hubSections = ["signals", "launches", "meetings", "inventory", "treasury"] as const
export type HubSection = (typeof hubSections)[number]

/** What narrows a list. Each section reads the ones it has and leaves the rest at their default. */
export type SectionFilters = {
  q: string
  tab: SignalTab
  status: LaunchStatus | "all"
  scope: "upcoming" | "all"
  kind: SignalAssetKind | "all"
  unverified: boolean
}

export const noFilters: SectionFilters = {
  q: "",
  tab: "teToca",
  status: "all",
  scope: "upcoming",
  kind: "all",
  unverified: false,
}

const tabNames: Record<Exclude<SignalTab, "teToca">, string> = {
  updates: "updates",
  abiertos: "open",
  esperando: "waiting",
  cerradas: "closed",
}
const launchStatuses = [
  "draft",
  "published",
  "paused",
  "dropped",
] as const satisfies readonly LaunchStatus[]
const MAX_QUERY = 120

const cleanQuery = (value: string | null | undefined) => (value ?? "").trim().slice(0, MAX_QUERY)

export type SignalsRoute = SectionFilters & {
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
  const launches = section === "launches"
  const inventory = section === "inventory"
  const tabs = Object.keys(tabNames) as (keyof typeof tabNames)[]
  return {
    section,
    q: cleanQuery(read("q")),
    tab: (section === "signals" && tabs.find((key) => tabNames[key] === read("tab"))) || "teToca",
    status: (launches && launchStatuses.find((value) => value === read("status"))) || "all",
    scope: launches && read("scope") === "all" ? "all" : "upcoming",
    kind: (inventory && assetKinds.find((value) => value === read("kind"))) || "all",
    unverified: inventory && read("unverified") === "1",
    signal: section === "signals" && signal && SIGNAL_ID.test(signal) ? signal : null,
    launch: section === "launches" && isHubSlug(launch) ? launch : null,
    meeting: section === "meetings" && isHubSlug(meeting) ? meeting : null,
    asset: section === "inventory" && isHubSlug(asset) ? asset : null,
  }
}

/**
 * What the team searches and opens in Signals is its own business, so analytics gets the bare page,
 * and so does the sign-in that carries the way back.
 */
export function bareSignalsEvent<T extends { url: string }>(event: T): T {
  const [page] = event.url.split(/[?#]/)
  return /\/(?:signals|sign-(?:in|up)(?:\/.*)?)\/?$/.test(page) ? { ...event, url: page } : event
}

/** The one address of a place in the app. Defaults stay out, so the inbox is as bare as it was. */
export function signalsHref(locale: Locale | string, route: Partial<SignalsRoute> = {}) {
  const query = new URLSearchParams()
  const search = cleanQuery(route.q)
  if (route.section && route.section !== "signals") query.set("section", route.section)
  else if (route.tab && route.tab !== "teToca") query.set("tab", tabNames[route.tab])
  if (search) query.set("q", search)
  if (route.section === "launches") {
    if (route.status && route.status !== "all") query.set("status", route.status)
    if (route.scope === "all") query.set("scope", "all")
    if (route.launch) query.set("launch", route.launch)
  } else if (route.section === "meetings") {
    if (route.meeting) query.set("meeting", route.meeting)
  } else if (route.section === "inventory") {
    if (route.kind && route.kind !== "all") query.set("kind", route.kind)
    if (route.unverified) query.set("unverified", "1")
    if (route.asset) query.set("asset", route.asset)
  } else if (route.section !== "treasury" && route.signal) query.set("signal", route.signal)
  const params = query.toString()
  return `/${locale}/signals${params ? `?${params}` : ""}`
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
