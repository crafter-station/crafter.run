import { randomUUID } from "node:crypto"

import { createClerkClient } from "@clerk/backend"
import {
  SIGNAL_SCOPES,
  type CreateSignalRequest,
  type RespondSignalRequest,
  type SignalDetailResponse,
  type SignalEvent,
  type SignalEventKind,
  type SignalInboxResponse,
  type SignalMember,
  type SignalParticipantEntry,
  type SignalScope,
  type SignalStatus,
  type SignalSummary,
  type SignalViewer,
  type SignalVia,
  type TeamRole,
  type UpdateSignalMeRequest,
} from "@crafter/contracts"
import { createDatabase, type Database } from "@crafter/db"
import { signalEvents, signals, teamMemberships } from "@crafter/db/schema"
import { and, desc, eq, inArray, sql } from "drizzle-orm"

import { RepositoryUnavailableError } from "./ships"
import {
  MIN_OBJECT_DUE_MS,
  buildWaUrl,
  canSeeSignal,
  canTargetMember,
  hasScope,
  participantStatus,
  projectInbox,
  projectSignalSummary,
  signalWebUrl,
  validateSignalTransition,
  waPhone,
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
    readonly status: 400 | 403 | 404 | 409,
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
  active: boolean
  lastCursorSeq: number
}

export function getDb(): Database {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new RepositoryUnavailableError("DATABASE_URL is not configured")
  return createDatabase(databaseUrl)
}

