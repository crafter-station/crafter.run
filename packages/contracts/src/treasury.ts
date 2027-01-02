import { z } from "zod"

import { isSafePublicHttpsUrl } from "./launches"

export const TREASURY_ENTRY_KINDS = ["inflow", "outflow", "adjustment"] as const
export const TREASURY_ENTRY_STATUSES = ["settled", "pending"] as const
export const TREASURY_ENTRY_RULES = [
  "individual_90_10",
  "bundle_80_20",
  "sponsorship",
  "voluntary",
  "approved_request",
  "expense",
  "correction",
] as const
export const TREASURY_SOURCES = ["stripe", "yape", "mercury", "sponsorship", "manual"] as const
export const TREASURY_REQUEST_CATEGORIES = [
  "infra",
  "ai_credits",
  "event",
  "domain",
  "software",
  "other",
] as const
export const TREASURY_REQUEST_STATUSES = [
  "open",
  "approved",
  "rejected",
  "disbursed",
  "cancelled",
] as const
export const TREASURY_VOTE_CHOICES = ["approve", "reject"] as const

export const TREASURY_MAX_CENTS = 100_000_000
export const TREASURY_LEDGER_DEFAULT_LIMIT = 50
export const TREASURY_LEDGER_MAX_LIMIT = 100
export const TREASURY_TITLE_MAX = 140
export const TREASURY_PURPOSE_MAX = 1000
export const TREASURY_NOTE_MAX = 500
export const TREASURY_INITIATIVE_MAX = 80
export const TREASURY_EVIDENCE_REF_MAX = 500
export const TREASURY_IDEMPOTENCY_KEY_MAX = 128

const timestamp = z.iso.datetime({ offset: true })
const singleLine = /^\P{Cc}*$/u
const memberHandleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{0,38}$/, "Invalid member handle")

export const treasuryEntryIdSchema = z
  .string()
  .regex(/^tre_[a-z0-9]{6,24}$/, "Invalid treasury entry ID")

export const treasuryRequestIdSchema = z
  .string()
  .regex(/^treq_[a-z0-9]{6,24}$/, "Invalid treasury request ID")

export const treasuryInitiativeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Initiative must be a lowercase slug")
  .min(2)
  .max(TREASURY_INITIATIVE_MAX)

export const treasuryEntryKindSchema = z.enum(TREASURY_ENTRY_KINDS)
export const treasuryEntryStatusSchema = z.enum(TREASURY_ENTRY_STATUSES)
export const treasuryEntryRuleSchema = z.enum(TREASURY_ENTRY_RULES)
export const treasurySourceSchema = z.enum(TREASURY_SOURCES)
export const treasuryRequestCategorySchema = z.enum(TREASURY_REQUEST_CATEGORIES)
export const treasuryRequestStatusSchema = z.enum(TREASURY_REQUEST_STATUSES)
export const treasuryVoteChoiceSchema = z.enum(TREASURY_VOTE_CHOICES)

const safeHttpsUrlSchema = z
  .string()
  .trim()
  .max(TREASURY_EVIDENCE_REF_MAX)
  .refine(isSafePublicHttpsUrl, "Must be a valid public https URL")
  .transform((value) => new URL(value).toString())

export const treasuryEntryCreditInputSchema = z.object({
  memberHandle: memberHandleSchema,
  amountUsdCents: z.number().int().min(-TREASURY_MAX_CENTS).max(TREASURY_MAX_CENTS),
  initiativeNetUsdCents: z
    .number()
    .int()
    .min(-TREASURY_MAX_CENTS)
    .max(TREASURY_MAX_CENTS)
    .default(0),
})

export const treasuryEntryCreditSchema = z.object({
  memberHandle: z.string(),
  displayName: z.string(),
  amountUsdCents: z.number().int(),
  initiativeNetUsdCents: z.number().int(),
})

export const treasuryEntrySummarySchema = z.object({
  id: treasuryEntryIdSchema,
  kind: treasuryEntryKindSchema,
  status: treasuryEntryStatusSchema,
  amountUsdCents: z.number().int(),
  initiativeNetUsdCents: z.number().int().min(0),
  initiative: z.string(),
  rule: treasuryEntryRuleSchema,
  source: treasurySourceSchema,
  note: z.string().nullable(),
  evidenceRef: z.string().nullable(),
  requestId: treasuryRequestIdSchema.nullable(),
  credits: z.array(treasuryEntryCreditSchema),
  recordedBy: z.string(),
  occurredAt: timestamp,
  settledAt: timestamp.nullable(),
  createdAt: timestamp,
})

