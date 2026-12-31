import { z } from "zod"

import {
  signalHandleSchema,
  signalInputViaSchema,
  signalSummarySchema,
  signalViaSchema,
} from "./signals"

export const PUBLIC_LAUNCHES_SCHEMA_VERSION = 1 as const
export const LAUNCH_DEFAULT_TEASER_DAYS = 5
export const LAUNCH_LIVE_HOURS = 24 as const
export const LAUNCH_DEFAULT_RECAP_HOURS = 24
export const LAUNCH_RESERVED_SLUGS = ["sync", "cron", "settings"] as const

export const LAUNCH_STATUSES = ["draft", "published", "paused", "dropped"] as const
export const LAUNCH_ORIGINS = ["manual", "cli", "luma", "launchcard"] as const
export const LAUNCH_PHASES = ["scheduled", "teaser", "live", "recap", "ended"] as const
export const LAUNCH_STAGES = [
  "draft",
  "paused",
  "dropped",
  "scheduled",
  "teaser",
  "live",
  "recap",
  "ended",
  "shipped",
] as const
export const LAUNCH_EVENT_KINDS = [
  "created",
  "updated",
  "published",
  "paused",
  "dropped",
  "restored",
  "luma_synced",
  "ship_linked",
  "purge_sent",
  "purge_failed",
] as const
export const LAUNCH_MILESTONES = ["launch_day", "ship", "drift"] as const
export const LAUNCH_SYNC_TRIGGERS = ["cron", "manual"] as const
export const LAUNCH_SYNC_STATUSES = ["ok", "partial", "failed", "dry_run"] as const
export const LAUNCH_SOURCE_STATUSES = [
  "ok",
  "http_error",
  "timeout",
  "too_large",
  "schema_error",
  "config_error",
  "skipped",
] as const
export const LAUNCH_SHIP_LINK_MODES = ["auto", "manual"] as const

export const launchStatusSchema = z.enum(LAUNCH_STATUSES)
export const launchOriginSchema = z.enum(LAUNCH_ORIGINS)
export const launchPhaseSchema = z.enum(LAUNCH_PHASES)
export const launchStageSchema = z.enum(LAUNCH_STAGES)
export const launchEventKindSchema = z.enum(LAUNCH_EVENT_KINDS)
export const launchMilestoneSchema = z.enum(LAUNCH_MILESTONES)
export const launchSyncTriggerSchema = z.enum(LAUNCH_SYNC_TRIGGERS)
export const launchSyncStatusSchema = z.enum(LAUNCH_SYNC_STATUSES)
export const launchSourceStatusSchema = z.enum(LAUNCH_SOURCE_STATUSES)
export const launchShipLinkModeSchema = z.enum(LAUNCH_SHIP_LINK_MODES)

export const launchIdSchema = z
  .string()
  .trim()
  .regex(/^lch_[a-z0-9]{6,24}$/, "Invalid launch ID")

export const launchSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug must use lowercase letters, numbers, and hyphens")

export const writableLaunchSlugSchema = launchSlugSchema.refine(
  (value) => !(LAUNCH_RESERVED_SLUGS as readonly string[]).includes(value),
  "This launch slug is reserved",
)

export const launchVersionSchema = z.number().int().min(1).max(2_147_483_647)

export const launchTeaserDaysSchema = z.number().int().min(0).max(60)

export const launchSettingsSchema = z.object({
  defaultTeaserDays: launchTeaserDaysSchema,
  version: launchVersionSchema,
  updatedAt: z.string().datetime(),
  updatedBy: z.string().max(80).nullable(),
})

export const launchDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, "Date must be a valid calendar day")

export const launchAccentColorSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/, "Accent color must be a 6-digit hex code like #ffc107")

function isBlockedHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, "")
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return true
  }
  if (
    host === "::1" ||
    host === "0:0:0:0:0:0:0:1" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd")
  ) {
    return true
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])]
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
  }
  return false
}

export function isSafePublicHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== "https:") return false
    if (parsed.username || parsed.password) return false
    if (isBlockedHost(parsed.hostname)) return false
    return true
  } catch {
    return false
  }
}

export const launchHttpsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafePublicHttpsUrl, "Enter a valid public https:// URL")

export const launchProductHuntUrlSchema = launchHttpsUrlSchema.refine((value) => {
  try {
    const host = new URL(value).hostname.toLowerCase()
    return host === "producthunt.com" || host === "www.producthunt.com"
  } catch {
    return false
  }
}, "Product Hunt URL must be on producthunt.com")

