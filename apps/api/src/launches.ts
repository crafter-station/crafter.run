import { randomUUID } from "node:crypto"

import {
  LAUNCH_DEFAULT_TEASER_DAYS,
  LAUNCH_RESERVED_SLUGS,
  PUBLIC_LAUNCHES_SCHEMA_VERSION,
  type CreateSignalLaunchRequest,
  type DropSignalLaunchRequest,
  type LaunchEventKind,
  type LaunchSettings,
  type LaunchSourceStatus,
  type LaunchStatus,
  type LaunchSyncResponse,
  type LaunchSyncRun,
  type LaunchSyncRunsListResponse,
  type LaunchSyncStatus,
  type LaunchSyncTrigger,
  type LaunchVersionActionRequest,
  type LinkSignalLaunchShipRequest,
  type PublicLaunchesFeedResponse,
  type SignalLaunchDetailResponse,
  type SignalLaunchEvent,
  type SignalLaunchListResponse,
  type SignalLaunchMutationResponse,
  type SignalLaunchSettingsMutationResponse,
  type SignalLaunchSettingsResponse,
  type SignalSummary,
  type SignalVia,
  type UpdateSignalLaunchRequest,
  type UpdateSignalLaunchSettingsRequest,
} from "@crafter/contracts"
import type { Database } from "@crafter/db"
import {
  launchEvents,
  launchSettings,
  launchSignals,
  launchSyncRuns,
  launches,
  ships,
  signals,
  teamMemberships,
} from "@crafter/db/schema"
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm"

import {
  LAUNCH_SYSTEM_AUTHOR_ID,
  LAUNCH_SYSTEM_MEMBER,
  allocateUniqueSlug,
  canReadLaunch,
  compactLaunchName,
  computeLaunchTiming,
  hasLaunchDateDrift,
  isLaunchExpired,
  launchSignalKey,
  limaDay,
  missingForLaunchPublish,
  planLaunchMilestones,
  productHuntDay,
  productHuntLaunchAt,
  projectLaunchForViewer,
  projectPublicLaunch,
  slugFromLaunchName,
  type LaunchRow,
} from "./launches-policy"
import { notifyLaunchCardPurge, type LaunchPurgeResult } from "./launches-purge"
import { fetchLaunchCardBootstrap, fetchLumaCrafterLaunches } from "./launches-sources"
import {
  SignalRequestError,
  createLaunchSystemSignal,
  getDb,
  pgCode,
  resolveSystemLaunchSignal,
  summarizeSignals,
  type SignalViewerRecord,
} from "./signals"
import { isCoreSignalViewer } from "./signals-core"
import { canSeeSignal, webBaseUrl } from "./signals-policy"

function launchId(): string {
  return `lch_${randomUUID().replace(/-/g, "").slice(0, 12)}`
}

export function launchSourceUrl(slug: string): string {
  return `${webBaseUrl()}/es/signals?section=launches&launch=${encodeURIComponent(slug)}`
}

function requireActiveViewer(viewer: SignalViewerRecord): void {
  if (!viewer.active) throw new SignalRequestError(404, "not_found", "Not found.")
}

function requireCoreLaunchEditor(viewer: SignalViewerRecord): void {
  requireActiveViewer(viewer)
  if (!isCoreSignalViewer(viewer)) {
    throw new SignalRequestError(403, "forbidden", "Only Core members can modify launches.")
  }
}

function fallbackLaunchSettings(now: Date): LaunchSettings {
  return {
    defaultTeaserDays: LAUNCH_DEFAULT_TEASER_DAYS,
    version: 1,
    updatedAt: now.toISOString(),
    updatedBy: null,
  }
}

function projectLaunchSettings(row: typeof launchSettings.$inferSelect): LaunchSettings {
  return {
    defaultTeaserDays: row.defaultTeaserDays,
    version: row.version,
    updatedAt: new Date(row.updatedAt).toISOString(),
    updatedBy: row.updatedBy,
  }
}

async function readLaunchSettings(db: Database, now: Date): Promise<LaunchSettings> {
  try {
    const [row] = await db.select().from(launchSettings).where(eq(launchSettings.id, 1)).limit(1)
    return row ? projectLaunchSettings(row) : fallbackLaunchSettings(now)
  } catch (error) {
    if (pgCode(error) === "42P01") return fallbackLaunchSettings(now)
    throw error
  }
}

async function loadProjectionContext(
  db: Database,
  rows: readonly LaunchRow[],
  now: Date,
  settingsOverride?: LaunchSettings,
) {
  const ownerIds = [...new Set(rows.map((r) => r.ownerId).filter((v): v is string => v !== null))]
  const shipIds = [...new Set(rows.map((r) => r.shipId).filter((v): v is string => v !== null))]

  const [ownerRows, shipRows, settings] = await Promise.all([
    ownerIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            clerkUserId: teamMemberships.clerkUserId,
            handle: teamMemberships.handle,
            displayName: teamMemberships.displayName,
            role: teamMemberships.role,
            scopes: teamMemberships.scopes,
            active: teamMemberships.active,
          })
          .from(teamMemberships)
          .where(inArray(teamMemberships.clerkUserId, ownerIds)),
    shipIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: ships.id,
            slug: ships.slug,
            name: ships.name,
            status: ships.status,
          })
          .from(ships)
          .where(inArray(ships.id, shipIds)),
    settingsOverride ? Promise.resolve(settingsOverride) : readLaunchSettings(db, now),
  ])

  const ownersByClerkId = Object.fromEntries(
    ownerRows.map((o) => [
      o.clerkUserId,
      {
        handle: o.handle,
        displayName: o.displayName,
        role: o.role,
        scopes: o.scopes,
        active: o.active,
      },
    ]),
  )
  const shipsById = Object.fromEntries(shipRows.map((s) => [s.id, s]))

  return {
    ownersByClerkId,
    shipsById,
    now,
    defaultTeaserDays: settings.defaultTeaserDays,
    settings,
  }
}

