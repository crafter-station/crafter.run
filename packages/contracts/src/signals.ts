import { z } from "zod"
import { SIGNAL_ATTACHMENT_MAX_PER_SIGNAL, signalAttachmentSchema } from "./signal-attachments"

export const SIGNAL_SCOPES = ["core", "crew:hack0", "crew:research"] as const
export const SIGNAL_ASKS = ["do", "confirm", "object", "update"] as const
export const SIGNAL_STATUSES = ["open", "accepted", "done", "declined", "cancelled"] as const
export const SIGNAL_EFFECTIVE_STATUSES = [
  "open",
  "accepted",
  "done",
  "declined",
  "cancelled",
  "expired",
  "fixed",
] as const
export const SIGNAL_TO_KINDS = ["user", "group"] as const
export const SIGNAL_ROUTING_MODES = ["unicast", "anycast", "multicast"] as const
export const SIGNAL_INPUT_VIAS = ["web", "cli", "tui", "mcp"] as const
export const SIGNAL_VIAS = ["web", "cli", "tui", "mcp", "system"] as const
export const SIGNAL_ACTIONS = ["ack", "pass", "take", "done", "object", "cancel", "assign"] as const
export const SIGNAL_EVENT_KINDS = [
  "created",
  "seen",
  "ack",
  "pass",
  "take",
  "done",
  "object",
  "cancel",
  "assign",
  "expired",
] as const
export const TEAM_ROLES = ["core", "crew"] as const
export const SIGNAL_PARTICIPANT_STATUSES = ["confirmed", "passed", "objected", "pending"] as const
export const SIGNAL_EMAIL_MODES = ["digest", "immediate", "off"] as const
export const SIGNAL_NOTIFICATION_KINDS = [
  "direct_created",
  "multicast_created",
  "update_created",
  "update_digest",
  "rescue_24h",
  "deadline_6h",
  "author_alert",
] as const

export const signalScopeSchema = z.enum(SIGNAL_SCOPES)
export const signalAskSchema = z.enum(SIGNAL_ASKS)
export const signalStatusSchema = z.enum(SIGNAL_STATUSES)
export const signalEffectiveStatusSchema = z.enum(SIGNAL_EFFECTIVE_STATUSES)
export const signalToKindSchema = z.enum(SIGNAL_TO_KINDS)
export const signalRoutingModeSchema = z.enum(SIGNAL_ROUTING_MODES)
export const signalInputViaSchema = z.enum(SIGNAL_INPUT_VIAS)
export const signalViaSchema = z.enum(SIGNAL_VIAS)
export const signalActionSchema = z.enum(SIGNAL_ACTIONS)
export const signalEventKindSchema = z.enum(SIGNAL_EVENT_KINDS)
export const teamRoleSchema = z.enum(TEAM_ROLES)
export const signalParticipantStatusSchema = z.enum(SIGNAL_PARTICIPANT_STATUSES)
export const signalEmailModeSchema = z.enum(SIGNAL_EMAIL_MODES)
export const signalNotificationKindSchema = z.enum(SIGNAL_NOTIFICATION_KINDS)

export const signalIdSchema = z
  .string()
  .trim()
  .regex(/^sig_[a-z0-9]{6,24}$/, "Invalid signal ID")

export const signalHandleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{1,38}$/, "Invalid handle")

export const phoneE164Schema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, "Phone must be in E.164 format, e.g. +51999999999")

export const signalTimezoneSchema = z.string().trim().min(2).max(64)

const signalHttpUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL")
  .max(2048)
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol
      return protocol === "https:" || protocol === "http:"
    } catch {
      return false
    }
  }, "Only http and https URLs are allowed")

export const signalMemberSchema = z.object({
  handle: signalHandleSchema,
  displayName: z.string().min(1).max(80),
  role: teamRoleSchema,
  scopes: z.array(signalScopeSchema),
  timezone: signalTimezoneSchema,
  hasPhone: z.boolean(),
  active: z.boolean(),
})

