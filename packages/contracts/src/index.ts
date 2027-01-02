import { z } from "zod"

import { upsertProfileLocationSchema, profileLocationSchema } from "./location"

export {
  ISO_COUNTRIES,
  PROFILE_CITIES,
  countryCodeFromName,
  countryCodeToFlagEmoji,
  countryNameFromCode,
  emptyProfileLocation,
  foldText,
  formatCitySuggestion,
  formatLocationLabel,
  formatProfileLocationLine,
  isIsoCountryCode,
  profileLocationLines,
  profileLocationSchema,
  searchProfileCities,
  toProfileLocation,
  upsertProfileLocationSchema,
  type IsoCountryCode,
  type ProfileCity,
  type ProfileLocation,
  type ProfileLocationInput,
  type ProfileLocationLine,
} from "./location"

export const shipStatuses = ["draft", "pending", "published", "hidden"] as const
export const shipSources = ["web", "cli", "mcp", "import"] as const
export const memberSources = ["web", "cli"] as const
// new: the first published Ship waits for an admin; trusted: publishes directly; blocked: cannot publish.
export const memberTrusts = ["new", "trusted", "blocked"] as const
export const shipLinkTypes = ["repository", "website", "demo", "package", "social"] as const
export const workArrangements = ["remote", "onsite", "hybrid"] as const

export const shipStatusSchema = z.enum(shipStatuses)
export const shipSourceSchema = z.enum(shipSources)
export const memberSourceSchema = z.enum(memberSources)
export const memberTrustSchema = z.enum(memberTrusts)
export const shipLinkTypeSchema = z.enum(shipLinkTypes)
function isHttpUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

export const httpUrlSchema = z
  .string()
  .max(2000)
  .url()
  .refine(isHttpUrl, "URL must use HTTP or HTTPS")
  .transform((value) => {
    const url = new URL(value)
    url.hash = ""
    url.search = ""
    url.hostname = url.hostname.toLowerCase()
    if (url.hostname === "github.com") url.pathname = url.pathname.toLowerCase()
    if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/$/, "")
    if (url.hostname === "github.com") url.pathname = url.pathname.replace(/\.git$/, "")
    return url.toString().replace(/\/$/, "")
  })

export const privateDocumentUrlSchema = z
  .string()
  .max(2000)
  .url()
  .refine(isHttpUrl, "URL must use HTTP or HTTPS")
  .transform((value) => {
    const url = new URL(value)
    url.hash = ""
    url.hostname = url.hostname.toLowerCase()
    return url.toString()
  })

export const socialPostUrlSchema = z
  .string()
  .max(2000)
  .url()
  .refine(isHttpUrl, "URL must use HTTP or HTTPS")

const socialUrlSchema = (hosts: string[]) =>
  httpUrlSchema.refine(
    (value) => hosts.includes(new URL(value).hostname),
    `URL must use ${hosts.join(" or ")}`,
  )

export const rolesOpenToSchema = z
  .array(z.string().trim().min(1).max(80))
  .max(10)
  .transform((roles) => [...new Set(roles)])

export const salaryRangeSchema = z
  .object({
    min: z.number().int().nonnegative().max(10_000_000),
    max: z.number().int().nonnegative().max(10_000_000),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Use a three-letter currency code"),
  })
  .refine((range) => range.min <= range.max, "Minimum salary must not exceed maximum salary")

export const workArrangementsSchema = z
  .array(z.enum(workArrangements))
  .max(3)
  .transform((values) => [...new Set(values)])

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/, "Use lowercase letters, numbers, and internal hyphens")

export const shipSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/, "Use lowercase letters, numbers, and internal hyphens")

export const memberSummarySchema = z.object({
  handle: handleSchema,
  displayName: z.string(),
  avatarUrl: httpUrlSchema.nullable(),
})

export const memberProfileSchema = memberSummarySchema.extend({
  bio: z.string().max(280).nullable(),
  githubUrl: httpUrlSchema.nullable(),
  gitlabUrl: httpUrlSchema.nullable(),
  linkedinUrl: httpUrlSchema.nullable(),
  instagramUrl: httpUrlSchema.nullable(),
  xUrl: httpUrlSchema.nullable(),
  primaryWebsiteUrl: httpUrlSchema.nullable(),
  secondaryWebsiteUrl: httpUrlSchema.nullable(),
  currentRole: z.string().max(120).nullable(),
  rolesOpenTo: rolesOpenToSchema,
  isJobSeeking: z.boolean(),
  originLocation: profileLocationSchema.nullable(),
  basedLocation: profileLocationSchema.nullable(),
  createdAt: z.string().datetime(),
})