async function resolveOwnerIdByHandle(
  db: Database,
  handle: string | null | undefined,
): Promise<string | null> {
  if (!handle) return null
  const [member] = await db
    .select({ clerkUserId: teamMemberships.clerkUserId })
    .from(teamMemberships)
    .where(and(eq(teamMemberships.handle, handle.toLowerCase()), eq(teamMemberships.active, true)))
    .limit(1)
  if (!member) {
    throw new SignalRequestError(404, "not_found", `Active member @${handle} not found.`)
  }
  return member.clerkUserId
}

async function triggerAndRecordPurge(
  db: Database,
  row: Pick<LaunchRow, "id" | "slug" | "status" | "updatedAt">,
  actorId: string,
): Promise<LaunchPurgeResult> {
  const result = await notifyLaunchCardPurge({
    id: row.id,
    slug: row.slug,
    status: row.status as LaunchStatus,
    updatedAt: new Date(row.updatedAt).toISOString(),
  })
  if (result.attempted) {
    await db
      .insert(launchEvents)
      .values({
        launchId: row.id,
        actorId,
        kind: result.delivered ? "purge_sent" : "purge_failed",
        via: "system",
        metadata: { status: result.status, error: result.error },
      })
      .catch(() => {})
  }
  return result
}

function purgeSummary(result: LaunchPurgeResult | null) {
  if (!result) return null
  return { attempted: result.attempted, delivered: result.delivered, status: result.status }
}

/**
 * Public read-only feed for LaunchCard. Ignores authentication completely and projects only an
 * explicit allowlist of fields for `status = 'published'` rows.
 */
export async function listPublicLaunches(
  options: { includeEnded?: boolean; now?: Date } = {},
): Promise<PublicLaunchesFeedResponse> {
  const db = getDb()
  const now = options.now ?? new Date()
  const [rows, settings] = await Promise.all([
    db
      .select()
      .from(launches)
      .where(eq(launches.status, "published"))
      .orderBy(asc(launches.launchAt), desc(launches.priority), asc(launches.slug)),
    readLaunchSettings(db, now),
  ])

  const items = rows
    .filter(
      (row) =>
        options.includeEnded ||
        !isLaunchExpired(now, computeLaunchTiming(row, settings.defaultTeaserDays)),
    )
    .map((row) => projectPublicLaunch(row, settings.defaultTeaserDays))
    .filter((item): item is NonNullable<typeof item> => item !== null)

  return {
    schemaVersion: PUBLIC_LAUNCHES_SCHEMA_VERSION,
    generatedAt: now.toISOString(),
    launches: items,
  }
}

export async function getSignalLaunchSettings(
  viewer: SignalViewerRecord,
): Promise<SignalLaunchSettingsResponse> {
  requireActiveViewer(viewer)
  const db = getDb()
  const settings = await readLaunchSettings(db, new Date())
  return {
    settings,
    canEdit: isCoreSignalViewer(viewer),
    untrustedContent: true,
  }
}

export async function updateSignalLaunchSettings(
  viewer: SignalViewerRecord,
  input: UpdateSignalLaunchSettingsRequest,
): Promise<SignalLaunchSettingsMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()

  await db
    .insert(launchSettings)
    .values({ id: 1, defaultTeaserDays: LAUNCH_DEFAULT_TEASER_DAYS })
    .onConflictDoNothing()

  const [updated] = await db
    .update(launchSettings)
    .set({
      defaultTeaserDays: input.defaultTeaserDays,
      version: sql`${launchSettings.version} + 1`,
      updatedBy: viewer.handle,
      updatedAt: now.toISOString(),
    })
    .where(and(eq(launchSettings.id, 1), eq(launchSettings.version, input.expectedVersion)))
    .returning()

  if (!updated) {
    throw new SignalRequestError(
      409,
      "version_conflict",
      "Launch settings changed. Refresh and retry.",
    )
  }

  const projected = projectLaunchSettings(updated)
  const purge = await notifyLaunchCardPurge({
    scope: "settings",
    defaultTeaserDays: projected.defaultTeaserDays,
    updatedAt: projected.updatedAt,
  })

  return {
    settings: projected,
    purge: purgeSummary(purge),
    untrustedContent: true,
  }
}

export async function listSignalLaunches(
  viewer: SignalViewerRecord,
  scope: "upcoming" | "all" = "upcoming",
): Promise<SignalLaunchListResponse> {
  requireActiveViewer(viewer)
  const db = getDb()
  const now = new Date()
  const core = isCoreSignalViewer(viewer)

  const [rows, settings] = await Promise.all([
    db
      .select()
      .from(launches)
      .where(core ? undefined : eq(launches.status, "published"))
      .orderBy(
        sql`${launches.launchAt} asc nulls last`,
        desc(launches.priority),
        asc(launches.slug),
      ),
    readLaunchSettings(db, now),
  ])

  const cutoffMs = now.getTime() - 7 * 24 * 3_600_000
  const filtered =
    scope === "all"
      ? rows
      : rows.filter((row) => {
          if (row.status === "dropped") return false
          const timing = computeLaunchTiming(row, settings.defaultTeaserDays)
          if (!timing.recapUntil) return true
          return Date.parse(timing.recapUntil) >= cutoffMs
        })

  const context = await loadProjectionContext(db, filtered, now, settings)
  return {
    launches: filtered.map((row) => projectLaunchForViewer(viewer, row, context)),
    settings,
    canEdit: core,
    untrustedContent: true,
  }
}