export const launchLumaUrlSchema = z
  .string()
  .trim()
  .max(256)
  .regex(/^https:\/\/luma\.com\/[a-z0-9-]+$/, "Luma URL must match https://luma.com/<slug>")

export const launchImageUrlSchema = launchHttpsUrlSchema.refine((value) => {
  try {
    const pathname = new URL(value).pathname.toLowerCase()
    return !pathname.endsWith(".svg")
  } catch {
    return false
  }
}, "Image URL must be a public https:// raster image (PNG, JPG, WebP, or GIF)")

export const launchCopyLocaleSchema = z.object({
  tagline: z.string().min(1).max(140),
  description: z.string().max(600).nullable(),
})

export const publicLaunchItemSchema = z.object({
  id: launchIdSchema,
  slug: launchSlugSchema,
  name: z.string().min(1).max(80),
  logoUrl: launchImageUrlSchema.nullable(),
  coverUrl: launchImageUrlSchema.nullable(),
  accentColor: launchAccentColorSchema.nullable(),
  websiteUrl: launchHttpsUrlSchema.nullable(),
  teaserUrl: launchHttpsUrlSchema.nullable(),
  productHuntUrl: launchProductHuntUrlSchema.nullable(),
  launchAt: z.string().datetime(),
  eventAt: z.string().datetime().nullable(),
  eventUrl: launchLumaUrlSchema.nullable(),
  teaserDays: z.number().int().min(0).max(60).nullable(),
  recapHours: z.number().int().min(0).max(720).nullable(),
  liveHours: z.literal(LAUNCH_LIVE_HOURS),
  priority: z.number().int().min(0).max(100),
  copy: z.object({
    es: launchCopyLocaleSchema,
    en: launchCopyLocaleSchema.nullable(),
  }),
  updatedAt: z.string().datetime(),
})

export const publicLaunchesFeedResponseSchema = z.object({
  schemaVersion: z.literal(PUBLIC_LAUNCHES_SCHEMA_VERSION),
  generatedAt: z.string().datetime(),
  launches: z.array(publicLaunchItemSchema),
})

export const launchOwnerSchema = z.object({
  handle: signalHandleSchema,
  displayName: z.string().min(1).max(80),
})

export const launchShipLinkSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(100),
  status: z.string().min(1).max(32),
  mode: launchShipLinkModeSchema,
})

export const launchTimingWindowSchema = z.object({
  targetDate: launchDateSchema.nullable(),
  launchAt: z.string().datetime().nullable(),
  teaserAt: z.string().datetime().nullable(),
  liveUntil: z.string().datetime().nullable(),
  recapUntil: z.string().datetime().nullable(),
  eventAt: z.string().datetime().nullable(),
  teaserDays: z.number().int().min(0).max(60).nullable(),
  recapHours: z.number().int().min(0).max(720).nullable(),
})

