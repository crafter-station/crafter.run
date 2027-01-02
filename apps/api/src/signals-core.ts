import {
  type PublishSignalMeetingRequest,
  type PublishSignalMeetingResponse,
  type SignalAsset,
  type SignalAssetResponse,
  type SignalInventoryListResponse,
  type SignalMeetingDetailResponse,
  type SignalMeetingSummary,
  type SignalMeetingsListResponse,
  type SignalScope,
  type SignalStatus,
  type SignalSummary,
  type UpsertSignalAssetRequest,
  signalAssetSchema,
} from "@crafter/contracts"
import { coreMeetings, signals, teamAssets } from "@crafter/db/schema"
import { asc, desc, eq, inArray, sql } from "drizzle-orm"

import {
  MAX_OPEN_INBOX_SIGNALS,
  SignalRequestError,
  createSignal,
  getDb,
  pgCode,
  summarizeSignals,
  viewerSignalsQuery,
  type SignalViewerRecord,
} from "./signals"
import { canSeeSignal, hasScope, matchesMeetingSourceUrl, webBaseUrl } from "./signals-policy"

export { isCoreMeetingSourceUrl, matchesMeetingSourceUrl } from "./signals-policy"

/** The fields of a membership that decide Core access; the rest of the record is irrelevant here. */
export type CoreSignalViewer = {
  active: boolean
  role: string
  scopes: readonly string[]
}

type AssetRow = typeof teamAssets.$inferSelect

/** Signals that can point at a meeting; closed ones stay linked so the history reads backwards. */
const RELATED_SIGNAL_STATUSES: readonly SignalStatus[] = [
  "open",
  "accepted",
  "done",
  "declined",
  "cancelled",
]

/** Core is the only role that reads meetings and writes inventory, and it fails closed. */
export function isCoreSignalViewer(viewer: CoreSignalViewer): boolean {
  return viewer.active && viewer.role === "core" && hasScope(viewer.scopes, "core")
}

export function canReadAsset(viewer: CoreSignalViewer, asset: { visibility: string }): boolean {
  if (!viewer.active) return false
  if (isCoreSignalViewer(viewer)) return true
  return asset.visibility === "public" || asset.visibility === "crew"
}

/**
 * `secretRef` names the password-manager item that holds the credential, so it is Core-only even
 * for an asset Crew is allowed to read.
 */
export function projectAssetForViewer(viewer: CoreSignalViewer, row: AssetRow): SignalAsset {
  return {
    slug: row.slug,
    kind: row.kind as SignalAsset["kind"],
    name: row.name,
    url: row.url,
    status: row.status as SignalAsset["status"],
    visibility: row.visibility as SignalAsset["visibility"],
    owner: row.owner,
    access: row.access,
    perk: row.perk,
    notes: row.notes,
    secretRef: isCoreSignalViewer(viewer) ? row.secretRef : null,
    verifiedAt: isoOrNull(row.verifiedAt),
    verifiedBy: row.verifiedBy,
    updatedAt: iso(row.updatedAt),
  }
}

/**
 * A row that predates the current contract must not take the whole inventory down with it: the
 * bad rows are dropped one by one and logged by field name, never by their slug or values.
 */
export function projectAssetsForViewer(
  viewer: CoreSignalViewer,
  rows: readonly AssetRow[],
): SignalAsset[] {
  const assets: SignalAsset[] = []
  for (const row of rows) {
    try {
      const parsed = signalAssetSchema.safeParse(projectAssetForViewer(viewer, row))
      if (parsed.success) {
        assets.push(parsed.data)
        continue
      }
      logInvalidRow(invalidRowPaths(parsed.error.issues))
    } catch {
      // A timestamp outside the ISO range cannot be projected either, so the row stays off the list.
      logInvalidRow(["row"])
    }
  }
  return assets
}

/** Column names only: the values of a Core-only asset never belong in a log line. */
function invalidRowPaths(issues: readonly { path: readonly PropertyKey[] }[]): string[] {
  return [...new Set(issues.map((issue) => String(issue.path[0] ?? "row")))]
}

function logInvalidRow(paths: string[]): void {
  console.error("inventory_row_invalid", { paths })
}

/** A stored row the contract cannot describe must fail before a write, never after it. */
function requireProjectableAsset(viewer: CoreSignalViewer, row: AssetRow): SignalAsset {
  try {
    const parsed = signalAssetSchema.safeParse(projectAssetForViewer(viewer, row))
    if (parsed.success) return parsed.data
  } catch {
    // Same outcome as a failed parse: the row is not describable, so nothing may be written.
  }
  throw new SignalRequestError(
    422,
    "invalid_asset",
    "This asset does not match the current inventory contract.",
  )
}

export function meetingSourceUrl(slug: string): string {
  return `${webBaseUrl()}/es/signals?section=meetings&meeting=${encodeURIComponent(slug)}`
}

function iso(value: string | Date): string {
  return new Date(value).toISOString()
}

function isoOrNull(value: string | null): string | null {
  return value === null ? null : iso(value)
}