export async function getSignalLaunch(
  viewer: SignalViewerRecord,
  slug: string,
): Promise<SignalLaunchDetailResponse> {
  requireActiveViewer(viewer)
  const db = getDb()
  const now = new Date()
  const [row] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!row || !canReadLaunch(viewer, row)) {
    throw new SignalRequestError(404, "not_found", "Launch not found.")
  }

  const core = isCoreSignalViewer(viewer)
  const [context, eventRows, linkRows] = await Promise.all([
    loadProjectionContext(db, [row], now),
    core
      ? db
          .select()
          .from(launchEvents)
          .where(eq(launchEvents.launchId, row.id))
          .orderBy(desc(launchEvents.createdAt))
          .limit(50)
      : Promise.resolve([]),
    db
      .select({ signalId: launchSignals.signalId })
      .from(launchSignals)
      .where(eq(launchSignals.launchId, row.id)),
  ])

  const actorIds = [
    ...new Set(eventRows.map((e) => e.actorId).filter((id) => id !== LAUNCH_SYSTEM_AUTHOR_ID)),
  ]
  const actorMembers =
    actorIds.length === 0
      ? []
      : await db
          .select({
            clerkUserId: teamMemberships.clerkUserId,
            handle: teamMemberships.handle,
            displayName: teamMemberships.displayName,
          })
          .from(teamMemberships)
          .where(inArray(teamMemberships.clerkUserId, actorIds))
  const actorMap = new Map(actorMembers.map((m) => [m.clerkUserId, m]))

  const events: SignalLaunchEvent[] = eventRows.map((event) => {
    const actor =
      event.actorId === LAUNCH_SYSTEM_AUTHOR_ID ? LAUNCH_SYSTEM_MEMBER : actorMap.get(event.actorId)
    return {
      id: event.id,
      launchId: event.launchId,
      actorHandle: actor?.handle ?? "unknown",
      actorName: actor?.displayName ?? "Unknown member",
      kind: event.kind as LaunchEventKind,
      via: event.via as SignalVia,
      metadata: event.metadata ?? null,
      createdAt: new Date(event.createdAt).toISOString(),
    }
  })

  let relatedSignals: SignalSummary[] = []
  const signalIds = linkRows.map((l) => l.signalId)
  if (signalIds.length > 0) {
    const signalRows = await db
      .select()
      .from(signals)
      .where(inArray(signals.id, signalIds))
      .orderBy(desc(signals.createdAt))
    const visible = signalRows.filter((s) =>
      canSeeSignal(
        { clerkUserId: viewer.clerkUserId, active: viewer.active, scopes: viewer.scopes },
        {
          authorId: s.authorId,
          ownerId: s.ownerId,
          audienceIds: s.audienceIds,
          scope: s.scope as "core",
        },
      ),
    )
    relatedSignals = await summarizeSignals(viewer, visible)
  }

  return {
    launch: projectLaunchForViewer(viewer, row, context),
    events,
    relatedSignals,
    settings: context.settings,
    canEdit: isCoreSignalViewer(viewer),
    untrustedContent: true,
  }
}

export async function createSignalLaunch(
  viewer: SignalViewerRecord,
  input: CreateSignalLaunchRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const ownerId = await resolveOwnerIdByHandle(db, input.ownerHandle)
  const targetDate = input.targetDate ?? null
  const launchAt = targetDate ? productHuntLaunchAt(targetDate).toISOString() : null
  const id = launchId()

  try {
    await db.batch([
      db.insert(launches).values({
        id,
        slug: input.slug,
        name: input.name,
        status: "draft",
        origin: input.via === "cli" || input.via === "tui" ? "cli" : "manual",
        targetDate,
        launchAt,
        eventAt: input.eventAt ?? null,
        eventUrl: input.eventUrl ?? null,
        logoUrl: input.logoUrl ?? null,
        coverUrl: input.coverUrl ?? null,
        accentColor: input.accentColor ?? null,
        taglineEs: input.taglineEs ?? null,
        taglineEn: input.taglineEn ?? null,
        descriptionEs: input.descriptionEs ?? null,
        descriptionEn: input.descriptionEn ?? null,
        websiteUrl: input.websiteUrl ?? null,
        teaserUrl: input.teaserUrl ?? null,
        productHuntUrl: input.productHuntUrl ?? null,
        repoUrl: input.repoUrl ?? null,
        teaserDays: input.teaserDays ?? null,
        recapHours: input.recapHours ?? null,
        priority: input.priority,
        ownerId,
        makerName: input.makerName ?? null,
        notes: input.notes ?? null,
      }),
      db.insert(launchEvents).values({
        launchId: id,
        actorId: viewer.clerkUserId,
        kind: "created",
        via: input.via,
        metadata: { slug: input.slug },
      }),
    ])
  } catch (error) {
    if (pgCode(error) === "23505") {
      throw new SignalRequestError(409, "conflict", "A launch with this slug already exists.")
    }
    throw error
  }

  const [created] = await db.select().from(launches).where(eq(launches.id, id)).limit(1)
  if (!created) throw new Error("Launch was not stored")
  const context = await loadProjectionContext(db, [created], now)
  return {
    launch: projectLaunchForViewer(viewer, created, context),
    purge: null,
    untrustedContent: true,
  }
}

