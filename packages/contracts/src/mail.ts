import { z } from "zod"

import { launchSlugSchema } from "./launches"

export const MAIL_LIST = "launches" as const
export const MAIL_LOCALES = ["es", "en"] as const
export const MAIL_CAMPAIGN_STATUSES = ["draft", "sending", "paused", "sent", "cancelled"] as const
export const MAIL_SENDING_REASONS = ["ses_sandbox", "ses_paused"] as const
export const MAIL_SOURCE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/
export const MAIL_SUBJECT_MAX = 150
export const MAIL_PREHEADER_MAX = 200
export const MAIL_BODY_MAX = 20_000
export const MAIL_REFS_MAX = 20
export const MAIL_TOKEN_MAX = 200
export const MAIL_LIST_DEFAULT_LIMIT = 20
export const MAIL_LIST_MAX_LIMIT = 50

const timestamp = z.iso.datetime({ offset: true })
const count = z.number().int().nonnegative()
const singleLine = /^\P{Cc}*$/u

export const mailLocaleSchema = z.enum(MAIL_LOCALES)
export const mailSourceSchema = z.string().regex(MAIL_SOURCE_PATTERN, "Invalid source")
export const mailEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email("Invalid email address")
export const mailClientIpSchema = z.union([z.ipv4(), z.ipv6()])
export const mailTokenSchema = z.string().min(1).max(MAIL_TOKEN_MAX)
export const mailCampaignIdSchema = z.string().regex(/^cmp_[a-f0-9]{16}$/, "Invalid campaign ID")
export const mailCampaignStatusSchema = z.enum(MAIL_CAMPAIGN_STATUSES)
export const mailVersionSchema = z.number().int().min(1).max(2_147_483_647)
export const mailSubjectSchema = z
  .string()
  .trim()
  .min(1, "Subject is required")
  .max(MAIL_SUBJECT_MAX, `Subject must be at most ${MAIL_SUBJECT_MAX} characters`)
  .regex(singleLine, "Subject must be a single line")
export const mailPreheaderSchema = z
  .string()
  .trim()
  .max(MAIL_PREHEADER_MAX, `Preheader must be at most ${MAIL_PREHEADER_MAX} characters`)
  .regex(singleLine, "Preheader must be a single line")
export const mailBodySchema = z
  .string()
  .trim()
  .min(1, "Body is required")
  .max(MAIL_BODY_MAX, `Body must be at most ${MAIL_BODY_MAX} characters`)

export const mailSubscribeRequestSchema = z.object({
  email: mailEmailSchema,
  locale: mailLocaleSchema,
  source: mailSourceSchema,
  consent: z
    .string()
    .min(1)
    .max(500)
    .refine((value) => value.trim().length > 0, "Consent text is required"),
  clientIp: mailClientIpSchema.optional(),
})

export const mailDeliverySchema = z.enum(["queued", "deferred"])

export const mailSubscribeResponseSchema = z.object({
  status: z.literal("accepted"),
  delivery: mailDeliverySchema,
})

export const mailDeliveryResponseSchema = z.object({ delivery: mailDeliverySchema })

export const mailConfirmRequestSchema = z.object({ token: mailTokenSchema })

export const mailConfirmResponseSchema = z.object({ status: z.literal("confirmed") })

export const mailCampaignStatsSchema = z.object({
  recipients: count,
  sent: count,
  delivered: count,
  bounced: count,
  complained: count,
  unsubscribed: count,
  failed: count,
  skipped: count,
})

export const mailCampaignSchema = z.object({
  id: mailCampaignIdSchema,
  list: z.string(),
  status: mailCampaignStatusSchema,
  version: mailVersionSchema,
  subject: z.string(),
  preheader: z.string(),
  body: z.string(),
  locale: mailLocaleSchema,
  refs: z.array(z.string()),
  createdBy: z.string(),
  createdAt: timestamp,
  updatedAt: timestamp,
  testedVersion: mailVersionSchema.nullable(),
  testedAt: timestamp.nullable(),
  sentBy: z.string().nullable(),
  startedAt: timestamp.nullable(),
  finishedAt: timestamp.nullable(),
  pauseReason: z.string().nullable(),
  stats: mailCampaignStatsSchema,
})