export const privateMemberProfileSchema = memberProfileSchema.extend({
  salaryRange: salaryRangeSchema.nullable(),
  workArrangements: workArrangementsSchema,
  onsiteCity: z.string().max(120).nullable(),
  resumeUrl: privateDocumentUrlSchema.nullable(),
})

export const upsertMemberRequestSchema = z
  .object({
    handle: handleSchema,
    displayName: z.string().trim().min(1).max(80),
    bio: z.string().trim().min(1).max(280).nullable().optional(),
    avatarUrl: httpUrlSchema.nullable().optional(),
    githubUrl: socialUrlSchema(["github.com"]).nullable().optional(),
    gitlabUrl: socialUrlSchema(["gitlab.com"]).nullable().optional(),
    linkedinUrl: socialUrlSchema(["linkedin.com", "www.linkedin.com"]).nullable().optional(),
    instagramUrl: socialUrlSchema(["instagram.com", "www.instagram.com"]).nullable().optional(),
    xUrl: socialUrlSchema(["x.com", "www.x.com", "twitter.com", "www.twitter.com"])
      .nullable()
      .optional(),
    primaryWebsiteUrl: httpUrlSchema.nullable().optional(),
    secondaryWebsiteUrl: httpUrlSchema.nullable().optional(),
    currentRole: z.string().trim().min(1).max(120).nullable().optional(),
    rolesOpenTo: rolesOpenToSchema.optional(),
    isJobSeeking: z.boolean().optional(),
    salaryRange: salaryRangeSchema.nullable().optional(),
    workArrangements: workArrangementsSchema.optional(),
    onsiteCity: z.string().trim().min(1).max(120).nullable().optional(),
    resumeUrl: privateDocumentUrlSchema.nullable().optional(),
    originLocation: upsertProfileLocationSchema.optional(),
    basedLocation: upsertProfileLocationSchema.optional(),
  })
  .superRefine((profile, context) => {
    const worksOnsite =
      profile.workArrangements?.some((value) => value === "onsite" || value === "hybrid") ?? false
    if (worksOnsite && !profile.onsiteCity) {
      context.addIssue({
        code: "custom",
        path: ["onsiteCity"],
        message: "Add the city where you can work onsite",
      })
    }
    if (!worksOnsite && profile.onsiteCity) {
      context.addIssue({
        code: "custom",
        path: ["onsiteCity"],
        message: "Onsite city requires onsite or hybrid availability",
      })
    }
  })

export const shipLinkSchema = z.object({
  type: shipLinkTypeSchema,
  url: httpUrlSchema,
  verifiedAt: z.string().datetime().nullable(),
})

export const shipUpdateSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  imageUrl: httpUrlSchema.nullable(),
  socialPostUrl: socialPostUrlSchema.nullable(),
  publishedAt: z.string().datetime(),
})

export const shipSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  tagline: z.string(),
  imageUrl: httpUrlSchema.nullable(),
  socialPostUrl: socialPostUrlSchema.nullable(),
  owner: memberSummarySchema,
  links: z.array(shipLinkSchema),
  voteCount: z.number().int().nonnegative().default(0),
  publishedAt: z.string().datetime(),
  /** When an admin featured the Ship; the most recent wins. Absent from older API deployments. */
  featuredAt: z.string().datetime().nullable().optional(),
  /** Latest of publishedAt and the newest update's publishedAt. Absent from older API deployments. */
  lastActivityAt: z.string().datetime().optional(),
  latestUpdate: z
    .object({ title: z.string(), publishedAt: z.string().datetime() })
    .nullable()
    .optional(),
  updateCount: z.number().int().nonnegative().optional(),
})

export const editableShipLinkSchema = z.object({
  type: shipLinkTypeSchema,
  url: httpUrlSchema,
})