export const signalViewerSchema = signalMemberSchema.extend({
  phoneE164: phoneE164Schema.nullable(),
  email: z.string().email().nullable().default(null),
  emailMode: signalEmailModeSchema.default("digest"),
  quietHoursEnabled: z.boolean().default(true),
  quietStartHour: z.number().int().min(0).max(23).default(22),
  quietEndHour: z.number().int().min(0).max(23).default(8),
  hidePushPreview: z.boolean().default(false),
  pushSubscriptionCount: z.number().int().nonnegative().default(0),
  lastCursorSeq: z.number().int().nonnegative(),
})

export const signalResponseCountsSchema = z.object({
  total: z.number().int().nonnegative(),
  confirmed: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
  objected: z.number().int().nonnegative(),
  seen: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
})

export const signalViewerStateSchema = z.object({
  seen: z.boolean(),
  myResponse: signalParticipantStatusSchema.nullable(),
  isAuthor: z.boolean(),
  isOwner: z.boolean(),
  isInAudience: z.boolean(),
  needsAction: z.boolean(),
})

export const signalSummarySchema = z.object({
  id: signalIdSchema,
  authorHandle: signalHandleSchema,
  authorName: z.string().min(1).max(80),
  scope: signalScopeSchema,
  toKind: signalToKindSchema,
  toTarget: z.string().min(1).max(64),
  routingMode: signalRoutingModeSchema,
  ask: signalAskSchema,
  title: z.string().min(1).max(200),
  body: z.string().max(4000).nullable(),
  sourceUrl: signalHttpUrlSchema.nullable(),
  dueAt: z.string().datetime().nullable(),
  ownerHandle: signalHandleSchema.nullable(),
  ownerName: z.string().min(1).max(80).nullable(),
  leaseUntil: z.string().datetime().nullable(),
  status: signalStatusSchema,
  effectiveStatus: signalEffectiveStatusSchema,
  resolutionNote: z.string().max(1000).nullable(),
  version: z.number().int().positive(),
  counts: signalResponseCountsSchema,
  attachmentCount: z.number().int().nonnegative().default(0),
  viewerState: signalViewerStateSchema,
  waUrl: z.string().url().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export const signalEventSchema = z.object({
  id: z.string().uuid(),
  seq: z.number().int().nonnegative(),
  signalId: signalIdSchema,
  actorHandle: signalHandleSchema,
  actorName: z.string().min(1).max(80),
  kind: signalEventKindSchema,
  via: signalViaSchema,
  note: z.string().max(1000).nullable(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.string().datetime(),
})

export const signalParticipantEntrySchema = z.object({
  handle: signalHandleSchema,
  displayName: z.string().min(1).max(80),
  status: signalParticipantStatusSchema,
  seen: z.boolean(),
  note: z.string().max(1000).nullable(),
  at: z.string().datetime().nullable(),
  waUrl: z.string().url().nullable(),
})

export const signalDetailResponseSchema = z.object({
  signal: signalSummarySchema,
  events: z.array(signalEventSchema),
  participants: z.array(signalParticipantEntrySchema),
  attachments: z.array(signalAttachmentSchema).max(SIGNAL_ATTACHMENT_MAX_PER_SIGNAL).default([]),
  untrustedContent: z.literal(true),
})

export const signalDeltaItemSchema = z.object({
  seq: z.number().int().nonnegative(),
  signalId: signalIdSchema,
  signalTitle: z.string().min(1).max(200),
  kind: signalEventKindSchema,
  actorHandle: signalHandleSchema,
  actorName: z.string().min(1).max(80),
  note: z.string().max(1000).nullable(),
  createdAt: z.string().datetime(),
})

export const signalInboxResponseSchema = z.object({
  viewer: signalViewerSchema,
  teToca: z.array(signalSummarySchema),
  updates: z.array(signalSummarySchema).default([]),
  abiertos: z.array(signalSummarySchema),
  esperando: z.array(signalSummarySchema),
  cerradas: z.array(signalSummarySchema),
  deltaSinceCursor: z.array(signalDeltaItemSchema),
  cursorSeq: z.number().int().nonnegative(),
  untrustedContent: z.literal(true),
})

export const signalMembersResponseSchema = z.object({
  members: z.array(signalMemberSchema),
})

export const createSignalRequestSchema = z
  .object({
    toKind: signalToKindSchema,
    toTarget: z.string().trim().min(1).max(64),
    scope: signalScopeSchema.default("core"),
    ask: signalAskSchema,
    title: z.string().trim().min(2).max(200),
    body: z.string().trim().max(4000).nullable().optional(),
    sourceUrl: signalHttpUrlSchema.nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
    via: signalInputViaSchema.default("web"),
  })
  .superRefine((value, ctx) => {
    if (value.ask === "update") {
      if (value.dueAt !== undefined && value.dueAt !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["dueAt"],
          message: "An update signal does not take a due date.",
        })
      }
      return
    }
    if (!value.dueAt) {
      ctx.addIssue({
        code: "custom",
        path: ["dueAt"],
        message: "dueAt is required for action signals.",
      })
    }
  })

export const createSignalResponseSchema = z.object({
  signal: signalSummarySchema,
  waUrl: z.string().url().nullable(),
  untrustedContent: z.literal(true),
})

export const respondSignalRequestSchema = z.object({
  action: signalActionSchema,
  expectedVersion: z.number().int().positive(),
  note: z.string().trim().max(1000).nullable().optional(),
  leaseUntil: z.string().datetime().nullable().optional(),
  assignToHandle: signalHandleSchema.nullable().optional(),
  via: signalInputViaSchema.default("web"),
})

export const respondSignalResponseSchema = z.object({
  signal: signalSummarySchema,
  event: signalEventSchema,
  untrustedContent: z.literal(true),
})

export const seenSignalRequestSchema = z.object({
  via: signalInputViaSchema.default("web"),
})

export const seenSignalResponseSchema = z.object({
  ok: z.literal(true),
  cursorSeq: z.number().int().nonnegative(),
})

export const updateSignalMeRequestSchema = z
  .object({
    phoneE164: phoneE164Schema.nullable().optional(),
    timezone: signalTimezoneSchema.optional(),
    emailMode: signalEmailModeSchema.optional(),
    quietHoursEnabled: z.boolean().optional(),
    quietStartHour: z.number().int().min(0).max(23).optional(),
    quietEndHour: z.number().int().min(0).max(23).optional(),
    hidePushPreview: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "At least one field is required")

export const signalMeResponseSchema = z.object({
  viewer: signalViewerSchema,
})

export const signalPushConfigResponseSchema = z.object({
  enabled: z.boolean(),
  vapidPublicKey: z.string().nullable(),
  subscriptionCount: z.number().int().nonnegative(),
})

export const subscribeSignalPushRequestSchema = z.object({
  endpoint: z.string().trim().url().max(2048),
  keys: z.object({
    p256dh: z.string().trim().min(16).max(512),
    auth: z.string().trim().min(8).max(256),
  }),
  userAgent: z.string().trim().max(256).optional(),
})

export const unsubscribeSignalPushRequestSchema = z.object({
  endpoint: z.string().trim().url().max(2048),
})

export const signalPushSubscriptionResponseSchema = z.object({
  ok: z.literal(true),
  subscriptionCount: z.number().int().nonnegative(),
})

export const signalPushTestResponseSchema = z.object({
  ok: z.literal(true),
  delivered: z.number().int().nonnegative(),
  removed: z.number().int().nonnegative(),
  reason: z.string().nullable(),
})

export const signalCronDispatchResponseSchema = z.object({
  ok: z.literal(true),
  dryRun: z.boolean(),
  digestsSent: z.number().int().nonnegative(),
  rescuesSent: z.number().int().nonnegative(),
  deadlineNudgesSent: z.number().int().nonnegative(),
  authorAlertsSent: z.number().int().nonnegative(),
  pushDelivered: z.number().int().nonnegative(),
  pushRemoved: z.number().int().nonnegative(),
  attachmentsSwept: z.number().int().nonnegative().default(0),
})

export const SIGNAL_ASSET_KINDS = ["tool", "account", "social"] as const
export const SIGNAL_ASSET_STATUSES = ["alive", "dead", "unknown"] as const
export const SIGNAL_ASSET_VISIBILITIES = ["public", "crew", "core"] as const

export const signalAssetKindSchema = z.enum(SIGNAL_ASSET_KINDS)
export const signalAssetStatusSchema = z.enum(SIGNAL_ASSET_STATUSES)
export const signalAssetVisibilitySchema = z.enum(SIGNAL_ASSET_VISIBILITIES)

export const signalMeetingSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Invalid meeting slug")

export const signalAssetSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Invalid asset slug")

export const signalMeetingSummarySchema = z.object({
  slug: signalMeetingSlugSchema,
  title: z.string().min(1).max(240),
  heldAt: z.string().datetime(),
  durationMinutes: z.number().int().positive().max(1440).nullable(),
  summary: z.string().max(4000),
  attendees: z.array(z.string().min(1).max(64)),
  hasTranscript: z.boolean(),
  updatedAt: z.string().datetime(),
})

export const signalMeetingDetailSchema = signalMeetingSummarySchema.extend({
  body: z.string(),
  transcript: z.string().nullable(),
  relatedSignals: z.array(signalSummarySchema),
})

export const signalMeetingsListResponseSchema = z.object({
  meetings: z.array(signalMeetingSummarySchema),
  untrustedContent: z.literal(true),
})

export const signalMeetingDetailResponseSchema = z.object({
  meeting: signalMeetingDetailSchema,
  untrustedContent: z.literal(true),
})

export const publishSignalMeetingRequestSchema = z.object({
  slug: signalMeetingSlugSchema,
  title: z.string().trim().min(2).max(240),
  heldAt: z.string().datetime(),
  durationMinutes: z.number().int().positive().max(1440).nullable().optional(),
  summary: z.string().trim().max(4000).default(""),
  attendees: z.array(z.string().trim().min(1).max(64)).max(50).default([]),
  body: z.string().trim().min(1).max(200_000),
  transcript: z.string().trim().max(400_000).nullable().optional(),
  notify: z.boolean().default(true),
  dueHours: z.number().int().min(1).max(168).default(72),
  via: signalInputViaSchema.default("cli"),
})

export const publishSignalMeetingResponseSchema = z.object({
  meeting: signalMeetingSummarySchema,
  created: z.boolean(),
  notificationSignal: signalSummarySchema.nullable(),
  untrustedContent: z.literal(true),
})

const looksLikeInventorySecret = (value: string) =>
  /(password|contraseña|clave|passwd|pwd)\s*[:=]/i.test(value) ||
  /\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}/.test(value) ||
  /\bgh[pousr]_[A-Za-z0-9]{20,}/.test(value)

export const signalAssetSchema = z.object({
  slug: signalAssetSlugSchema,
  kind: signalAssetKindSchema,
  name: z.string().min(1).max(160),
  url: signalHttpUrlSchema.nullable(),
  status: signalAssetStatusSchema,
  visibility: signalAssetVisibilitySchema,
  owner: z.string().min(1).max(64).nullable(),
  access: z.array(z.string().min(1).max(64)),
  perk: z.string().max(1000).nullable(),
  notes: z.string().max(4000).nullable(),
  secretRef: z.string().max(200).nullable(),
  verifiedAt: z.string().datetime().nullable(),
  verifiedBy: z.string().min(1).max(64).nullable(),
  updatedAt: z.string().datetime(),
})

export const upsertSignalAssetRequestSchema = z
  .object({
    slug: signalAssetSlugSchema,
    kind: signalAssetKindSchema,
    name: z.string().trim().min(1).max(160),
    url: signalHttpUrlSchema.nullable().optional(),
    status: signalAssetStatusSchema.default("unknown"),
    visibility: signalAssetVisibilitySchema.default("core"),
    owner: z.string().trim().min(1).max(64).nullable().optional(),
    access: z
      .array(z.string().trim().min(1).max(64))
      .max(50)
      .default([])
      .transform((list) => [...new Set(list)]),
    perk: z.string().trim().max(1000).nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    secretRef: z.string().trim().max(200).nullable().optional(),
  })
  .superRefine((asset, ctx) => {
    for (const field of ["notes", "perk", "secretRef"] as const) {
      const value = asset[field]
      if (value && looksLikeInventorySecret(value)) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: "Store credentials in the password manager, never in inventory fields.",
        })
      }
    }
  })

