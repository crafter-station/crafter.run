import {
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
  | "priority"

export type LaunchDraftErrors = Partial<Record<keyof LaunchDraft, LaunchFieldError>>

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const LUMA_RE = /^https:\/\/luma\.com\/[a-z0-9-]+$/
const HEX_RE = /^#[0-9a-f]{6}$/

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
  if (slug.length < 2 || slug.length > 60 || !SLUG_RE.test(slug)) errors.slug = "slug"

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

  const prio = Number(draft.priority.trim() || "0")
  if (!Number.isInteger(prio) || prio < 0 || prio > 100) errors.priority = "priority"

  return errors
}

const opt = (value: string) => {
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

export function launchDraftToCreate(draft: LaunchDraft): CreateSignalLaunchRequest {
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
): UpdateSignalLaunchRequest {
  const base = launchDraftToCreate(draft)
  return {
    expectedVersion,
    ...(slugLocked ? {} : { slug: base.slug }),
    name: base.name,
    targetDate: base.targetDate,
    taglineEs: base.taglineEs,
    taglineEn: base.taglineEn,
    descriptionEs: base.descriptionEs,
    descriptionEn: base.descriptionEn,
    websiteUrl: base.websiteUrl,
    teaserUrl: base.teaserUrl,
    productHuntUrl: base.productHuntUrl,
    repoUrl: base.repoUrl,
    eventUrl: base.eventUrl,
    logoUrl: base.logoUrl,
    coverUrl: base.coverUrl,
    accentColor: base.accentColor,
    priority: base.priority,
    ownerHandle: base.ownerHandle,
    makerName: base.makerName,
    notes: base.notes,
    via: "web",
  }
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
