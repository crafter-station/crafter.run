import {
  LAUNCH_DEFAULT_RECAP_HOURS,
  LAUNCH_DEFAULT_TEASER_DAYS,
  LAUNCH_LIVE_HOURS,
  LAUNCH_RESERVED_SLUGS,
  isSafePublicHttpsUrl,
  type LaunchMilestone,
  type LaunchPhase,
  type LaunchStage,
  type LaunchStatus,
  type PublicLaunchItem,
  type SignalLaunchSummary,
} from "@crafter/contracts"
import type { launches } from "@crafter/db/schema"

import { isCoreSignalViewer, type CoreSignalViewer } from "./signals-core"

export type LaunchRow = typeof launches.$inferSelect

const PACIFIC = "America/Los_Angeles"
const LIMA = "America/Lima"
const MINUTE_MS = 60_000
const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS
export const MAX_SIGNALS_PER_SYNC_RUN = 5
export const LAUNCH_SYSTEM_AUTHOR_ID = "system:launches"
export const LAUNCH_SYSTEM_MEMBER = {
  handle: "lanzamientos",
  displayName: "Lanzamientos",
} as const

const pacificFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: PACIFIC,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})

const limaFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: LIMA,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})

function wallClock(formatter: Intl.DateTimeFormat, instant: Date): string {
  const parts = Object.fromEntries(
    formatter.formatToParts(instant).map(({ type, value }) => [type, value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export function productHuntDay(instant: Date | string): string {
  const date = typeof instant === "string" ? new Date(instant) : instant
  return wallClock(pacificFormatter, date).slice(0, 10)
}

export function limaDay(instant: Date | string): string {
  const date = typeof instant === "string" ? new Date(instant) : instant
  return wallClock(limaFormatter, date).slice(0, 10)
}

export function limaHour(instant: Date): number {
  return Number(wallClock(limaFormatter, instant).slice(11, 13))
}

/** Product Hunt days begin at 00:01 America/Los_Angeles (08:01Z PST, 07:01Z PDT). */
export function productHuntLaunchAt(day: string): Date {
  const target = `${day}T00:01`
  for (const offsetHours of [7, 8]) {
    const instant = new Date(Date.parse(`${target}Z`) + offsetHours * 60 * MINUTE_MS)
    if (wallClock(pacificFormatter, instant) === target) return instant
  }
  throw new Error(`Invalid Product Hunt day: ${day}`)
}

export type LaunchTiming = {
  targetDate: string | null
  launchAt: string | null
  teaserAt: string | null
  liveUntil: string | null
  recapUntil: string | null
  eventAt: string | null
  teaserDays: number | null
  recapHours: number | null
}

export function computeLaunchTiming(
  row: Pick<LaunchRow, "targetDate" | "launchAt" | "eventAt" | "teaserDays" | "recapHours">,
  defaultTeaserDays: number = LAUNCH_DEFAULT_TEASER_DAYS,
): LaunchTiming {
  const launchInstant = row.launchAt
    ? new Date(row.launchAt)
    : row.targetDate
      ? productHuntLaunchAt(row.targetDate)
      : null
  const targetDate = row.targetDate ?? (launchInstant ? productHuntDay(launchInstant) : null)
  if (!launchInstant || Number.isNaN(launchInstant.getTime())) {
    return {
      targetDate,
      launchAt: null,
      teaserAt: null,
      liveUntil: null,
      recapUntil: null,
      eventAt: row.eventAt ? new Date(row.eventAt).toISOString() : null,
      teaserDays: row.teaserDays,
      recapHours: row.recapHours,
    }
  }
  const teaserDays = row.teaserDays ?? defaultTeaserDays
  const recapHours = row.recapHours ?? LAUNCH_DEFAULT_RECAP_HOURS
  const launchMs = launchInstant.getTime()
  const teaserMs = launchMs - teaserDays * DAY_MS
  const liveUntilMs = launchMs + LAUNCH_LIVE_HOURS * HOUR_MS
  const recapUntilMs = liveUntilMs + recapHours * HOUR_MS
  return {
    targetDate,
    launchAt: launchInstant.toISOString(),
    teaserAt: new Date(teaserMs).toISOString(),
    liveUntil: new Date(liveUntilMs).toISOString(),
    recapUntil: new Date(recapUntilMs).toISOString(),
    eventAt: row.eventAt ? new Date(row.eventAt).toISOString() : null,
    teaserDays: row.teaserDays,
    recapHours: row.recapHours,
  }
}

/** Exact half-open [start, end) parity with LaunchCard select-cards.ts and launch-status.ts. */
export function computeLaunchPhase(now: Date, timing: LaunchTiming): LaunchPhase | null {
  if (!timing.launchAt || !timing.teaserAt || !timing.liveUntil || !timing.recapUntil) return null
  const t = now.getTime()
  const teaserAt = Date.parse(timing.teaserAt)
  const launchAt = Date.parse(timing.launchAt)
  const liveUntil = Date.parse(timing.liveUntil)
  const recapUntil = Date.parse(timing.recapUntil)
  if (t < teaserAt) return "scheduled"
  if (t < launchAt) return "teaser"
  if (t < liveUntil) return "live"
  if (t < recapUntil) return "recap"
  return "ended"
}

export function isLaunchExpired(now: Date, timing: LaunchTiming): boolean {
  if (!timing.recapUntil) return false
  return now.getTime() >= Date.parse(timing.recapUntil)
}

export function deriveLaunchStage(input: {
  status: LaunchStatus
  phase: LaunchPhase | null
  shipStatus: string | null
}): LaunchStage {
  if (input.status === "dropped") return "dropped"
  if (input.status === "paused") return "paused"
  if (input.status === "draft") return "draft"
  if (input.shipStatus === "published" && (input.phase === "recap" || input.phase === "ended")) {
    return "shipped"
  }
  return input.phase ?? "scheduled"
}

/** Mirrors LaunchCard missingForPublish plus targetDate so every published launch renders cleanly. */
export function missingForLaunchPublish(candidate: {
  name?: string | null
  slug?: string | null
  targetDate?: string | null
  taglineEs?: string | null
  websiteUrl?: string | null
  teaserUrl?: string | null
  productHuntUrl?: string | null
}): string[] {
  const missing: string[] = []
  if (!candidate.name?.trim()) missing.push("name")
  if (!candidate.slug?.trim()) missing.push("slug")
  if (!candidate.targetDate?.trim()) missing.push("targetDate")
  if (!candidate.taglineEs?.trim()) missing.push("taglineEs")
  const hasWebsite = Boolean(candidate.websiteUrl?.trim())
  const hasBothPhLinks = Boolean(candidate.teaserUrl?.trim() && candidate.productHuntUrl?.trim())
  if (!hasWebsite && !hasBothPhLinks) missing.push("websiteUrl")
  return missing
}

export function hasLaunchDateDrift(
  row: Pick<LaunchRow, "targetDate" | "launchAt" | "eventAt">,
): boolean {
  if (!row.eventAt) return false
  const phDay = row.launchAt ? productHuntDay(row.launchAt) : row.targetDate
  if (!phDay) return false
  return phDay !== limaDay(row.eventAt)
}

export function canReadLaunch(viewer: CoreSignalViewer, row: Pick<LaunchRow, "status">): boolean {
  if (!viewer.active) return false
  if (isCoreSignalViewer(viewer)) return true
  return row.status === "published"
}

function isoOrNull(value: string | null): string | null {
  return value === null ? null : new Date(value).toISOString()
}

/** Explicit field allowlist for GET /v1/launches/public. Never spreads the DB row. */
export function projectPublicLaunch(
  row: LaunchRow,
  defaultTeaserDays: number = LAUNCH_DEFAULT_TEASER_DAYS,
): PublicLaunchItem | null {
  if (row.status !== "published") return null
  if (!row.launchAt || !row.taglineEs) return null
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    logoUrl: row.logoUrl,
    coverUrl: row.coverUrl,
    accentColor: row.accentColor,
    websiteUrl: row.websiteUrl,
    teaserUrl: row.teaserUrl,
    productHuntUrl: row.productHuntUrl,
    launchAt: new Date(row.launchAt).toISOString(),
    eventAt: isoOrNull(row.eventAt),
    eventUrl: row.eventUrl,
    teaserDays: row.teaserDays ?? defaultTeaserDays,
    recapHours: row.recapHours,
    liveHours: LAUNCH_LIVE_HOURS,
    priority: row.priority,
    copy: {
      es: {
        tagline: row.taglineEs,
        description: row.descriptionEs,
      },
      en: row.taglineEn
        ? {
            tagline: row.taglineEn,
            description: row.descriptionEn,
          }
        : null,
    },
    updatedAt: new Date(row.updatedAt).toISOString(),
  }
}

export type LaunchProjectionContext = {
  ownersByClerkId: Readonly<Record<string, { handle: string; displayName: string }>>
  shipsById: Readonly<Record<string, { id: string; slug: string; name: string; status: string }>>
  now: Date
  defaultTeaserDays?: number
}

export function projectLaunchForViewer(
  viewer: CoreSignalViewer,
  row: LaunchRow,
  context: LaunchProjectionContext,
): SignalLaunchSummary {
  const core = isCoreSignalViewer(viewer)
  const timing = computeLaunchTiming(row, context.defaultTeaserDays)
  const phase = row.status === "published" ? computeLaunchPhase(context.now, timing) : null
  const rawShip = row.shipId ? (context.shipsById[row.shipId] ?? null) : null
  const ship = rawShip && (core || rawShip.status === "published") ? rawShip : null
  const owner = row.ownerId ? (context.ownersByClerkId[row.ownerId] ?? null) : null
  const status = row.status as LaunchStatus
  const stage = deriveLaunchStage({
    status,
    phase,
    shipStatus: ship?.status ?? null,
  })
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    status,
    stage,
    phase,
    origin: row.origin as SignalLaunchSummary["origin"],
    owner,
    makerName: row.makerName,
    priority: row.priority,
    dates: timing,
    media: {
      logoUrl: row.logoUrl,
      coverUrl: row.coverUrl,
      accentColor: row.accentColor,
    },
    copy: {
      taglineEs: row.taglineEs,
      taglineEn: row.taglineEn,
      descriptionEs: row.descriptionEs,
      descriptionEn: row.descriptionEn,
    },
    links: {
      websiteUrl: row.websiteUrl,
      teaserUrl: row.teaserUrl,
      productHuntUrl: row.productHuntUrl,
      repoUrl: row.repoUrl,
      eventUrl: row.eventUrl,
      lumaEventId: row.lumaEventId,
      ship: ship
        ? {
            id: ship.id,
            slug: ship.slug,
            name: ship.name,
            status: ship.status,
            mode: (row.shipLinkMode as "auto" | "manual" | null) ?? "manual",
          }
        : null,
    },
    flags: {
      drift: hasLaunchDateDrift(row),
      noOwner: row.ownerId === null,
      slugLocked: row.publishedAt !== null,
    },
    missingForPublish: missingForLaunchPublish(row),
    notes: core ? row.notes : null,
    publishedAt: isoOrNull(row.publishedAt),
    publishedBy: row.publishedBy,
    droppedAt: isoOrNull(row.droppedAt),
    dropReason: core ? row.dropReason : null,
    version: row.version,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  }
}

const ANSI_CSI_PATTERN = new RegExp(`${String.fromCharCode(0x1b)}\\[[0-9;?]*[ -/]*[@-~]`, "g")

/** Strip ANSI escape sequences, C0/C1 controls, and bidi overrides from external strings. */
export function sanitizeUpstreamText(raw: string, maxLength: number): string {
  const withoutAnsi = raw.normalize("NFC").replace(ANSI_CSI_PATTERN, "")
  let out = ""
  for (const ch of withoutAnsi) {
    const code = ch.codePointAt(0) ?? 0
    const isControl = code <= 0x1f || (code >= 0x7f && code <= 0x9f)
    const isBidi = (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069)
    out += isControl || isBidi ? " " : ch
  }
  return out.replace(/\s+/g, " ").trim().slice(0, maxLength)
}

export function sanitizeImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!isSafePublicHttpsUrl(trimmed)) return null
  try {
    const pathname = new URL(trimmed).pathname.toLowerCase()
    if (pathname.endsWith(".svg")) return null
    return trimmed
  } catch {
    return null
  }
}