export async function updateSignalLaunch(
  viewer: SignalViewerRecord,
  slug: string,
  input: UpdateSignalLaunchRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const [current] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!current) throw new SignalRequestError(404, "not_found", "Launch not found.")
  if (current.version !== input.expectedVersion) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  if (input.slug !== undefined && input.slug !== current.slug && current.publishedAt !== null) {
    throw new SignalRequestError(
      409,
      "slug_locked",
      "The slug is locked after the first publish so LaunchCard links and metrics keep working.",
    )
  }

  const ownerId =
    input.ownerHandle === undefined
      ? current.ownerId
      : await resolveOwnerIdByHandle(db, input.ownerHandle)

  const nextTargetDate = input.targetDate === undefined ? current.targetDate : input.targetDate
  const nextLaunchAt =
    input.targetDate === undefined
      ? current.launchAt
      : nextTargetDate
        ? productHuntLaunchAt(nextTargetDate).toISOString()
        : null

  const merged = {
    slug: input.slug ?? current.slug,
    name: input.name ?? current.name,
    targetDate: nextTargetDate,
    launchAt: nextLaunchAt,
    eventAt: input.eventAt === undefined ? current.eventAt : input.eventAt,
    eventUrl: input.eventUrl === undefined ? current.eventUrl : input.eventUrl,
    logoUrl: input.logoUrl === undefined ? current.logoUrl : input.logoUrl,
    coverUrl: input.coverUrl === undefined ? current.coverUrl : input.coverUrl,
    accentColor: input.accentColor === undefined ? current.accentColor : input.accentColor,
    taglineEs: input.taglineEs === undefined ? current.taglineEs : input.taglineEs,
    taglineEn: input.taglineEn === undefined ? current.taglineEn : input.taglineEn,
    descriptionEs: input.descriptionEs === undefined ? current.descriptionEs : input.descriptionEs,
    descriptionEn: input.descriptionEn === undefined ? current.descriptionEn : input.descriptionEn,
    websiteUrl: input.websiteUrl === undefined ? current.websiteUrl : input.websiteUrl,
    teaserUrl: input.teaserUrl === undefined ? current.teaserUrl : input.teaserUrl,
    productHuntUrl:
      input.productHuntUrl === undefined ? current.productHuntUrl : input.productHuntUrl,
    repoUrl: input.repoUrl === undefined ? current.repoUrl : input.repoUrl,
    teaserDays: input.teaserDays === undefined ? current.teaserDays : input.teaserDays,
    recapHours: input.recapHours === undefined ? current.recapHours : input.recapHours,
    priority: input.priority ?? current.priority,
    ownerId,
    makerName: input.makerName === undefined ? current.makerName : input.makerName,
    notes: input.notes === undefined ? current.notes : input.notes,
  }

  if (current.status === "published") {
    const missing = missingForLaunchPublish(merged)
    if (missing.length > 0) {
      throw new SignalRequestError(
        422,
        "publish_gate_failed",
        `Pause the launch before removing required fields: ${missing.join(", ")}.`,
      )
    }
  }

  let updated: LaunchRow | undefined
  try {
    const rows = await db
      .update(launches)
      .set({
        ...merged,
        version: current.version + 1,
        updatedAt: now.toISOString(),
      })
      .where(and(eq(launches.id, current.id), eq(launches.version, input.expectedVersion)))
      .returning()
    updated = rows[0]
  } catch (error) {
    if (pgCode(error) === "23505") {
      throw new SignalRequestError(409, "conflict", "A launch with this slug already exists.")
    }
    throw error
  }

  if (!updated) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  await db.insert(launchEvents).values({
    launchId: updated.id,
    actorId: viewer.clerkUserId,
    kind: "updated",
    via: input.via,
    metadata: { version: updated.version },
  })

  if (!hasLaunchDateDrift(updated)) {
    await closeOpenMilestoneSignals(db, updated.id, "drift", "done", "Fecha alineada.", now)
  }

  const purge =
    updated.status === "published"
      ? await triggerAndRecordPurge(db, updated, viewer.clerkUserId)
      : null

  const context = await loadProjectionContext(db, [updated], now)
  return {
    launch: projectLaunchForViewer(viewer, updated, context),
    purge: purgeSummary(purge),
    untrustedContent: true,
  }
}

export async function publishSignalLaunch(
  viewer: SignalViewerRecord,
  slug: string,
  input: LaunchVersionActionRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const [current] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!current) throw new SignalRequestError(404, "not_found", "Launch not found.")
  if (current.version !== input.expectedVersion) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }
  if (current.status === "dropped") {
    throw new SignalRequestError(409, "invalid_transition", "Restore a dropped launch first.")
  }
  const missing = missingForLaunchPublish(current)
  if (missing.length > 0) {
    throw new SignalRequestError(
      422,
      "publish_gate_failed",
      `Missing required fields to publish: ${missing.join(", ")}.`,
    )
  }

  const launchAt = current.launchAt ?? productHuntLaunchAt(current.targetDate!).toISOString()
  const [updated] = await db
    .update(launches)
    .set({
      status: "published",
      launchAt,
      publishedAt: current.publishedAt ?? now.toISOString(),
      publishedBy: current.publishedBy ?? viewer.handle,
      version: current.version + 1,
      updatedAt: now.toISOString(),
    })
    .where(and(eq(launches.id, current.id), eq(launches.version, input.expectedVersion)))
    .returning()

  if (!updated) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  await db.insert(launchEvents).values({
    launchId: updated.id,
    actorId: viewer.clerkUserId,
    kind: "published",
    via: input.via,
    metadata: { version: updated.version },
  })

  const purge = await triggerAndRecordPurge(db, updated, viewer.clerkUserId)
  const context = await loadProjectionContext(db, [updated], now)
  return {
    launch: projectLaunchForViewer(viewer, updated, context),
    purge: purgeSummary(purge),
    untrustedContent: true,
  }
}