export const treasuryVoteSummarySchema = z.object({
  memberHandle: z.string(),
  displayName: z.string(),
  vote: treasuryVoteChoiceSchema,
  weightUsdCents: z.number().int().min(0),
  note: z.string().nullable(),
  votedAt: timestamp,
})

export const treasuryRequestSummarySchema = z.object({
  id: treasuryRequestIdSchema,
  requesterHandle: z.string(),
  requesterName: z.string(),
  title: z.string(),
  purpose: z.string(),
  category: treasuryRequestCategorySchema,
  amountUsdCents: z.number().int().positive(),
  evidenceUrl: z.string().nullable(),
  status: treasuryRequestStatusSchema,
  signalId: z.string().nullable(),
  totalWeightSnapshotUsdCents: z.number().int().min(0),
  requiredWeightUsdCents: z.number().int().min(0),
  approveWeightUsdCents: z.number().int().min(0),
  rejectWeightUsdCents: z.number().int().min(0),
  approveShareBps: z.number().int().min(0).max(10_000),
  rejectShareBps: z.number().int().min(0).max(10_000),
  votes: z.array(treasuryVoteSummarySchema),
  viewerVote: treasuryVoteChoiceSchema.nullable(),
  decidedAt: timestamp.nullable(),
  disbursedAt: timestamp.nullable(),
  disbursementEntryId: treasuryEntryIdSchema.nullable(),
  createdAt: timestamp,
})

export const treasuryContributorSchema = z.object({
  handle: z.string(),
  displayName: z.string(),
  initiatives: z.array(z.string()),
  ecosystemVolumeUsdCents: z.number().int().min(0),
  pendingEcosystemVolumeUsdCents: z.number().int().min(0),
  contributedUsdCents: z.number().int().min(0),
  pendingContributedUsdCents: z.number().int().min(0),
  weightShareBps: z.number().int().min(0).max(10_000),
})

export const treasuryStripeSnapshotSchema = z.object({
  availableUsdCents: z.number().int(),
  pendingUsdCents: z.number().int(),
  fetchedAt: timestamp,
})

export const treasuryTotalsSchema = z.object({
  ecosystemVolumeUsdCents: z.number().int().min(0),
  pendingEcosystemVolumeUsdCents: z.number().int().min(0),
  totalInflowUsdCents: z.number().int().min(0),
  totalOutflowUsdCents: z.number().int().min(0),
  balanceUsdCents: z.number().int(),
  committedUsdCents: z.number().int().min(0),
  availableUsdCents: z.number().int(),
  pendingInflowUsdCents: z.number().int().min(0),
  totalWeightUsdCents: z.number().int().min(0),
})

export const treasuryOverviewResponseSchema = z.object({
  viewer: z.object({
    handle: z.string(),
    canRecord: z.boolean(),
    weightUsdCents: z.number().int().min(0),
    weightShareBps: z.number().int().min(0).max(10_000),
  }),
  entity: z.object({
    name: z.string(),
    governanceNote: z.string(),
  }),
  totals: treasuryTotalsSchema,
  stripeLive: treasuryStripeSnapshotSchema.nullable(),
  contributors: z.array(treasuryContributorSchema),
  requests: z.array(treasuryRequestSummarySchema),
  entries: z.array(treasuryEntrySummarySchema),
})

export const treasuryLedgerResponseSchema = z.object({
  entries: z.array(treasuryEntrySummarySchema),
})

const optionalNoteSchema = z
  .string()
  .trim()
  .max(TREASURY_NOTE_MAX)
  .transform((value) => (value ? value : undefined))
  .optional()

const optionalEvidenceRefSchema = z
  .string()
  .trim()
  .max(TREASURY_EVIDENCE_REF_MAX)
  .regex(singleLine, "Evidence reference must be a single line")
  .transform((value) => (value ? value : undefined))
  .optional()