export function sanitizeHexColor(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim().toLowerCase()
  return /^#[0-9a-f]{6}$/.test(trimmed) ? trimmed : null
}

const LUMA_STOP_WORDS = /\b(launch\s+day|lanzamiento|launch|day|meet|crafter\s+station|crafter)\b/gi

export function compactLaunchName(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(LUMA_STOP_WORDS, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

export function cleanLaunchDisplayName(raw: string): string {
  const cleaned = sanitizeUpstreamText(raw, 80)
    .replace(/\s+launch\s+day$/i, "")
    .replace(/\s+lanzamiento$/i, "")
    .trim()
  return cleaned.length > 0 ? cleaned.slice(0, 80) : sanitizeUpstreamText(raw, 80)
}

export function slugFromLaunchName(raw: string): string {
  const base = cleanLaunchDisplayName(raw)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 52)
    .replace(/-+$/g, "")
  if (base.length >= 2) return base
  return `launch-${base || "item"}`
}

export function allocateUniqueSlug(baseSlug: string, taken: ReadonlySet<string>): string {
  const cleanBase = baseSlug.replace(/^-+|-+$/g, "") || "launch-item"
  const isTaken = (slug: string) =>
    taken.has(slug) || (LAUNCH_RESERVED_SLUGS as readonly string[]).includes(slug)
  if (!isTaken(cleanBase)) return cleanBase
  for (let suffix = 2; suffix < 1000; suffix += 1) {
    const prefix = cleanBase.slice(0, 56 - String(suffix).length).replace(/-+$/g, "")
    const candidate = `${prefix || "launch"}-${suffix}`
    if (!isTaken(candidate)) return candidate
  }
  throw new Error(`Could not allocate a unique slug for ${baseSlug}`)
}

export type PlannedLaunchSignal = {
  launchId: string
  slug: string
  milestone: LaunchMilestone
  discriminator: string
  toKind: "user" | "group"
  toTarget: string
  ask: "do" | "confirm"
  title: string
  body: string
  dueAt: string
}

export type MilestonePlanResult = {
  planned: PlannedLaunchSignal[]
  budgetExceeded: boolean
  skippedCount: number
}

export function launchSignalKey(
  launchId: string,
  milestone: LaunchMilestone,
  discriminator: string,
): string {
  return `${launchId}:${milestone}:${discriminator}`
}

export function planLaunchMilestones(input: {
  rows: readonly LaunchRow[]
  ownersByClerkId: Readonly<
    Record<string, { handle: string; active: boolean; role?: string; scopes?: readonly string[] }>
  >
  shipsById: Readonly<Record<string, { status: string }>>
  existingKeys: ReadonlySet<string>
  now: Date
  maxSignals?: number
  defaultTeaserDays?: number
}): MilestonePlanResult {
  const planned: PlannedLaunchSignal[] = []
  const nowMs = input.now.getTime()
  const maxSignals = input.maxSignals ?? MAX_SIGNALS_PER_SYNC_RUN

  for (const row of input.rows) {
    if (row.status !== "published") continue
    const timing = computeLaunchTiming(row, input.defaultTeaserDays)
    const phase = computeLaunchPhase(input.now, timing)
    if (!phase || !timing.launchAt || !timing.liveUntil || !timing.recapUntil) continue

    const launchMs = Date.parse(timing.launchAt)
    const liveUntilMs = Date.parse(timing.liveUntil)
    const recapUntilMs = Date.parse(timing.recapUntil)
    const ship = row.shipId ? input.shipsById[row.shipId] : undefined
    const owner = row.ownerId ? input.ownersByClerkId[row.ownerId] : undefined
    const ownerCanReceiveCore =
      owner !== undefined &&
      owner.active &&
      (owner.role === undefined || owner.role === "core") &&
      (owner.scopes === undefined || owner.scopes.includes("core"))
    const ownerHandle = ownerCanReceiveCore ? owner.handle : null

    // M3: Launch day confirmation once Lima reaches 08:00 (respects quiet hours for 03:01 PT open).
    if (phase === "live" && nowMs < liveUntilMs && limaHour(input.now) >= 8) {
      const disc = timing.targetDate ?? productHuntDay(timing.launchAt)
      if (!input.existingKeys.has(launchSignalKey(row.id, "launch_day", disc))) {
        planned.push({
          launchId: row.id,
          slug: row.slug,
          milestone: "launch_day",
          discriminator: disc,
          toKind: "group",
          toTarget: "core",
          ask: "confirm",
          title: `Hoy sale ${row.name} en Product Hunt`.slice(0, 200),
          body: row.eventUrl
            ? `Lanzamiento en vivo. Reunión en ${row.eventUrl} y difusión multiplayer del Core.`
            : "Lanzamiento en vivo hoy. Confirmar disponibilidad para compartir en redes.",
          dueAt: timing.liveUntil,
        })
      }
    }

    // M4: Post-launch reminder to link a published Ship on crafter.run (only within 7d after recap).
    if (
      (phase === "recap" || phase === "ended") &&
      ship?.status !== "published" &&
      nowMs <= recapUntilMs + 7 * DAY_MS &&
      launchMs >= nowMs - 9 * DAY_MS
    ) {
      const disc = ""
      if (!input.existingKeys.has(launchSignalKey(row.id, "ship", disc))) {
        planned.push({
          launchId: row.id,
          slug: row.slug,
          milestone: "ship",
          discriminator: disc,
          toKind: ownerHandle ? "user" : "group",
          toTarget: ownerHandle ?? "core",
          ask: "do",
          title: `Publicar y vincular el Ship de ${row.name}`.slice(0, 200),
          body: `El lanzamiento de ${row.name} ya pasó a cierre. Vincula su Ship publicado en crafter.run.`,
          dueAt: new Date(
            Math.max(nowMs + 24 * HOUR_MS, recapUntilMs + 72 * HOUR_MS),
          ).toISOString(),
        })
      }
    }

    // E1: Date drift between LaunchCard launchAt (Pacific) and Luma eventAt (Lima).
    if (hasLaunchDateDrift(row) && nowMs < launchMs && row.eventAt) {
      const phDay = productHuntDay(timing.launchAt)
      const lumaCivil = limaDay(row.eventAt)
      const disc = `${phDay}:${lumaCivil}`
      if (!input.existingKeys.has(launchSignalKey(row.id, "drift", disc))) {
        planned.push({
          launchId: row.id,
          slug: row.slug,
          milestone: "drift",
          discriminator: disc,
          toKind: ownerHandle ? "user" : "group",
          toTarget: ownerHandle ?? "core",
          ask: "do",
          title: `Revisar desfase de fecha en ${row.name}`.slice(0, 200),
          body: `Launch date (${phDay} PT) no coincide con el evento en Luma (${lumaCivil} Lima).`,
          dueAt: new Date(Math.min(launchMs, nowMs + 24 * HOUR_MS)).toISOString(),
        })
      }
    }
  }

  if (planned.length > maxSignals) {
    return { planned: [], budgetExceeded: true, skippedCount: planned.length }
  }
  return { planned, budgetExceeded: false, skippedCount: 0 }
}