export async function pauseSignalLaunch(
  viewer: SignalViewerRecord,
  slug: string,
  input: LaunchVersionActionRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const [current] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!current) throw new SignalRequestError(404, "not_found", "Launch not found.")
  if (current.version !== input.expectedVersion) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }
  if (current.status !== "published") {
    throw new SignalRequestError(
      409,
      "invalid_transition",
      "Only a published launch can be paused.",
    )
  }

  const [updated] = await db
    .update(launches)
    .set({
      status: "paused",
      version: current.version + 1,
      updatedAt: now.toISOString(),
    })
    .where(and(eq(launches.id, current.id), eq(launches.version, input.expectedVersion)))
    .returning()

  if (!updated) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  await db.insert(launchEvents).values({
    launchId: updated.id,
    actorId: viewer.clerkUserId,
    kind: "paused",
    via: input.via,
    metadata: { version: updated.version },
  })

  const purge = await triggerAndRecordPurge(db, updated, viewer.clerkUserId)
  const context = await loadProjectionContext(db, [updated], now)
  return {
    launch: projectLaunchForViewer(viewer, updated, context),
    purge: purgeSummary(purge),
    untrustedContent: true,
  }
}

export async function dropSignalLaunch(
  viewer: SignalViewerRecord,
  slug: string,
  input: DropSignalLaunchRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const [current] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!current) throw new SignalRequestError(404, "not_found", "Launch not found.")
  if (current.version !== input.expectedVersion) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }
  if (current.status === "dropped") {
    throw new SignalRequestError(409, "invalid_transition", "This launch is already dropped.")
  }

  const wasPublished = current.status === "published"
  const [updated] = await db
    .update(launches)
    .set({
      status: "dropped",
      droppedAt: now.toISOString(),
      dropReason: input.reason,
      version: current.version + 1,
      updatedAt: now.toISOString(),
    })
    .where(and(eq(launches.id, current.id), eq(launches.version, input.expectedVersion)))
    .returning()

  if (!updated) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  await db.insert(launchEvents).values({
    launchId: updated.id,
    actorId: viewer.clerkUserId,
    kind: "dropped",
    via: input.via,
    metadata: { reason: input.reason, version: updated.version },
  })

  await Promise.all([
    closeOpenMilestoneSignals(db, updated.id, "drift", "cancel", "Lanzamiento descartado.", now),
    closeOpenMilestoneSignals(db, updated.id, "ship", "cancel", "Lanzamiento descartado.", now),
  ])

  const purge = wasPublished ? await triggerAndRecordPurge(db, updated, viewer.clerkUserId) : null
  const context = await loadProjectionContext(db, [updated], now)
  return {
    launch: projectLaunchForViewer(viewer, updated, context),
    purge: purgeSummary(purge),
    untrustedContent: true,
  }
}

export async function restoreSignalLaunch(
  viewer: SignalViewerRecord,
  slug: string,
  input: LaunchVersionActionRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const [current] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!current) throw new SignalRequestError(404, "not_found", "Launch not found.")
  if (current.version !== input.expectedVersion) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }
  if (current.status !== "dropped") {
    throw new SignalRequestError(
      409,
      "invalid_transition",
      "Only a dropped launch can be restored.",
    )
  }

  const [updated] = await db
    .update(launches)
    .set({
      status: "draft",
      droppedAt: null,
      dropReason: null,
      version: current.version + 1,
      updatedAt: now.toISOString(),
    })
    .where(and(eq(launches.id, current.id), eq(launches.version, input.expectedVersion)))
    .returning()

  if (!updated) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  await db.insert(launchEvents).values({
    launchId: updated.id,
    actorId: viewer.clerkUserId,
    kind: "restored",
    via: input.via,
    metadata: { version: updated.version },
  })

  const context = await loadProjectionContext(db, [updated], now)
  return {
    launch: projectLaunchForViewer(viewer, updated, context),
    purge: null,
    untrustedContent: true,
  }
}

export async function linkSignalLaunchShip(
  viewer: SignalViewerRecord,
  slug: string,
  input: LinkSignalLaunchShipRequest,
): Promise<SignalLaunchMutationResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const now = new Date()
  const [current] = await db.select().from(launches).where(eq(launches.slug, slug)).limit(1)
  if (!current) throw new SignalRequestError(404, "not_found", "Launch not found.")
  if (current.version !== input.expectedVersion) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  let shipId: string | null = null
  let shipStatus: string | null = null
  if (input.shipSlug) {
    const [ship] = await db
      .select({ id: ships.id, status: ships.status })
      .from(ships)
      .where(eq(ships.slug, input.shipSlug))
      .limit(1)
    if (!ship) throw new SignalRequestError(404, "not_found", "Ship not found.")
    if (ship.status !== "published") {
      throw new SignalRequestError(
        422,
        "ship_not_published",
        "Only a published Ship can be linked to a launch.",
      )
    }
    shipId = ship.id
    shipStatus = ship.status
  }

  const [updated] = await db
    .update(launches)
    .set({
      shipId,
      shipLinkMode: shipId ? "manual" : null,
      version: current.version + 1,
      updatedAt: now.toISOString(),
    })
    .where(and(eq(launches.id, current.id), eq(launches.version, input.expectedVersion)))
    .returning()

  if (!updated) {
    throw new SignalRequestError(409, "version_conflict", "This launch changed. Refresh and retry.")
  }

  await db.insert(launchEvents).values({
    launchId: updated.id,
    actorId: viewer.clerkUserId,
    kind: "ship_linked",
    via: input.via,
    metadata: { shipSlug: input.shipSlug ?? null, mode: shipId ? "manual" : null },
  })

  if (shipStatus === "published") {
    await closeOpenMilestoneSignals(
      db,
      updated.id,
      "ship",
      "done",
      `Ship ${input.shipSlug} vinculado.`,
      now,
    )
  }

  const context = await loadProjectionContext(db, [updated], now)
  return {
    launch: projectLaunchForViewer(viewer, updated, context),
    purge: null,
    untrustedContent: true,
  }
}

