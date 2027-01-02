import { createHash, timingSafeEqual } from "node:crypto"

import {
  MAIL_LIST_DEFAULT_LIMIT,
  MAIL_LIST_MAX_LIMIT,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  TREASURY_LEDGER_DEFAULT_LIMIT,
  TREASURY_LEDGER_MAX_LIMIT,
  apiErrorResponseSchema,
  createMailCampaignRequestSchema,
  createSignalAttachmentUploadRequestSchema,
  createSignalAttachmentUploadResponseSchema,
  createTreasuryEntryRequestSchema,
  createTreasuryRequestSchema,
  deleteSignalAttachmentResponseSchema,
  disburseTreasuryRequestSchema,
  settleTreasuryEntryRequestSchema,
  treasuryEntryIdSchema,
  treasuryEntryMutationResponseSchema,
  treasuryLedgerResponseSchema,
  treasuryOverviewResponseSchema,
  treasuryRequestIdSchema,
  treasuryRequestMutationResponseSchema,
  voteTreasuryRequestSchema,
  createShipDraftRequestSchema,
  createShipUpdateRequestSchema,
  createSignalLaunchRequestSchema,
  createSignalRequestSchema,
  createSignalResponseSchema,
  dropSignalLaunchRequestSchema,
  handleAvailabilityResponseSchema,
  handleSchema,
  launchSlugSchema,
  launchSyncResponseSchema,
  launchSyncRunsListResponseSchema,
  launchVersionActionRequestSchema,
  linkSignalLaunchShipRequestSchema,
  listMembersResponseSchema,
  listOwnedShipsResponseSchema,
  listShipVotesResponseSchema,
  listShipsResponseSchema,
  mailCampaignDetailResponseSchema,
  mailCampaignIdSchema,
  mailCampaignListResponseSchema,
  mailCampaignResponseSchema,
  mailConfirmRequestSchema,
  mailConfirmResponseSchema,
  mailDeliveryResponseSchema,
  mailDraftResponseSchema,
  mailStatusResponseSchema,
  mailSubscribeRequestSchema,
  mailSubscribeResponseSchema,
  mailTestResponseSchema,
  mailVersionRequestSchema,
  meResponseSchema,
  memberResponseSchema,
  publicLaunchesFeedResponseSchema,
  publishShipRequestSchema,
  publishSignalMeetingRequestSchema,
  publishSignalMeetingResponseSchema,
  privateMemberResponseSchema,
  respondSignalRequestSchema,
  respondSignalResponseSchema,
  seenSignalRequestSchema,
  seenSignalResponseSchema,
  shipResponseSchema,
  shipSlugSchema,
  shipUpdateResponseSchema,
  shipVoteResponseSchema,
  setShipVoteRequestSchema,
  signalAssetResponseSchema,
  signalAssetSlugSchema,
  signalAttachmentContextSchema,
  signalAttachmentDownloadUrlResponseSchema,
  signalAttachmentIdSchema,
  signalAttachmentResponseSchema,
  signalAttachmentSha256Schema,
  signalCronDispatchResponseSchema,
  signalDetailResponseSchema,
  signalIdSchema,
  signalInputViaSchema,
  signalInboxResponseSchema,
  signalInventoryListResponseSchema,
  signalLaunchDetailResponseSchema,
  signalLaunchListResponseSchema,
  signalLaunchMutationResponseSchema,
  signalLaunchSettingsMutationResponseSchema,
  signalLaunchSettingsResponseSchema,
  signalMeetingDetailResponseSchema,
  signalMeetingSlugSchema,
  signalMeetingsListResponseSchema,
  signalMeResponseSchema,
  signalMembersResponseSchema,
  signalPushConfigResponseSchema,
  signalPushSubscriptionResponseSchema,
  signalPushTestResponseSchema,
  subscribeSignalPushRequestSchema,
  unsubscribeSignalPushRequestSchema,
  updateMailCampaignRequestSchema,
  updateShipDraftRequestSchema,
  updatePublishedShipRequestSchema,
  updateSignalLaunchRequestSchema,
  updateSignalLaunchSettingsRequestSchema,
  updateSignalMeRequestSchema,
  upsertMemberRequestSchema,
  upsertSignalAssetRequestSchema,
} from "@crafter/contracts"
import {
  Hyper,
  HyperError,
  type HyperPlugin,
  type Middleware,
  SchemaValidationError,
  originalRequest,
  resolveRequestId,
} from "@hyper/core"
import { cors } from "@hyper/cors"
import { openapiHandlers } from "@hyper/openapi"
import { put } from "@vercel/blob"
import { z } from "zod"

import { defaultShipsPageSize, maxShipsPageSize, nextOffset } from "./activity"
import { authenticateUser } from "./auth"
import { abandonIdempotency, completeIdempotency, reserveIdempotency } from "./idempotency"
import {
  completeSignalAttachmentUpload,
  createSignalAttachmentDownloadUrl,
  createSignalAttachmentUploadIntent,
  deleteSignalAttachment,
  getSignalAttachmentContent,
  requireSignalsBlobToken,
  sweepSignalAttachments,
  uploadSignalAttachmentDirect,
} from "./signals-attachments"
import {
  MailError,
  confirmMailSubscription,
  controlMailCampaign,
  createMailCampaign,
  draftMailCampaign,
  getMailCampaign,
  getMailDelivery,
  getMailStatus,
  listMailCampaigns,
  mailDenied,
  requireMailSender,
  sendMailCampaign,
  subscribeToMail,
  testMailCampaign,
  updateMailCampaign,
} from "./mail"
import {
  cancelTreasuryRequest,
  createTreasuryRequest,
  disburseTreasuryRequest,
  getTreasuryOverview,
  listTreasuryLedger,
  recordTreasuryEntry,
  settleTreasuryEntry,
  voteTreasuryRequest,
} from "./treasury"
import { TreasuryError, treasuryDenied } from "./treasury-policy"
import { moderateShip } from "./moderation"
import { consumeMutationLimit } from "./rate-limit"
import { isTrustedPublisher, notifyShipReview, publishStatus } from "./review"
import {
  SignalRequestError,
  buildInbox,
  consumePushTestLimit,
  createSignal,
  getDb,
  getSignalDetail,
  getSignalPushConfig,
  getSignalViewerProfile,
  listSignalMembers,
  markSignalSeen,
  resolveSignalViewer,
  respondToSignal,
  signalsBotViewer,
  sendSignalPushTest,
  subscribeSignalPush,
  unsubscribeSignalPush,
  updateSignalViewer,
  type SignalViewerRecord,
} from "./signals"
import { isSignalsBotAuthorized, presentsSignalsBotToken } from "./signals-bot"
import {
  consumeManualLaunchSyncLimit,
  createSignalLaunch,
  dropSignalLaunch,
  getSignalLaunch,
  getSignalLaunchSettings,
  linkSignalLaunchShip,
  listLaunchSyncRuns,
  listPublicLaunches,
  listSignalLaunches,
  pauseSignalLaunch,
  publishSignalLaunch,
  restoreSignalLaunch,
  syncSignalLaunches,
  updateSignalLaunch,
  updateSignalLaunchSettings,
} from "./launches"
import {
  createSignalAsset,
  getSignalMeeting,
  isCoreSignalViewer,
  listSignalAssets,
  listSignalMeetings,
  publishSignalMeeting,
  updateSignalAsset,
  verifySignalAsset,
} from "./signals-core"
import { dispatchScheduledNotifications } from "./signals-notify"
import {
  RepositoryUnavailableError,
  createDraft,
  createShipUpdate,
  findMemberByClerkId,
  getMemberByClerkId,
  getMemberByHandle,
  getOwnedShip,
  getOwnedShipBySlug,
  getPublishedShip,
  isHandleTaken,
  listMembers,
  listOwnedShips,
  listPublishedShips,
  listPublishedShipsPage,
  listShipVoteIds,
  publishDraft,
  setShipVote,
  updateDraft,
  updatePublishedShip,
  upsertMember,
} from "./ships"
import { reportApiIncident } from "./telemetry"

function errorBody(code: string, message: string, requestId?: string) {
  return { error: { code, message, requestId } }
}

// `rawBody` routes re-derive the request, so the ID is keyed on the root request.
const requestIds = new WeakMap<Request, string>()

function getOrCreateRequestId(req: Request) {
  const root = originalRequest(req)
  const cached = requestIds.get(root)
  if (cached !== undefined) return cached
  const id = resolveRequestId(root)
  requestIds.set(root, id)
  return id
}

function errorResponse(req: Request, status: number, code: string, message: string) {
  return Response.json(errorBody(code, message, getOrCreateRequestId(req)), { status })
}

function requestPathname(req: Request): string {
  try {
    return new URL(req.url).pathname
  } catch {
    return "/unknown"
  }
}

const localOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"]
const allowedOrigins = new Set([
  ...localOrigins,
  ...(
    process.env.WEB_ORIGINS ??
    "https://crafter.run,https://www.crafter.run,https://launchcard.crafter.run"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
])

/**
 * OAuth 2.0 protected resource metadata (RFC 9728).
 *
 * The authorization server has always been Clerk and the CLI has always used
 * authorization code with PKCE against it. What was missing was the pointer:
 * a client holding nothing but this API's URL had no way to discover where to
 * get a token. This document, plus the `WWW-Authenticate` header stamped on
 * every 401 below, closes that loop.
 */
const oauthIssuer = process.env.CLERK_OAUTH_ISSUER ?? "https://clerk.crafter.run"
const resourceMetadataPath = "/.well-known/oauth-protected-resource"
const publicLaunchesPath = "/v1/launches/public"
const wildcardPublicPaths = new Set([resourceMetadataPath, publicLaunchesPath])

function resourceIdentifier(request: Request) {
  return new URL(request.url).origin
}

const apiPlugin: HyperPlugin = {
  name: "@crafter/api",
  request: {
    onNotFound({ req }) {
      return errorResponse(req, 404, "not_found", "The requested resource does not exist.")
    },
    onResponse({ req, res }) {
      const headers = res.headers
      headers.set("X-Request-Id", getOrCreateRequestId(req))
      // Hono's secureHeaders defaulted to same-origin; crafter.run fetches these cross-origin.
      headers.set("cross-origin-resource-policy", "cross-origin")
      if (res.status !== 401 || headers.has("WWW-Authenticate")) return
      const metadataUrl = `${resourceIdentifier(req)}${resourceMetadataPath}`
      const suppliedToken = req.headers.get("Authorization") !== null
      headers.set(
        "WWW-Authenticate",
        `Bearer realm="Crafter API"${suppliedToken ? ', error="invalid_token"' : ""}, resource_metadata="${metadataUrl}"`,
      )
    },
  },
}

// Public discovery and feed documents are readable from any origin.
const metadataPreflightPlugin: HyperPlugin = {
  name: "@crafter/api/metadata-preflight",
  request: {
    // Registered before `cors()`, which would otherwise deny these origins a preflight.
    preRoute({ req }) {
      if (req.method !== "OPTIONS") return
      if (!wildcardPublicPaths.has(new URL(req.url).pathname)) return
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Request-Id",
          "Access-Control-Max-Age": "86400",
        },
      })
    },
  },
}

const metadataResponsePlugin: HyperPlugin = {
  name: "@crafter/api/metadata-response",
  request: {
    // Registered after `cors()`, so the final word for these paths keeps the wildcard.
    onResponse({ req, res }) {
      const pathname = new URL(req.url).pathname
      if (!wildcardPublicPaths.has(pathname)) return
      const headers = res.headers
      headers.set("Access-Control-Allow-Origin", "*")
      if (headers.get("vary")?.trim().toLowerCase() === "origin") headers.delete("vary")
      if (res.status === 200) {
        if (pathname === resourceMetadataPath) {
          headers.set("Cache-Control", "public, max-age=3600")
        } else if (pathname === publicLaunchesPath) {
          // Keep the API edge uncached so LaunchCard purge webhooks never read stale data.
          headers.set("Cache-Control", "public, max-age=30, s-maxage=0")
          headers.set("CDN-Cache-Control", "no-store")
        }
      }
    },
  },
}

const app = new Hyper({
  security: { headers: true },
  onValidationError: ({ error, req }) =>
    error instanceof SchemaValidationError
      ? errorResponse(
          req,
          400,
          "validation_error",
          error.issues.map((issue) => issue.message).join("; "),
        )
      : errorResponse(req, error.status, "validation_error", error.message),
  formatError: (error, req) =>
    Response.json(
      errorBody(
        error.code ?? "internal_error",
        error.message,
        req === undefined ? undefined : getOrCreateRequestId(req),
      ),
      { status: error.status },
    ),
})

app.use(apiPlugin)
app.use(metadataPreflightPlugin)
app.use(
  cors({
    origin: (origin) => allowedOrigins.has(origin),
    headers: ["Authorization", "Content-Type", "Idempotency-Key", "X-Request-Id"],
    methods: ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"],
    exposeHeaders: ["X-Request-Id"],
    maxAge: 86400,
  }),
)
app.use(metadataResponsePlugin)

/** Walk an error's `cause` chain for a Postgres error code (`Drizzle` wraps the driver error). */
export function hasPgErrorCode(error: unknown, code: string): boolean {
  const seen = new Set<unknown>()
  let current: unknown = error
  while (typeof current === "object" && current !== null) {
    if (seen.has(current)) return false
    seen.add(current)
    if ("code" in current && current.code === code) return true
    current = "cause" in current ? current.cause : undefined
  }
  return false
}

/** Map any thrown value onto the wire error a handler should return. */
export function mapFailure(error: unknown) {
  if (
    error instanceof SignalRequestError ||
    error instanceof MailError ||
    error instanceof TreasuryError
  ) {
    return { status: error.status, code: error.code, message: error.message }
  }
  if (hasPgErrorCode(error, "23505")) {
    return {
      status: 409,
      code: "conflict",
      message: "That handle, slug, or repository or website URL is already in use.",
    }
  }
  const unavailable =
    error instanceof RepositoryUnavailableError ||
    (error instanceof Error && error.name === "DrizzleQueryError") ||
    (typeof error === "object" && error !== null && error.constructor?.name === "DrizzleQueryError")
  if (unavailable) {
    return {
      status: 503,
      code: "service_unavailable",
      message: "The Crafter repository is unavailable.",
    }
  }
  return { status: 500, code: "internal_error", message: "An unexpected error occurred." }
}

const errorMiddleware: Middleware = async ({ req, next }) => {
  try {
    return await next()
  } catch (error) {
    if (error instanceof MailError && error.unconfigured)
      return errorResponse(req, error.status, error.code, error.message)
    const failure = mapFailure(error)
    const requestId = getOrCreateRequestId(req)
    // Structured only: driver errors can carry SQL parameters such as phone numbers or notes.
    console.error("api_error", {
      requestId,
      status: failure.status,
      code: failure.code,
      name: error instanceof Error ? error.name : undefined,
    })
    const response = Response.json(errorBody(failure.code, failure.message, requestId), {
      status: failure.status,
    })
    if (failure.status >= 500) {
      // Only the mapped message ships out: it is a fixed string, never driver text.
      await reportApiIncident({
        method: req.method,
        pathname: requestPathname(req),
        status: failure.status,
        code: failure.code,
        requestId,
        errorName: error instanceof Error ? error.name : undefined,
        errorMessage: failure.message,
      })
    }
    return response
  }
}

app.use(errorMiddleware)

const bearerSecurity = [{ bearerAuth: [] }]
const errorSchema = apiErrorResponseSchema
const acceptedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"])
// Vercel caps request bodies at 4.5 MB; the web app resizes images before uploading.
const maxImageBytes = 4 * 1024 * 1024

async function authenticatedMember(request: Request) {
  const auth = await authenticateUser(request)
  if (!auth) return { error: "unauthorized" as const }
  const member = await findMemberByClerkId(auth.clerkUserId)
  if (!member) return { error: "onboarding_required" as const, auth }
  return { auth, member }
}

/**
 * Signals are private to the Core and Crew roster. Anyone else gets the same 404 the private
 * `/core` pages answer with, so an outsider cannot tell the surface exists.
 */
async function signalsViewer(request: Request) {
  if (presentsSignalsBotToken(request)) return { error: "unauthorized" as const }
  const auth = await authenticateUser(request)
  if (!auth) return { error: "unauthorized" as const }
  const viewer = await resolveSignalViewer(auth.clerkUserId)
  if (!viewer) return { error: "not_found" as const }
  return { auth, viewer }
}

async function signalsOrBotViewer(
  request: Request,
): Promise<
  | { error: "unauthorized" }
  | { error: "not_found" }
  | { error?: undefined; viewer: SignalViewerRecord }
> {
  if (!presentsSignalsBotToken(request)) return signalsViewer(request)
  if (!isSignalsBotAuthorized(request)) return { error: "unauthorized" as const }
  return { viewer: signalsBotViewer }
}

const signalsMembershipRequired = "This account does not have Signals access."

function idempotencyKey(request: Request) {
  const key = request.headers.get("Idempotency-Key")?.trim()
  return key && key.length >= 8 && key.length <= 200 ? key : null
}

function requestHash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex")
}

app.post(
  "/v1/uploads/images",
  // Vercel caps request bodies at 4.5 MB; the web app resizes images before uploading.
  { rawBody: true, bodyLimitBytes: 5 * 1024 * 1024, meta: { internal: true } },
  async ({ req }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    if (identity.member.trust === "blocked")
      return errorResponse(
        req,
        403,
        "account_blocked",
        "This account cannot publish on Crafter Station.",
      )
    let form: FormData
    try {
      form = await req.formData()
    } catch (error) {
      if (error instanceof HyperError) {
        return errorResponse(req, error.status, error.code ?? "payload_too_large", error.message)
      }
      if (error instanceof TypeError) {
        return errorResponse(
          req,
          400,
          "validation_error",
          "Upload a JPG, PNG, WebP, or GIF image up to 4 MB.",
        )
      }
      throw error
    }
    const image = form.get("image")
    if (
      !(image instanceof File) ||
      !acceptedImageTypes.has(image.type) ||
      image.size > maxImageBytes
    ) {
      return errorResponse(
        req,
        400,
        "validation_error",
        "Upload a JPG, PNG, WebP, or GIF image up to 4 MB.",
      )
    }
    const extension =
      image.name
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "") || "jpg"
    const blob = await put(
      `ships/${identity.member.id}/${crypto.randomUUID()}.${extension}`,
      image,
      {
        access: "public",
        addRandomSuffix: false,
        token: process.env.BLOB_READ_WRITE_TOKEN,
      },
    )
    return Response.json({ url: blob.url }, { status: 201 })
  },
)

async function captureShipImage(ship: Awaited<ReturnType<typeof getOwnedShip>>) {
  if (!ship || ship.imageUrl) return ship?.imageUrl
  const target =
    ship.links.find((link) => link.type === "website")?.url ??
    ship.links.find((link) => link.type === "repository")?.url
  if (!target) return undefined
  const screenshot = await fetch(
    `https://image.thum.io/get/width/1200/crop/675/noanimate/${target}`,
  )
  if (!screenshot.ok) throw new Error("Could not capture the Ship page screenshot.")
  const blob = await put(`ships/${ship.id}/cover.png`, await screenshot.blob(), {
    access: "public",
    addRandomSuffix: false,
    contentType: "image/png",
    token: process.env.BLOB_READ_WRITE_TOKEN,
  })
  return blob.url
}

