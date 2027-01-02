import { randomUUID } from "node:crypto"

import { createClerkClient } from "@clerk/backend"
import {
  SIGNAL_SCOPES,
  type CreateSignalRequest,
  type RespondSignalRequest,
  type SignalDetailResponse,
  type SignalEmailMode,
  type SignalEvent,
  type SignalEventKind,
  type SignalInboxResponse,
  type SignalMember,
  type SignalParticipantEntry,
  type SignalPushConfigResponse,
  type SignalPushTestResponse,
  type SignalScope,
  type SignalStatus,
  type SignalSummary,
  type SignalViewer,
  type SignalVia,
  type SubscribeSignalPushRequest,
  type TeamRole,
  type UpdateSignalMeRequest,
} from "@crafter/contracts"
import { createDatabase, type Database } from "@crafter/db"
import {
  launchSignals,
  signalAttachments,
  signalEvents,
  signalPushSubscriptions,
  signals,
  teamMemberships,
} from "@crafter/db/schema"
import { and, asc, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm"

import { projectSignalAttachment } from "./signals-attachments-policy"

import {
  buildPushPayload,
  getVapidConfig,
  isValidTimezone,
  loadNotifyMembers,
  normalizeAllowedPushEndpoint,
  notifyOnSignalCreated,
  notifyOnSignalResponded,
  sendWebPushToUser,
} from "./signals-notify"
import { RepositoryUnavailableError } from "./ships"
import { SIGNALS_BOT_CHANNEL, SIGNALS_BOT_DAILY_LIMIT, SIGNALS_BOT_WINDOW_MS } from "./signals-bot"
import {
  MAX_UPDATE_SIGNALS,
  MIN_OBJECT_DUE_MS,
  SIGNALS_BOT_HANDLE,
  SIGNALS_BOT_ID,
  SIGNALS_BOT_NAME,
  buildWaUrl,
  canSeeSignal,
  canTargetMember,
  hasScope,
  isCoreMeetingSourceUrl,
  isSignalsBot,
  participantStatus,
  projectInbox,
  projectSignalSummary,
  signalWebUrl,
  validateSignalTransition,
  waPhone,
  webBaseUrl,
  type PolicyEvent,
  type PolicyMember,
  type PolicySignal,
  type PolicyViewer,
  type SignalTransitionPatch,
} from "./signals-policy"

/** Bounded inbox query; the SQL filter already narrows to the viewer's own signals. */
/** Public GitHub logins of the active Core, mirrored from `apps/web/lib/team.ts`. */
export type CoreProfile = {
  handle: string
  displayName: string
  github: string
  timezone?: string
}

export const CORE_ROSTER: readonly CoreProfile[] = [
  {
    handle: "railly",
    displayName: "Railly Hugo",
    github: "railly",
    timezone: "America/Argentina/Buenos_Aires",
  },
  {
    handle: "cristianolivera1",
    displayName: "Cristian Olivera Chávez",
    github: "cristianolivera1",
  },
  {
    handle: "cris",
    displayName: "Cristian Correa",
    github: "camilocbarrera",
    timezone: "America/Bogota",
  },
  { handle: "nicolas", displayName: "Nicolas Vargas", github: "mruprizing" },
  { handle: "nacho", displayName: "Ignacio Velásquez", github: "theveller" },
  { handle: "ignacio", displayName: "Ignacio Rueda", github: "jibaru" },
  { handle: "liz", displayName: "Liz Riveros", github: "lizethriveros" },
  { handle: "tarmeno", displayName: "Carlos Tarmeno", github: "carlosdtn" },
  {
    handle: "edward",
    displayName: "Edward Ramos",
    github: "edwardr0507",
    timezone: "America/Lima",
  },
  {
    handle: "henryjing",
    displayName: "Henry Jing",
    github: "henryjing96",
    timezone: "Asia/Shanghai",
  },
]

export const CORE_SCOPES: readonly SignalScope[] = ["core", "crew:hack0", "crew:research"]

/** Crew areas. A crew membership is never allowed to hold `core`. */
export const CREW_SCOPES: readonly SignalScope[] = ["crew:hack0", "crew:research"]

/** Group targets map onto the scope they broadcast in. */
export const SIGNAL_GROUPS: Readonly<Record<string, SignalScope>> = {
  core: "core",
  hack0: "crew:hack0",
  research: "crew:research",
}

export class SignalRequestError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409 | 413 | 422 | 429 | 503,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = "SignalRequestError"
  }
}

type MembershipRow = typeof teamMemberships.$inferSelect
type SignalRow = typeof signals.$inferSelect
type EventRow = typeof signalEvents.$inferSelect

export type SignalViewerRecord = {
  clerkUserId: string
  handle: string
  displayName: string
  role: TeamRole
  scopes: string[]
  timezone: string
  phoneE164: string | null
  email: string | null
  emailMode: SignalEmailMode
  quietHoursEnabled: boolean
  quietStartHour: number
  quietEndHour: number
  hidePushPreview: boolean
  pushSubscriptionCount: number
  active: boolean
  lastCursorSeq: number
}

export function getDb(): Database {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new RepositoryUnavailableError("DATABASE_URL is not configured")
  return createDatabase(databaseUrl)
}

export function pgCode(error: unknown): string | null {
  const seen = new Set<unknown>()
  let current: unknown = error
  while (typeof current === "object" && current !== null) {
    if (seen.has(current)) return null
    seen.add(current)
    if ("code" in current && typeof current.code === "string") return current.code
    current = "cause" in current ? current.cause : undefined
  }
  return null
}

function isSignalScope(value: string): value is SignalScope {
  return (SIGNAL_SCOPES as readonly string[]).includes(value)
}

export function isCrewScope(value: string): value is SignalScope {
  return (CREW_SCOPES as readonly string[]).includes(value)
}

/**
 * Scopes a membership is allowed to act with. Crew rows are narrowed to crew areas, so a row that
 * was provisioned with `core` cannot widen a crew account into Core.
 */
export function scopesForRow(row: { role: string; scopes: readonly string[] }): SignalScope[] {
  if (row.role === "crew") return row.scopes.filter(isCrewScope)
  return row.scopes.filter(isSignalScope)
}

function sharesScope(a: readonly string[], b: readonly string[]): boolean {
  return a.some((scope) => hasScope(b, scope)) || b.some((scope) => hasScope(a, scope))
}

function toEmailMode(value: string): SignalEmailMode {
  return value === "immediate" || value === "off" ? value : "digest"
}

function toHour(value: number, fallback: number): number {
  return Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback
}

function toViewerRecord(row: MembershipRow): SignalViewerRecord {
  return {
    clerkUserId: row.clerkUserId,
    handle: row.handle,
    displayName: row.displayName,
    role: row.role === "crew" ? "crew" : "core",
    scopes: scopesForRow(row),
    timezone: row.timezone,
    phoneE164: row.phoneE164,
    email: row.email ?? null,
    emailMode: toEmailMode(row.emailMode),
    quietHoursEnabled: row.quietHoursEnabled,
    quietStartHour: toHour(row.quietStartHour, 22),
    quietEndHour: toHour(row.quietEndHour, 8),
    hidePushPreview: row.hidePushPreview,
    pushSubscriptionCount: 0,
    active: row.active,
    lastCursorSeq: Number(row.lastCursorSeq),
  }
}

export function toSignalViewer(viewer: SignalViewerRecord): SignalViewer {
  return {
    handle: viewer.handle,
    displayName: viewer.displayName,
    role: viewer.role,
    scopes: viewer.scopes.filter(isSignalScope),
    timezone: viewer.timezone,
    hasPhone: viewer.phoneE164 !== null,
    active: viewer.active,
    phoneE164: viewer.phoneE164,
    email: viewer.email,
    emailMode: viewer.emailMode,
    quietHoursEnabled: viewer.quietHoursEnabled,
    quietStartHour: viewer.quietStartHour,
    quietEndHour: viewer.quietEndHour,
    hidePushPreview: viewer.hidePushPreview,
    pushSubscriptionCount: viewer.pushSubscriptionCount,
    lastCursorSeq: viewer.lastCursorSeq,
  }
}