async function closeOpenMilestoneSignals(
  db: Database,
  launchIdValue: string,
  milestone: "launch_day" | "ship" | "drift",
  resolution: "done" | "cancel",
  note: string,
  now: Date,
): Promise<void> {
  const linked = await db
    .select({ signalId: launchSignals.signalId })
    .from(launchSignals)
    .where(and(eq(launchSignals.launchId, launchIdValue), eq(launchSignals.milestone, milestone)))
  for (const item of linked) {
    await resolveSystemLaunchSignal(db, item.signalId, resolution, note, now).catch(() => {})
  }
}

export async function listLaunchSyncRuns(
  viewer: SignalViewerRecord,
  limit = 10,
): Promise<LaunchSyncRunsListResponse> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const capped = Math.max(1, Math.min(limit, 50))
  const rows = await db
    .select()
    .from(launchSyncRuns)
    .orderBy(desc(launchSyncRuns.startedAt))
    .limit(capped)
  return {
    runs: rows.map(toSyncRun),
    untrustedContent: true,
  }
}

export async function consumeManualLaunchSyncLimit(
  viewer: SignalViewerRecord,
  now: Date = new Date(),
): Promise<boolean> {
  requireCoreLaunchEditor(viewer)
  const db = getDb()
  const cutoff = new Date(now.getTime() - 60_000).toISOString()
  const [recent] = await db
    .select({ id: launchSyncRuns.id })
    .from(launchSyncRuns)
    .where(
      and(
        eq(launchSyncRuns.trigger, "manual"),
        eq(launchSyncRuns.actorId, viewer.clerkUserId),
        sql`${launchSyncRuns.startedAt} > ${cutoff}::timestamptz`,
      ),
    )
    .limit(1)
  return recent === undefined
}

function toSyncRun(row: typeof launchSyncRuns.$inferSelect): LaunchSyncRun {
  return {
    id: row.id,
    trigger: row.trigger as LaunchSyncTrigger,
    actorId: row.actorId,
    startedAt: new Date(row.startedAt).toISOString(),
    finishedAt: row.finishedAt ? new Date(row.finishedAt).toISOString() : null,
    status: row.status as LaunchSyncStatus,
    lumaStatus: row.lumaStatus as LaunchSourceStatus,
    launchcardStatus: row.launchcardStatus as LaunchSourceStatus,
    counts: row.counts ?? {},
    signalsEmitted: row.signalsEmitted,
    error: row.error,
  }
}