app.get(
  "/health",
  {
    responses: { 200: z.object({ status: z.literal("ok") }) },
    meta: { name: "health", summary: "API process health", tags: ["Meta"] },
  },
  () => Response.json({ status: "ok" as const }),
)

app.get(
  "/v1/ships",
  {
    query: z.object({
      limit: z.coerce.number().int().min(1).max(maxShipsPageSize).default(defaultShipsPageSize),
      offset: z.coerce.number().int().min(0).default(0),
      handle: handleSchema.optional(),
    }),
    responses: { 200: listShipsResponseSchema, 400: errorSchema, 503: errorSchema },
    meta: {
      name: "listShips",
      summary: "Published Ships, most recent activity first",
      tags: ["Ships"],
    },
  },
  async ({ query }) => {
    const { limit, offset, handle } = query
    const page = await listPublishedShipsPage({ limit, offset, ownerHandle: handle })
    return Response.json(
      listShipsResponseSchema.parse({
        ships: page.ships,
        pagination: {
          limit: page.limit,
          offset: page.offset,
          total: page.total,
          crafterCount: page.crafterCount,
          nextOffset: nextOffset(page.offset, page.limit, page.total),
        },
      }),
    )
  },
)

app.get(
  "/v1/ships/:slug",
  {
    params: z.object({ slug: shipSlugSchema }),
    responses: { 200: shipResponseSchema, 404: errorSchema },
    meta: { name: "getShip", summary: "Published Ship", tags: ["Ships"] },
  },
  async ({ req, params }) => {
    const ship = await getPublishedShip(params.slug)
    return ship
      ? Response.json(shipResponseSchema.parse({ ship }))
      : errorResponse(req, 404, "not_found", "Ship not found.")
  },
)

