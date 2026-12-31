import {
  LAUNCH_RESERVED_SLUGS,
  isSafePublicHttpsUrl,
  type CreateSignalLaunchRequest,
  type LaunchPhase,
  type SignalLaunchSummary,
  type UpdateSignalLaunchRequest,
} from "@crafter/contracts"

export const launchTimelinePhases: readonly LaunchPhase[] = [
  "scheduled",
  "teaser",
  "live",
  "recap",
  "ended",
]

export type LaunchDraft = {
  slug: string
  name: string
  targetDate: string
  taglineEs: string
  taglineEn: string
  descriptionEs: string
  descriptionEn: string
  websiteUrl: string
  teaserUrl: string
  productHuntUrl: string
  repoUrl: string
  eventUrl: string
  logoUrl: string
  coverUrl: string
  accentColor: string
  teaserDays: string
  priority: string
  ownerHandle: string
  makerName: string
  notes: string
}

export type LaunchFieldError =
  | "required"
  | "slug"
  | "date"
  | "httpsUrl"
  | "phUrl"
  | "lumaUrl"
  | "imageUrl"
  | "accent"
  | "teaserDays"
  | "priority"

export type LaunchDraftErrors = Partial<Record<keyof LaunchDraft, LaunchFieldError>>

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const LUMA_RE = /^https:\/\/luma\.com\/[a-z0-9-]+$/
const HEX_RE = /^#[0-9a-f]{6}$/
const INT_RE = /^\d+$/

export function parseTeaserDaysInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!INT_RE.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isInteger(value) && value >= 0 && value <= 60 ? value : null
}

const DAY_MS = 86_400_000

export function effectiveLaunchTeaserDays(
  dates: { launchAt: string | null; teaserAt: string | null; teaserDays: number | null },
  fallback: number,
): number {
  if (dates.teaserDays !== null) return dates.teaserDays
  if (dates.launchAt && dates.teaserAt) {
    const diff = Date.parse(dates.launchAt) - Date.parse(dates.teaserAt)
    if (Number.isFinite(diff) && diff >= 0) {
      const days = Math.round(diff / DAY_MS)
      if (days >= 0 && days <= 60) return days
    }
  }
  return fallback
}

export function mergeLaunchDraftOnConflict(
  current: LaunchDraft,
  baseline: LaunchDraft,
  latest: SignalLaunchSummary,
): { draft: LaunchDraft; baseline: LaunchDraft } {
  const latestDraft = draftFromLaunch(latest)
  const currentNorm = launchDraftToCreate(current)
  const baselineNorm = launchDraftToCreate(baseline)
  const merged = { ...latestDraft }
  for (const key of Object.keys(latestDraft) as (keyof LaunchDraft)[]) {
    if (currentNorm[key] !== baselineNorm[key]) {
      merged[key] = current[key]
    }
  }
  if (latest.flags.slugLocked) merged.slug = latestDraft.slug
  return { draft: merged, baseline: latestDraft }
}

export function launchSlugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "")
}

export function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  return isSafePublicHttpsUrl(trimmed) ? trimmed : null
}

export function safeRasterImageUrl(value: string | null | undefined): string | null {
  const safe = safeHttpsUrl(value)
  if (!safe) return null
  try {
    return new URL(safe).pathname.toLowerCase().endsWith(".svg") ? null : safe
  } catch {
    return null
  }
}

export function draftFromLaunch(launch: SignalLaunchSummary | null): LaunchDraft {
  return {
    slug: launch?.slug ?? "",
    name: launch?.name ?? "",
    targetDate: launch?.dates.targetDate ?? "",
    taglineEs: launch?.copy.taglineEs ?? "",
    taglineEn: launch?.copy.taglineEn ?? "",
    descriptionEs: launch?.copy.descriptionEs ?? "",
    descriptionEn: launch?.copy.descriptionEn ?? "",
    websiteUrl: launch?.links.websiteUrl ?? "",
    teaserUrl: launch?.links.teaserUrl ?? "",
    productHuntUrl: launch?.links.productHuntUrl ?? "",
    repoUrl: launch?.links.repoUrl ?? "",
    eventUrl: launch?.links.eventUrl ?? "",
    logoUrl: launch?.media.logoUrl ?? "",
    coverUrl: launch?.media.coverUrl ?? "",
    accentColor: launch?.media.accentColor ?? "",
    teaserDays: launch?.dates.teaserDays != null ? String(launch.dates.teaserDays) : "",
    priority: String(launch?.priority ?? 0),
    ownerHandle: launch?.owner?.handle ?? "",
    makerName: launch?.makerName ?? "",
    notes: launch?.notes ?? "",
  }
}