export function policyViewer(viewer: SignalViewerRecord): PolicyViewer {
  return {
    clerkUserId: viewer.clerkUserId,
    active: viewer.active,
    scopes: viewer.scopes,
    lastCursorSeq: viewer.lastCursorSeq,
  }
}

export type ClerkUserLike = {
  id: string
  username?: string | null
  fullName?: string | null
  firstName?: string | null
  primaryEmailAddressId?: string | null
  emailAddresses?: ReadonlyArray<{
    id?: string | null
    emailAddress?: string | null
    verification?: { status?: string | null } | null
  }> | null
  publicMetadata?: Record<string, unknown> | null
  externalAccounts?: ReadonlyArray<{ provider?: string | null; username?: string | null }> | null
}

/** Only a Clerk-verified address may receive Signals mail. */
export function verifiedPrimaryEmail(user: ClerkUserLike): string | null {
  const verified = (user.emailAddresses ?? []).filter(
    (address) =>
      address.verification?.status === "verified" &&
      typeof address.emailAddress === "string" &&
      address.emailAddress.includes("@"),
  )
  const primary =
    verified.find((address) => address.id === user.primaryEmailAddressId) ?? verified[0]
  const email = primary?.emailAddress?.trim()
  return email && email.length > 0 ? email : null
}

export type SignalClerkProfile = {
  handle: string
  displayName: string
  role: TeamRole
  scopes: string[]
  timezone: string | null
}

function toHandle(value: string | null | undefined, fallback: string): string {
  const cleaned = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/^-+/, "")
    .slice(0, 39)
  if (cleaned.length >= 2) return cleaned
  const safe = fallback
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/^-+/, "")
    .slice(0, 39)
  return safe.length >= 2 ? safe : "member"
}

function githubLogin(user: ClerkUserLike): string | null {
  for (const account of user.externalAccounts ?? []) {
    if (!account.provider?.endsWith("github") || !account.username) continue
    return account.username.toLowerCase()
  }
  return null
}

/**
 * A Clerk account becomes a Signals member when it matches the active Core roster or carries a
 * `core`, `admin` or `crew` role. Crew needs at least one valid scope; anything else is a stranger.
 */
export function profileFromClerkUser(user: ClerkUserLike): SignalClerkProfile | null {
  const metadata = user.publicMetadata ?? {}
  const role = typeof metadata.role === "string" ? metadata.role : null
  const pinned = typeof metadata.member === "string" ? metadata.member.toLowerCase() : null
  const login = githubLogin(user)
  const rosterMember =
    (login === null ? undefined : CORE_ROSTER.find((member) => member.github === login)) ??
    (pinned === null ? undefined : CORE_ROSTER.find((member) => member.handle === pinned)) ??
    undefined
  const claimed =
    rosterMember?.handle ??
    toHandle(user.username ?? login, toHandle(`member-${user.id}`, "member"))
  const handle = claimed === SIGNALS_BOT_HANDLE ? toHandle(`member-${user.id}`, "member") : claimed
  const displayName =
    rosterMember?.displayName ??
    user.fullName?.trim() ??
    user.firstName?.trim() ??
    user.username?.trim() ??
    handle

  if (rosterMember || role === "admin" || role === "core")
    return {
      handle,
      displayName,
      role: "core",
      scopes: [...CORE_SCOPES],
      timezone: rosterMember?.timezone ?? null,
    }
  if (role === "crew") {
    const declared = Array.isArray(metadata.scopes)
      ? metadata.scopes.filter((scope): scope is string => typeof scope === "string")
      : []
    const scopes = declared.filter(isCrewScope)
    if (scopes.length === 0) return null
    return { handle, displayName, role: "crew", scopes: [...new Set(scopes)], timezone: null }
  }
  return null
}

export type SignalViewerDeps = {
  loadMembership: (clerkUserId: string) => Promise<MembershipRow | null>
  loadProfile: (clerkUserId: string) => Promise<SignalClerkProfile | null>
  /** The Clerk-verified primary address, or null when Clerk is unavailable or has none. */
  loadEmail?: (clerkUserId: string) => Promise<string | null>
  saveMembership: (values: typeof teamMemberships.$inferInsert) => Promise<MembershipRow | null>
  saveEmail?: (clerkUserId: string, email: string) => Promise<MembershipRow | null>
}

type EmailLoader = NonNullable<SignalViewerDeps["loadEmail"]>

function clerkUserEmail(): EmailLoader {
  return async (clerkUserId) => {
    const secretKey = process.env.CLERK_SECRET_KEY
    if (!secretKey) return null
    try {
      const user = await createClerkClient({ secretKey }).users.getUser(clerkUserId)
      return verifiedPrimaryEmail(user as unknown as ClerkUserLike)
    } catch {
      return null
    }
  }
}

function defaultViewerDeps(): SignalViewerDeps {
  return {
    async loadMembership(clerkUserId) {
      const db = getDb()
      const [row] = await db
        .select()
        .from(teamMemberships)
        .where(eq(teamMemberships.clerkUserId, clerkUserId))
        .limit(1)
      return row ?? null
    },
    async loadProfile(clerkUserId) {
      const secretKey = process.env.CLERK_SECRET_KEY
      if (!secretKey) return null
      try {
        const user = await createClerkClient({ secretKey }).users.getUser(clerkUserId)
        return profileFromClerkUser(user as unknown as ClerkUserLike)
      } catch {
        return null
      }
    },
    loadEmail: clerkUserEmail(),
    async saveMembership(values) {
      const db = getDb()
      const insert = (handle: string) =>
        db
          .insert(teamMemberships)
          .values({ ...values, handle })
          .onConflictDoNothing()
          .returning()
      const findByClerkId = async () => {
        const [row] = await db
          .select()
          .from(teamMemberships)
          .where(eq(teamMemberships.clerkUserId, values.clerkUserId))
          .limit(1)
        return row ?? null
      }
      const first = await insert(values.handle)
      if (first[0]) return first[0]
      const concurrent = await findByClerkId()
      if (concurrent) return concurrent
      // The handle belongs to someone else: retry once with a disambiguated one.
      const suffix = String(values.clerkUserId).slice(-4).toLowerCase()
      const disambiguated = toHandle(`${values.handle}-${suffix}`, "member")
      if (disambiguated === values.handle) return null
      const second = await insert(disambiguated)
      return second[0] ?? (await findByClerkId())
    },
    async saveEmail(clerkUserId, email) {
      const db = getDb()
      const [row] = await db
        .update(teamMemberships)
        .set({ email, updatedAt: new Date().toISOString() })
        .where(and(eq(teamMemberships.clerkUserId, clerkUserId), sql`"email" is null`))
        .returning()
      return row ?? null
    },
  }
}

/**
 * Zero-friction membership: an existing row wins (and a revoked row blocks immediately), otherwise a
 * matching Clerk account is enrolled on first use. Everyone else is not a member.
 */
export async function resolveSignalViewer(
  clerkUserId: string,
  deps: SignalViewerDeps = defaultViewerDeps(),
): Promise<SignalViewerRecord | null> {
  const existing = await deps.loadMembership(clerkUserId)
  if (existing) {
    if (!existing.active) return null
    return toViewerRecord(await backfillViewerEmail(clerkUserId, existing, deps))
  }
  const profile = await deps.loadProfile(clerkUserId)
  if (!profile) return null
  const email = await loadEmailSafely(clerkUserId, deps)
  const saved = await deps.saveMembership({
    clerkUserId,
    handle: profile.handle,
    displayName: profile.displayName,
    role: profile.role,
    scopes: profile.scopes,
    timezone: profile.timezone ?? undefined,
    email: email ?? undefined,
    active: true,
  })
  return saved?.active ? toViewerRecord(saved) : null
}