app.put(
  "/v1/ships/:slug/vote",
  {
    params: z.object({ slug: shipSlugSchema }),
    body: setShipVoteRequestSchema,
    responses: {
      200: shipVoteResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "setShipVote",
      summary: "Cast or withdraw the current Ship vote",
      tags: ["Ships"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body }) => {
    const auth = await authenticateUser(req)
    if (!auth) return errorResponse(req, 401, "unauthorized", "Authentication required.")
    const vote = await setShipVote(auth.clerkUserId, params.slug, body.active)
    return vote
      ? Response.json(shipVoteResponseSchema.parse({ vote }))
      : errorResponse(req, 404, "not_found", "Published Ship not found.")
  },
)

app.post(
  "/v1/ships/:slug/updates",
  {
    params: z.object({ slug: shipSlugSchema }),
    body: createShipUpdateRequestSchema,
    responses: {
      201: shipUpdateResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      422: errorSchema,
      428: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createShipUpdate",
      summary: "Publish an update for an owned published Ship",
      tags: ["Ships"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    if (identity.member.trust === "blocked")
      return errorResponse(
        req,
        403,
        "account_blocked",
        "This account cannot publish on Crafter Station.",
      )
    const key = idempotencyKey(req)
    if (!key)
      return errorResponse(
        req,
        400,
        "idempotency_key_required",
        "Provide an Idempotency-Key header.",
      )
    const slug = params.slug
    const reservation = await reserveIdempotency(
      identity.member.id,
      key,
      `create_ship_update:${slug}`,
      requestHash(input),
    )
    if (!reservation)
      return errorResponse(req, 503, "service_unavailable", "The Ships repository is unavailable.")
    if (reservation.kind === "replay")
      return Response.json(reservation.body as { update: never }, { status: 201 })
    if (reservation.kind === "pending")
      return errorResponse(
        req,
        409,
        "request_in_progress",
        "A matching request is still in progress.",
      )
    if (reservation.kind === "mismatch")
      return errorResponse(
        req,
        409,
        "idempotency_mismatch",
        "That Idempotency-Key was used with a different request.",
      )
    try {
      if (!(await consumeMutationLimit(identity.member.id, "ship_updates"))) {
        await abandonIdempotency(reservation.id)
        return errorResponse(
          req,
          429,
          "rate_limited",
          "Too many Ship updates. Try again in one minute.",
        )
      }
      const moderation = await moderateShip({
        name: input.title,
        tagline: input.title,
        description: input.description,
      })
      if (!moderation.allowed) {
        await abandonIdempotency(reservation.id)
        return errorResponse(req, 422, "moderation_rejected", moderation.reason)
      }
      const update = await createShipUpdate(identity.member.id, slug, input)
      if (!update) {
        await abandonIdempotency(reservation.id)
        return errorResponse(req, 404, "not_found", "Owned published Ship not found.")
      }
      const payload = shipUpdateResponseSchema.parse({ update })
      await completeIdempotency(reservation.id, 201, payload)
      return Response.json(payload, { status: 201 })
    } catch (error) {
      await abandonIdempotency(reservation.id).catch(() => {})
      throw error
    }
  },
)

app.patch(
  "/v1/ships/:slug",
  {
    params: z.object({ slug: shipSlugSchema }),
    body: updatePublishedShipRequestSchema,
    responses: {
      200: shipResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      422: errorSchema,
      428: errorSchema,
      429: errorSchema,
    },
    meta: {
      name: "updatePublishedShip",
      summary: "Edit an owned published Ship",
      tags: ["Ships"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    if (identity.member.trust === "blocked")
      return errorResponse(
        req,
        403,
        "account_blocked",
        "This account cannot publish on Crafter Station.",
      )
    if (!(await consumeMutationLimit(identity.member.id, "ships"))) {
      return errorResponse(
        req,
        429,
        "rate_limited",
        "Too many Ship mutations. Try again in one minute.",
      )
    }
    const current = await getOwnedShipBySlug(identity.member.id, params.slug)
    if (!current || current.status !== "published") {
      return errorResponse(req, 404, "not_found", "Owned published Ship not found.")
    }
    if (current.updatedAt !== input.expectedUpdatedAt) {
      return errorResponse(
        req,
        409,
        "revision_conflict",
        "The Ship changed after it was loaded. Reload it before saving.",
      )
    }
    const moderation = await moderateShip({
      name: input.name ?? current.name,
      tagline: input.tagline ?? current.tagline,
      description: input.description ?? current.description,
    })
    if (!moderation.allowed)
      return errorResponse(req, 422, "moderation_rejected", moderation.reason)
    const ship = await updatePublishedShip(identity.member.id, current.id, input)
    return ship
      ? Response.json(shipResponseSchema.parse({ ship }))
      : errorResponse(
          req,
          409,
          "revision_conflict",
          "The Ship changed while it was being saved. Reload it and try again.",
        )
  },
)

app.get(
  "/v1/members",
  {
    responses: { 200: listMembersResponseSchema, 503: errorSchema },
    meta: { name: "listMembers", summary: "Registered Crafters", tags: ["Members"] },
  },
  async () => {
    const members = await listMembers()
    return Response.json(listMembersResponseSchema.parse({ members }))
  },
)

app.get(
  "/v1/members/:handle",
  {
    params: z.object({ handle: handleSchema }),
    responses: { 200: memberResponseSchema, 404: errorSchema },
    meta: { name: "getMember", summary: "Crafter profile", tags: ["Members"] },
  },
  async ({ req, params }) => {
    const member = await getMemberByHandle(params.handle)
    return member
      ? Response.json({ member })
      : errorResponse(req, 404, "not_found", "Crafter not found.")
  },
)

app.get(
  "/v1/handles/:handle",
  {
    params: z.object({ handle: handleSchema }),
    responses: { 200: handleAvailabilityResponseSchema, 503: errorSchema },
    meta: { name: "checkHandle", summary: "Handle availability", tags: ["Members"] },
  },
  async ({ params }) => {
    const handle = params.handle
    return Response.json(
      handleAvailabilityResponseSchema.parse({ handle, available: !(await isHandleTaken(handle)) }),
    )
  },
)

app.get(
  "/v1/members/:handle/ships",
  {
    params: z.object({ handle: handleSchema }),
    responses: { 200: listShipsResponseSchema, 503: errorSchema },
    meta: { name: "listMemberShips", summary: "Crafter Ships", tags: ["Members"] },
  },
  async ({ params }) => {
    const ships = await listPublishedShips(params.handle)
    return Response.json({ ships })
  },
)

app.get(
  "/v1/me",
  {
    responses: { 200: meResponseSchema, 401: errorSchema },
    meta: { name: "getMe", summary: "Current member", tags: ["Members"], security: bearerSecurity },
  },
  async ({ req }) => {
    const auth = await authenticateUser(req)
    if (!auth) return errorResponse(req, 401, "unauthorized", "Authentication required.")
    return Response.json({ member: await getMemberByClerkId(auth.clerkUserId) })
  },
)

app.get(
  "/v1/me/ship-votes",
  {
    responses: { 200: listShipVotesResponseSchema, 401: errorSchema, 503: errorSchema },
    meta: {
      name: "listMyShipVotes",
      summary: "Current user's Ship votes",
      tags: ["Members"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const auth = await authenticateUser(req)
    if (!auth) return errorResponse(req, 401, "unauthorized", "Authentication required.")
    return Response.json(
      listShipVotesResponseSchema.parse({ shipIds: await listShipVoteIds(auth.clerkUserId) }),
    )
  },
)

app.put(
  "/v1/me",
  {
    body: upsertMemberRequestSchema,
    responses: {
      200: privateMemberResponseSchema,
      401: errorSchema,
      409: errorSchema,
      429: errorSchema,
    },
    meta: {
      name: "upsertMe",
      summary: "Create or update the current member profile",
      tags: ["Members"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const auth = await authenticateUser(req)
    if (!auth) return errorResponse(req, 401, "unauthorized", "Authentication required.")
    const existing = await findMemberByClerkId(auth.clerkUserId)
    if (existing && !(await consumeMutationLimit(existing.id, "member_profile"))) {
      return errorResponse(
        req,
        429,
        "rate_limited",
        "Too many profile updates. Try again in one minute.",
      )
    }
    const member = await upsertMember(
      auth.clerkUserId,
      input,
      auth.tokenType === "oauth_token" ? "cli" : "web",
    )
    return Response.json({ member })
  },
)

app.get(
  "/v1/me/ships",
  {
    responses: { 200: listOwnedShipsResponseSchema, 401: errorSchema, 428: errorSchema },
    meta: {
      name: "listOwnedShips",
      summary: "Owned Ships, drafts included",
      tags: ["Ships"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    return Response.json({ ships: await listOwnedShips(identity.member.id) })
  },
)

app.post(
  "/v1/ship-drafts",
  {
    body: createShipDraftRequestSchema,
    responses: {
      201: shipResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      409: errorSchema,
      422: errorSchema,
      428: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createShipDraft",
      summary: "Create a Ship draft",
      tags: ["Ship drafts"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    if (identity.member.trust === "blocked")
      return errorResponse(
        req,
        403,
        "account_blocked",
        "This account cannot publish on Crafter Station.",
      )
    const key = idempotencyKey(req)
    if (!key)
      return errorResponse(
        req,
        400,
        "idempotency_key_required",
        "Provide an Idempotency-Key header.",
      )
    const reservation = await reserveIdempotency(
      identity.member.id,
      key,
      "create_ship_draft",
      requestHash(input),
    )
    if (!reservation)
      return errorResponse(req, 503, "service_unavailable", "The Ships repository is unavailable.")
    if (reservation.kind === "replay")
      return Response.json(reservation.body as { ship: never }, { status: 201 })
    if (reservation.kind === "pending")
      return errorResponse(
        req,
        409,
        "request_in_progress",
        "A matching request is still in progress.",
      )
    if (reservation.kind === "mismatch")
      return errorResponse(
        req,
        409,
        "idempotency_mismatch",
        "That Idempotency-Key was used with a different request.",
      )
    try {
      if (!(await consumeMutationLimit(identity.member.id, "ships"))) {
        await abandonIdempotency(reservation.id)
        return errorResponse(
          req,
          429,
          "rate_limited",
          "Too many Ship mutations. Try again in one minute.",
        )
      }
      const moderation = await moderateShip(input)
      if (!moderation.allowed) {
        await abandonIdempotency(reservation.id)
        return errorResponse(req, 422, "moderation_rejected", moderation.reason)
      }
      const existing = await getOwnedShipBySlug(identity.member.id, input.slug)
      if (existing) {
        if (existing.status !== "draft") {
          await abandonIdempotency(reservation.id)
          return errorResponse(req, 409, "conflict", "That Ship is already published.")
        }
        const linkKey = (link: { type: string; url: string }) => `${link.type}:${link.url}`
        const sameLinks =
          JSON.stringify(
            existing.links
              .map(({ type, url }) => ({ type, url }))
              .sort((a, b) => linkKey(a).localeCompare(linkKey(b))),
          ) ===
          JSON.stringify([...input.links].sort((a, b) => linkKey(a).localeCompare(linkKey(b))))
        const sameDraft =
          existing.name === input.name &&
          existing.tagline === input.tagline &&
          existing.description === input.description &&
          existing.imageUrl === input.imageUrl &&
          existing.socialPostUrl === input.socialPostUrl &&
          sameLinks &&
          JSON.stringify([...existing.provenance].sort()) ===
            JSON.stringify([...input.provenance].sort())
        if (!sameDraft) {
          await abandonIdempotency(reservation.id)
          return errorResponse(req, 409, "conflict", "That Ship slug is already in use.")
        }
        const payload = shipResponseSchema.parse({ ship: existing })
        await completeIdempotency(reservation.id, 201, payload)
        return Response.json(payload, { status: 201 })
      }
      const ship = await createDraft(identity.member.id, {
        ...input,
        source: identity.auth.tokenType === "oauth_token" ? "cli" : "web",
      })
      if (!ship) throw new Error("Could not create draft")
      const payload = shipResponseSchema.parse({ ship })
      await completeIdempotency(reservation.id, 201, payload)
      return Response.json(payload, { status: 201 })
    } catch (error) {
      await abandonIdempotency(reservation.id).catch(() => {})
      throw error
    }
  },
)

const draftParams = z.object({ id: z.string().uuid() })

app.get(
  "/v1/ship-drafts/:id",
  {
    params: draftParams,
    responses: { 200: shipResponseSchema, 401: errorSchema, 404: errorSchema, 428: errorSchema },
    meta: {
      name: "getShipDraft",
      summary: "Owned draft",
      tags: ["Ship drafts"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    const ship = await getOwnedShip(identity.member.id, params.id)
    return ship ? Response.json({ ship }) : errorResponse(req, 404, "not_found", "Draft not found.")
  },
)

app.patch(
  "/v1/ship-drafts/:id",
  {
    params: draftParams,
    body: updateShipDraftRequestSchema,
    responses: {
      200: shipResponseSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      428: errorSchema,
      429: errorSchema,
    },
    meta: {
      name: "updateShipDraft",
      summary: "Edit an owned draft",
      tags: ["Ship drafts"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    if (identity.member.trust === "blocked")
      return errorResponse(
        req,
        403,
        "account_blocked",
        "This account cannot publish on Crafter Station.",
      )
    if (!(await consumeMutationLimit(identity.member.id, "ships"))) {
      return errorResponse(
        req,
        429,
        "rate_limited",
        "Too many Ship mutations. Try again in one minute.",
      )
    }
    const ship = await updateDraft(identity.member.id, params.id, input)
    if (ship) return Response.json({ ship })
    const current = await getOwnedShip(identity.member.id, params.id)
    return current?.status === "pending"
      ? errorResponse(
          req,
          409,
          "in_review",
          "This Ship is waiting for review. It can be edited again if it is sent back.",
        )
      : errorResponse(req, 404, "not_found", "Draft not found.")
  },
)

app.post(
  "/v1/ship-drafts/:id/publish",
  {
    params: draftParams,
    body: publishShipRequestSchema,
    responses: {
      200: shipResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      422: errorSchema,
      428: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "publishShipDraft",
      summary: "Publish an owned draft",
      tags: ["Ship drafts"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: publishInput }) => {
    const identity = await authenticatedMember(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "onboarding_required")
      return errorResponse(req, 428, "onboarding_required", "Create your Crafter profile first.")
    if (identity.member.trust === "blocked")
      return errorResponse(
        req,
        403,
        "account_blocked",
        "This account cannot publish on Crafter Station.",
      )
    const key = idempotencyKey(req)
    if (!key)
      return errorResponse(
        req,
        400,
        "idempotency_key_required",
        "Provide an Idempotency-Key header.",
      )
    const shipId = params.id
    const reservation = await reserveIdempotency(
      identity.member.id,
      key,
      `publish_ship_draft:${shipId}`,
      requestHash({ shipId, ...publishInput }),
    )
    if (!reservation)
      return errorResponse(req, 503, "service_unavailable", "The Ships repository is unavailable.")
    if (reservation.kind === "replay") return Response.json(reservation.body as { ship: never })
    if (reservation.kind === "pending")
      return errorResponse(
        req,
        409,
        "request_in_progress",
        "A matching request is still in progress.",
      )
    if (reservation.kind === "mismatch")
      return errorResponse(
        req,
        409,
        "idempotency_mismatch",
        "That Idempotency-Key was used with a different request.",
      )
    try {
      if (!(await consumeMutationLimit(identity.member.id, "ships"))) {
        await abandonIdempotency(reservation.id)
        return errorResponse(
          req,
          429,
          "rate_limited",
          "Too many Ship mutations. Try again in one minute.",
        )
      }
      const draft = await getOwnedShip(identity.member.id, shipId)
      if (!draft) {
        await abandonIdempotency(reservation.id)
        return errorResponse(req, 404, "not_found", "Draft not found.")
      }
      if (draft.status === "published" || draft.status === "pending") {
        const payload = shipResponseSchema.parse({ ship: draft })
        await completeIdempotency(reservation.id, 200, payload)
        return Response.json(payload)
      }
      const moderation = await moderateShip(draft)
      if (!moderation.allowed) {
        await abandonIdempotency(reservation.id)
        return errorResponse(req, 422, "moderation_rejected", moderation.reason)
      }
      // A member's first Ship waits for an admin; trusted members (and admin, core or crew in Clerk) publish
      // directly unless automated moderation could not run.
      const trusted = await isTrustedPublisher(identity.member, identity.auth.clerkUserId)
      const status = publishStatus(trusted, moderation)
      const imageUrl = await captureShipImage(draft)
      const ship = await publishDraft(
        identity.member.id,
        shipId,
        publishInput.expectedUpdatedAt,
        imageUrl ?? undefined,
        status,
      )
      if (!ship) {
        await abandonIdempotency(reservation.id)
        return errorResponse(
          req,
          409,
          "revision_conflict",
          "The draft changed after review. Review it again before publishing.",
        )
      }
      const payload = shipResponseSchema.parse({ ship })
      await completeIdempotency(reservation.id, 200, payload)
      if (ship.status === "pending") await notifyShipReview(ship, moderation.reason)
      return Response.json(payload)
    } catch (error) {
      await abandonIdempotency(reservation.id).catch(() => {})
      throw error
    }
  },
)

const signalParams = z.object({ id: signalIdSchema })
const signalMeetingParams = z.object({ slug: signalMeetingSlugSchema })
const signalAssetParams = z.object({ slug: signalAssetSlugSchema })

app.get(
  "/v1/signals/members",
  {
    responses: {
      200: signalMembersResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "listSignalMembers",
      summary: "Members of the Core and Crew you can signal",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsOrBotViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalMembersResponseSchema.parse({ members: await listSignalMembers(identity.viewer) }),
    )
  },
)

app.get(
  "/v1/signals/meetings",
  {
    responses: {
      200: signalMeetingsListResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "listSignalMeetings",
      summary: "Core meeting records, newest first",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalMeetingsListResponseSchema.parse(await listSignalMeetings(identity.viewer)),
    )
  },
)

app.get(
  "/v1/signals/meetings/:slug",
  {
    params: signalMeetingParams,
    responses: {
      200: signalMeetingDetailResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignalMeeting",
      summary: "One meeting with its notes, transcript and related signals",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalMeetingDetailResponseSchema.parse(await getSignalMeeting(identity.viewer, params.slug)),
    )
  },
)

app.post(
  "/v1/signals/meetings",
  {
    body: publishSignalMeetingRequestSchema,
    // 400k characters of multibyte transcript still fit under 2 MiB.
    bodyLimitBytes: 2 * 1024 * 1024,
    responses: {
      200: publishSignalMeetingResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "publishSignalMeeting",
      summary: "Publish a meeting and tell the Core about it",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      publishSignalMeetingResponseSchema.parse(await publishSignalMeeting(identity.viewer, input)),
    )
  },
)

app.get(
  "/v1/signals/inventory",
  {
    responses: {
      200: signalInventoryListResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "listSignalAssets",
      summary: "Team inventory: what the team owns and who can reach it",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalInventoryListResponseSchema.parse(await listSignalAssets(identity.viewer)),
    )
  },
)

app.post(
  "/v1/signals/inventory",
  {
    body: upsertSignalAssetRequestSchema,
    responses: {
      201: signalAssetResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createSignalAsset",
      summary: "Add a tool, account or social profile to the inventory",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalAssetResponseSchema.parse(await createSignalAsset(identity.viewer, input)),
      {
        status: 201,
      },
    )
  },
)

app.patch(
  "/v1/signals/inventory/:slug",
  {
    params: signalAssetParams,
    body: upsertSignalAssetRequestSchema,
    responses: {
      200: signalAssetResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "updateSignalAsset",
      summary: "Edit an inventory entry",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalAssetResponseSchema.parse(await updateSignalAsset(identity.viewer, params.slug, input)),
    )
  },
)

app.post(
  "/v1/signals/inventory/:slug/verify",
  {
    params: signalAssetParams,
    responses: {
      200: signalAssetResponseSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      422: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "verifySignalAsset",
      summary: "Record who confirmed an inventory entry and when",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalAssetResponseSchema.parse(await verifySignalAsset(identity.viewer, params.slug)),
    )
  },
)

app.get(
  "/v1/signals/inbox",
  {
    responses: {
      200: signalInboxResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignalInbox",
      summary: "Signals grouped by what needs you now",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsOrBotViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(signalInboxResponseSchema.parse(await buildInbox(identity.viewer)))
  },
)

app.get(
  "/v1/signals/me",
  {
    responses: {
      200: signalMeResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignalMe",
      summary: "Current Signals roster membership, role, scopes and preferences",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalMeResponseSchema.parse({ viewer: await getSignalViewerProfile(identity.viewer) }),
    )
  },
)

app.patch(
  "/v1/signals/me",
  {
    body: updateSignalMeRequestSchema,
    responses: {
      200: signalMeResponseSchema,
      400: errorSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "updateSignalPreferences",
      summary: "Update your WhatsApp number and time zone",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalMeResponseSchema.parse({ viewer: await updateSignalViewer(identity.viewer, input) }),
    )
  },
)

app.get(
  "/v1/signals/push/config",
  {
    responses: {
      200: signalPushConfigResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignalPushConfig",
      summary: "Public VAPID key and how many browsers this member registered",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalPushConfigResponseSchema.parse(await getSignalPushConfig(identity.viewer)),
    )
  },
)

app.post(
  "/v1/signals/push/subscribe",
  {
    body: subscribeSignalPushRequestSchema,
    responses: {
      200: signalPushSubscriptionResponseSchema,
      400: errorSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "subscribeSignalPush",
      summary: "Register this browser for Signals push notifications",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const result = await subscribeSignalPush(identity.viewer, input)
    return Response.json(signalPushSubscriptionResponseSchema.parse(result))
  },
)

app.delete(
  "/v1/signals/push/subscribe",
  {
    body: unsubscribeSignalPushRequestSchema,
    responses: {
      200: signalPushSubscriptionResponseSchema,
      400: errorSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "unsubscribeSignalPush",
      summary: "Forget this browser for Signals push notifications",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const result = await unsubscribeSignalPush(identity.viewer, input.endpoint)
    return Response.json(signalPushSubscriptionResponseSchema.parse(result))
  },
)

app.post(
  "/v1/signals/push/test",
  {
    responses: {
      200: signalPushTestResponseSchema,
      401: errorSchema,
      404: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "sendSignalPushTest",
      summary: "Send one test push to every browser this member registered",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    if (!consumePushTestLimit(identity.viewer.clerkUserId))
      return errorResponse(req, 429, "rate_limited", "Too many test pushes. Try again in a minute.")
    return Response.json(
      signalPushTestResponseSchema.parse(await sendSignalPushTest(identity.viewer)),
    )
  },
)

/** `null` means the endpoint is not configured; `true` and `false` are the comparison result. */
function cronAuthorized(request: Request): boolean | null {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return null
  const header = (request.headers.get("authorization") ?? "").trim()
  const match = /^bearer\s+(.+)$/i.exec(header)
  if (!match) return false
  const provided = Buffer.from(match[1], "utf8")
  const expected = Buffer.from(secret, "utf8")
  if (provided.length !== expected.length) return false
  return timingSafeEqual(provided, expected)
}

app.post(
  "/v1/signals/cron/dispatch",
  {
    responses: {
      200: signalCronDispatchResponseSchema,
      400: errorSchema,
      401: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "dispatchSignalNotifications",
      summary: "Send digests, rescues and deadline nudges for one hourly window",
      tags: ["Signals"],
      internal: true,
    },
  },
  async ({ req }) => {
    const authorized = cronAuthorized(req)
    if (authorized === null)
      return errorResponse(req, 503, "service_unavailable", "Cron dispatch is not configured.")
    if (!authorized)
      return errorResponse(req, 401, "unauthorized", "A valid CRON_SECRET is required.")
    const values = new URL(req.url).searchParams.getAll("dryRun")
    if (values.length > 1)
      return errorResponse(req, 400, "validation_error", "Provide dryRun only once.")
    const raw = values[0] ?? ""
    const dryRun =
      raw === "" || raw === "0" || raw === "false"
        ? false
        : raw === "1" || raw === "true"
          ? true
          : null
    if (dryRun === null)
      return errorResponse(req, 400, "validation_error", "dryRun must be 1, true, 0 or false.")
    const result = await dispatchScheduledNotifications(getDb(), { dryRun, now: new Date() })
    try {
      result.attachmentsSwept = await sweepSignalAttachments(getDb(), { dryRun, now: new Date() })
    } catch (error) {
      console.error("signals_attachments_sweep_failed", {
        name: error instanceof Error ? error.name : undefined,
      })
    }
    return Response.json(signalCronDispatchResponseSchema.parse(result))
  },
)

function mailJson(payload: unknown, status = 200) {
  return Response.json(payload, { status, headers: { "Cache-Control": "no-store" } })
}

function requireMailServer(req: Request): Response | null {
  const authorized = cronAuthorized(req)
  if (authorized === null)
    return errorResponse(req, 503, "mail_unavailable", "Mail is unavailable right now.")
  if (!authorized)
    return errorResponse(req, 401, "unauthorized", "A valid CRON_SECRET is required.")
  return null
}

async function readMailBody(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return null
  }
}

const mailServerRoute = { rawBody: true, bodyLimitBytes: 16 * 1024 }

app.post(
  "/v1/mail/subscribe",
  {
    ...mailServerRoute,
    responses: {
      202: mailSubscribeResponseSchema,
      400: errorSchema,
      401: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: { name: "subscribeToMail", tags: ["Mail"], internal: true },
  },
  async ({ req }) => {
    const denied = requireMailServer(req)
    if (denied) return denied
    const input = mailSubscribeRequestSchema.safeParse(await readMailBody(req))
    if (!input.success)
      return errorResponse(
        req,
        400,
        "validation_error",
        input.error.issues
          .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
          .join("; "),
      )
    return mailJson(await subscribeToMail(input.data), 202)
  },
)

app.post(
  "/v1/mail/confirm",
  {
    ...mailServerRoute,
    responses: {
      200: mailConfirmResponseSchema,
      401: errorSchema,
      404: errorSchema,
      410: errorSchema,
      503: errorSchema,
    },
    meta: { name: "confirmMailSubscription", tags: ["Mail"], internal: true },
  },
  async ({ req }) => {
    const denied = requireMailServer(req)
    if (denied) return denied
    const input = mailConfirmRequestSchema.safeParse(await readMailBody(req))
    return mailJson(await confirmMailSubscription(input.success ? input.data.token : null))
  },
)

app.get(
  "/v1/mail/delivery",
  {
    responses: { 200: mailDeliveryResponseSchema, 401: errorSchema, 503: errorSchema },
    meta: { name: "getMailDelivery", tags: ["Mail"], internal: true },
  },
  async ({ req }) => requireMailServer(req) ?? mailJson(await getMailDelivery()),
)

const mailCampaignParams = z.object({ id: mailCampaignIdSchema })
const mailReadErrors = { 400: errorSchema, 401: errorSchema, 404: errorSchema, 503: errorSchema }
const mailWriteErrors = { ...mailReadErrors, 403: errorSchema, 409: errorSchema, 429: errorSchema }

function mailMeta(name: string, summary: string) {
  return { name, summary, tags: ["Mail"], security: bearerSecurity }
}

async function withMailSender(
  req: Request,
  access: "read" | "write",
  run: (
    config: ReturnType<typeof requireMailSender>,
    viewer: SignalViewerRecord,
  ) => Promise<Response>,
) {
  const identity = await signalsViewer(req)
  if (identity.error === "unauthorized")
    return errorResponse(req, 401, "unauthorized", "Authentication required.")
  if (identity.error === "not_found") throw mailDenied(access)
  return run(requireMailSender(identity.viewer, access), identity.viewer)
}

app.get(
  "/v1/signals/mail",
  {
    responses: { 200: mailStatusResponseSchema, ...mailReadErrors },
    meta: mailMeta("getMailStatus", "Sending state, subscriber counts and recent campaigns"),
  },
  ({ req }) => withMailSender(req, "read", async (config) => mailJson(await getMailStatus(config))),
)

app.get(
  "/v1/signals/mail/campaigns",
  {
    responses: { 200: mailCampaignListResponseSchema, ...mailReadErrors },
    meta: mailMeta("listMailCampaigns", "Launches email campaigns, newest first"),
  },
  ({ req }) =>
    withMailSender(req, "read", async (config) => {
      const raw = new URL(req.url).searchParams.get("limit")
      const limit = raw === null ? MAIL_LIST_DEFAULT_LIMIT : /^\d+$/.test(raw) ? Number(raw) : 0
      if (limit < 1 || limit > MAIL_LIST_MAX_LIMIT)
        return errorResponse(
          req,
          400,
          "validation_error",
          `limit must be an integer from 1 to ${MAIL_LIST_MAX_LIMIT}.`,
        )
      return mailJson(await listMailCampaigns(config, limit))
    }),
)

app.post(
  "/v1/signals/mail/campaigns",
  {
    body: createMailCampaignRequestSchema.optional(),
    responses: {
      200: mailDraftResponseSchema,
      201: mailCampaignResponseSchema,
      ...mailWriteErrors,
    },
    meta: mailMeta("createMailCampaign", "Draft a campaign prefilled from upcoming launches"),
  },
  ({ req, body }) =>
    withMailSender(req, "write", async (config, viewer) => {
      const input = body ?? { locale: "es" as const }
      const draft = await draftMailCampaign(input)
      if (input.dryRun) return mailJson({ draft })
      return mailJson(await createMailCampaign(config, viewer.handle, draft), 201)
    }),
)

app.get(
  "/v1/signals/mail/campaigns/:id",
  {
    params: mailCampaignParams,
    responses: { 200: mailCampaignDetailResponseSchema, ...mailReadErrors },
    meta: mailMeta("getMailCampaign", "One campaign with its rendered preview"),
  },
  ({ req, params }) =>
    withMailSender(req, "read", async (config) =>
      mailJson(await getMailCampaign(config, params.id)),
    ),
)

app.patch(
  "/v1/signals/mail/campaigns/:id",
  {
    params: mailCampaignParams,
    body: updateMailCampaignRequestSchema,
    responses: { 200: mailCampaignResponseSchema, ...mailWriteErrors },
    meta: mailMeta("updateMailCampaign", "Edit a draft campaign"),
  },
  ({ req, params, body }) =>
    withMailSender(req, "write", async (config, viewer) =>
      mailJson(await updateMailCampaign(config, viewer.handle, params.id, body)),
    ),
)

app.post(
  "/v1/signals/mail/campaigns/:id/test",
  {
    params: mailCampaignParams,
    body: mailVersionRequestSchema,
    responses: { 200: mailTestResponseSchema, ...mailWriteErrors },
    meta: mailMeta("testMailCampaign", "Send a test of this version to your own email"),
  },
  ({ req, params, body }) =>
    withMailSender(req, "write", async (config, viewer) =>
      mailJson(await testMailCampaign(config, viewer, params.id, body.version)),
    ),
)

app.post(
  "/v1/signals/mail/campaigns/:id/send",
  {
    params: mailCampaignParams,
    body: mailVersionRequestSchema,
    responses: { 202: mailCampaignResponseSchema, ...mailWriteErrors },
    meta: mailMeta("sendMailCampaign", "Send a tested version to every confirmed subscriber"),
  },
  ({ req, params, body }) =>
    withMailSender(req, "write", async (config, viewer) =>
      mailJson(await sendMailCampaign(config, viewer.handle, params.id, body.version), 202),
    ),
)

for (const [action, name, summary] of [
  ["cancel", "cancelMailCampaign", "Cancel a draft or stop a campaign"],
  ["resume", "resumeMailCampaign", "Resume a paused campaign"],
] as const) {
  app.post(
    `/v1/signals/mail/campaigns/:id/${action}`,
    {
      params: mailCampaignParams,
      responses: { 200: mailCampaignResponseSchema, ...mailWriteErrors },
      meta: mailMeta(name, summary),
    },
    ({ req, params }) =>
      withMailSender(req, "write", async (config, viewer) =>
        mailJson(await controlMailCampaign(config, viewer.handle, params.id, action)),
      ),
  )
}

const treasuryEntryParams = z.object({ id: treasuryEntryIdSchema })
const treasuryRequestParams = z.object({ id: treasuryRequestIdSchema })
const treasuryReadErrors = {
  400: errorSchema,
  401: errorSchema,
  404: errorSchema,
  503: errorSchema,
}
const treasuryWriteErrors = {
  ...treasuryReadErrors,
  403: errorSchema,
  409: errorSchema,
}

function treasuryMeta(name: string, summary: string) {
  return { name, summary, tags: ["Treasury"], security: bearerSecurity }
}

async function withTreasuryViewer(
  req: Request,
  access: "read" | "write",
  run: (viewer: SignalViewerRecord) => Promise<Response>,
) {
  const identity = await signalsViewer(req)
  if (identity.error === "unauthorized")
    return errorResponse(req, 401, "unauthorized", "Authentication required.")
  if (identity.error === "not_found") throw treasuryDenied(access)
  return run(identity.viewer)
}

function treasuryJson(payload: unknown, status = 200) {
  return Response.json(payload, { status, headers: { "Cache-Control": "no-store" } })
}

app.get(
  "/v1/signals/treasury",
  {
    responses: { 200: treasuryOverviewResponseSchema, ...treasuryReadErrors },
    meta: treasuryMeta(
      "getTreasuryOverview",
      "Crafter Commons Treasury totals, contributor provenance, requests and recent ledger",
    ),
  },
  ({ req }) =>
    withTreasuryViewer(req, "read", async (viewer) =>
      treasuryJson(await getTreasuryOverview(viewer)),
    ),
)

app.get(
  "/v1/signals/treasury/entries",
  {
    responses: { 200: treasuryLedgerResponseSchema, ...treasuryReadErrors },
    meta: treasuryMeta("listTreasuryLedger", "Append-only Crafter Commons Treasury ledger"),
  },
  ({ req }) =>
    withTreasuryViewer(req, "read", async (viewer) => {
      const raw = new URL(req.url).searchParams.get("limit")
      const limit =
        raw === null ? TREASURY_LEDGER_DEFAULT_LIMIT : /^\d+$/.test(raw) ? Number(raw) : 0
      if (limit < 1 || limit > TREASURY_LEDGER_MAX_LIMIT)
        return errorResponse(
          req,
          400,
          "validation_error",
          `limit must be an integer from 1 to ${TREASURY_LEDGER_MAX_LIMIT}.`,
        )
      return treasuryJson(await listTreasuryLedger(viewer, limit))
    }),
)

app.post(
  "/v1/signals/treasury/entries",
  {
    body: createTreasuryEntryRequestSchema,
    responses: {
      200: treasuryEntryMutationResponseSchema,
      201: treasuryEntryMutationResponseSchema,
      ...treasuryWriteErrors,
    },
    meta: treasuryMeta("recordTreasuryEntry", "Record a Treasury inflow, outflow or adjustment"),
  },
  ({ req, body }) =>
    withTreasuryViewer(req, "write", async (viewer) => {
      const result = await recordTreasuryEntry(viewer, body, req.headers.get("Idempotency-Key"))
      return treasuryJson({ entry: result.entry }, result.replayed ? 200 : 201)
    }),
)

app.post(
  "/v1/signals/treasury/entries/:id/settle",
  {
    params: treasuryEntryParams,
    body: settleTreasuryEntryRequestSchema.optional(),
    responses: { 200: treasuryEntryMutationResponseSchema, ...treasuryWriteErrors },
    meta: treasuryMeta("settleTreasuryEntry", "Settle a pending Treasury inflow"),
  },
  ({ req, params, body }) =>
    withTreasuryViewer(req, "write", async (viewer) =>
      treasuryJson({ entry: await settleTreasuryEntry(viewer, params.id, body ?? {}) }),
    ),
)

app.post(
  "/v1/signals/treasury/requests",
  {
    body: createTreasuryRequestSchema,
    responses: { 201: treasuryRequestMutationResponseSchema, ...treasuryWriteErrors },
    meta: treasuryMeta("createTreasuryRequest", "Propose a resource allocation from the Treasury"),
  },
  ({ req, body }) =>
    withTreasuryViewer(req, "write", async (viewer) => {
      const viaHeader = req.headers.get("x-crafter-via")
      const via =
        viaHeader === "cli" || viaHeader === "tui" || viaHeader === "mcp" ? viaHeader : "web"
      return treasuryJson(await createTreasuryRequest(viewer, body, via), 201)
    }),
)

app.post(
  "/v1/signals/treasury/requests/:id/vote",
  {
    params: treasuryRequestParams,
    body: voteTreasuryRequestSchema,
    responses: { 200: treasuryRequestMutationResponseSchema, ...treasuryWriteErrors },
    meta: treasuryMeta("voteTreasuryRequest", "Cast a contribution-weighted vote on a request"),
  },
  ({ req, params, body }) =>
    withTreasuryViewer(req, "write", async (viewer) =>
      treasuryJson(await voteTreasuryRequest(viewer, params.id, body)),
    ),
)

app.post(
  "/v1/signals/treasury/requests/:id/disburse",
  {
    params: treasuryRequestParams,
    body: disburseTreasuryRequestSchema.optional(),
    responses: { 200: treasuryRequestMutationResponseSchema, ...treasuryWriteErrors },
    meta: treasuryMeta(
      "disburseTreasuryRequest",
      "Disburse an approved request and record its Treasury outflow",
    ),
  },
  ({ req, params, body }) =>
    withTreasuryViewer(req, "write", async (viewer) =>
      treasuryJson(await disburseTreasuryRequest(viewer, params.id, body ?? { source: "mercury" })),
    ),
)

app.post(
  "/v1/signals/treasury/requests/:id/cancel",
  {
    params: treasuryRequestParams,
    responses: { 200: treasuryRequestMutationResponseSchema, ...treasuryWriteErrors },
    meta: treasuryMeta("cancelTreasuryRequest", "Cancel an open or approved Treasury request"),
  },
  ({ req, params }) =>
    withTreasuryViewer(req, "write", async (viewer) =>
      treasuryJson(await cancelTreasuryRequest(viewer, params.id)),
    ),
)

app.post(
  "/v1/signals",
  {
    body: createSignalRequestSchema,
    responses: {
      201: createSignalResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createSignal",
      summary: "Ask a person or a group to do, confirm or object",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsOrBotViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const created = await createSignal(identity.viewer, input, idempotencyKey(req))
    return Response.json(createSignalResponseSchema.parse({ ...created, untrustedContent: true }), {
      status: 201,
    })
  },
)

app.get(
  "/v1/signals/:id",
  {
    params: signalParams,
    responses: {
      200: signalDetailResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignal",
      summary: "One signal with its events and participants",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsOrBotViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const detail = await getSignalDetail(identity.viewer, params.id)
    return detail
      ? Response.json(signalDetailResponseSchema.parse(detail))
      : errorResponse(req, 404, "not_found", "Signal not found.")
  },
)

app.post(
  "/v1/signals/:id/respond",
  {
    params: signalParams,
    body: respondSignalRequestSchema,
    responses: {
      200: respondSignalResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "respondToSignal",
      summary: "Acknowledge, pass, take, finish, object, cancel or reassign",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const result = await respondToSignal(identity.viewer, params.id, input)
    return Response.json(respondSignalResponseSchema.parse({ ...result, untrustedContent: true }))
  },
)

app.post(
  "/v1/signals/:id/seen",
  {
    params: signalParams,
    body: seenSignalRequestSchema.optional(),
    responses: {
      200: seenSignalResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "markSignalSeen",
      summary: "Mark a signal as seen so its events leave your delta",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const cursorSeq = await markSignalSeen(identity.viewer, params.id, body?.via ?? "web")
    return Response.json(seenSignalResponseSchema.parse({ ok: true, cursorSeq }))
  },
)

const signalAttachmentParams = z.object({
  id: signalIdSchema,
  attachmentId: signalAttachmentIdSchema,
})

app.post(
  "/v1/signals/:id/attachments",
  {
    params: signalParams,
    rawBody: true,
    bodyLimitBytes: SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
    meta: { internal: true },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    requireSignalsBlobToken()
    let form: FormData
    try {
      form = await req.formData()
    } catch (error) {
      if (error instanceof HyperError) {
        return errorResponse(req, error.status, error.code ?? "payload_too_large", error.message)
      }
      if (error instanceof TypeError) {
        return errorResponse(req, 400, "validation_error", "Send a multipart form with a file.")
      }
      throw error
    }
    const file = form.get("file")
    if (!(file instanceof File)) {
      return errorResponse(req, 400, "validation_error", "Attach a valid file.")
    }
    const rawContext = form.get("context")
    const parsedContext = signalAttachmentContextSchema.safeParse(
      typeof rawContext === "string" && rawContext.trim() ? rawContext.trim() : "attach",
    )
    if (!parsedContext.success) {
      return errorResponse(req, 400, "validation_error", "Invalid attachment context.")
    }
    const rawVia = form.get("via")
    const parsedVia = signalInputViaSchema.safeParse(
      typeof rawVia === "string" && rawVia.trim() ? rawVia.trim() : "web",
    )
    if (!parsedVia.success) {
      return errorResponse(req, 400, "validation_error", "Invalid attachment source.")
    }
    const rawSha = form.get("sha256")
    let expectedSha256: string | null = null
    if (typeof rawSha === "string" && rawSha.trim()) {
      const parsedSha = signalAttachmentSha256Schema.safeParse(rawSha)
      if (!parsedSha.success) {
        return errorResponse(req, 400, "validation_error", "Invalid SHA-256 hex digest.")
      }
      expectedSha256 = parsedSha.data
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const { attachment, replayed } = await uploadSignalAttachmentDirect(
      identity.viewer,
      params.id,
      {
        fileName: file.name || "file",
        bytes,
        context: parsedContext.data,
        via: parsedVia.data,
        expectedSha256,
        idempotencyKey: idempotencyKey(req),
      },
    )
    return Response.json(
      signalAttachmentResponseSchema.parse({ attachment, untrustedContent: true }),
      { status: replayed ? 200 : 201 },
    )
  },
)

app.post(
  "/v1/signals/:id/attachments/uploads",
  {
    params: signalParams,
    body: createSignalAttachmentUploadRequestSchema,
    responses: {
      200: createSignalAttachmentUploadResponseSchema,
      201: createSignalAttachmentUploadResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createSignalAttachmentUpload",
      summary: "Reserve a private Blob upload slot for a signal attachment",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const { status, body } = await createSignalAttachmentUploadIntent(
      identity.viewer,
      params.id,
      input,
      idempotencyKey(req),
    )
    return Response.json(createSignalAttachmentUploadResponseSchema.parse(body), {
      status,
      headers: { "Cache-Control": "no-store" },
    })
  },
)

app.post(
  "/v1/signals/:id/attachments/:attachmentId/complete",
  {
    params: signalAttachmentParams,
    responses: {
      200: signalAttachmentResponseSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      422: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "completeSignalAttachmentUpload",
      summary: "Verify and finalize a client-uploaded signal attachment",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const result = await completeSignalAttachmentUpload(
      identity.viewer,
      params.id,
      params.attachmentId,
    )
    return Response.json(signalAttachmentResponseSchema.parse(result))
  },
)

app.get(
  "/v1/signals/:id/attachments/:attachmentId/content",
  {
    params: signalAttachmentParams,
    meta: { internal: true },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const rawIntent = new URL(req.url).searchParams.get("intent")
    if (rawIntent !== null && rawIntent !== "preview" && rawIntent !== "download") {
      return errorResponse(req, 400, "validation_error", "intent must be preview or download.")
    }
    // Missing intent defaults to preview so accidental/prefetched GETs never burn retention.
    const intent = rawIntent === "download" ? "download" : "preview"
    const { stream, headers } = await getSignalAttachmentContent(
      identity.viewer,
      params.id,
      params.attachmentId,
      { intent },
    )
    return new Response(stream, { status: 200, headers })
  },
)

app.post(
  "/v1/signals/:id/attachments/:attachmentId/download-url",
  {
    params: signalAttachmentParams,
    responses: {
      200: signalAttachmentDownloadUrlResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createSignalAttachmentDownloadUrl",
      summary: "Issue a short-lived signed download URL for a private signal attachment",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const result = await createSignalAttachmentDownloadUrl(
      identity.viewer,
      params.id,
      params.attachmentId,
    )
    return Response.json(signalAttachmentDownloadUrlResponseSchema.parse(result), {
      headers: { "Cache-Control": "no-store" },
    })
  },
)

app.delete(
  "/v1/signals/:id/attachments/:attachmentId",
  {
    params: signalAttachmentParams,
    responses: {
      200: deleteSignalAttachmentResponseSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "deleteSignalAttachment",
      summary: "Remove an attachment from a signal",
      tags: ["Signals"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    const result = await deleteSignalAttachment(identity.viewer, params.id, params.attachmentId)
    return Response.json(deleteSignalAttachmentResponseSchema.parse(result))
  },
)

const signalLaunchParams = z.object({ slug: launchSlugSchema })

function parseBooleanFlag(searchParams: URLSearchParams, name: string): boolean | null {
  const values = searchParams.getAll(name)
  if (values.length === 0) return false
  if (values.length > 1) return null
  const raw = values[0] ?? ""
  if (raw === "" || raw === "0" || raw === "false") return false
  if (raw === "1" || raw === "true") return true
  return null
}

app.get(
  "/v1/launches/public",
  {
    responses: {
      200: publicLaunchesFeedResponseSchema,
      400: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "listPublicLaunches",
      summary: "Published Crafter Station launches for LaunchCard and public embeds",
      tags: ["Launches"],
    },
  },
  async ({ req }) => {
    const includeEnded = parseBooleanFlag(new URL(req.url).searchParams, "includeEnded")
    if (includeEnded === null) {
      return errorResponse(
        req,
        400,
        "validation_error",
        "includeEnded must be 1, true, 0 or false.",
      )
    }
    // Never inspect Authorization here so the public feed can never vary on caller identity.
    const feed = await listPublicLaunches({ includeEnded })
    return Response.json(publicLaunchesFeedResponseSchema.parse(feed), {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=30, s-maxage=0",
        "CDN-Cache-Control": "no-store",
      },
    })
  },
)

app.get(
  "/v1/signals/launches",
  {
    responses: {
      200: signalLaunchListResponseSchema,
      400: errorSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "listSignalLaunches",
      summary: "Upcoming or all Crafter Station launches visible to this member",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const scopeParam = new URL(req.url).searchParams.get("scope") ?? "upcoming"
    if (scopeParam !== "upcoming" && scopeParam !== "all") {
      return errorResponse(req, 400, "validation_error", "scope must be upcoming or all.")
    }
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchListResponseSchema.parse(await listSignalLaunches(identity.viewer, scopeParam)),
    )
  },
)

app.post(
  "/v1/signals/launches",
  {
    body: createSignalLaunchRequestSchema,
    responses: {
      201: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "createSignalLaunch",
      summary: "Create a new product launch draft",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(await createSignalLaunch(identity.viewer, input)),
      { status: 201 },
    )
  },
)

app.get(
  "/v1/signals/launches/sync/runs",
  {
    responses: {
      200: launchSyncRunsListResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "listLaunchSyncRuns",
      summary: "Recent launch sync runs from Luma and LaunchCard",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const rawLimit = new URL(req.url).searchParams.get("limit")
    const limit = rawLimit === null ? 10 : Number(rawLimit)
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return errorResponse(req, 400, "validation_error", "limit must be an integer from 1 to 50.")
    }
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      launchSyncRunsListResponseSchema.parse(await listLaunchSyncRuns(identity.viewer, limit)),
    )
  },
)

app.post(
  "/v1/signals/launches/sync",
  {
    responses: {
      200: launchSyncResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      429: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "syncSignalLaunches",
      summary: "Trigger a manual Luma launch sync and milestone check",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const params = new URL(req.url).searchParams
    const dryRun = parseBooleanFlag(params, "dryRun")
    if (dryRun === null) {
      return errorResponse(req, 400, "validation_error", "dryRun must be 1, true, 0 or false.")
    }
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    if (!isCoreSignalViewer(identity.viewer))
      return errorResponse(req, 403, "forbidden", "Only Core members can sync launches.")
    if (!dryRun && !(await consumeManualLaunchSyncLimit(identity.viewer))) {
      return errorResponse(
        req,
        429,
        "rate_limited",
        "Launch sync can run once per minute. Try again shortly.",
      )
    }
    const result = await syncSignalLaunches({
      trigger: "manual",
      actorId: identity.viewer.clerkUserId,
      dryRun,
    })
    return Response.json(launchSyncResponseSchema.parse(result))
  },
)

app.post(
  "/v1/signals/launches/cron/sync",
  {
    responses: {
      200: launchSyncResponseSchema,
      400: errorSchema,
      401: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "cronSyncSignalLaunches",
      summary: "Hourly sync of Luma launches and milestone signals",
      tags: ["Launches"],
      internal: true,
    },
  },
  async ({ req }) => {
    const authorized = cronAuthorized(req)
    if (authorized === null)
      return errorResponse(req, 503, "service_unavailable", "Cron sync is not configured.")
    if (!authorized)
      return errorResponse(req, 401, "unauthorized", "A valid CRON_SECRET is required.")
    const dryRun = parseBooleanFlag(new URL(req.url).searchParams, "dryRun")
    if (dryRun === null)
      return errorResponse(req, 400, "validation_error", "dryRun must be 1, true, 0 or false.")
    const result = await syncSignalLaunches({
      trigger: "cron",
      actorId: null,
      dryRun,
    })
    return Response.json(launchSyncResponseSchema.parse(result))
  },
)

app.get(
  "/v1/signals/launches/settings",
  {
    responses: {
      200: signalLaunchSettingsResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignalLaunchSettings",
      summary: "Global launch defaults shared between Signals and LaunchCard",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchSettingsResponseSchema.parse(await getSignalLaunchSettings(identity.viewer)),
    )
  },
)

app.patch(
  "/v1/signals/launches/settings",
  {
    body: updateSignalLaunchSettingsRequestSchema,
    responses: {
      200: signalLaunchSettingsMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "updateSignalLaunchSettings",
      summary: "Update global launch defaults and notify LaunchCard to refresh",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchSettingsMutationResponseSchema.parse(
        await updateSignalLaunchSettings(identity.viewer, input),
      ),
    )
  },
)

app.get(
  "/v1/signals/launches/:slug",
  {
    params: signalLaunchParams,
    responses: {
      200: signalLaunchDetailResponseSchema,
      401: errorSchema,
      404: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "getSignalLaunch",
      summary: "One launch with its history and related signals",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchDetailResponseSchema.parse(await getSignalLaunch(identity.viewer, params.slug)),
    )
  },
)

app.patch(
  "/v1/signals/launches/:slug",
  {
    params: signalLaunchParams,
    body: updateSignalLaunchRequestSchema,
    responses: {
      200: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      422: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "updateSignalLaunch",
      summary: "Update launch copy, media, schedule or owner",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(
        await updateSignalLaunch(identity.viewer, params.slug, input),
      ),
    )
  },
)

app.post(
  "/v1/signals/launches/:slug/publish",
  {
    params: signalLaunchParams,
    body: launchVersionActionRequestSchema,
    responses: {
      200: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      422: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "publishSignalLaunch",
      summary: "Publish a launch to the public LaunchCard feed",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(
        await publishSignalLaunch(identity.viewer, params.slug, input),
      ),
    )
  },
)

app.post(
  "/v1/signals/launches/:slug/pause",
  {
    params: signalLaunchParams,
    body: launchVersionActionRequestSchema,
    responses: {
      200: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "pauseSignalLaunch",
      summary: "Pause a published launch and remove it from the public feed",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(
        await pauseSignalLaunch(identity.viewer, params.slug, input),
      ),
    )
  },
)

app.post(
  "/v1/signals/launches/:slug/drop",
  {
    params: signalLaunchParams,
    body: dropSignalLaunchRequestSchema,
    responses: {
      200: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "dropSignalLaunch",
      summary: "Drop a launch with a recorded reason",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(
        await dropSignalLaunch(identity.viewer, params.slug, input),
      ),
    )
  },
)

app.post(
  "/v1/signals/launches/:slug/restore",
  {
    params: signalLaunchParams,
    body: launchVersionActionRequestSchema,
    responses: {
      200: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "restoreSignalLaunch",
      summary: "Restore a dropped launch back to draft",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(
        await restoreSignalLaunch(identity.viewer, params.slug, input),
      ),
    )
  },
)

app.post(
  "/v1/signals/launches/:slug/ship",
  {
    params: signalLaunchParams,
    body: linkSignalLaunchShipRequestSchema,
    responses: {
      200: signalLaunchMutationResponseSchema,
      400: errorSchema,
      401: errorSchema,
      403: errorSchema,
      404: errorSchema,
      409: errorSchema,
      503: errorSchema,
    },
    meta: {
      name: "linkSignalLaunchShip",
      summary: "Link or unlink a published Ship for a launch",
      tags: ["Launches"],
      security: bearerSecurity,
    },
  },
  async ({ req, params, body: input }) => {
    const identity = await signalsViewer(req)
    if (identity.error === "unauthorized")
      return errorResponse(req, 401, "unauthorized", "Authentication required.")
    if (identity.error === "not_found")
      return errorResponse(req, 404, "not_found", signalsMembershipRequired)
    return Response.json(
      signalLaunchMutationResponseSchema.parse(
        await linkSignalLaunchShip(identity.viewer, params.slug, input),
      ),
    )
  },
)

app.get(
  resourceMetadataPath,
  {
    responses: {
      200: z.object({
        resource: z.string(),
        resource_name: z.string(),
        authorization_servers: z.array(z.string()),
        bearer_methods_supported: z.array(z.string()),
        scopes_supported: z.array(z.string()),
        resource_documentation: z.string(),
      }),
    },
    meta: {
      name: "getProtectedResourceMetadata",
      summary: "OAuth 2.0 protected resource metadata (RFC 9728)",
      tags: ["Meta"],
    },
  },
  ({ req }) => {
    const resource = resourceIdentifier(req)
    return new Response(
      JSON.stringify({
        resource,
        resource_name: "Crafter API",
        authorization_servers: [oauthIssuer],
        bearer_methods_supported: ["header"],
        scopes_supported: ["openid", "profile", "offline_access"],
        resource_documentation: "https://crafter.run/agents.md",
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=3600",
        },
      },
    )
  },
)

const openapi = openapiHandlers(app.build(), {
  title: "Crafter API",
  version: "1.0.0",
  description: "The public API for community Ships and Crafter profiles.",
  openapiVersion: "3.1.0",
  securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } },
  tags: [
    { name: "Ships", description: "Published Ships, votes, and updates." },
    { name: "Ship drafts", description: "Draft creation and publishing." },
    { name: "Members", description: "Crafter profiles and the current member." },
    { name: "Signals", description: "Private coordination signals for the Core and Crew." },
    { name: "Launches", description: "Product launches for Signals and LaunchCard." },
    { name: "Mail", description: "Weekly launches email for authorized senders." },
    { name: "Meta", description: "Health and discovery." },
  ],
})

app.get("/openapi.json", { meta: { internal: true } }, ({ req }) => openapi.spec(req))

export { app }
export default app