export const mailStatusResponseSchema = z.object({
  list: z.string(),
  sending: z.object({
    enabled: z.boolean(),
    reason: z.enum(MAIL_SENDING_REASONS).nullable(),
    review: z.string().nullable(),
  }),
  subscribers: z.object({
    active: count,
    pending: count,
    deferred: count,
    unsubscribed: count,
    bounced: count,
    complained: count,
  }),
  campaigns: z.array(mailCampaignSchema),
})

export const mailCampaignListResponseSchema = z.object({
  campaigns: z.array(mailCampaignSchema),
})

export const mailCampaignResponseSchema = z.object({ campaign: mailCampaignSchema })

export const mailCampaignDetailResponseSchema = z.object({
  campaign: mailCampaignSchema,
  preview: z.object({ html: z.string(), text: z.string() }),
})

export const mailTestResponseSchema = z.object({ campaign: mailCampaignSchema, to: z.string() })

export const createMailCampaignRequestSchema = z.strictObject({
  locale: mailLocaleSchema.default("es"),
  subject: mailSubjectSchema.optional(),
  preheader: mailPreheaderSchema.optional(),
  body: mailBodySchema.optional(),
  launches: z.array(launchSlugSchema).max(MAIL_REFS_MAX).optional(),
  dryRun: z.boolean().optional(),
})

export const mailDraftSchema = z.object({
  subject: z.string(),
  preheader: z.string(),
  body: z.string(),
  locale: mailLocaleSchema,
  refs: z.array(z.string()),
})

export const mailDraftResponseSchema = z.object({ draft: mailDraftSchema })

export const updateMailCampaignRequestSchema = z
  .strictObject({
    version: mailVersionSchema,
    subject: mailSubjectSchema.optional(),
    preheader: mailPreheaderSchema.optional(),
    body: mailBodySchema.optional(),
    locale: mailLocaleSchema.optional(),
  })
  .refine(
    (value) =>
      [value.subject, value.preheader, value.body, value.locale].some(
        (field) => field !== undefined,
      ),
    "Provide at least one of subject, preheader, body or locale",
  )

export const mailVersionRequestSchema = z.strictObject({ version: mailVersionSchema })

export type MailLocale = z.infer<typeof mailLocaleSchema>
export type MailDelivery = z.infer<typeof mailDeliverySchema>
export type MailSubscribeRequest = z.infer<typeof mailSubscribeRequestSchema>
export type MailSubscribeResponse = z.infer<typeof mailSubscribeResponseSchema>
export type MailConfirmRequest = z.infer<typeof mailConfirmRequestSchema>
export type MailConfirmResponse = z.infer<typeof mailConfirmResponseSchema>
export type MailCampaignStatus = z.infer<typeof mailCampaignStatusSchema>
export type MailCampaign = z.infer<typeof mailCampaignSchema>
export type MailStatusResponse = z.infer<typeof mailStatusResponseSchema>
export type MailCampaignListResponse = z.infer<typeof mailCampaignListResponseSchema>
export type MailCampaignResponse = z.infer<typeof mailCampaignResponseSchema>
export type MailCampaignDetailResponse = z.infer<typeof mailCampaignDetailResponseSchema>
export type MailTestResponse = z.infer<typeof mailTestResponseSchema>
export type CreateMailCampaignRequest = z.input<typeof createMailCampaignRequestSchema>
export type MailDraft = z.infer<typeof mailDraftSchema>
export type MailDraftResponse = z.infer<typeof mailDraftResponseSchema>
export type UpdateMailCampaignRequest = z.infer<typeof updateMailCampaignRequestSchema>
export type MailVersionRequest = z.infer<typeof mailVersionRequestSchema>