export async function syncSignalLaunches(input: {
  trigger: LaunchSyncTrigger
  actorId: string | null
  dryRun: boolean
  bootstrapLaunchCardKey?: string
  fetchImpl?: typeof fetch
  now?: Date
}): Promise<LaunchSyncResponse> {
  const db = getDb()
  const now = input.now ?? new Date()
  const startedAt = now.toISOString()
  const fetchImpl = input.fetchImpl ?? fetch
  const bootstrapKey = input.bootstrapLaunchCardKey ?? process.env.LAUNCHCARD_BOOTSTRAP_KEY

  const [lumaSettled, lcSettled] = await Promise.allSettled([
    fetchLumaCrafterLaunches(fetchImpl),
    fetchLaunchCardBootstrap(bootstrapKey, fetchImpl),
  ])

  const lumaResult =
    lumaSettled.status === "fulfilled"
      ? lumaSettled.value
      : { status: "http_error" as const, items: [], dropped: 0, error: "Luma fetch threw" }
  const lcResult =
    lcSettled.status === "fulfilled"
      ? lcSettled.value
      : { status: "http_error" as const, items: [], dropped: 0, error: "LaunchCard fetch threw" }

  const [existing, settings] = await Promise.all([
    db.select().from(launches),
    readLaunchSettings(db, now),
  ])
  const byLumaId = new Map(
    existing.filter((r) => r.lumaEventId !== null).map((r) => [r.lumaEventId!, r]),
  )
  const bySlug = new Map(existing.map((r) => [r.slug, r]))
  const takenSlugs = new Set(existing.map((r) => r.slug))

  const counts: Record<string, number> = {
    lumaFetched: lumaResult.items.length,
    lumaDropped: lumaResult.dropped,
    lumaCreated: 0,
    lumaUpdated: 0,
    lumaErrors: 0,
    launchcardFetched: lcResult.items.length,
    launchcardBootstrapped: 0,
    shipsLinked: 0,
    purgesSent: 0,
    signalErrors: 0,
  }

  const publishedToPurge = new Map<string, LaunchRow>()
  const claimedIds = new Set<string>(
    existing.filter((r) => r.lumaEventId !== null).map((r) => r.id),
  )

  const publicProjectionChanged = (before: LaunchRow, after: LaunchRow): boolean => {
    if (after.status !== "published") return false
    return (
      JSON.stringify(projectPublicLaunch(before, settings.defaultTeaserDays)) !==
      JSON.stringify(projectPublicLaunch(after, settings.defaultTeaserDays))
    )
  }

  // 1. Sync Luma featured events idempotently by luma_event_id.
  if (lumaResult.status === "ok") {
    for (const item of lumaResult.items) {
      try {
        let target = byLumaId.get(item.lumaEventId)
        if (!target) {
          const needle = compactLaunchName(item.name)
          const candidates = existing.filter(
            (row) =>
              row.lumaEventId === null &&
              !claimedIds.has(row.id) &&
              compactLaunchName(row.name) === needle &&
              needle.length > 0,
          )
          if (candidates.length === 1) target = candidates[0]
        }

        const civilLima = limaDay(item.eventAt)
        if (target) {
          claimedIds.add(target.id)
          const eventChanged =
            target.lumaEventId !== item.lumaEventId ||
            (target.eventAt ? new Date(target.eventAt).toISOString() : null) !== item.eventAt ||
            target.eventUrl !== item.eventUrl
          const fillDate = target.targetDate === null
          const fillCover = target.coverUrl === null && item.coverUrl !== null
          const fillAccent = target.accentColor === null && item.accentColor !== null
          if (eventChanged || fillDate || fillCover || fillAccent) {
            counts.lumaUpdated += 1
            if (!input.dryRun) {
              const nextTargetDate = fillDate ? civilLima : target.targetDate
              const nextLaunchAt =
                fillDate && nextTargetDate
                  ? productHuntLaunchAt(nextTargetDate).toISOString()
                  : target.launchAt
              const [updated] = await db
                .update(launches)
                .set({
                  lumaEventId: item.lumaEventId,
                  eventAt: item.eventAt,
                  eventUrl: item.eventUrl,
                  targetDate: nextTargetDate,
                  launchAt: nextLaunchAt,
                  coverUrl: fillCover ? item.coverUrl : target.coverUrl,
                  accentColor: fillAccent ? item.accentColor : target.accentColor,
                  version: sql`${launches.version} + 1`,
                  updatedAt: now.toISOString(),
                })
                .where(and(eq(launches.id, target.id), eq(launches.version, target.version)))
                .returning()
              if (updated) {
                await db.insert(launchEvents).values({
                  launchId: updated.id,
                  actorId: LAUNCH_SYSTEM_AUTHOR_ID,
                  kind: "luma_synced",
                  via: "system",
                  metadata: { lumaEventId: item.lumaEventId, eventAt: item.eventAt },
                })
                byLumaId.set(item.lumaEventId, updated)
                bySlug.set(updated.slug, updated)
                if (publicProjectionChanged(target, updated)) {
                  publishedToPurge.set(updated.id, updated)
                }
              }
            }
          }
        } else {
          counts.lumaCreated += 1
          const slug = allocateUniqueSlug(slugFromLaunchName(item.name), takenSlugs)
          takenSlugs.add(slug)
          if (!input.dryRun) {
            const id = launchId()
            const launchAt = productHuntLaunchAt(civilLima).toISOString()
            const [created] = await db
              .insert(launches)
              .values({
                id,
                slug,
                name: item.name,
                status: "draft",
                origin: "luma",
                targetDate: civilLima,
                launchAt,
                eventAt: item.eventAt,
                eventUrl: item.eventUrl,
                lumaEventId: item.lumaEventId,
                coverUrl: item.coverUrl,
                accentColor: item.accentColor,
              })
              .onConflictDoNothing()
              .returning()
            if (created) {
              await db.insert(launchEvents).values({
                launchId: created.id,
                actorId: LAUNCH_SYSTEM_AUTHOR_ID,
                kind: "luma_synced",
                via: "system",
                metadata: { lumaEventId: item.lumaEventId, created: true },
              })
              claimedIds.add(created.id)
              existing.push(created)
              byLumaId.set(item.lumaEventId, created)
              bySlug.set(created.slug, created)
            }
          }
        }
      } catch {
        counts.lumaErrors += 1
      }
    }
  }

  // 2. Optional one-way bootstrap from LaunchCard placement to backfill logo/copy without clobbering edits.
  if (lcResult.status === "ok") {
    for (const item of lcResult.items) {
      if ((LAUNCH_RESERVED_SLUGS as readonly string[]).includes(item.slug)) continue
      const target = bySlug.get(item.slug)
      const phDay = productHuntDay(item.launchAt)
      if (target) {
        const needsUpdate =
          (target.logoUrl === null && item.logoUrl !== null) ||
          (target.coverUrl === null && item.coverUrl !== null) ||
          (target.accentColor === null && item.accentColor !== null) ||
          (target.taglineEs === null && item.taglineEs !== null) ||
          (target.taglineEn === null && item.taglineEn !== null) ||
          (target.descriptionEs === null && item.descriptionEs !== null) ||
          (target.descriptionEn === null && item.descriptionEn !== null)
        if (needsUpdate) {
          counts.launchcardBootstrapped += 1
          if (!input.dryRun) {
            const [updated] = await db
              .update(launches)
              .set({
                logoUrl: target.logoUrl ?? item.logoUrl,
                coverUrl: target.coverUrl ?? item.coverUrl,
                accentColor: target.accentColor ?? item.accentColor,
                taglineEs: target.taglineEs ?? item.taglineEs,
                taglineEn: target.taglineEn ?? item.taglineEn,
                descriptionEs: target.descriptionEs ?? item.descriptionEs,
                descriptionEn: target.descriptionEn ?? item.descriptionEn,
                priority: target.priority === 0 ? item.priority : target.priority,
                version: sql`${launches.version} + 1`,
                updatedAt: now.toISOString(),
              })
              .where(and(eq(launches.id, target.id), eq(launches.version, target.version)))
              .returning()
            if (updated) {
              bySlug.set(updated.slug, updated)
              if (publicProjectionChanged(target, updated)) {
                publishedToPurge.set(updated.id, updated)
              }
            }
          }
        }
      } else {
        counts.launchcardBootstrapped += 1
        const slug = allocateUniqueSlug(item.slug, takenSlugs)
        takenSlugs.add(slug)
        if (!input.dryRun) {
          const id = launchId()
          const [created] = await db
            .insert(launches)
            .values({
              id,
              slug,
              name: item.name,
              status: "draft",
              origin: "launchcard",
              targetDate: phDay,
              launchAt: item.launchAt,
              logoUrl: item.logoUrl,
              coverUrl: item.coverUrl,
              accentColor: item.accentColor,
              taglineEs: item.taglineEs,
              taglineEn: item.taglineEn,
              descriptionEs: item.descriptionEs,
              descriptionEn: item.descriptionEn,
              priority: item.priority,
            })
            .onConflictDoNothing()
            .returning()
          if (created) {
            existing.push(created)
            bySlug.set(created.slug, created)
          }
        }
      }
    }
  }

  // 3. Auto-link published Ships matching slug only while shipId is still empty.
  const currentRows = input.dryRun ? existing : await db.select().from(launches)
  const unlinkedSlugs = currentRows.filter((r) => r.shipId === null).map((r) => r.slug)
  if (unlinkedSlugs.length > 0) {
    const matchingShips = await db
      .select({ id: ships.id, slug: ships.slug })
      .from(ships)
      .where(and(eq(ships.status, "published"), inArray(ships.slug, unlinkedSlugs)))
    const shipBySlug = new Map(matchingShips.map((s) => [s.slug, s.id]))
    for (const row of currentRows) {
      if (row.shipId !== null) continue
      const matchId = shipBySlug.get(row.slug)
      if (!matchId) continue
      if (input.dryRun) {
        counts.shipsLinked += 1
        continue
      }
      const [linked] = await db
        .update(launches)
        .set({
          shipId: matchId,
          shipLinkMode: "auto",
          version: sql`${launches.version} + 1`,
          updatedAt: now.toISOString(),
        })
        .where(and(eq(launches.id, row.id), isNull(launches.shipId)))
        .returning({ id: launches.id })
      if (!linked) continue
      counts.shipsLinked += 1
      await db.insert(launchEvents).values({
        launchId: row.id,
        actorId: LAUNCH_SYSTEM_AUTHOR_ID,
        kind: "ship_linked",
        via: "system",
        metadata: { shipSlug: row.slug, mode: "auto" },
      })
      await closeOpenMilestoneSignals(
        db,
        row.id,
        "ship",
        "done",
        `Ship ${row.slug} detectado.`,
        now,
      )
    }
  }

  // 4. Purge LaunchCard if any published launch changed its public projection.
  if (!input.dryRun) {
    for (const row of publishedToPurge.values()) {
      const result = await triggerAndRecordPurge(db, row, LAUNCH_SYSTEM_AUTHOR_ID)
      if (result.delivered) counts.purgesSent += 1
    }
  }

  // 5. Plan & emit deduplicated milestone signals, isolating per-signal errors.
  const finalRows = input.dryRun ? currentRows : await db.select().from(launches)
  const [context, existingSignalLinks] = await Promise.all([
    loadProjectionContext(db, finalRows, now, settings),
    db.select().from(launchSignals),
  ])
  const existingKeys = new Set(
    existingSignalLinks.map((link) =>
      launchSignalKey(
        link.launchId,
        link.milestone as "launch_day" | "ship" | "drift",
        link.discriminator,
      ),
    ),
  )

  const plan = planLaunchMilestones({
    rows: finalRows,
    ownersByClerkId: context.ownersByClerkId,
    shipsById: context.shipsById,
    existingKeys,
    now,
    defaultTeaserDays: context.defaultTeaserDays,
  })

  let signalsEmitted = 0
  if (!input.dryRun && !plan.budgetExceeded) {
    for (const planned of plan.planned) {
      try {
        const created = await createLaunchSystemSignal(
          db,
          {
            launchId: planned.launchId,
            milestone: planned.milestone,
            discriminator: planned.discriminator,
            toKind: planned.toKind,
            toTarget: planned.toTarget,
            ask: planned.ask,
            title: planned.title,
            body: planned.body,
            sourceUrl: launchSourceUrl(planned.slug),
            dueAt: planned.dueAt,
          },
          now,
        )
        if (created) signalsEmitted += 1
      } catch {
        counts.signalErrors += 1
      }
    }
  } else if (input.dryRun) {
    counts.signalsPlanned = plan.budgetExceeded ? 0 : plan.planned.length
  }

  const lumaFailed = lumaResult.status !== "ok" && lumaResult.status !== "skipped"
  const lcFailed = lcResult.status !== "ok" && lcResult.status !== "skipped"
  const hadItemErrors = counts.lumaErrors > 0 || counts.signalErrors > 0
  const errorMessage = plan.budgetExceeded
    ? `signal_budget_exceeded (${plan.skippedCount} planned)`
    : [lumaResult.error, lcResult.error].filter(Boolean).join("; ").slice(0, 500) || null

  let status: LaunchSyncStatus
  if (input.dryRun) status = "dry_run"
  else if (lumaFailed && (lcFailed || lcResult.status === "skipped")) status = "failed"
  else if (lumaFailed || lcFailed || plan.budgetExceeded || hadItemErrors) status = "partial"
  else status = "ok"

  const finishedAt = new Date().toISOString()

  if (input.dryRun) {
    return {
      run: {
        id: randomUUID(),
        trigger: input.trigger,
        actorId: input.actorId,
        startedAt,
        finishedAt,
        status,
        lumaStatus: lumaResult.status,
        launchcardStatus: lcResult.status,
        counts,
        signalsEmitted: 0,
        error: errorMessage,
      },
      dryRun: true,
      untrustedContent: true,
    }
  }

  const [savedRun] = await db
    .insert(launchSyncRuns)
    .values({
      trigger: input.trigger,
      actorId: input.actorId,
      startedAt,
      finishedAt,
      status,
      lumaStatus: lumaResult.status,
      launchcardStatus: lcResult.status,
      counts,
      signalsEmitted,
      error: errorMessage,
    })
    .returning()

  if (!savedRun) throw new Error("Launch sync run was not recorded")
  return {
    run: toSyncRun(savedRun),
    dryRun: false,
    untrustedContent: true,
  }
}