export const createTreasuryEntryRequestSchema = z.object({
  kind: treasuryEntryKindSchema,
  status: treasuryEntryStatusSchema.default("settled"),
  amountUsdCents: z
    .number()
    .int()
    .min(-TREASURY_MAX_CENTS)
    .max(TREASURY_MAX_CENTS)
    .refine((value) => value !== 0, "Amount cannot be zero"),
  initiativeNetUsdCents: z.number().int().min(0).max(TREASURY_MAX_CENTS).default(0),
  initiative: treasuryInitiativeSchema,
  rule: treasuryEntryRuleSchema,
  source: treasurySourceSchema.default("manual"),
  note: optionalNoteSchema,
  evidenceRef: optionalEvidenceRefSchema,
  credits: z.array(treasuryEntryCreditInputSchema).max(20).optional(),
  occurredAt: timestamp.optional(),
})

export const settleTreasuryEntryRequestSchema = z.object({
  amountUsdCents: z.number().int().min(1).max(TREASURY_MAX_CENTS).optional(),
  initiativeNetUsdCents: z.number().int().min(0).max(TREASURY_MAX_CENTS).optional(),
  note: optionalNoteSchema,
  evidenceRef: optionalEvidenceRefSchema,
  credits: z.array(treasuryEntryCreditInputSchema).max(20).optional(),
})

export const treasuryEntryMutationResponseSchema = z.object({
  entry: treasuryEntrySummarySchema,
})

export const createTreasuryRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(TREASURY_TITLE_MAX)
    .regex(singleLine, "Title must be a single line"),
  purpose: z
    .string()
    .trim()
    .min(10, "Purpose must be at least 10 characters")
    .max(TREASURY_PURPOSE_MAX),
  category: treasuryRequestCategorySchema.default("infra"),
  amountUsdCents: z.number().int().min(100, "Minimum request is $1.00").max(TREASURY_MAX_CENTS),
  evidenceUrl: safeHttpsUrlSchema.optional(),
  notifyCore: z.boolean().default(true),
})

export const voteTreasuryRequestSchema = z.object({
  vote: treasuryVoteChoiceSchema,
  note: optionalNoteSchema,
})

export const disburseTreasuryRequestSchema = z.object({
  source: treasurySourceSchema.default("mercury"),
  evidenceRef: optionalEvidenceRefSchema,
  note: optionalNoteSchema,
})

export const treasuryRequestMutationResponseSchema = z.object({
  request: treasuryRequestSummarySchema,
  entry: treasuryEntrySummarySchema.optional(),
})

export type TreasuryEntryKind = z.infer<typeof treasuryEntryKindSchema>
export type TreasuryEntryStatus = z.infer<typeof treasuryEntryStatusSchema>
export type TreasuryEntryRule = z.infer<typeof treasuryEntryRuleSchema>
export type TreasurySource = z.infer<typeof treasurySourceSchema>
export type TreasuryRequestCategory = z.infer<typeof treasuryRequestCategorySchema>
export type TreasuryRequestStatus = z.infer<typeof treasuryRequestStatusSchema>
export type TreasuryVoteChoice = z.infer<typeof treasuryVoteChoiceSchema>
export type TreasuryEntryCreditInput = z.infer<typeof treasuryEntryCreditInputSchema>
export type TreasuryEntryCredit = z.infer<typeof treasuryEntryCreditSchema>
export type TreasuryEntrySummary = z.infer<typeof treasuryEntrySummarySchema>
export type TreasuryVoteSummary = z.infer<typeof treasuryVoteSummarySchema>
export type TreasuryRequestSummary = z.infer<typeof treasuryRequestSummarySchema>
export type TreasuryContributor = z.infer<typeof treasuryContributorSchema>
export type TreasuryStripeSnapshot = z.infer<typeof treasuryStripeSnapshotSchema>
export type TreasuryTotals = z.infer<typeof treasuryTotalsSchema>
export type TreasuryOverviewResponse = z.infer<typeof treasuryOverviewResponseSchema>
export type TreasuryLedgerResponse = z.infer<typeof treasuryLedgerResponseSchema>
export type CreateTreasuryEntryRequest = z.infer<typeof createTreasuryEntryRequestSchema>
export type SettleTreasuryEntryRequest = z.infer<typeof settleTreasuryEntryRequestSchema>
export type TreasuryEntryMutationResponse = z.infer<typeof treasuryEntryMutationResponseSchema>
export type CreateTreasuryRequest = z.infer<typeof createTreasuryRequestSchema>
export type VoteTreasuryRequest = z.infer<typeof voteTreasuryRequestSchema>
export type DisburseTreasuryRequest = z.infer<typeof disburseTreasuryRequestSchema>
export type TreasuryRequestMutationResponse = z.infer<typeof treasuryRequestMutationResponseSchema>