function hasTranscriptValue(transcript: string | null): boolean {
  return transcript !== null && transcript.trim().length > 0
}

function meetingSummary(
  row: {
    slug: string
    title: string
    heldAt: string
    durationMinutes: number | null
    summary: string
    attendees: string[]
    updatedAt: string
  },
  hasTranscript: boolean,
): SignalMeetingSummary {
  return {
    slug: row.slug,
    title: row.title,
    heldAt: iso(row.heldAt),
    durationMinutes: row.durationMinutes,
    summary: row.summary,
    attendees: row.attendees,
    hasTranscript,
    updatedAt: iso(row.updatedAt),
  }
}

/** Meeting content never leaks to Crew: the whole surface answers the same 404 as `/core`. */
function requireCoreViewer(viewer: SignalViewerRecord): void {
  if (!isCoreSignalViewer(viewer)) throw new SignalRequestError(404, "not_found", "Not found.")
}

function requireCoreEditor(viewer: SignalViewerRecord): void {
  if (!isCoreSignalViewer(viewer))
    throw new SignalRequestError(403, "forbidden", "Only Core members can modify inventory.")
}

export async function listSignalMeetings(
  viewer: SignalViewerRecord,
): Promise<SignalMeetingsListResponse> {
  requireCoreViewer(viewer)
  const db = getDb()
  const rows = await db
    .select({
      slug: coreMeetings.slug,
      title: coreMeetings.title,
      heldAt: coreMeetings.heldAt,
      durationMinutes: coreMeetings.durationMinutes,
      summary: coreMeetings.summary,
      attendees: coreMeetings.attendees,
      updatedAt: coreMeetings.updatedAt,
      // The body and the transcript stay out of the list payload; only their existence travels.
      hasTranscript: sql<boolean>`coalesce(length(trim(${coreMeetings.transcript})), 0) > 0`.as(
        "has_transcript",
      ),
    })
    .from(coreMeetings)
    .orderBy(desc(coreMeetings.heldAt))
  return {
    meetings: rows.map((row) => meetingSummary(row, Boolean(row.hasTranscript))),
    untrustedContent: true,
  }
}

export async function getSignalMeeting(
  viewer: SignalViewerRecord,
  slug: string,
): Promise<SignalMeetingDetailResponse> {
  requireCoreViewer(viewer)
  const db = getDb()
  const [row] = await db.select().from(coreMeetings).where(eq(coreMeetings.slug, slug)).limit(1)
  if (!row) throw new SignalRequestError(404, "not_found", "Meeting not found.")
  return {
    meeting: {
      ...meetingSummary(row, hasTranscriptValue(row.transcript)),
      body: row.body,
      transcript: row.transcript,
      relatedSignals: await relatedSignalsForMeeting(viewer, slug),
    },
    untrustedContent: true,
  }
}

async function relatedSignalsForMeeting(
  viewer: SignalViewerRecord,
  slug: string,
): Promise<SignalSummary[]> {
  const db = getDb()
  const rows = await viewerSignalsQuery(
    db,
    viewer,
    RELATED_SIGNAL_STATUSES,
    MAX_OPEN_INBOX_SIGNALS,
    "action",
  )
  const policy = { clerkUserId: viewer.clerkUserId, active: viewer.active, scopes: viewer.scopes }
  return summarizeSignals(
    viewer,
    rows
      .filter((row) => canSeeSignal(policy, { ...row, scope: row.scope as SignalScope }))
      .filter((row) => matchesMeetingSourceUrl(row.sourceUrl, slug)),
  )
}

/**
 * Upsert by slug, then publish the native signal. The meeting is already stored when the signal is
 * attempted, so a duplicate notice, a replayed idempotency key or an empty Core roster only skips
 * the notice.
 */
export async function publishSignalMeeting(
  viewer: SignalViewerRecord,
  input: PublishSignalMeetingRequest,
): Promise<PublishSignalMeetingResponse> {
  requireCoreViewer(viewer)
  const db = getDb()
  const now = new Date().toISOString()
  const [existing] = await db
    .select({ slug: coreMeetings.slug })
    .from(coreMeetings)
    .where(eq(coreMeetings.slug, input.slug))
    .limit(1)
  const created = existing === undefined
  const [row] = await db
    .insert(coreMeetings)
    .values({
      slug: input.slug,
      title: input.title,
      heldAt: input.heldAt,
      durationMinutes: input.durationMinutes ?? null,
      summary: input.summary,
      attendees: input.attendees,
      body: input.body,
      transcript: input.transcript ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: coreMeetings.slug,
      set: {
        title: input.title,
        heldAt: input.heldAt,
        durationMinutes: input.durationMinutes ?? null,
        summary: input.summary,
        attendees: input.attendees,
        body: input.body,
        // An omitted transcript keeps the stored one; only an explicit `null` clears it.
        ...(input.transcript === undefined ? {} : { transcript: input.transcript }),
        updatedAt: now,
      },
    })
    .returning()
  if (!row) throw new Error("Meeting was not stored")

  const notificationSignal =
    input.notify === false ? null : await notifyMeetingPublished(viewer, input)

  return {
    meeting: meetingSummary(row, hasTranscriptValue(row.transcript)),
    created,
    notificationSignal,
    untrustedContent: true,
  }
}