export function launchDraftErrors(draft: LaunchDraft): LaunchDraftErrors {
  const errors: LaunchDraftErrors = {}
  const name = draft.name.trim()
  const slug = draft.slug.trim().toLowerCase()
  if (!name) errors.name = "required"
  if (
    slug.length < 2 ||
    slug.length > 60 ||
    !SLUG_RE.test(slug) ||
    (LAUNCH_RESERVED_SLUGS as readonly string[]).includes(slug)
  ) {
    errors.slug = "slug"
  }

  const date = draft.targetDate.trim()
  if (date) {
    const parsed = new Date(`${date}T00:00:00Z`)
    if (
      !DATE_RE.test(date) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      errors.targetDate = "date"
    }
  }

  for (const key of ["websiteUrl", "teaserUrl", "repoUrl"] as const) {
    const value = draft[key].trim()
    if (value && !isSafePublicHttpsUrl(value)) errors[key] = "httpsUrl"
  }

  const ph = draft.productHuntUrl.trim()
  if (ph) {
    if (!isSafePublicHttpsUrl(ph)) {
      errors.productHuntUrl = "phUrl"
    } else {
      const host = new URL(ph).hostname.toLowerCase()
      if (host !== "producthunt.com" && host !== "www.producthunt.com") {
        errors.productHuntUrl = "phUrl"
      }
    }
  }

  const eventUrl = draft.eventUrl.trim()
  if (eventUrl && !LUMA_RE.test(eventUrl)) errors.eventUrl = "lumaUrl"

  for (const key of ["logoUrl", "coverUrl"] as const) {
    const value = draft[key].trim()
    if (value && !safeRasterImageUrl(value)) errors[key] = "imageUrl"
  }

  const accent = draft.accentColor.trim().toLowerCase()
  if (accent && !HEX_RE.test(accent)) errors.accentColor = "accent"

  if (draft.teaserDays.trim() && parseTeaserDaysInput(draft.teaserDays) === null) {
    errors.teaserDays = "teaserDays"
  }

  const prio = Number(draft.priority.trim() || "0")
  if (!Number.isInteger(prio) || prio < 0 || prio > 100) errors.priority = "priority"

  return errors
}

const opt = (value: string) => {
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export function launchDraftToCreate(draft: LaunchDraft): CreateSignalLaunchRequest {
  const teaserDays = draft.teaserDays.trim() === "" ? null : parseTeaserDaysInput(draft.teaserDays)
  return {
    slug: draft.slug.trim().toLowerCase(),
    name: draft.name.trim(),
    targetDate: opt(draft.targetDate),
    taglineEs: opt(draft.taglineEs),
    taglineEn: opt(draft.taglineEn),
    descriptionEs: opt(draft.descriptionEs),
    descriptionEn: opt(draft.descriptionEn),
    websiteUrl: opt(draft.websiteUrl),
    teaserUrl: opt(draft.teaserUrl),
    productHuntUrl: opt(draft.productHuntUrl),
    repoUrl: opt(draft.repoUrl),
    eventUrl: opt(draft.eventUrl),
    logoUrl: opt(draft.logoUrl),
    coverUrl: opt(draft.coverUrl),
    accentColor: opt(draft.accentColor)?.toLowerCase() ?? null,
    teaserDays,
    priority: Number(draft.priority.trim() || "0"),
    ownerHandle: opt(draft.ownerHandle)?.toLowerCase() ?? null,
    makerName: opt(draft.makerName),
    notes: opt(draft.notes),
    via: "web",
  }
}

export function launchDraftToUpdate(
  draft: LaunchDraft,
  expectedVersion: number,
  slugLocked: boolean,
  baseline?: LaunchDraft,
): UpdateSignalLaunchRequest {
  const base = launchDraftToCreate(draft)
  const prev = baseline ? launchDraftToCreate(baseline) : null
  const dirty = <K extends keyof CreateSignalLaunchRequest>(key: K) =>
    prev === null || base[key] !== prev[key]

  const patch: UpdateSignalLaunchRequest = { expectedVersion, via: "web" }
  if (!slugLocked && dirty("slug")) patch.slug = base.slug
  if (dirty("name")) patch.name = base.name
  if (dirty("targetDate")) patch.targetDate = base.targetDate
  if (dirty("taglineEs")) patch.taglineEs = base.taglineEs
  if (dirty("taglineEn")) patch.taglineEn = base.taglineEn
  if (dirty("descriptionEs")) patch.descriptionEs = base.descriptionEs
  if (dirty("descriptionEn")) patch.descriptionEn = base.descriptionEn
  if (dirty("websiteUrl")) patch.websiteUrl = base.websiteUrl
  if (dirty("teaserUrl")) patch.teaserUrl = base.teaserUrl
  if (dirty("productHuntUrl")) patch.productHuntUrl = base.productHuntUrl
  if (dirty("repoUrl")) patch.repoUrl = base.repoUrl
  if (dirty("eventUrl")) patch.eventUrl = base.eventUrl
  if (dirty("logoUrl")) patch.logoUrl = base.logoUrl
  if (dirty("coverUrl")) patch.coverUrl = base.coverUrl
  if (dirty("accentColor")) patch.accentColor = base.accentColor
  if (dirty("teaserDays")) patch.teaserDays = base.teaserDays
  if (dirty("priority")) patch.priority = base.priority
  if (dirty("ownerHandle")) patch.ownerHandle = base.ownerHandle
  if (dirty("makerName")) patch.makerName = base.makerName
  if (dirty("notes")) patch.notes = base.notes
  return patch
}

export function formatInZone(iso: string | null, locale: string, timeZone: string): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date)
  } catch {
    return iso.slice(0, 16).replace("T", " ")
  }
}