export const shipDetailSchema = z.object({
  id: z.string().uuid(),
  slug: shipSlugSchema,
  name: z.string(),
  tagline: z.string(),
  description: z.string(),
  imageUrl: httpUrlSchema.nullable(),
  socialPostUrl: socialPostUrlSchema.nullable(),
  status: shipStatusSchema,
  // Why an admin sent the Ship back to draft, shown to its owner.
  reviewNote: z.string().nullable().default(null),
  source: shipSourceSchema,
  owner: memberSummarySchema,
  links: z.array(shipLinkSchema),
  updates: z.array(shipUpdateSchema),
  provenance: z.array(z.string()),
  voteCount: z.number().int().nonnegative().default(0),
  publishedAt: z.string().datetime().nullable(),
  /** When an admin featured the Ship; the most recent wins. Absent from older API deployments. */
  featuredAt: z.string().datetime().nullable().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
})

export const createShipUpdateRequestSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(4).max(5000),
  imageUrl: httpUrlSchema.nullable().default(null),
  socialPostUrl: socialPostUrlSchema.nullable().default(null),
})

export const shipUpdateResponseSchema = z.object({ update: shipUpdateSchema })

export const setShipVoteRequestSchema = z.object({ active: z.boolean() })
export const shipVoteSchema = z.object({
  shipId: z.string().uuid(),
  active: z.boolean(),
  voteCount: z.number().int().nonnegative(),
})
export const shipVoteResponseSchema = z.object({ vote: shipVoteSchema })
export const listShipVotesResponseSchema = z.object({ shipIds: z.array(z.string().uuid()) })

export const shipDraftInputSchema = z.object({
  slug: shipSlugSchema,
  name: z.string().trim().min(1).max(100),
  tagline: z.string().trim().min(4).max(180),
  description: z.string().trim().min(20).max(5000),
  imageUrl: httpUrlSchema.nullable().default(null),
  socialPostUrl: socialPostUrlSchema.nullable().default(null),
  source: shipSourceSchema.default("web"),
  links: z
    .array(editableShipLinkSchema)
    .max(10)
    .default([])
    .refine(
      (links) => new Set(links.map((link) => `${link.type}:${link.url}`)).size === links.length,
      "Duplicate links are not allowed",
    ),
  provenance: z
    .array(z.string().trim().min(1).max(2048))
    .max(20)
    .default([])
    .refine(
      (values) => new Set(values).size === values.length,
      "Duplicate provenance entries are not allowed",
    ),
})

export const createShipDraftRequestSchema = shipDraftInputSchema.omit({ source: true })

export const updateShipDraftRequestSchema = shipDraftInputSchema
  .omit({ source: true, imageUrl: true, socialPostUrl: true, links: true, provenance: true })
  .partial()
  .extend({
    imageUrl: httpUrlSchema.nullable().optional(),
    socialPostUrl: socialPostUrlSchema.nullable().optional(),
    links: shipDraftInputSchema.shape.links.removeDefault().optional(),
    provenance: shipDraftInputSchema.shape.provenance.removeDefault().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, "At least one field is required")

export const updatePublishedShipRequestSchema = updateShipDraftRequestSchema.and(
  z.object({
    expectedUpdatedAt: z.string().datetime(),
  }),
)

export const publishShipRequestSchema = z.object({
  confirm: z.literal(true),
  expectedUpdatedAt: z.string().datetime(),
})

export const shipListPaginationSchema = z.object({
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  crafterCount: z.number().int().nonnegative(),
  nextOffset: z.number().int().positive().nullable(),
})

export const listShipsResponseSchema = z.object({
  ships: z.array(shipSummarySchema),
  pagination: shipListPaginationSchema.optional(),
})

export const listMembersResponseSchema = z.object({ members: z.array(memberProfileSchema) })
export const handleAvailabilityResponseSchema = z.object({
  handle: handleSchema,
  available: z.boolean(),
})
export const meResponseSchema = z.object({ member: privateMemberProfileSchema.nullable() })
export const memberResponseSchema = z.object({ member: memberProfileSchema })
export const privateMemberResponseSchema = z.object({ member: privateMemberProfileSchema })
export const shipResponseSchema = z.object({ ship: shipDetailSchema })
export const listOwnedShipsResponseSchema = z.object({ ships: z.array(shipDetailSchema) })

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
  }),
})