async function loadEmailSafely(
  clerkUserId: string,
  deps: SignalViewerDeps,
): Promise<string | null> {
  if (!deps.loadEmail) return null
  try {
    return await deps.loadEmail(clerkUserId)
  } catch {
    return null
  }
}

/** A member still without a verified address is not asked again for a while. */
const emailBackfillAttempts = new Map<string, number>()
const EMAIL_BACKFILL_RETRY_MS = 6 * 60 * 60 * 1000

/** Members provisioned before the email column existed pick it up on their next request. */
async function backfillViewerEmail(
  clerkUserId: string,
  existing: MembershipRow,
  deps: SignalViewerDeps,
): Promise<MembershipRow> {
  if (existing.email !== null) return existing
  const last = emailBackfillAttempts.get(clerkUserId) ?? 0
  if (Date.now() - last < EMAIL_BACKFILL_RETRY_MS) return existing
  emailBackfillAttempts.set(clerkUserId, Date.now())
  const email = await loadEmailSafely(clerkUserId, deps)
  if (!email) return existing
  try {
    const updated = await deps.saveEmail?.(clerkUserId, email)
    return updated ?? { ...existing, email }
  } catch {
    return { ...existing, email }
  }
}

export function toPolicySignal(row: SignalRow): PolicySignal {
  return {
    id: row.id,
    authorId: row.authorId,
    scope: row.scope as SignalScope,
    audienceIds: row.audienceIds,
    toKind: row.toKind as PolicySignal["toKind"],
    toTarget: row.toTarget,
    ask: row.ask as PolicySignal["ask"],
    title: row.title,
    body: row.body,
    sourceUrl: row.sourceUrl,
    dueAt: row.dueAt,
    ownerId: row.ownerId,
    leaseUntil: row.leaseUntil,
    status: row.status as PolicySignal["status"],
    resolutionNote: row.resolutionNote,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toPolicyEvent(row: EventRow): PolicyEvent {
  return {
    id: row.id,
    seq: Number(row.seq),
    signalId: row.signalId,
    actorId: row.actorId,
    kind: row.kind as PolicyEvent["kind"],
    via: row.via as PolicyEvent["via"],
    note: row.note,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt,
  }
}

export type LoadedSignal = { signal: PolicySignal; events: PolicyEvent[] }

async function loadSignalEvents(db: Database, signalIds: readonly string[]) {
  const bySignal = new Map<string, PolicyEvent[]>()
  if (signalIds.length === 0) return bySignal
  const rows = await db
    .select()
    .from(signalEvents)
    .where(inArray(signalEvents.signalId, [...signalIds]))
    .orderBy(signalEvents.seq)
  for (const row of rows) {
    const event = toPolicyEvent(row)
    const list = bySignal.get(event.signalId)
    if (list) list.push(event)
    else bySignal.set(event.signalId, [event])
  }
  return bySignal
}

export type MemberInfo = PolicyMember & { scopes: string[] }

const SYSTEM_MEMBERS: Readonly<Record<string, MemberInfo>> = {
  "system:launches": {
    handle: "lanzamientos",
    displayName: "Lanzamientos",
    phoneE164: null,
    active: false,
    scopes: ["core"],
  },
  [SIGNALS_BOT_ID]: {
    handle: SIGNALS_BOT_HANDLE,
    displayName: SIGNALS_BOT_NAME,
    phoneE164: null,
    active: false,
    scopes: ["core"],
  },
}

export const signalsBotViewer: SignalViewerRecord = {
  clerkUserId: SIGNALS_BOT_ID,
  handle: SIGNALS_BOT_HANDLE,
  displayName: SIGNALS_BOT_NAME,
  role: "core",
  scopes: ["core"],
  phoneE164: null,
  timezone: "America/Lima",
  email: null,
  emailMode: "off",
  quietHoursEnabled: true,
  quietStartHour: 22,
  quietEndHour: 8,
  hidePushPreview: false,
  pushSubscriptionCount: 0,
  active: true,
  lastCursorSeq: 0,
}

export function refuseSignalsBot(viewer: Pick<SignalViewerRecord, "clerkUserId">) {
  if (isSignalsBot(viewer.clerkUserId))
    throw new SignalRequestError(403, "forbidden", "This action is not available to the bot.")
}

async function loadAttachmentCounts(
  db: Database,
  signalIds: readonly string[],
  now: Date = new Date(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  if (signalIds.length === 0) return counts
  const nowIso = now.toISOString()
  const rows = await db
    .select({
      signalId: signalAttachments.signalId,
      total: sql<number>`count(*)::int`,
    })
    .from(signalAttachments)
    .where(
      and(
        inArray(signalAttachments.signalId, [...signalIds]),
        eq(signalAttachments.status, "ready"),
        or(isNull(signalAttachments.purgeAfter), gt(signalAttachments.purgeAfter, nowIso)),
      ),
    )
    .groupBy(signalAttachments.signalId)
  for (const row of rows) counts.set(row.signalId, row.total)
  return counts
}

async function loadReadyAttachmentRows(db: Database, signalId: string, now: Date = new Date()) {
  const nowIso = now.toISOString()
  return db
    .select()
    .from(signalAttachments)
    .where(
      and(
        eq(signalAttachments.signalId, signalId),
        eq(signalAttachments.status, "ready"),
        or(isNull(signalAttachments.purgeAfter), gt(signalAttachments.purgeAfter, nowIso)),
      ),
    )
    .orderBy(asc(signalAttachments.createdAt))
}

export async function loadMembers(
  db: Database,
  ids: readonly string[],
): Promise<Map<string, MemberInfo>> {
  const unique = [...new Set(ids)].filter(Boolean)
  if (unique.length === 0) return new Map()
  const dbIds = unique.filter((id) => !(id in SYSTEM_MEMBERS))
  const rows =
    dbIds.length === 0
      ? []
      : await db.select().from(teamMemberships).where(inArray(teamMemberships.clerkUserId, dbIds))
  const map = new Map<string, MemberInfo>(
    rows.map((row) => [
      row.clerkUserId,
      {
        handle: row.handle,
        displayName: row.displayName,
        phoneE164: row.phoneE164,
        active: row.active,
        scopes: scopesForRow(row),
      },
    ]),
  )
  for (const id of unique) {
    const sys = SYSTEM_MEMBERS[id]
    if (sys) map.set(id, sys)
  }
  return map
}

function memberRecord(map: ReadonlyMap<string, MemberInfo>): Record<string, PolicyMember> {
  return Object.fromEntries([...map].map(([id, member]) => [id, member]))
}

function signalMemberIds(
  loaded: readonly { signal: PolicySignal; events: readonly PolicyEvent[] }[],
) {
  const ids = new Set<string>()
  for (const { signal, events } of loaded) {
    ids.add(signal.authorId)
    if (signal.ownerId !== null) ids.add(signal.ownerId)
    for (const id of signal.audienceIds) ids.add(id)
    for (const event of events) ids.add(event.actorId)
  }
  return [...ids]
}

export async function listSignalMembers(viewer: SignalViewerRecord): Promise<SignalMember[]> {
  const db = getDb()
  const rows = await db
    .select()
    .from(teamMemberships)
    .where(eq(teamMemberships.active, true))
    .orderBy(teamMemberships.handle)
  return rows
    .filter((row) =>
      isSignalsBot(viewer.clerkUserId)
        ? canTargetMember("core", targetable(row))
        : sharesScope(viewer.scopes, scopesForRow(row)),
    )
    .map((row) => ({
      handle: row.handle,
      displayName: row.displayName,
      role: row.role === "crew" ? ("crew" as const) : ("core" as const),
      scopes: scopesForRow(row),
      timezone: row.timezone,
      hasPhone: row.phoneE164 !== null,
      active: row.active,
    }))
}

export function allowedSignalScopes(viewer: Pick<SignalViewerRecord, "scopes">): SignalScope[] {
  return SIGNAL_SCOPES.filter((scope) => hasScope(viewer.scopes, scope))
}

export const MAX_OPEN_INBOX_SIGNALS = 200
export const MAX_CLOSED_INBOX_SIGNALS = 100
/** Notifications are awaited only this long, so a slow push service cannot stall the API. */
export const NOTIFICATION_BUDGET_MS = 2500

/**
 * Vercel freezes a serverless function as soon as the response returns, so an unawaited
 * notification is often lost. Wait for it inside a small budget, and never let it fail the request.
 */
async function notifySafely(task: () => Promise<unknown>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      task().catch(() => {}),
      new Promise<void>((resolve) => {
        const handle = setTimeout(resolve, NOTIFICATION_BUDGET_MS) as unknown as {
          unref?: () => void
        }
        handle.unref?.()
        timer = handle as unknown as ReturnType<typeof setTimeout>
      }),
    ])
  } catch {
    // Notifications are best effort; the signal itself is already stored.
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
const openSignalStatuses: readonly SignalStatus[] = ["open", "accepted"]
const closedSignalStatuses: readonly SignalStatus[] = ["done", "declined", "cancelled"]

/** Authorization runs in SQL, before the limit, so the page never carries signals the viewer cannot see. */
export function viewerSignalsQuery(
  db: Database,
  viewer: Pick<SignalViewerRecord, "clerkUserId" | "scopes">,
  statuses: readonly SignalStatus[],
  limit: number,
  askFilter?: "action" | "update",
) {
  const conditions = isSignalsBot(viewer.clerkUserId)
    ? [
        eq(signals.scope, "core"),
        inArray(signals.status, [...statuses]),
        sql`(${signals.authorId} = ${viewer.clerkUserId} or (${signals.toKind} = 'group' and ${signals.toTarget} = 'core'))`,
      ]
    : [
        inArray(signals.scope, allowedSignalScopes(viewer)),
        inArray(signals.status, [...statuses]),
        sql`(${signals.authorId} = ${viewer.clerkUserId} or ${signals.ownerId} = ${viewer.clerkUserId} or ${signals.audienceIds} @> ${JSON.stringify([viewer.clerkUserId])}::jsonb)`,
      ]
  if (askFilter === "update") conditions.push(eq(signals.ask, "update"))
  else if (askFilter === "action") conditions.push(ne(signals.ask, "update"))
  return db
    .select()
    .from(signals)
    .where(and(...conditions))
    .orderBy(desc(signals.createdAt))
    .limit(limit)
}

export type RespondStatementInput = {
  id: string
  expectedVersion: number
  status: SignalStatus
  patch: SignalTransitionPatch
  actorId: string
  kind: SignalEventKind
  via: SignalVia
  note: string | null
  metadata: Record<string, unknown> | null
  updatedAt: string
}

/**
 * The version-guarded update and its event travel as one statement: the INSERT reads from the
 * UPDATE, so a conflict writes nothing and a committed change can never lose its event.
 */
export function respondStatement(input: RespondStatementInput) {
  const assignments = [sql`"status" = ${input.status}`]
  if ("ownerId" in input.patch) assignments.push(sql`"owner_id" = ${input.patch.ownerId}`)
  if ("leaseUntil" in input.patch) assignments.push(sql`"lease_until" = ${input.patch.leaseUntil}`)
  if ("resolutionNote" in input.patch)
    assignments.push(sql`"resolution_note" = ${input.patch.resolutionNote}`)
  if ("audienceIds" in input.patch)
    assignments.push(sql`"audience_ids" = ${JSON.stringify(input.patch.audienceIds)}::jsonb`)
  if ("toKind" in input.patch) assignments.push(sql`"to_kind" = ${input.patch.toKind}`)
  if ("toTarget" in input.patch) assignments.push(sql`"to_target" = ${input.patch.toTarget}`)
  assignments.push(sql`"version" = "version" + 1`, sql`"updated_at" = ${input.updatedAt}`)
  const metadata =
    input.metadata === null ? sql`null` : sql`${JSON.stringify(input.metadata)}::jsonb`
  return sql`
    with "updated" as (
      update "signals"
      set ${sql.join(assignments, sql`, `)}
      where "id" = ${input.id} and "version" = ${input.expectedVersion}
      returning "id"
    ), "logged" as (
      insert into "signal_events" ("signal_id", "actor_id", "kind", "via", "note", "metadata")
      select "updated"."id", ${input.actorId}, ${input.kind}, ${input.via}, ${input.note}, ${metadata}
      from "updated"
      returning "id"
    )
    select "id" from "logged"
  `
}

async function recheckSignalsBotVisibility(
  db: Database,
  viewer: PolicyViewer,
  visible: readonly PolicySignal[],
): Promise<PolicySignal[]> {
  if (visible.length === 0) return []
  const rows = await db
    .select()
    .from(signals)
    .where(
      inArray(
        signals.id,
        visible.map((signal) => signal.id),
      ),
    )
  const allowed = new Set(
    rows
      .map(toPolicySignal)
      .filter((signal) => canSeeSignal(viewer, signal))
      .map((signal) => signal.id),
  )
  return visible.filter((signal) => allowed.has(signal.id))
}

export async function buildInbox(viewer: SignalViewerRecord): Promise<SignalInboxResponse> {
  const db = getDb()
  const allowedScopes = allowedSignalScopes(viewer)
  const policy = policyViewer(viewer)
  const pushSubscriptionCount = await countPushSubscriptions(db, viewer.clerkUserId)
  const viewerView = toSignalViewer({ ...viewer, pushSubscriptionCount })
  if (allowedScopes.length === 0)
    return {
      viewer: viewerView,
      teToca: [],
      updates: [],
      abiertos: [],
      esperando: [],
      cerradas: [],
      deltaSinceCursor: [],
      cursorSeq: viewer.lastCursorSeq,
      untrustedContent: true,
    }

  const rows = (
    await Promise.all([
      viewerSignalsQuery(db, viewer, openSignalStatuses, MAX_OPEN_INBOX_SIGNALS, "action"),
      viewerSignalsQuery(db, viewer, ["open"], MAX_UPDATE_SIGNALS, "update"),
      viewerSignalsQuery(db, viewer, closedSignalStatuses, MAX_CLOSED_INBOX_SIGNALS),
    ])
  ).flat()

  const visible = rows.map(toPolicySignal).filter((signal) => canSeeSignal(policy, signal))
  const events = await loadSignalEvents(
    db,
    visible.map((signal) => signal.id),
  )
  const forBot = isSignalsBot(viewer.clerkUserId)
  const stillVisible = forBot ? await recheckSignalsBotVisibility(db, policy, visible) : visible
  const attachmentCounts = forBot
    ? new Map<string, number>()
    : await loadAttachmentCounts(
        db,
        stillVisible.map((signal) => signal.id),
      )
  const loaded = stillVisible.map((signal) => ({
    signal: { ...signal, attachmentCount: attachmentCounts.get(signal.id) ?? 0 },
    events: events.get(signal.id) ?? [],
  }))
  const members = await loadMembers(db, signalMemberIds(loaded))
  const now = new Date()

  return {
    viewer: viewerView,
    ...projectInbox(policy, loaded, memberRecord(members), webBaseUrl(), now),
    untrustedContent: true,
  }
}

export async function getSignalDetail(
  viewer: SignalViewerRecord,
  signalId: string,
): Promise<SignalDetailResponse | null> {
  const db = getDb()
  const [row] = await db.select().from(signals).where(eq(signals.id, signalId)).limit(1)
  if (!row) return null
  const signal = toPolicySignal(row)
  const policy = policyViewer(viewer)
  if (!canSeeSignal(policy, signal)) return null
  const events = (await loadSignalEvents(db, [signal.id])).get(signal.id) ?? []
  const forBot = isSignalsBot(viewer.clerkUserId)
  if (forBot && (await recheckSignalsBotVisibility(db, policy, [signal])).length === 0) return null
  const attachmentRows = forBot ? [] : await loadReadyAttachmentRows(db, signal.id)
  const memberIds = [
    ...signalMemberIds([{ signal, events }]),
    ...attachmentRows.map((att) => att.uploaderId),
  ]
  const members = await loadMembers(db, memberIds)
  const now = new Date()
  const url = signalWebUrl(webBaseUrl(), signal.id)

  const participants: SignalParticipantEntry[] = signal.audienceIds.map((id) => {
    const member = members.get(id)
    const actorEvents = events.filter((event) => event.actorId === id)
    const response = actorEvents.find((event) => ["ack", "pass", "object"].includes(event.kind))
    return {
      handle: member?.handle ?? "unknown",
      displayName: member?.displayName ?? "Unknown member",
      status: participantStatus(id, events),
      seen: actorEvents.some((event) => event.kind === "seen"),
      note: response?.note ?? null,
      at: response === undefined ? null : new Date(response.createdAt).toISOString(),
      waUrl: forBot ? null : buildWaUrl(waPhone(member, signal.scope), signal.title, url),
    }
  })

  return {
    signal: projectSignalSummary(
      policy,
      { ...signal, attachmentCount: attachmentRows.length },
      events,
      memberRecord(members),
      webBaseUrl(),
      now,
    ),
    events: events.map((event) =>
      toSignalEvent(forBot ? { ...event, metadata: null } : event, members),
    ),
    participants,
    attachments: attachmentRows.map((att) => projectSignalAttachment(att, policy, signal, members)),
    untrustedContent: true,
  }
}

function toSignalEvent(event: PolicyEvent, members: ReadonlyMap<string, MemberInfo>): SignalEvent {
  const actor = members.get(event.actorId)
  return {
    id: event.id ?? randomUUID(),
    seq: event.seq,
    signalId: event.signalId,
    actorHandle: actor?.handle ?? "unknown",
    actorName: actor?.displayName ?? "Unknown member",
    kind: event.kind,
    via: event.via,
    note: event.note,
    metadata: event.metadata,
    createdAt: new Date(event.createdAt).toISOString(),
  }
}

function signalId() {
  return `sig_${randomUUID().replace(/-/g, "").slice(0, 12)}`
}

function normalizeHandle(value: string | null | undefined) {
  const handle = (value ?? "").trim().toLowerCase().replace(/^@/, "")
  return handle.length >= 2 ? handle : null
}

async function findByIdempotencyKey(db: Database, authorId: string, key: string) {
  const [row] = await db
    .select()
    .from(signals)
    .where(and(eq(signals.authorId, authorId), eq(signals.idempotencyKey, key)))
    .limit(1)
  return row ?? null
}

async function summarize(db: Database, viewer: SignalViewerRecord, row: SignalRow) {
  const signal = toPolicySignal(row)
  const forBot = isSignalsBot(viewer.clerkUserId)
  const [eventsMap, countsMap] = await Promise.all([
    loadSignalEvents(db, [signal.id]),
    forBot ? Promise.resolve(new Map<string, number>()) : loadAttachmentCounts(db, [signal.id]),
  ])
  const events = eventsMap.get(signal.id) ?? []
  const members = await loadMembers(db, signalMemberIds([{ signal, events }]))
  const summary = projectSignalSummary(
    policyViewer(viewer),
    { ...signal, attachmentCount: countsMap.get(signal.id) ?? 0 },
    events,
    memberRecord(members),
    webBaseUrl(),
    new Date(),
  )
  return { signal: summary, waUrl: summary.waUrl }
}

/**
 * Project stored signals for a viewer, sharing the inbox projection so a signal reads the same
 * everywhere. Rows the viewer cannot see are dropped here, before any summary is built.
 */
export async function summarizeSignals(
  viewer: SignalViewerRecord,
  rows: readonly SignalRow[],
): Promise<SignalSummary[]> {
  if (rows.length === 0) return []
  const db = getDb()
  const policy = policyViewer(viewer)
  const visible = rows.map(toPolicySignal).filter((signal) => canSeeSignal(policy, signal))
  if (visible.length === 0) return []
  const visibleIds = visible.map((signal) => signal.id)
  const forBot = isSignalsBot(viewer.clerkUserId)
  const [events, counts] = await Promise.all([
    loadSignalEvents(db, visibleIds),
    forBot ? Promise.resolve(new Map<string, number>()) : loadAttachmentCounts(db, visibleIds),
  ])
  const loaded = visible.map((signal) => ({
    signal: { ...signal, attachmentCount: counts.get(signal.id) ?? 0 },
    events: events.get(signal.id) ?? [],
  }))
  const members = await loadMembers(db, signalMemberIds(loaded))
  const now = new Date()
  return loaded.map(({ signal, events: signalEvents }) =>
    projectSignalSummary(policy, signal, signalEvents, memberRecord(members), webBaseUrl(), now),
  )
}

export function matchesCreateIntent(
  signal: PolicySignal,
  input: CreateSignalRequest,
  target: string,
) {
  return (
    signal.scope === input.scope &&
    signal.toKind === input.toKind &&
    signal.toTarget === target &&
    signal.ask === input.ask &&
    signal.title === input.title
  )
}

/** A replayed `Idempotency-Key` only answers the author, and only for the same signal they asked for. */
async function replayCreatedSignal(
  db: Database,
  viewer: SignalViewerRecord,
  row: SignalRow,
  input: CreateSignalRequest,
  target: string,
) {
  const signal = toPolicySignal(row)
  if (!canSeeSignal(policyViewer(viewer), signal))
    throw new SignalRequestError(404, "not_found", "Signal not found.")
  if (!matchesCreateIntent(signal, input, target))
    throw new SignalRequestError(
      409,
      "idempotency_mismatch",
      "That Idempotency-Key was used with a different signal.",
    )
  return summarize(db, viewer, row)
}

type ResolvedAudience = { audienceIds: string[]; ownerId: string | null; toTarget: string }

function targetable(row: { active: boolean; role: string; scopes: readonly string[] }) {
  return { active: row.active, scopes: scopesForRow(row) }
}

function intentTargetFor(input: CreateSignalRequest): string {
  if (input.toKind === "user") {
    const handle = normalizeHandle(input.toTarget)
    if (!handle)
      throw new SignalRequestError(400, "invalid_target", "Provide the handle to signal.")
    return handle
  }
  return input.toTarget.trim().toLowerCase()
}

async function resolveAudience(
  db: Database,
  viewer: SignalViewerRecord,
  input: CreateSignalRequest,
): Promise<ResolvedAudience> {
  const intent = intentTargetFor(input)
  if (input.toKind === "user") {
    const [target] = await db
      .select()
      .from(teamMemberships)
      .where(eq(teamMemberships.handle, intent))
      .limit(1)
    // Unknown and out-of-scope handles answer the same way, so the API is not an existence oracle.
    if (!target || !canTargetMember(input.scope, targetable(target)))
      throw new SignalRequestError(404, "not_found", "Member not found.")
    return {
      audienceIds: [target.clerkUserId],
      ownerId: input.ask === "do" ? target.clerkUserId : null,
      toTarget: target.handle,
    }
  }

  const groupScope = SIGNAL_GROUPS[intent]
  if (!groupScope)
    throw new SignalRequestError(
      400,
      "invalid_target",
      'A group target is "core", "hack0" or "research".',
    )
  if (groupScope !== input.scope)
    throw new SignalRequestError(
      400,
      "invalid_target",
      "The group target and the scope must match.",
    )
  const rows = await db.select().from(teamMemberships).where(eq(teamMemberships.active, true))
  const audienceIds = rows
    .filter((row) => row.clerkUserId !== viewer.clerkUserId)
    .filter((row) => canTargetMember(input.scope, targetable(row)))
    .map((row) => row.clerkUserId)
  if (audienceIds.length === 0)
    throw new SignalRequestError(400, "invalid_target", "Nobody is active in that group.")
  return { audienceIds, ownerId: null, toTarget: intent }
}

export function signalsBotCreateKey(
  input: CreateSignalRequest,
  idempotencyKey: string | null,
): string {
  if (!idempotencyKey)
    throw new SignalRequestError(
      400,
      "idempotency_key_required",
      "Provide an Idempotency-Key header of 8 to 200 characters.",
    )
  if (input.scope !== "core")
    throw new SignalRequestError(
      400,
      "invalid_target",
      'The bot can only create signals for the "core" group or one of its members.',
    )
  if (input.sourceUrl && isCoreMeetingSourceUrl(input.sourceUrl))
    throw new SignalRequestError(
      400,
      "invalid_source_url",
      "The bot cannot attach Core meeting links.",
    )
  return `bot:${idempotencyKey}`
}

export function signalsBotQuotaError() {
  return new SignalRequestError(
    429,
    "rate_limited",
    `The bot already created ${SIGNALS_BOT_DAILY_LIMIT} signals in the last 24 hours. Create this one on crafter.run/signals.`,
  )
}

export function signalsBotQuotaGuard(authorId: string, now: Date) {
  const since = new Date(now.getTime() - SIGNALS_BOT_WINDOW_MS).toISOString()
  return sql`select 1 / (case when count(*) > ${SIGNALS_BOT_DAILY_LIMIT}::int then 0 else 1 end) as "allowed" from "signals" where "author_id" = ${authorId} and "created_at" >= ${since}::timestamptz`
}

export async function createSignal(
  viewer: SignalViewerRecord,
  input: CreateSignalRequest,
  requestKey: string | null = null,
): Promise<{ signal: SignalSummary; waUrl: string | null }> {
  const fromBot = isSignalsBot(viewer.clerkUserId)
  const idempotencyKey = fromBot ? signalsBotCreateKey(input, requestKey) : requestKey
  const db = getDb()
  const now = new Date()
  let dueAtIso: string | null = null
  if (input.ask === "update") {
    if (input.dueAt !== undefined && input.dueAt !== null)
      throw new SignalRequestError(
        400,
        "invalid_due_at",
        "An update signal does not take a due date.",
      )
  } else {
    if (!input.dueAt)
      throw new SignalRequestError(400, "invalid_due_at", "dueAt is required for action signals.")
    const dueAt = new Date(input.dueAt)
    if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() <= now.getTime())
      throw new SignalRequestError(400, "invalid_due_at", "dueAt must be in the future.")
    if (input.ask === "object" && dueAt.getTime() - now.getTime() < MIN_OBJECT_DUE_MS)
      throw new SignalRequestError(
        400,
        "object_window_too_short",
        "An objection window needs at least 48 hours.",
      )
    dueAtIso = dueAt.toISOString()
  }
  if (!hasScope(viewer.scopes, input.scope))
    throw new SignalRequestError(403, "forbidden", "You cannot create a signal in that scope.")
  // Meeting notes are Core-only, so a link to them must not travel in a wider signal.
  if (input.sourceUrl && isCoreMeetingSourceUrl(input.sourceUrl) && input.scope !== "core")
    throw new SignalRequestError(
      403,
      "forbidden",
      "Core meeting links can only be shared in Core signals.",
    )

  const intent = intentTargetFor(input)

  if (idempotencyKey) {
    const replay = await findByIdempotencyKey(db, viewer.clerkUserId, idempotencyKey)
    if (replay) return replayCreatedSignal(db, viewer, replay, input, intent)
  }

  const audience = await resolveAudience(db, viewer, input)
  const id = signalId()
  const writes = [
    db.insert(signals).values({
      id,
      authorId: viewer.clerkUserId,
      scope: input.scope,
      audienceIds: audience.audienceIds,
      toKind: input.toKind,
      toTarget: audience.toTarget,
      ask: input.ask,
      title: input.title,
      body: input.body ?? null,
      sourceUrl: input.sourceUrl ?? null,
      dueAt: dueAtIso,
      ownerId: audience.ownerId,
      status: "open",
      idempotencyKey,
    }),
    db.insert(signalEvents).values({
      signalId: id,
      actorId: viewer.clerkUserId,
      kind: "created",
      via: fromBot ? "mcp" : input.via,
      metadata: {
        ask: input.ask,
        toKind: input.toKind,
        toTarget: audience.toTarget,
        ...(fromBot ? { channel: SIGNALS_BOT_CHANNEL } : {}),
      },
    }),
  ] as const
  try {
    if (fromBot)
      await db.batch([
        db.execute(sql`select pg_advisory_xact_lock(hashtext(${viewer.clerkUserId}))`),
        ...writes,
        db.execute(signalsBotQuotaGuard(viewer.clerkUserId, now)),
      ])
    else await db.batch(writes)
  } catch (error) {
    if (pgCode(error) === "23505" && idempotencyKey) {
      const replay = await findByIdempotencyKey(db, viewer.clerkUserId, idempotencyKey)
      if (replay) return replayCreatedSignal(db, viewer, replay, input, intent)
    }
    if (fromBot && pgCode(error) === "22012") throw signalsBotQuotaError()
    throw error
  }

  const [created] = await db.select().from(signals).where(eq(signals.id, id)).limit(1)
  if (!created) throw new Error("Signal was not stored")
  const result = await summarize(db, viewer, created)
  const signal = toPolicySignal(created)
  // Only a fresh signal notifies: an idempotent replay must never send twice.
  await notifySafely(async () => {
    const membersById = await loadNotifyMembers(db, [
      signal.authorId,
      ...signal.audienceIds,
      ...(signal.ownerId === null ? [] : [signal.ownerId]),
    ])
    await notifyOnSignalCreated(db, { signal, summary: result.signal, membersById, now })
  })
  return result
}

export async function respondToSignal(
  viewer: SignalViewerRecord,
  id: string,
  input: RespondSignalRequest,
): Promise<{ signal: SignalSummary; event: SignalEvent }> {
  refuseSignalsBot(viewer)
  const db = getDb()
  const now = new Date()
  const [row] = await db.select().from(signals).where(eq(signals.id, id)).limit(1)
  if (!row) throw new SignalRequestError(404, "not_found", "Signal not found.")
  const signal = toPolicySignal(row)
  if (!canSeeSignal(policyViewer(viewer), signal))
    throw new SignalRequestError(404, "not_found", "Signal not found.")
  const events = (await loadSignalEvents(db, [signal.id])).get(signal.id) ?? []

  let target: { clerkUserId: string; handle: string; active: boolean; scopes: string[] } | null =
    null
  if (input.action === "assign") {
    // Authorize before reading the handle, so the endpoint cannot be used to probe members.
    if (signal.authorId !== viewer.clerkUserId)
      throw new SignalRequestError(403, "forbidden", "Only the author can assign a signal.")
    const handle = normalizeHandle(input.assignToHandle)
    if (!handle)
      throw new SignalRequestError(
        400,
        "invalid_transition",
        "Provide the handle to assign this signal to.",
      )
    const [member] = await db
      .select()
      .from(teamMemberships)
      .where(eq(teamMemberships.handle, handle))
      .limit(1)
    if (!member) throw new SignalRequestError(404, "not_found", "Member not found.")
    target = {
      clerkUserId: member.clerkUserId,
      handle: member.handle,
      active: member.active,
      scopes: scopesForRow(member),
    }
  }

  const transition = validateSignalTransition({
    signal,
    events,
    actorId: viewer.clerkUserId,
    action: input.action,
    expectedVersion: input.expectedVersion,
    now,
    note: input.note,
    leaseUntil: input.leaseUntil,
    target,
  })
  if (!transition.ok)
    throw new SignalRequestError(transition.status, transition.code, transition.message)

  const written = await db.execute<{ id: string }>(
    respondStatement({
      id: signal.id,
      expectedVersion: input.expectedVersion,
      status: transition.patch.status ?? signal.status,
      patch: transition.patch,
      actorId: viewer.clerkUserId,
      kind: transition.event.kind,
      via: input.via,
      note: transition.event.note,
      metadata: transition.event.metadata,
      updatedAt: now.toISOString(),
    }),
  )
  const eventId = written.rows[0]?.id
  if (!eventId)
    throw new SignalRequestError(
      409,
      "version_conflict",
      "This signal changed after it was loaded. Refresh it and try again.",
    )

  const [nextRow] = await db.select().from(signals).where(eq(signals.id, signal.id)).limit(1)
  if (!nextRow) throw new Error("Signal was not stored")
  const next = toPolicySignal(nextRow)
  const [nextEventsMap, attachmentCounts] = await Promise.all([
    loadSignalEvents(db, [next.id]),
    loadAttachmentCounts(db, [next.id]),
  ])
  const nextEvents = nextEventsMap.get(next.id) ?? []
  const event = nextEvents.find((candidate) => candidate.id === eventId)
  if (!event) throw new Error("Signal event was not stored")
  const members = await loadMembers(db, signalMemberIds([{ signal: next, events: nextEvents }]))
  const result = {
    signal: projectSignalSummary(
      policyViewer(viewer),
      { ...next, attachmentCount: attachmentCounts.get(next.id) ?? 0 },
      nextEvents,
      memberRecord(members),
      webBaseUrl(),
      now,
    ),
    event: toSignalEvent(event, members),
  }
  await notifySafely(async () => {
    const membersById = await loadNotifyMembers(db, [
      next.authorId,
      ...(next.ownerId === null ? [] : [next.ownerId]),
      viewer.clerkUserId,
    ])
    await notifyOnSignalResponded(db, {
      signal: next,
      summary: result.signal,
      event,
      actor: { clerkUserId: viewer.clerkUserId, handle: viewer.handle },
      membersById,
      now,
    })
  })
  return result
}

/**
 * Marking one signal seen never moves the global cursor: the read mark only lifts that signal's
 * events out of `deltaSinceCursor`, so unread events on other signals stay visible.
 */
export async function markSignalSeen(
  viewer: SignalViewerRecord,
  id: string,
  via: SignalVia,
): Promise<number> {
  refuseSignalsBot(viewer)
  const db = getDb()
  const [row] = await db.select().from(signals).where(eq(signals.id, id)).limit(1)
  if (!row) throw new SignalRequestError(404, "not_found", "Signal not found.")
  if (!canSeeSignal(policyViewer(viewer), toPolicySignal(row)))
    throw new SignalRequestError(404, "not_found", "Signal not found.")
  await db
    .insert(signalEvents)
    .values({ signalId: id, actorId: viewer.clerkUserId, kind: "seen", via })
    .onConflictDoNothing({
      target: [signalEvents.signalId, signalEvents.actorId],
      where: sql`${signalEvents.kind} = 'seen'`,
    })
  return viewer.lastCursorSeq
}

export async function countPushSubscriptions(db: Database, clerkUserId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(signalPushSubscriptions)
    .where(eq(signalPushSubscriptions.clerkUserId, clerkUserId))
  return row?.total ?? 0
}

export async function updateSignalViewer(
  viewer: SignalViewerRecord,
  input: UpdateSignalMeRequest,
): Promise<SignalViewer> {
  refuseSignalsBot(viewer)
  const db = getDb()
  const changes: Partial<typeof teamMemberships.$inferInsert> = {
    updatedAt: new Date().toISOString(),
  }
  if (input.phoneE164 !== undefined) changes.phoneE164 = input.phoneE164
  if (input.timezone !== undefined) {
    if (!isValidTimezone(input.timezone))
      throw new SignalRequestError(400, "invalid_timezone", "Unknown time zone.")
    changes.timezone = input.timezone
  }
  if (input.emailMode !== undefined) changes.emailMode = input.emailMode
  if (input.quietHoursEnabled !== undefined) changes.quietHoursEnabled = input.quietHoursEnabled
  if (input.quietStartHour !== undefined) changes.quietStartHour = input.quietStartHour
  if (input.quietEndHour !== undefined) changes.quietEndHour = input.quietEndHour
  if (input.hidePushPreview !== undefined) changes.hidePushPreview = input.hidePushPreview
  const [row] = await db
    .update(teamMemberships)
    .set(changes)
    .where(eq(teamMemberships.clerkUserId, viewer.clerkUserId))
    .returning()
  if (!row) throw new SignalRequestError(404, "not_found", "Membership not found.")
  const pushSubscriptionCount = await countPushSubscriptions(db, viewer.clerkUserId)
  return toSignalViewer({ ...toViewerRecord(row), pushSubscriptionCount })
}

export async function getSignalPushConfig(
  viewer: SignalViewerRecord,
): Promise<SignalPushConfigResponse> {
  const db = getDb()
  const vapid = getVapidConfig()
  return {
    enabled: vapid.enabled,
    vapidPublicKey: vapid.enabled ? vapid.publicKey : null,
    subscriptionCount: await countPushSubscriptions(db, viewer.clerkUserId),
  }
}

/**
 * One browser endpoint belongs to one member, so subscribing from a shared browser rebinds the row
 * instead of leaving a second member with a push they cannot revoke.
 */
/** One member gets ten browsers at most; the eleventh answers a quota error. */
export const MAX_PUSH_SUBSCRIPTIONS_PER_MEMBER = 10
/** Test pushes are cheap to spam, so five per member per minute. */
export const PUSH_TEST_LIMIT = 5
const PUSH_TEST_WINDOW_MS = 60_000
const pushTestWindows = new Map<string, { startedAt: number; count: number }>()

/**
 * Fixed-window limiter for the test push button. `api_rate_limits` keys on `members.id`, and a
 * Signals viewer is a Clerk id that may have no Crafter profile, so the window lives in process.
 */
export function consumePushTestLimit(clerkUserId: string, now: Date = new Date()): boolean {
  if (pushTestWindows.size > 5_000) pushTestWindows.clear()
  const at = now.getTime()
  const window = pushTestWindows.get(clerkUserId)
  if (!window || at - window.startedAt >= PUSH_TEST_WINDOW_MS) {
    pushTestWindows.set(clerkUserId, { startedAt: at, count: 1 })
    return true
  }
  if (window.count >= PUSH_TEST_LIMIT) return false
  window.count += 1
  return true
}

/**
 * One browser endpoint belongs to one member: an endpoint already owned by someone else is a
 * conflict, and only the owner may refresh its keys.
 */
export async function subscribeSignalPush(
  viewer: SignalViewerRecord,
  input: SubscribeSignalPushRequest,
): Promise<{ ok: true; subscriptionCount: number }> {
  refuseSignalsBot(viewer)
  const endpoint = normalizeAllowedPushEndpoint(input.endpoint)
  if (endpoint === null)
    throw new SignalRequestError(
      400,
      "validation_error",
      "Only a known Web Push service endpoint is allowed.",
    )
  const db = getDb()
  const [owned] = await db
    .select({ id: signalPushSubscriptions.id })
    .from(signalPushSubscriptions)
    .where(
      and(
        eq(signalPushSubscriptions.clerkUserId, viewer.clerkUserId),
        eq(signalPushSubscriptions.endpoint, endpoint),
      ),
    )
    .limit(1)
  if (!owned) {
    const current = await countPushSubscriptions(db, viewer.clerkUserId)
    if (current >= MAX_PUSH_SUBSCRIPTIONS_PER_MEMBER)
      throw new SignalRequestError(
        400,
        "quota_exceeded",
        `Maximum of ${MAX_PUSH_SUBSCRIPTIONS_PER_MEMBER} push devices reached.`,
      )
  }
  const [saved] = await db
    .insert(signalPushSubscriptions)
    .values({
      id: `pss_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
      clerkUserId: viewer.clerkUserId,
      endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userAgent: input.userAgent ?? null,
    })
    .onConflictDoUpdate({
      target: signalPushSubscriptions.endpoint,
      set: {
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        userAgent: input.userAgent ?? null,
        lastUsedAt: sql`now()`,
      },
      // A row that belongs to another account is never taken over.
      setWhere: eq(signalPushSubscriptions.clerkUserId, viewer.clerkUserId),
    })
    .returning({ id: signalPushSubscriptions.id })
  if (!saved)
    throw new SignalRequestError(
      409,
      "conflict",
      "This push endpoint is registered to another account.",
    )
  return { ok: true, subscriptionCount: await countPushSubscriptions(db, viewer.clerkUserId) }
}

export async function unsubscribeSignalPush(
  viewer: SignalViewerRecord,
  endpoint: string,
): Promise<{ ok: true; subscriptionCount: number }> {
  const db = getDb()
  await db
    .delete(signalPushSubscriptions)
    .where(
      and(
        eq(signalPushSubscriptions.clerkUserId, viewer.clerkUserId),
        eq(signalPushSubscriptions.endpoint, endpoint),
      ),
    )
  return { ok: true, subscriptionCount: await countPushSubscriptions(db, viewer.clerkUserId) }
}

export async function sendSignalPushTest(
  viewer: SignalViewerRecord,
): Promise<SignalPushTestResponse> {
  const db = getDb()
  const outcome = await sendWebPushToUser(
    db,
    viewer.clerkUserId,
    buildPushPayload({
      signalId: "",
      title: "Crafter Signals",
      body: "Los avisos Push están activos en este dispositivo.",
      tag: "signals-test",
      hidePreview: false,
    }),
  )
  return {
    ok: true,
    delivered: outcome.delivered,
    removed: outcome.removed,
    reason: outcome.reason,
  }
}

export async function getSignalViewerProfile(viewer: SignalViewerRecord): Promise<SignalViewer> {
  const db = getDb()
  const pushSubscriptionCount = await countPushSubscriptions(db, viewer.clerkUserId)
  return toSignalViewer({ ...viewer, pushSubscriptionCount })
}

export type LaunchSystemSignalInput = {
  launchId: string
  milestone: "launch_day" | "ship" | "drift"
  discriminator: string
  toKind: "user" | "group"
  toTarget: string
  ask: "do" | "confirm"
  title: string
  body: string
  sourceUrl: string
  dueAt: string
}

const launchSystemViewer: SignalViewerRecord = {
  clerkUserId: "system:launches",
  handle: "lanzamientos",
  displayName: "Lanzamientos",
  role: "core",
  scopes: ["core"],
  phoneE164: null,
  timezone: "America/Lima",
  email: null,
  emailMode: "off",
  quietHoursEnabled: true,
  quietStartHour: 22,
  quietEndHour: 8,
  hidePushPreview: false,
  pushSubscriptionCount: 0,
  active: true,
  lastCursorSeq: 0,
}

/**
 * Emits a deduplicated system signal linked to a launch milestone in one atomic batch.
 * Returns null if the milestone was already emitted.
 */
export async function createLaunchSystemSignal(
  db: Database,
  input: LaunchSystemSignalInput,
  now: Date = new Date(),
): Promise<{ id: string } | null> {
  const dueAt = new Date(input.dueAt)
  if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() <= now.getTime()) return null
  const idempotencyKey = `launch:${input.launchId}:${input.milestone}:${input.discriminator}`
  const request: CreateSignalRequest = {
    toKind: input.toKind,
    toTarget: input.toTarget,
    scope: "core",
    ask: input.ask,
    title: input.title,
    body: input.body,
    sourceUrl: input.sourceUrl,
    dueAt: dueAt.toISOString(),
    via: "web",
  }
  const audience = await resolveAudience(db, launchSystemViewer, request)
  const id = signalId()
  try {
    await db.batch([
      db.insert(signals).values({
        id,
        authorId: launchSystemViewer.clerkUserId,
        scope: "core",
        audienceIds: audience.audienceIds,
        toKind: input.toKind,
        toTarget: audience.toTarget,
        ask: input.ask,
        title: input.title,
        body: input.body,
        sourceUrl: input.sourceUrl,
        dueAt: dueAt.toISOString(),
        ownerId: audience.ownerId,
        status: "open",
        idempotencyKey,
      }),
      db.insert(signalEvents).values({
        signalId: id,
        actorId: launchSystemViewer.clerkUserId,
        kind: "created",
        via: "system",
        metadata: {
          ask: input.ask,
          toKind: input.toKind,
          toTarget: audience.toTarget,
          launchId: input.launchId,
          milestone: input.milestone,
        },
      }),
      db.insert(launchSignals).values({
        launchId: input.launchId,
        milestone: input.milestone,
        discriminator: input.discriminator,
        signalId: id,
      }),
    ])
  } catch (error) {
    if (pgCode(error) === "23505") return null
    throw error
  }

  const [created] = await db.select().from(signals).where(eq(signals.id, id)).limit(1)
  if (!created) return { id }
  const result = await summarize(db, launchSystemViewer, created)
  const signal = toPolicySignal(created)
  await notifySafely(async () => {
    const membersById = await loadNotifyMembers(db, [
      ...signal.audienceIds,
      ...(signal.ownerId === null ? [] : [signal.ownerId]),
    ])
    await notifyOnSignalCreated(db, { signal, summary: result.signal, membersById, now })
  })
  return { id }
}

/**
 * Automatically closes a signal created by `system:launches`. Refuses any human-authored signal.
 */
export async function resolveSystemLaunchSignal(
  db: Database,
  signalIdValue: string,
  resolution: "done" | "cancel",
  note: string,
  now: Date = new Date(),
): Promise<boolean> {
  const [row] = await db.select().from(signals).where(eq(signals.id, signalIdValue)).limit(1)
  if (!row) return false
  if (row.authorId !== launchSystemViewer.clerkUserId) {
    throw new SignalRequestError(403, "forbidden", "System can only resolve its own signals.")
  }
  if (row.status === "done" || row.status === "declined" || row.status === "cancelled") {
    return false
  }
  const status: SignalStatus = resolution === "done" ? "done" : "cancelled"
  const written = await db.execute<{ id: string }>(
    respondStatement({
      id: row.id,
      expectedVersion: row.version,
      status,
      patch: { status, resolutionNote: note },
      actorId: launchSystemViewer.clerkUserId,
      kind: resolution,
      via: "system",
      note,
      metadata: { automatic: true },
      updatedAt: now.toISOString(),
    }),
  )
  return Boolean(written.rows[0]?.id)
}