async function notifyMeetingPublished(
  viewer: SignalViewerRecord,
  input: PublishSignalMeetingRequest,
): Promise<SignalSummary | null> {
  const db = getDb()
  const key = `meeting-pub-${input.slug}`
  // One notice per meeting, whoever publishes the summary: a second author never duplicates it.
  const [alreadySent] = await db
    .select({ id: signals.id })
    .from(signals)
    .where(eq(signals.idempotencyKey, key))
    .limit(1)
  if (alreadySent) return null
  try {
    const published = await createSignal(
      viewer,
      {
        toKind: "group",
        toTarget: "core",
        scope: "core",
        ask: "confirm",
        title: `Nueva reunión: ${input.title}`.slice(0, 200),
        body: (input.summary || input.body.slice(0, 500)).slice(0, 4000),
        sourceUrl: meetingSourceUrl(input.slug),
        dueAt: new Date(Date.now() + (input.dueHours ?? 72) * 3_600_000).toISOString(),
        via: input.via ?? "cli",
      },
      key,
    )
    return published.signal
  } catch (error) {
    if (error instanceof SignalRequestError) return null
    throw error
  }
}

export async function listSignalAssets(
  viewer: SignalViewerRecord,
): Promise<SignalInventoryListResponse> {
  if (!viewer.active) throw new SignalRequestError(404, "not_found", "Not found.")
  const db = getDb()
  const core = isCoreSignalViewer(viewer)
  const rows = await db
    .select()
    .from(teamAssets)
    // Crew rows are narrowed in SQL, so a `core` asset never leaves the database for them.
    .where(core ? undefined : inArray(teamAssets.visibility, ["public", "crew"]))
    .orderBy(asc(teamAssets.kind), asc(teamAssets.name))
  return {
    assets: projectAssetsForViewer(viewer, rows),
    canEdit: core,
    untrustedContent: true,
  }
}

function assetValues(input: UpsertSignalAssetRequest) {
  return {
    slug: input.slug,
    kind: input.kind,
    name: input.name,
    url: input.url ?? null,
    status: input.status,
    visibility: input.visibility,
    owner: input.owner ?? null,
    access: input.access,
    perk: input.perk ?? null,
    notes: input.notes ?? null,
    secretRef: input.secretRef ?? null,
  }
}

export async function createSignalAsset(
  viewer: SignalViewerRecord,
  input: UpsertSignalAssetRequest,
): Promise<SignalAssetResponse> {
  requireCoreEditor(viewer)
  const db = getDb()
  const [row] = await db
    .insert(teamAssets)
    .values(assetValues(input))
    .onConflictDoNothing({ target: teamAssets.slug })
    .returning()
  if (!row) throw new SignalRequestError(409, "conflict", "An asset with this slug already exists.")
  return { asset: projectAssetForViewer(viewer, row), untrustedContent: true }
}

export async function updateSignalAsset(
  viewer: SignalViewerRecord,
  slug: string,
  input: UpsertSignalAssetRequest,
): Promise<SignalAssetResponse> {
  requireCoreEditor(viewer)
  const db = getDb()
  let row: AssetRow | undefined
  try {
    const rows = await db
      .update(teamAssets)
      // `verifiedAt` and `verifiedBy` only move through the verify endpoint.
      .set({ ...assetValues(input), updatedAt: new Date().toISOString() })
      .where(eq(teamAssets.slug, slug))
      .returning()
    row = rows[0]
  } catch (error) {
    if (pgCode(error) === "23505")
      throw new SignalRequestError(409, "conflict", "An asset with this slug already exists.")
    throw error
  }
  if (!row) throw new SignalRequestError(404, "not_found", "Asset not found.")
  return { asset: projectAssetForViewer(viewer, row), untrustedContent: true }
}

export async function verifySignalAsset(
  viewer: SignalViewerRecord,
  slug: string,
): Promise<SignalAssetResponse> {
  requireCoreEditor(viewer)
  const db = getDb()
  const now = new Date().toISOString()
  const [existing] = await db.select().from(teamAssets).where(eq(teamAssets.slug, slug)).limit(1)
  if (!existing) throw new SignalRequestError(404, "not_found", "Asset not found.")
  // The response is the prospective row, so a row the contract cannot describe never gets written.
  const asset = requireProjectableAsset(viewer, {
    ...existing,
    verifiedAt: now,
    verifiedBy: viewer.handle,
    updatedAt: now,
  })
  const [row] = await db
    .update(teamAssets)
    .set({ verifiedAt: now, verifiedBy: viewer.handle, updatedAt: now })
    .where(eq(teamAssets.slug, slug))
    .returning({ slug: teamAssets.slug })
  if (!row) throw new SignalRequestError(404, "not_found", "Asset not found.")
  return { asset, untrustedContent: true }
}