export type ShipStatus = z.infer<typeof shipStatusSchema>
export type ShipSource = z.infer<typeof shipSourceSchema>
export type MemberSource = z.infer<typeof memberSourceSchema>
export type ShipLinkType = z.infer<typeof shipLinkTypeSchema>
export type MemberSummary = z.infer<typeof memberSummarySchema>
export type MemberProfile = z.infer<typeof memberProfileSchema>
export type PrivateMemberProfile = z.infer<typeof privateMemberProfileSchema>
export type UpsertMemberRequest = z.infer<typeof upsertMemberRequestSchema>
export type ShipLink = z.infer<typeof shipLinkSchema>
export type ShipUpdate = z.infer<typeof shipUpdateSchema>
export type ShipSummary = z.infer<typeof shipSummarySchema>
export type ShipDetail = z.infer<typeof shipDetailSchema>
export type ShipDraftInput = z.infer<typeof shipDraftInputSchema>
export type CreateShipDraftRequest = z.infer<typeof createShipDraftRequestSchema>
export type UpdateShipDraftRequest = z.infer<typeof updateShipDraftRequestSchema>
export type UpdatePublishedShipRequest = z.infer<typeof updatePublishedShipRequestSchema>
export type CreateShipUpdateRequest = z.infer<typeof createShipUpdateRequestSchema>
export type ShipVote = z.infer<typeof shipVoteSchema>
export type ShipListPagination = z.infer<typeof shipListPaginationSchema>
export type ListShipsResponse = z.infer<typeof listShipsResponseSchema>
export type ListMembersResponse = z.infer<typeof listMembersResponseSchema>
export type HandleAvailabilityResponse = z.infer<typeof handleAvailabilityResponseSchema>
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>

export {
  CHANGELOG_AREAS,
  CHANGELOG_ISO_DATE,
  CHANGELOG_KINDS,
  CHANGELOG_LOCALES,
  CHANGELOG_RESERVED_SLUGS,
  CHANGELOG_SLUG,
  changelogFrontmatterSchema,
  type ChangelogArea,
  type ChangelogFrontmatter,
  type ChangelogKind,
} from "./changelog"

export {
  SIGNAL_ACTIONS,
  SIGNAL_ASKS,
  SIGNAL_ASSET_KINDS,
  SIGNAL_ASSET_STATUSES,
  SIGNAL_ASSET_VISIBILITIES,
  SIGNAL_EFFECTIVE_STATUSES,
  SIGNAL_EMAIL_MODES,
  SIGNAL_EVENT_KINDS,
  SIGNAL_INPUT_VIAS,
  SIGNAL_NOTIFICATION_KINDS,
  SIGNAL_PARTICIPANT_STATUSES,
  SIGNAL_ROUTING_MODES,
  SIGNAL_SCOPES,
  SIGNAL_STATUSES,
  SIGNAL_TO_KINDS,
  SIGNAL_VIAS,
  TEAM_ROLES,
  createSignalRequestSchema,
  createSignalResponseSchema,
  phoneE164Schema,
  publishSignalMeetingRequestSchema,
  publishSignalMeetingResponseSchema,
  respondSignalRequestSchema,
  respondSignalResponseSchema,
  seenSignalRequestSchema,
  seenSignalResponseSchema,
  signalActionSchema,
  signalAskSchema,
  signalAssetKindSchema,
  signalAssetResponseSchema,
  signalAssetSchema,
  signalAssetSlugSchema,
  signalAssetStatusSchema,
  signalAssetVisibilitySchema,
  signalCronDispatchResponseSchema,
  signalDeltaItemSchema,
  signalDetailResponseSchema,
  signalEffectiveStatusSchema,
  signalEmailModeSchema,
  signalEventKindSchema,
  signalEventSchema,
  signalHandleSchema,
  signalIdSchema,
  signalInboxResponseSchema,
  signalInputViaSchema,
  signalInventoryListResponseSchema,
  signalMeResponseSchema,
  signalMeetingDetailResponseSchema,
  signalMeetingDetailSchema,
  signalMeetingSlugSchema,
  signalMeetingSummarySchema,
  signalMeetingsListResponseSchema,
  signalMemberSchema,
  signalMembersResponseSchema,
  signalNotificationKindSchema,
  signalParticipantEntrySchema,
  signalParticipantStatusSchema,
  signalPushConfigResponseSchema,
  signalPushSubscriptionResponseSchema,
  signalPushTestResponseSchema,
  signalResponseCountsSchema,
  signalRoutingModeSchema,
  signalScopeSchema,
  signalStatusSchema,
  signalSummarySchema,
  signalTimezoneSchema,
  signalToKindSchema,
  signalViaSchema,
  signalViewerSchema,
  signalViewerStateSchema,
  subscribeSignalPushRequestSchema,
  teamRoleSchema,
  unsubscribeSignalPushRequestSchema,
  updateSignalMeRequestSchema,
  upsertSignalAssetRequestSchema,
  type CreateSignalRequest,
  type CreateSignalResponse,
  type PublishSignalMeetingRequest,
  type PublishSignalMeetingResponse,
  type RespondSignalRequest,
  type RespondSignalResponse,
  type SeenSignalRequest,
  type SeenSignalResponse,
  type SignalAction,
  type SignalAsk,
  type SignalAsset,
  type SignalAssetKind,
  type SignalAssetResponse,
  type SignalAssetStatus,
  type SignalAssetVisibility,
  type SignalCronDispatchResponse,
  type SignalDeltaItem,
  type SignalDetailResponse,
  type SignalEffectiveStatus,
  type SignalEmailMode,
  type SignalEvent,
  type SignalEventKind,
  type SignalInboxResponse,
  type SignalInventoryListResponse,
  type SignalMeResponse,
  type SignalMeetingDetail,
  type SignalMeetingDetailResponse,
  type SignalMeetingSummary,
  type SignalMeetingsListResponse,
  type SignalMember,
  type SignalMembersResponse,
  type SignalNotificationKind,
  type SignalParticipantEntry,
  type SignalParticipantStatus,
  type SignalPushConfigResponse,
  type SignalPushSubscriptionResponse,
  type SignalPushTestResponse,
  type SignalRoutingMode,
  type SignalScope,
  type SignalStatus,
  type SignalSummary,
  type SignalToKind,
  type SignalVia,
  type SignalViewer,
  type SubscribeSignalPushRequest,
  type TeamRole,
  type UnsubscribeSignalPushRequest,
  type UpdateSignalMeRequest,
  type UpsertSignalAssetRequest,
} from "./signals"