export const signalLaunchSummarySchema = z.object({
  id: launchIdSchema,
  slug: launchSlugSchema,
  name: z.string().min(1).max(80),
  status: launchStatusSchema,
  stage: launchStageSchema,
  phase: launchPhaseSchema.nullable(),
  origin: launchOriginSchema,
  owner: launchOwnerSchema.nullable(),
  makerName: z.string().max(80).nullable(),
  priority: z.number().int().min(0).max(100),
  dates: launchTimingWindowSchema,
  media: z.object({
    logoUrl: launchImageUrlSchema.nullable(),
    coverUrl: launchImageUrlSchema.nullable(),
    accentColor: launchAccentColorSchema.nullable(),
  }),
  copy: z.object({
    taglineEs: z.string().max(140).nullable(),
    taglineEn: z.string().max(140).nullable(),
    descriptionEs: z.string().max(600).nullable(),
    descriptionEn: z.string().max(600).nullable(),
  }),
  links: z.object({
    websiteUrl: launchHttpsUrlSchema.nullable(),
    teaserUrl: launchHttpsUrlSchema.nullable(),
    productHuntUrl: launchProductHuntUrlSchema.nullable(),
    repoUrl: launchHttpsUrlSchema.nullable(),
    eventUrl: launchLumaUrlSchema.nullable(),
    lumaEventId: z.string().max(64).nullable(),
    ship: launchShipLinkSchema.nullable(),
  }),
  flags: z.object({
    drift: z.boolean(),
    noOwner: z.boolean(),
    slugLocked: z.boolean(),
  }),
  missingForPublish: z.array(z.string()),
  notes: z.string().max(2000).nullable(),
  publishedAt: z.string().datetime().nullable(),
  publishedBy: z.string().max(80).nullable(),
  droppedAt: z.string().datetime().nullable(),
  dropReason: z.string().max(500).nullable(),
  version: z.number().int().positive(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export const signalLaunchEventSchema = z.object({
  id: z.string().uuid(),
  launchId: launchIdSchema,
  actorHandle: z.string().min(1).max(80),
  actorName: z.string().min(1).max(80),
  kind: launchEventKindSchema,
  via: signalViaSchema,
  metadata: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.string().datetime(),
})

export const signalLaunchListResponseSchema = z.object({
  launches: z.array(signalLaunchSummarySchema),
  settings: launchSettingsSchema.optional(),
  canEdit: z.boolean(),
  untrustedContent: z.literal(true),
})

export const signalLaunchDetailResponseSchema = z.object({
  launch: signalLaunchSummarySchema,
  events: z.array(signalLaunchEventSchema),
  relatedSignals: z.array(signalSummarySchema),
  settings: launchSettingsSchema.optional(),
  canEdit: z.boolean(),
  untrustedContent: z.literal(true),
})

export const signalLaunchSettingsResponseSchema = z.object({
  settings: launchSettingsSchema,
  canEdit: z.boolean(),
  untrustedContent: z.literal(true),
})

export const updateSignalLaunchSettingsRequestSchema = z.object({
  expectedVersion: launchVersionSchema,
  defaultTeaserDays: launchTeaserDaysSchema,
  via: signalInputViaSchema.default("web"),
})

export const signalLaunchSettingsMutationResponseSchema = z.object({
  settings: launchSettingsSchema,
  purge: z
    .object({
      attempted: z.boolean(),
      delivered: z.boolean(),
      status: z.number().int().nullable(),
    })
    .nullable(),
  untrustedContent: z.literal(true),
})

export const signalLaunchMutationResponseSchema = z.object({
  launch: signalLaunchSummarySchema,
  purge: z
    .object({
      attempted: z.boolean(),
      delivered: z.boolean(),
      status: z.number().int().nullable(),
    })
    .nullable(),
  untrustedContent: z.literal(true),
})

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional()

const nullableSchema = <T extends z.ZodTypeAny>(schema: T) =>
  z.union([schema, z.literal("").transform(() => null), z.null()]).optional()

export const createSignalLaunchRequestSchema = z.object({
  slug: writableLaunchSlugSchema,
  name: z.string().trim().min(1).max(80),
  targetDate: nullableSchema(launchDateSchema),
  eventAt: nullableSchema(z.string().datetime()),
  eventUrl: nullableSchema(launchLumaUrlSchema),
  logoUrl: nullableSchema(launchImageUrlSchema),
  coverUrl: nullableSchema(launchImageUrlSchema),
  accentColor: nullableSchema(launchAccentColorSchema),
  taglineEs: nullableText(140),
  taglineEn: nullableText(140),
  descriptionEs: nullableText(600),
  descriptionEn: nullableText(600),
  websiteUrl: nullableSchema(launchHttpsUrlSchema),
  teaserUrl: nullableSchema(launchHttpsUrlSchema),
  productHuntUrl: nullableSchema(launchProductHuntUrlSchema),
  repoUrl: nullableSchema(launchHttpsUrlSchema),
  teaserDays: z.number().int().min(0).max(60).nullable().optional(),
  recapHours: z.number().int().min(0).max(720).nullable().optional(),
  priority: z.number().int().min(0).max(100).default(0),
  ownerHandle: nullableSchema(signalHandleSchema),
  makerName: nullableText(80),
  notes: nullableText(2000),
  via: signalInputViaSchema.default("web"),
})

export const updateSignalLaunchRequestSchema = z.object({
  expectedVersion: launchVersionSchema,
  slug: writableLaunchSlugSchema.optional(),
  name: z.string().trim().min(1).max(80).optional(),
  targetDate: nullableSchema(launchDateSchema),
  eventAt: nullableSchema(z.string().datetime()),
  eventUrl: nullableSchema(launchLumaUrlSchema),
  logoUrl: nullableSchema(launchImageUrlSchema),
  coverUrl: nullableSchema(launchImageUrlSchema),
  accentColor: nullableSchema(launchAccentColorSchema),
  taglineEs: nullableText(140),
  taglineEn: nullableText(140),
  descriptionEs: nullableText(600),
  descriptionEn: nullableText(600),
  websiteUrl: nullableSchema(launchHttpsUrlSchema),
  teaserUrl: nullableSchema(launchHttpsUrlSchema),
  productHuntUrl: nullableSchema(launchProductHuntUrlSchema),
  repoUrl: nullableSchema(launchHttpsUrlSchema),
  teaserDays: z.number().int().min(0).max(60).nullable().optional(),
  recapHours: z.number().int().min(0).max(720).nullable().optional(),
  priority: z.number().int().min(0).max(100).optional(),
  ownerHandle: nullableSchema(signalHandleSchema),
  makerName: nullableText(80),
  notes: nullableText(2000),
  via: signalInputViaSchema.default("web"),
})

export const launchVersionActionRequestSchema = z.object({
  expectedVersion: launchVersionSchema,
  via: signalInputViaSchema.default("web"),
})

export const dropSignalLaunchRequestSchema = z.object({
  expectedVersion: launchVersionSchema,
  reason: z.string().trim().min(3).max(500),
  via: signalInputViaSchema.default("web"),
})

export const linkSignalLaunchShipRequestSchema = z.object({
  expectedVersion: launchVersionSchema,
  shipSlug: nullableSchema(
    z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  ),
  via: signalInputViaSchema.default("web"),
})

export const launchSyncRunSchema = z.object({
  id: z.string().uuid(),
  trigger: launchSyncTriggerSchema,
  actorId: z.string().nullable(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime().nullable(),
  status: launchSyncStatusSchema,
  lumaStatus: launchSourceStatusSchema,
  launchcardStatus: launchSourceStatusSchema,
  counts: z.record(z.string(), z.number()),
  signalsEmitted: z.number().int().nonnegative(),
  error: z.string().max(500).nullable(),
})

export const launchSyncResponseSchema = z.object({
  run: launchSyncRunSchema,
  dryRun: z.boolean(),
  untrustedContent: z.literal(true),
})

export const launchSyncRunsListResponseSchema = z.object({
  runs: z.array(launchSyncRunSchema),
  untrustedContent: z.literal(true),
})

export type LaunchStatus = z.infer<typeof launchStatusSchema>
export type LaunchOrigin = z.infer<typeof launchOriginSchema>
export type LaunchPhase = z.infer<typeof launchPhaseSchema>
export type LaunchStage = z.infer<typeof launchStageSchema>
export type LaunchEventKind = z.infer<typeof launchEventKindSchema>
export type LaunchMilestone = z.infer<typeof launchMilestoneSchema>
export type LaunchSyncTrigger = z.infer<typeof launchSyncTriggerSchema>
export type LaunchSyncStatus = z.infer<typeof launchSyncStatusSchema>
export type LaunchSourceStatus = z.infer<typeof launchSourceStatusSchema>
export type LaunchShipLinkMode = z.infer<typeof launchShipLinkModeSchema>
export type PublicLaunchItem = z.infer<typeof publicLaunchItemSchema>
export type PublicLaunchesFeedResponse = z.infer<typeof publicLaunchesFeedResponseSchema>
export type SignalLaunchSummary = z.infer<typeof signalLaunchSummarySchema>
export type SignalLaunchEvent = z.infer<typeof signalLaunchEventSchema>
export type SignalLaunchListResponse = z.infer<typeof signalLaunchListResponseSchema>
export type SignalLaunchDetailResponse = z.infer<typeof signalLaunchDetailResponseSchema>
export type SignalLaunchMutationResponse = z.infer<typeof signalLaunchMutationResponseSchema>
export type LaunchSettings = z.infer<typeof launchSettingsSchema>
export type SignalLaunchSettingsResponse = z.infer<typeof signalLaunchSettingsResponseSchema>
export type UpdateSignalLaunchSettingsRequest = z.infer<
  typeof updateSignalLaunchSettingsRequestSchema
>
export type SignalLaunchSettingsMutationResponse = z.infer<
  typeof signalLaunchSettingsMutationResponseSchema
>
export type CreateSignalLaunchRequest = z.infer<typeof createSignalLaunchRequestSchema>
export type UpdateSignalLaunchRequest = z.infer<typeof updateSignalLaunchRequestSchema>
export type LaunchVersionActionRequest = z.infer<typeof launchVersionActionRequestSchema>
export type DropSignalLaunchRequest = z.infer<typeof dropSignalLaunchRequestSchema>
export type LinkSignalLaunchShipRequest = z.infer<typeof linkSignalLaunchShipRequestSchema>
export type LaunchSyncRun = z.infer<typeof launchSyncRunSchema>
export type LaunchSyncResponse = z.infer<typeof launchSyncResponseSchema>
export type LaunchSyncRunsListResponse = z.infer<typeof launchSyncRunsListResponseSchema>