export const signalInventoryListResponseSchema = z.object({
  assets: z.array(signalAssetSchema),
  canEdit: z.boolean(),
  untrustedContent: z.literal(true),
})

export const signalAssetResponseSchema = z.object({
  asset: signalAssetSchema,
  untrustedContent: z.literal(true),
})

export type SignalScope = z.infer<typeof signalScopeSchema>
export type SignalAsk = z.infer<typeof signalAskSchema>
export type SignalStatus = z.infer<typeof signalStatusSchema>
export type SignalEffectiveStatus = z.infer<typeof signalEffectiveStatusSchema>
export type SignalToKind = z.infer<typeof signalToKindSchema>
export type SignalRoutingMode = z.infer<typeof signalRoutingModeSchema>
export type SignalVia = z.infer<typeof signalViaSchema>
export type SignalAction = z.infer<typeof signalActionSchema>
export type SignalEventKind = z.infer<typeof signalEventKindSchema>
export type TeamRole = z.infer<typeof teamRoleSchema>
export type SignalParticipantStatus = z.infer<typeof signalParticipantStatusSchema>
export type SignalEmailMode = z.infer<typeof signalEmailModeSchema>
export type SignalNotificationKind = z.infer<typeof signalNotificationKindSchema>
export type SignalMember = z.infer<typeof signalMemberSchema>
export type SignalViewer = z.infer<typeof signalViewerSchema>
export type SignalSummary = z.infer<typeof signalSummarySchema>
export type SignalEvent = z.infer<typeof signalEventSchema>
export type SignalParticipantEntry = z.infer<typeof signalParticipantEntrySchema>
export type SignalDetailResponse = z.infer<typeof signalDetailResponseSchema>
export type SignalDeltaItem = z.infer<typeof signalDeltaItemSchema>
export type SignalInboxResponse = z.infer<typeof signalInboxResponseSchema>
export type SignalMembersResponse = z.infer<typeof signalMembersResponseSchema>
export type CreateSignalRequest = z.infer<typeof createSignalRequestSchema>
export type CreateSignalResponse = z.infer<typeof createSignalResponseSchema>
export type RespondSignalRequest = z.infer<typeof respondSignalRequestSchema>
export type RespondSignalResponse = z.infer<typeof respondSignalResponseSchema>
export type SeenSignalRequest = z.infer<typeof seenSignalRequestSchema>
export type SeenSignalResponse = z.infer<typeof seenSignalResponseSchema>
export type UpdateSignalMeRequest = z.infer<typeof updateSignalMeRequestSchema>
export type SignalMeResponse = z.infer<typeof signalMeResponseSchema>
export type SignalPushConfigResponse = z.infer<typeof signalPushConfigResponseSchema>
export type SubscribeSignalPushRequest = z.infer<typeof subscribeSignalPushRequestSchema>
export type UnsubscribeSignalPushRequest = z.infer<typeof unsubscribeSignalPushRequestSchema>
export type SignalPushSubscriptionResponse = z.infer<typeof signalPushSubscriptionResponseSchema>
export type SignalPushTestResponse = z.infer<typeof signalPushTestResponseSchema>
export type SignalCronDispatchResponse = z.infer<typeof signalCronDispatchResponseSchema>
export type SignalAssetKind = z.infer<typeof signalAssetKindSchema>
export type SignalAssetStatus = z.infer<typeof signalAssetStatusSchema>
export type SignalAssetVisibility = z.infer<typeof signalAssetVisibilitySchema>
export type SignalMeetingSummary = z.infer<typeof signalMeetingSummarySchema>
export type SignalMeetingDetail = z.infer<typeof signalMeetingDetailSchema>
export type SignalMeetingsListResponse = z.infer<typeof signalMeetingsListResponseSchema>
export type SignalMeetingDetailResponse = z.infer<typeof signalMeetingDetailResponseSchema>
export type PublishSignalMeetingRequest = z.infer<typeof publishSignalMeetingRequestSchema>
export type PublishSignalMeetingResponse = z.infer<typeof publishSignalMeetingResponseSchema>
export type SignalAsset = z.infer<typeof signalAssetSchema>
export type UpsertSignalAssetRequest = z.infer<typeof upsertSignalAssetRequestSchema>
export type SignalInventoryListResponse = z.infer<typeof signalInventoryListResponseSchema>
export type SignalAssetResponse = z.infer<typeof signalAssetResponseSchema>