export {
  LAUNCH_DEFAULT_RECAP_HOURS,
  LAUNCH_DEFAULT_TEASER_DAYS,
  LAUNCH_EVENT_KINDS,
  LAUNCH_LIVE_HOURS,
  LAUNCH_MILESTONES,
  LAUNCH_ORIGINS,
  LAUNCH_PHASES,
  LAUNCH_RESERVED_SLUGS,
  LAUNCH_SHIP_LINK_MODES,
  LAUNCH_SOURCE_STATUSES,
  LAUNCH_STAGES,
  LAUNCH_STATUSES,
  LAUNCH_SYNC_STATUSES,
  LAUNCH_SYNC_TRIGGERS,
  PUBLIC_LAUNCHES_SCHEMA_VERSION,
  createSignalLaunchRequestSchema,
  dropSignalLaunchRequestSchema,
  isSafePublicHttpsUrl,
  launchAccentColorSchema,
  launchCopyLocaleSchema,
  launchDateSchema,
  launchEventKindSchema,
  launchHttpsUrlSchema,
  launchIdSchema,
  launchImageUrlSchema,
  launchLumaUrlSchema,
  launchMilestoneSchema,
  launchOriginSchema,
  launchOwnerSchema,
  launchPhaseSchema,
  launchProductHuntUrlSchema,
  launchSettingsSchema,
  launchShipLinkModeSchema,
  launchShipLinkSchema,
  launchSlugSchema,
  launchSourceStatusSchema,
  launchStageSchema,
  launchStatusSchema,
  launchSyncResponseSchema,
  launchSyncRunSchema,
  launchSyncRunsListResponseSchema,
  launchSyncStatusSchema,
  launchSyncTriggerSchema,
  launchTeaserDaysSchema,
  launchTimingWindowSchema,
  launchVersionActionRequestSchema,
  launchVersionSchema,
  linkSignalLaunchShipRequestSchema,
  publicLaunchItemSchema,
  publicLaunchesFeedResponseSchema,
  signalLaunchDetailResponseSchema,
  signalLaunchEventSchema,
  signalLaunchListResponseSchema,
  signalLaunchMutationResponseSchema,
  signalLaunchSettingsMutationResponseSchema,
  signalLaunchSettingsResponseSchema,
  signalLaunchSummarySchema,
  updateSignalLaunchRequestSchema,
  updateSignalLaunchSettingsRequestSchema,
  writableLaunchSlugSchema,
  type CreateSignalLaunchRequest,
  type DropSignalLaunchRequest,
  type LaunchEventKind,
  type LaunchMilestone,
  type LaunchOrigin,
  type LaunchPhase,
  type LaunchSettings,
  type LaunchShipLinkMode,
  type LaunchSourceStatus,
  type LaunchStage,
  type LaunchStatus,
  type LaunchSyncResponse,
  type LaunchSyncRun,
  type LaunchSyncRunsListResponse,
  type LaunchSyncStatus,
  type LaunchSyncTrigger,
  type LaunchVersionActionRequest,
  type LinkSignalLaunchShipRequest,
  type PublicLaunchItem,
  type PublicLaunchesFeedResponse,
  type SignalLaunchDetailResponse,
  type SignalLaunchEvent,
  type SignalLaunchListResponse,
  type SignalLaunchMutationResponse,
  type SignalLaunchSettingsMutationResponse,
  type SignalLaunchSettingsResponse,
  type SignalLaunchSummary,
  type UpdateSignalLaunchRequest,
  type UpdateSignalLaunchSettingsRequest,
} from "./launches"