function pgCode(error: unknown): string | null {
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

function toViewerRecord(row: MembershipRow): SignalViewerRecord {
  return {
    clerkUserId: row.clerkUserId,
    handle: row.handle,
    displayName: row.displayName,
    role: row.role === "crew" ? "crew" : "core",
    scopes: scopesForRow(row),
    timezone: row.timezone,
    phoneE164: row.phoneE164,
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
    lastCursorSeq: viewer.lastCursorSeq,
  }
}

function policyViewer(viewer: SignalViewerRecord): PolicyViewer {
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
  publicMetadata?: Record<string, unknown> | null
  externalAccounts?: ReadonlyArray<{ provider?: string | null; username?: string | null }> | null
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
  const handle =
    rosterMember?.handle ??
    toHandle(user.username ?? login, toHandle(`member-${user.id}`, "member"))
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
  saveMembership: (values: typeof teamMemberships.$inferInsert) => Promise<MembershipRow | null>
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
  if (existing) return existing.active ? toViewerRecord(existing) : null
  const profile = await deps.loadProfile(clerkUserId)
  if (!profile) return null
  const saved = await deps.saveMembership({
    clerkUserId,
    handle: profile.handle,
    displayName: profile.displayName,
    role: profile.role,
    scopes: profile.scopes,
    timezone: profile.timezone ?? undefined,
    active: true,
  })
  return saved?.active ? toViewerRecord(saved) : null
}

function toPolicySignal(row: SignalRow): PolicySignal {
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

async function loadMembers(db: Database, ids: readonly string[]): Promise<Map<string, MemberInfo>> {
  const unique = [...new Set(ids)].filter(Boolean)
  if (unique.length === 0) return new Map()
  const rows = await db
    .select()
    .from(teamMemberships)
    .where(inArray(teamMemberships.clerkUserId, unique))
  return new Map<string, MemberInfo>(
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
    .filter((row) => sharesScope(viewer.scopes, scopesForRow(row)))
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
const openSignalStatuses: readonly SignalStatus[] = ["open", "accepted"]
const closedSignalStatuses: readonly SignalStatus[] = ["done", "declined", "cancelled"]

/** Authorization runs in SQL, before the limit, so the page never carries signals the viewer cannot see. */
export function viewerSignalsQuery(
  db: Database,
  viewer: Pick<SignalViewerRecord, "clerkUserId" | "scopes">,
  statuses: readonly SignalStatus[],
  limit: number,
) {
  return db
    .select()
    .from(signals)
    .where(
      and(
        inArray(signals.scope, allowedSignalScopes(viewer)),
        inArray(signals.status, [...statuses]),
        sql`(${signals.authorId} = ${viewer.clerkUserId} or ${signals.ownerId} = ${viewer.clerkUserId} or ${signals.audienceIds} @> ${JSON.stringify([viewer.clerkUserId])}::jsonb)`,
      ),
    )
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

export async function buildInbox(viewer: SignalViewerRecord): Promise<SignalInboxResponse> {
  const db = getDb()
  const allowedScopes = allowedSignalScopes(viewer)
  const policy = policyViewer(viewer)
  if (allowedScopes.length === 0)
    return {
      viewer: toSignalViewer(viewer),
      teToca: [],
      abiertos: [],
      esperando: [],
      cerradas: [],
      deltaSinceCursor: [],
      cursorSeq: viewer.lastCursorSeq,
      untrustedContent: true,
    }

  const rows = (
    await Promise.all([
      viewerSignalsQuery(db, viewer, openSignalStatuses, MAX_OPEN_INBOX_SIGNALS),
      viewerSignalsQuery(db, viewer, closedSignalStatuses, MAX_CLOSED_INBOX_SIGNALS),
    ])
  ).flat()

  const visible = rows.map(toPolicySignal).filter((signal) => canSeeSignal(policy, signal))
  const events = await loadSignalEvents(
    db,
    visible.map((signal) => signal.id),
  )
  const loaded = visible.map((signal) => ({ signal, events: events.get(signal.id) ?? [] }))
  const members = await loadMembers(db, signalMemberIds(loaded))
  const now = new Date()

  return {
    viewer: toSignalViewer(viewer),
    ...projectInbox(policy, loaded, memberRecord(members), webBaseUrl(), now),
    untrustedContent: true,
  }
}

function webBaseUrl() {
  return process.env.WEB_URL ?? "https://crafter.run"
}

export async function getSignalDetail(
  viewer: SignalViewerRecord,
  signalId: string,
): Promise<SignalDetailResponse | null> {
  const db = getDb()
  const [row] = await db.select().from(signals).where(eq(signals.id, signalId)).limit(1)
  if (!row) return null
  const signal = toPolicySignal(row)
  if (!canSeeSignal(policyViewer(viewer), signal)) return null
  const events = (await loadSignalEvents(db, [signal.id])).get(signal.id) ?? []
  const members = await loadMembers(db, signalMemberIds([{ signal, events }]))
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
      waUrl: buildWaUrl(waPhone(member, signal.scope), signal.title, url),
    }
  })

  return {
    signal: projectSignalSummary(
      policyViewer(viewer),
      signal,
      events,
      memberRecord(members),
      webBaseUrl(),
      now,
    ),
    events: events.map((event) => toSignalEvent(event, members)),
    participants,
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
  const events = (await loadSignalEvents(db, [signal.id])).get(signal.id) ?? []
  const members = await loadMembers(db, signalMemberIds([{ signal, events }]))
  const summary = projectSignalSummary(
    policyViewer(viewer),
    signal,
    events,
    memberRecord(members),
    webBaseUrl(),
    new Date(),
  )
  return { signal: summary, waUrl: summary.waUrl }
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

export async function createSignal(
  viewer: SignalViewerRecord,
  input: CreateSignalRequest,
  idempotencyKey: string | null = null,
): Promise<{ signal: SignalSummary; waUrl: string | null }> {
  const db = getDb()
  const now = new Date()
  const dueAt = new Date(input.dueAt)
  if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() <= now.getTime())
    throw new SignalRequestError(400, "invalid_due_at", "dueAt must be in the future.")
  if (input.ask === "object" && dueAt.getTime() - now.getTime() < MIN_OBJECT_DUE_MS)
    throw new SignalRequestError(
      400,
      "object_window_too_short",
      "An objection window needs at least 48 hours.",
    )
  if (!hasScope(viewer.scopes, input.scope))
    throw new SignalRequestError(403, "forbidden", "You cannot create a signal in that scope.")

  const intent = intentTargetFor(input)

  if (idempotencyKey) {
    const replay = await findByIdempotencyKey(db, viewer.clerkUserId, idempotencyKey)
    if (replay) return replayCreatedSignal(db, viewer, replay, input, intent)
  }

  const audience = await resolveAudience(db, viewer, input)
  const id = signalId()
  try {
    await db.batch([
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
        dueAt: dueAt.toISOString(),
        ownerId: audience.ownerId,
        status: "open",
        idempotencyKey,
      }),
      db.insert(signalEvents).values({
        signalId: id,
        actorId: viewer.clerkUserId,
        kind: "created",
        via: input.via,
        metadata: { ask: input.ask, toKind: input.toKind, toTarget: audience.toTarget },
      }),
    ])
  } catch (error) {
    if (pgCode(error) === "23505" && idempotencyKey) {
      const replay = await findByIdempotencyKey(db, viewer.clerkUserId, idempotencyKey)
      if (replay) return replayCreatedSignal(db, viewer, replay, input, intent)
    }
    throw error
  }

  const [created] = await db.select().from(signals).where(eq(signals.id, id)).limit(1)
  if (!created) throw new Error("Signal was not stored")
  return summarize(db, viewer, created)
}

export async function respondToSignal(
  viewer: SignalViewerRecord,
  id: string,
  input: RespondSignalRequest,
): Promise<{ signal: SignalSummary; event: SignalEvent }> {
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
  const nextEvents = (await loadSignalEvents(db, [next.id])).get(next.id) ?? []
  const event = nextEvents.find((candidate) => candidate.id === eventId)
  if (!event) throw new Error("Signal event was not stored")
  const members = await loadMembers(db, signalMemberIds([{ signal: next, events: nextEvents }]))
  return {
    signal: projectSignalSummary(
      policyViewer(viewer),
      next,
      nextEvents,
      memberRecord(members),
      webBaseUrl(),
      now,
    ),
    event: toSignalEvent(event, members),
  }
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

export async function updateSignalViewer(
  viewer: SignalViewerRecord,
  input: UpdateSignalMeRequest,
): Promise<SignalViewer> {
  const db = getDb()
  const changes: Partial<typeof teamMemberships.$inferInsert> = {
    updatedAt: new Date().toISOString(),
  }
  if (input.phoneE164 !== undefined) changes.phoneE164 = input.phoneE164
  if (input.timezone !== undefined) changes.timezone = input.timezone
  const [row] = await db
    .update(teamMemberships)
    .set(changes)
    .where(eq(teamMemberships.clerkUserId, viewer.clerkUserId))
    .returning()
  if (!row) throw new SignalRequestError(404, "not_found", "Membership not found.")
  return toSignalViewer(toViewerRecord(row))
}
