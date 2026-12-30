/** Clock helpers for a team spread over several zones. Pure, so the tests can pin them. */

const formatters = new Map<string, Intl.DateTimeFormat>()

/** A zone is free text in the database, so a bad value must never take the page down. */
export function safeZone(zone: string): string {
  try {
    formatter("en-GB", { timeZone: zone })
    return zone
  } catch {
    return "UTC"
  }
}

function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  const cached = formatters.get(key)
  if (cached) return cached
  const created = new Intl.DateTimeFormat(locale, options)
  formatters.set(key, created)
  return created
}

export function deviceZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Calendar day in a zone, as a sortable key. */
export function dayKey(date: Date, zone: string) {
  return formatter("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: safeZone(zone),
  }).format(date)
}

export function zoneTime(date: Date, zone: string) {
  return formatter("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: safeZone(zone),
  }).format(date)
}

/** Night is the default quiet window (22:00 to 08:00): the hours a ping would wake someone. */
export function isNight(date: Date, zone: string) {
  const hour = Number(zoneTime(date, zone).slice(0, 2))
  return hour >= 22 || hour < 8
}

export function zoneName(zone: string, cities: Record<string, string>) {
  const known = cities[zone]
  if (known) return known
  const parts = zone.split("/")
  return (parts[parts.length - 1] ?? zone).replace(/_/g, " ")
}

/** Day and time in one short label, e.g. "jue, 1 ene, 20:00". History does without the weekday. */
export function shortMoment(date: Date, locale: string, zone: string, weekday = true) {
  return formatter(locale, {
    ...(weekday ? { weekday: "short" } : {}),
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: safeZone(zone),
  }).format(date)
}

export function shortDay(date: Date, locale: string, zone: string) {
  return formatter(locale, { day: "numeric", month: "short", timeZone: safeZone(zone) }).format(
    date,
  )
}

/** Up to `limit` zones showing different times, the viewer's first. */
export function teamZones(viewerZone: string, zones: readonly string[], now: Date, limit = 3) {
  const seen = new Set<string>()
  const list: string[] = []
  for (const zone of [viewerZone, ...zones]) {
    if (!zone) continue
    const clock = `${dayKey(now, zone)} ${zoneTime(now, zone)}`
    if (seen.has(clock)) continue
    seen.add(clock)
    list.push(zone)
    if (list.length === limit) break
  }
  return list
}

/** "martes, 23 de diciembre de 2026", for the one place a full date earns its room. */
export function longDay(date: Date, locale: string, zone: string) {
  return formatter(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: safeZone(zone),
  }).format(date)
}

/** Day and month apart, for a calendar tile. */
export function dateParts(date: Date, locale: string, zone: string) {
  const timeZone = safeZone(zone)
  const parts = formatter(locale, { day: "numeric", month: "short", timeZone }).formatToParts(date)
  const part = (type: "day" | "month") => parts.find((entry) => entry.type === type)?.value ?? ""
  const month = part("month").replace(/\.$/, "")
  return {
    day: part("day"),
    // Chinese and Japanese give the bare number here and say "月" in the literal after it.
    month: /^\d+$/.test(month) ? `${month}月` : month,
    full: longDay(date, locale, zone),
  }
}