export {
  MAIL_BODY_MAX,
  MAIL_CAMPAIGN_STATUSES,
  MAIL_LIST,
  MAIL_LIST_DEFAULT_LIMIT,
  MAIL_LIST_MAX_LIMIT,
  MAIL_LOCALES,
  MAIL_PREHEADER_MAX,
  MAIL_REFS_MAX,
  MAIL_SENDING_REASONS,
  MAIL_SOURCE_PATTERN,
  MAIL_SUBJECT_MAX,
  MAIL_TOKEN_MAX,
  createMailCampaignRequestSchema,
  mailBodySchema,
  mailCampaignDetailResponseSchema,
  mailCampaignIdSchema,
  mailCampaignListResponseSchema,
  mailCampaignResponseSchema,
  mailCampaignSchema,
  mailCampaignStatsSchema,
  mailCampaignStatusSchema,
  mailClientIpSchema,
  mailConfirmRequestSchema,
  mailConfirmResponseSchema,
  mailDeliveryResponseSchema,
  mailDeliverySchema,
  mailDraftResponseSchema,
  mailDraftSchema,
  mailEmailSchema,
  mailLocaleSchema,
  mailPreheaderSchema,
  mailSourceSchema,
  mailStatusResponseSchema,
  mailSubjectSchema,
  mailSubscribeRequestSchema,
  mailSubscribeResponseSchema,
  mailTestResponseSchema,
  mailTokenSchema,
  mailVersionRequestSchema,
  mailVersionSchema,
  updateMailCampaignRequestSchema,
  type CreateMailCampaignRequest,
  type MailCampaign,
  type MailCampaignDetailResponse,
  type MailCampaignListResponse,
  type MailCampaignResponse,
  type MailCampaignStatus,
  type MailConfirmRequest,
  type MailConfirmResponse,
  type MailDelivery,
  type MailDraft,
  type MailDraftResponse,
  type MailLocale,
  type MailStatusResponse,
  type MailSubscribeRequest,
  type MailSubscribeResponse,
  type MailTestResponse,
  type MailVersionRequest,
  type UpdateMailCampaignRequest,
} from "./mail"

export {
  TREASURY_ENTRY_KINDS,
  TREASURY_ENTRY_RULES,
  TREASURY_ENTRY_STATUSES,
  TREASURY_EVIDENCE_REF_MAX,
  TREASURY_IDEMPOTENCY_KEY_MAX,
  TREASURY_INITIATIVE_MAX,
  TREASURY_LEDGER_DEFAULT_LIMIT,
  TREASURY_LEDGER_MAX_LIMIT,
  TREASURY_MAX_CENTS,
  TREASURY_NOTE_MAX,
  TREASURY_PURPOSE_MAX,
  TREASURY_REQUEST_CATEGORIES,
  TREASURY_REQUEST_STATUSES,
  TREASURY_SOURCES,
  TREASURY_TITLE_MAX,
  TREASURY_VOTE_CHOICES,
  createTreasuryEntryRequestSchema,
  createTreasuryRequestSchema,
  disburseTreasuryRequestSchema,
  settleTreasuryEntryRequestSchema,
  treasuryContributorSchema,
  treasuryEntryCreditInputSchema,
  treasuryEntryCreditSchema,
  treasuryEntryIdSchema,
  treasuryEntryKindSchema,
  treasuryEntryMutationResponseSchema,
  treasuryEntryRuleSchema,
  treasuryEntryStatusSchema,
  treasuryEntrySummarySchema,
  treasuryInitiativeSchema,
  treasuryLedgerResponseSchema,
  treasuryOverviewResponseSchema,
  treasuryRequestCategorySchema,
  treasuryRequestIdSchema,
  treasuryRequestMutationResponseSchema,
  treasuryRequestStatusSchema,
  treasuryRequestSummarySchema,
  treasurySourceSchema,
  treasuryStripeSnapshotSchema,
  treasuryTotalsSchema,
  treasuryVoteChoiceSchema,
  treasuryVoteSummarySchema,
  voteTreasuryRequestSchema,
  type CreateTreasuryEntryRequest,
  type CreateTreasuryRequest,
  type DisburseTreasuryRequest,
  type SettleTreasuryEntryRequest,
  type TreasuryContributor,
  type TreasuryEntryCredit,
  type TreasuryEntryCreditInput,
  type TreasuryEntryKind,
  type TreasuryEntryMutationResponse,
  type TreasuryEntryRule,
  type TreasuryEntryStatus,
  type TreasuryEntrySummary,
  type TreasuryLedgerResponse,
  type TreasuryOverviewResponse,
  type TreasuryRequestCategory,
  type TreasuryRequestMutationResponse,
  type TreasuryRequestStatus,
  type TreasuryRequestSummary,
  type TreasurySource,
  type TreasuryStripeSnapshot,
  type TreasuryTotals,
  type TreasuryVoteChoice,
  type TreasuryVoteSummary,
  type VoteTreasuryRequest,
} from "./treasury"

export {
  SIGNAL_ATTACHMENT_CLIENT_TOKEN_TTL_MS,
  SIGNAL_ATTACHMENT_CONTEXTS,
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_DOWNLOAD_URL_TTL_MS,
  SIGNAL_ATTACHMENT_INLINE_MIMES,
  SIGNAL_ATTACHMENT_KINDS,
  SIGNAL_ATTACHMENT_MAX_BYTES,
  SIGNAL_ATTACHMENT_MAX_PER_SIGNAL,
  SIGNAL_ATTACHMENT_MAX_PER_UPLOADER_HOUR,
  SIGNAL_ATTACHMENT_MAX_SIGNAL_BYTES,
  SIGNAL_ATTACHMENT_MULTIPART_THRESHOLD_BYTES,
  SIGNAL_ATTACHMENT_PENDING_TTL_MS,
  SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS,
  SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS,
  SIGNAL_ATTACHMENT_PREVIEW_READ_BYTES,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  SIGNAL_ATTACHMENT_RETENTION_DAYS,
  SIGNAL_ATTACHMENT_RETENTION_MS,
  SIGNAL_ATTACHMENT_STATUSES,
  SIGNAL_ATTACHMENT_TYPES,
  SIGNAL_ATTACHMENT_UPLOAD_MODES,
  createSignalAttachmentUploadRequestSchema,
  createSignalAttachmentUploadResponseSchema,
  deleteSignalAttachmentResponseSchema,
  isInlineSafeAttachmentMime,
  sanitizeSignalAttachmentName,
  signalAttachmentContextSchema,
  signalAttachmentDownloadUrlResponseSchema,
  signalAttachmentIdSchema,
  signalAttachmentKindSchema,
  signalAttachmentResponseSchema,
  signalAttachmentSchema,
  signalAttachmentSha256Schema,
  signalAttachmentTypeForName,
  storageNameForSignalAttachment,
  type CreateSignalAttachmentUploadRequest,
  type CreateSignalAttachmentUploadResponse,
  type DeleteSignalAttachmentResponse,
  type SignalAttachment,
  type SignalAttachmentContext,
  type SignalAttachmentDownloadUrlResponse,
  type SignalAttachmentInlineMime,
  type SignalAttachmentKind,
  type SignalAttachmentResponse,
  type SignalAttachmentStatus,
  type SignalAttachmentTypeSpec,
  type SignalAttachmentUploadMode,
} from "./signal-attachments"
