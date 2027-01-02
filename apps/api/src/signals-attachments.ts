import { createHash, randomBytes } from "node:crypto"

import { del, get, getDownloadUrl, head, issueSignedToken, presignUrl, put } from "@vercel/blob"
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client"
import {
  SIGNAL_ATTACHMENT_CLIENT_TOKEN_TTL_MS,
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_DOWNLOAD_URL_TTL_MS,
  SIGNAL_ATTACHMENT_MAX_BYTES,
  SIGNAL_ATTACHMENT_MAX_PER_SIGNAL,
  SIGNAL_ATTACHMENT_MAX_PER_UPLOADER_HOUR,
  SIGNAL_ATTACHMENT_MAX_SIGNAL_BYTES,
  SIGNAL_ATTACHMENT_MULTIPART_THRESHOLD_BYTES,
  SIGNAL_ATTACHMENT_PENDING_TTL_MS,
  SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS,
  SIGNAL_ATTACHMENT_PREVIEW_READ_BYTES,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  SIGNAL_ATTACHMENT_RETENTION_MS,
  type CreateSignalAttachmentUploadRequest,
  type CreateSignalAttachmentUploadResponse,
  type DeleteSignalAttachmentResponse,
  type SignalAttachment,
  type SignalAttachmentContext,
  type SignalAttachmentDownloadUrlResponse,
  type SignalAttachmentResponse,
} from "@crafter/contracts"
import type { Database } from "@crafter/db"
import { signalAttachments, signals } from "@crafter/db/schema"
import { and, asc, eq, inArray, isNotNull, isNull, lte, lt, ne, or, sql } from "drizzle-orm"

import {
  getDb,
  loadMembers,
  pgCode,
  policyViewer,
  refuseSignalsBot,
  SignalRequestError,
  toPolicySignal,
  type SignalViewerRecord,
} from "./signals"
import {
  AttachmentTypeUnsupportedError,
  buildAttachmentContentHeaders,
  buildAttachmentPathname,
  canAttachToSignal,
  canDeleteSignalAttachment,
  expectedAttachmentRecipients,
  extractAttachmentPreviewText,
  isAttachmentPurgeDue,
  isValidBlobStorageUrl,
  projectSignalAttachment,
  resolveAttachmentSpecOrThrow,
  resolveSignalsBlobToken,
  verifyAttachmentMagicBytes,
} from "./signals-attachments-policy"
import { canSeeSignal, type PolicySignal } from "./signals-policy"

type AttachmentRow = typeof signalAttachments.$inferSelect

export type AttachmentBlobDeps = {
  put: (
    pathname: string,
    body: Buffer | Uint8Array,
    options: {
      access: "private"
      token: string
      contentType: string
      addRandomSuffix: false
      allowOverwrite: false
    },
  ) => Promise<{ url: string; pathname: string; contentType: string }>
  head: (
    urlOrPathname: string,
    options: { token: string },
  ) => Promise<{ url: string; pathname: string; size: number; contentType: string }>
  get: (
    urlOrPathname: string,
    options: { access: "private"; token: string; useCache: false },
  ) => Promise<{ statusCode: number; stream: ReadableStream<Uint8Array> | null } | null>
  del: (urlOrPathname: string, options: { token: string }) => Promise<void>
  generateClientToken: (options: {
    token: string
    pathname: string
    maximumSizeInBytes: number
    allowedContentTypes: string[]
    validUntil: number
    addRandomSuffix: false
    allowOverwrite: false
  }) => Promise<string>
  issueSignedToken: (options: {
    token: string
    pathname: string
    operations: ["get"]
    validUntil: number
  }) => Promise<{ delegationToken: string; clientSigningToken: string; validUntil: number }>
  presignUrl: (
    signedToken: { delegationToken: string; clientSigningToken: string },
    options: {
      operation: "get"
      pathname: string
      access: "private"
      validUntil: number
      useCache: false
    },
  ) => Promise<{ presignedUrl: string }>
}

const defaultBlobDeps: AttachmentBlobDeps = {
  put: (pathname, body, options) => put(pathname, Buffer.from(body), options),
  head: (urlOrPathname, options) => head(urlOrPathname, options),
  get: (urlOrPathname, options) => get(urlOrPathname, options),
  del: (urlOrPathname, options) => del(urlOrPathname, options),
  generateClientToken: (options) => generateClientTokenFromReadWriteToken(options),
  issueSignedToken: (options) => issueSignedToken(options),
  presignUrl: (signedToken, options) => presignUrl(signedToken, options),
}

export type AttachmentRuntimeDeps = {
  db?: Database
  blob?: AttachmentBlobDeps
  env?: Readonly<Record<string, string | undefined>>
  now?: () => Date
}

function attachmentId(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
  const bytes = randomBytes(16)
  let suffix = ""
  for (let i = 0; i < 16; i += 1) suffix += alphabet[bytes[i]! % alphabet.length]
  return `sat_${suffix}`
}

export function requireSignalsBlobToken(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const checked = resolveSignalsBlobToken(env)
  if (!checked.ok) throw new SignalRequestError(503, checked.code, checked.message)
  return checked.token
}

function notFoundError(): SignalRequestError {
  return new SignalRequestError(404, "not_found", "Attachment not found.")
}

/**
 * Single authorization choke point for every Signals attachment read/write/delete route.
 * Always checks non-bot, live signal visibility, and exact `(id, signal_id)` binding with
 * a uniform 404 on any miss.
 */
export async function authorizeAttachmentAccess(
  db: Database,
  viewer: SignalViewerRecord,
  signalId: string,
  attachmentIdValue: string | null,
  mode: "read" | "write" | "delete",
): Promise<{ signal: PolicySignal; attachment: AttachmentRow | null }> {
  refuseSignalsBot(viewer)
  const [signalRow] = await db.select().from(signals).where(eq(signals.id, signalId)).limit(1)
  if (!signalRow) throw notFoundError()
  const signal = toPolicySignal(signalRow)
  const policy = policyViewer(viewer)
  if (!canSeeSignal(policy, signal)) throw notFoundError()

  if (mode === "write" && !canAttachToSignal(policy, signal)) {
    throw new SignalRequestError(
      403,
      "forbidden",
      "Attachments cannot be added to a cancelled signal.",
    )
  }

  if (attachmentIdValue === null) return { signal, attachment: null }

  const [attRow] = await db
    .select()
    .from(signalAttachments)
    .where(
      and(eq(signalAttachments.id, attachmentIdValue), eq(signalAttachments.signalId, signalId)),
    )
    .limit(1)
  if (!attRow) throw notFoundError()

  if (mode === "delete") {
    if (attRow.status !== "pending" && attRow.status !== "ready") throw notFoundError()
    if (!canDeleteSignalAttachment(policy, signal, attRow.uploaderId)) {
      throw new SignalRequestError(
        403,
        "forbidden",
        "Only the uploader or the signal author can remove an attachment.",
      )
    }
  }

  return { signal, attachment: attRow }
}

function attachmentQuotaGuard(signalId: string, uploaderId: string, now: Date) {
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString()
  return sql`select 1 / case when (
    (select count(*) from ${signalAttachments}
      where ${signalAttachments.signalId} = ${signalId}
      and ${signalAttachments.status} in ('pending', 'ready')) <= ${SIGNAL_ATTACHMENT_MAX_PER_SIGNAL}
    and (select coalesce(sum(${signalAttachments.sizeBytes}), 0) from ${signalAttachments}
      where ${signalAttachments.signalId} = ${signalId}
      and ${signalAttachments.status} in ('pending', 'ready')) <= ${SIGNAL_ATTACHMENT_MAX_SIGNAL_BYTES}
    and (select count(*) from ${signalAttachments}
      where ${signalAttachments.uploaderId} = ${uploaderId}
      and ${signalAttachments.createdAt} >= ${hourAgo}) <= ${SIGNAL_ATTACHMENT_MAX_PER_UPLOADER_HOUR}
  ) then 1 else 0 end`
}

async function findLiveIdempotentAttachment(
  db: Database,
  signalId: string,
  uploaderId: string,
  idempotencyKey: string,
): Promise<AttachmentRow | null> {
  const [row] = await db
    .select()
    .from(signalAttachments)
    .where(
      and(
        eq(signalAttachments.signalId, signalId),
        eq(signalAttachments.uploaderId, uploaderId),
        eq(signalAttachments.idempotencyKey, idempotencyKey),
        inArray(signalAttachments.status, ["pending", "ready"]),
      ),
    )
    .limit(1)
  return row ?? null
}

function matchesAttachmentIntent(
  row: AttachmentRow,
  expected: { originalName: string; sha256: string; sizeBytes: number },
): boolean {
  return (
    row.originalName === expected.originalName &&
    row.sha256 === expected.sha256 &&
    row.sizeBytes === expected.sizeBytes
  )
}

async function projectRow(
  db: Database,
  viewer: SignalViewerRecord,
  signal: PolicySignal,
  row: AttachmentRow,
): Promise<SignalAttachment> {
  const members = await loadMembers(db, [row.uploaderId])
  return projectSignalAttachment(row, policyViewer(viewer), signal, members)
}

/**
 * Reserves a pending row under BOTH a signal lock and an uploader lock (in fixed order:
 * signal first, uploader second) so neither per-signal nor per-uploader hourly quotas race.
 */
async function insertPendingRow(
  db: Database,
  values: typeof signalAttachments.$inferInsert,
  now: Date,
): Promise<void> {
  try {
    await db.batch([
      db.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`signal_attachments:signal:${values.signalId}`}))`,
      ),
      db.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`signal_attachments:uploader:${values.uploaderId}`}))`,
      ),
      db.insert(signalAttachments).values(values),
      db.execute(attachmentQuotaGuard(values.signalId, values.uploaderId, now)),
    ])
  } catch (error) {
    if (pgCode(error) === "22012") {
      throw new SignalRequestError(
        429,
        "attachment_quota",
        "Attachment limit reached for this signal or account. Wait or remove an existing file.",
      )
    }
    throw error
  }
}

async function bestEffortDeleteBlob(
  blob: AttachmentBlobDeps,
  pathname: string,
  token: string,
): Promise<boolean> {
  try {
    await blob.del(pathname, { token })
    return true
  } catch (error) {
    if (isBlobNotFound(error)) return true
    return false
  }
}

function isBlobNotFound(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return error.name === "BlobNotFoundError" || /\b404\b|not found/i.test(error.message)
}

/**
 * Atomic single-row UPDATE in Postgres (no CTE snapshot) so concurrent downloads serialize on the
 * row lock, union receipts without lost updates, and shorten purge_after monotonically.
 */
export function recordAttachmentDownloadStatement(params: {
  id: string
  downloaderId: string
  expectedRecipients: readonly string[]
  graceIso: string
}) {
  const downloaderJson = JSON.stringify([params.downloaderId])
  const expectedJson = JSON.stringify([...params.expectedRecipients])
  return sql`
    update ${signalAttachments}
    set
      downloaded_by_ids = case
        when ${signalAttachments.downloadedByIds} @> ${downloaderJson}::jsonb
          then ${signalAttachments.downloadedByIds}
        else ${signalAttachments.downloadedByIds} || ${downloaderJson}::jsonb
      end,
      purge_after = case
        when (case
          when ${signalAttachments.downloadedByIds} @> ${downloaderJson}::jsonb
            then ${signalAttachments.downloadedByIds}
          else ${signalAttachments.downloadedByIds} || ${downloaderJson}::jsonb
        end) @> ${expectedJson}::jsonb
          then least(coalesce(${signalAttachments.purgeAfter}, ${params.graceIso}::timestamptz), ${params.graceIso}::timestamptz)
        else ${signalAttachments.purgeAfter}
      end
    where ${signalAttachments.id} = ${params.id}
      and ${signalAttachments.status} = 'ready'
    returning ${signalAttachments.downloadedByIds} as downloaded_by_ids, ${signalAttachments.purgeAfter} as purge_after
  `
}

async function recordAttachmentDownload(
  db: Database,
  signal: PolicySignal,
  row: AttachmentRow,
  downloaderId: string,
  now: Date,
): Promise<void> {
  const expected = expectedAttachmentRecipients(signal, row.uploaderId)
  if (expected.length > 0 && downloaderId === row.uploaderId) return
  const graceIso = new Date(now.getTime() + SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS).toISOString()
  await db.execute(
    recordAttachmentDownloadStatement({
      id: row.id,
      downloaderId,
      expectedRecipients: expected,
      graceIso,
    }),
  )
}

async function expireStaleReadyRow(db: Database, rowId: string): Promise<void> {
  await db
    .update(signalAttachments)
    .set({
      status: "expired",
      previewText: null,
      previewTruncated: false,
      blobDeletedAt: null,
    })
    .where(and(eq(signalAttachments.id, rowId), eq(signalAttachments.status, "ready")))
}

export type DirectUploadInput = {
  fileName: string
  bytes: Uint8Array
  context: SignalAttachmentContext
  via: SignalAttachment["via"]
  expectedSha256?: string | null
  idempotencyKey?: string | null
}

/** Direct multipart upload for files <= 3.5 MiB. Validates type, magic bytes, sha256 and quota. */
export async function uploadSignalAttachmentDirect(
  viewer: SignalViewerRecord,
  signalId: string,
  input: DirectUploadInput,
  runtime: AttachmentRuntimeDeps = {},
): Promise<{ attachment: SignalAttachment; replayed: boolean }> {
  const token = requireSignalsBlobToken(runtime.env)
  const db = runtime.db ?? getDb()
  const blob = runtime.blob ?? defaultBlobDeps
  const now = (runtime.now ?? (() => new Date()))()

  const { signal } = await authorizeAttachmentAccess(db, viewer, signalId, null, "write")

  if (input.bytes.length === 0) {
    throw new SignalRequestError(400, "validation_error", "File must not be empty.")
  }
  if (input.bytes.length > SIGNAL_ATTACHMENT_MAX_BYTES) {
    throw new SignalRequestError(400, "validation_error", "Files cannot exceed 50 MiB.")
  }
  if (input.bytes.length > SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES) {
    throw new SignalRequestError(
      413,
      "use_client_upload",
      "Files over 3.5 MiB must use the client upload flow (/attachments/uploads).",
    )
  }

  let displayName: string
  let spec: ReturnType<typeof resolveAttachmentSpecOrThrow>["spec"]
  try {
    ;({ displayName, spec } = resolveAttachmentSpecOrThrow(input.fileName))
  } catch (error) {
    if (error instanceof AttachmentTypeUnsupportedError) {
      throw new SignalRequestError(400, "unsupported_file_type", error.message)
    }
    throw error
  }

  const sha256 = createHash("sha256").update(input.bytes).digest("hex")
  if (input.expectedSha256 && input.expectedSha256.toLowerCase() !== sha256) {
    throw new SignalRequestError(
      422,
      "content_mismatch",
      "Uploaded file digest does not match the declared SHA-256.",
    )
  }

  const headSlice = input.bytes.subarray(
    0,
    Math.min(input.bytes.length, SIGNAL_ATTACHMENT_PREVIEW_READ_BYTES),
  )
  if (!verifyAttachmentMagicBytes(spec, headSlice)) {
    throw new SignalRequestError(
      422,
      "content_mismatch",
      `File contents do not match the .${spec.ext} extension.`,
    )
  }

  const { previewText, previewTruncated } = extractAttachmentPreviewText(
    spec,
    headSlice,
    input.bytes.length,
  )

  const checkReplay = async (
    existing: AttachmentRow,
  ): Promise<{ attachment: SignalAttachment; replayed: boolean } | null> => {
    if (existing.status === "ready" && isAttachmentPurgeDue(existing.purgeAfter, now)) {
      await expireStaleReadyRow(db, existing.id)
      return null
    }
    if (
      !matchesAttachmentIntent(existing, {
        originalName: displayName,
        sha256,
        sizeBytes: input.bytes.length,
      })
    ) {
      throw new SignalRequestError(
        409,
        "idempotency_mismatch",
        "That Idempotency-Key was used with a different file.",
      )
    }
    if (existing.status === "ready") {
      return { attachment: await projectRow(db, viewer, signal, existing), replayed: true }
    }
    throw new SignalRequestError(
      409,
      "upload_in_progress",
      "An upload with this Idempotency-Key is already in progress.",
    )
  }

  if (input.idempotencyKey) {
    const existing = await findLiveIdempotentAttachment(
      db,
      signalId,
      viewer.clerkUserId,
      input.idempotencyKey,
    )
    if (existing) {
      const handled = await checkReplay(existing)
      if (handled) return handled
    }
  }

  const id = attachmentId()
  const pathname = buildAttachmentPathname(signalId, id, displayName)
  const expiresAt = new Date(now.getTime() + SIGNAL_ATTACHMENT_PENDING_TTL_MS).toISOString()

  try {
    // Never persist previewText on a pending row: write it only when publishing `ready`.
    await insertPendingRow(
      db,
      {
        id,
        signalId,
        uploaderId: viewer.clerkUserId,
        status: "pending",
        uploadMode: "direct",
        context: input.context,
        via: input.via,
        pathname,
        blobUrl: null,
        originalName: displayName,
        mimeType: spec.mimeType,
        storedContentType: spec.storedContentType,
        kind: spec.kind,
        sizeBytes: input.bytes.length,
        sha256,
        inlineSafe: spec.inlineSafe,
        previewText: null,
        previewTruncated: false,
        idempotencyKey: input.idempotencyKey ?? null,
        expiresAt,
      },
      now,
    )
  } catch (error) {
    if (pgCode(error) === "23505" && input.idempotencyKey) {
      const replay = await findLiveIdempotentAttachment(
        db,
        signalId,
        viewer.clerkUserId,
        input.idempotencyKey,
      )
      if (replay) {
        const handled = await checkReplay(replay)
        if (handled) return handled
      }
    }
    throw error
  }

  let uploaded: { url: string; pathname: string; contentType: string }
  try {
    uploaded = await blob.put(pathname, input.bytes, {
      access: "private",
      token,
      contentType: spec.storedContentType,
      addRandomSuffix: false,
      allowOverwrite: false,
    })
  } catch (error) {
    // Ambiguous network failure: leave blobDeletedAt null so cron sweep cleans up any landed blob.
    await db
      .update(signalAttachments)
      .set({ status: "failed", previewText: null, previewTruncated: false, blobDeletedAt: null })
      .where(and(eq(signalAttachments.id, id), eq(signalAttachments.status, "pending")))
    throw error
  }

  if (!isValidBlobStorageUrl(uploaded.url)) {
    const [claimed] = await db
      .update(signalAttachments)
      .set({ status: "failed", previewText: null, previewTruncated: false, blobDeletedAt: null })
      .where(and(eq(signalAttachments.id, id), eq(signalAttachments.status, "pending")))
      .returning({ id: signalAttachments.id })
    if (claimed) {
      const deleted = await bestEffortDeleteBlob(blob, pathname, token)
      if (deleted) {
        await db
          .update(signalAttachments)
          .set({ blobDeletedAt: now.toISOString() })
          .where(eq(signalAttachments.id, id))
      }
    }
    throw new SignalRequestError(
      503,
      "attachments_unavailable",
      "Blob storage returned an invalid URL.",
    )
  }

  const completedAt = now.toISOString()
  const purgeAfter = new Date(now.getTime() + SIGNAL_ATTACHMENT_RETENTION_MS).toISOString()
  const [readyRow] = await db
    .update(signalAttachments)
    .set({
      status: "ready",
      blobUrl: uploaded.url,
      previewText,
      previewTruncated,
      completedAt,
      purgeAfter,
    })
    .where(and(eq(signalAttachments.id, id), eq(signalAttachments.status, "pending")))
    .returning()

  if (!readyRow) {
    // Row was cancelled/deleted concurrently; delete the blob we just wrote.
    await bestEffortDeleteBlob(blob, pathname, token)
    throw new SignalRequestError(409, "invalid_state", "Attachment upload was superseded.")
  }

  return { attachment: await projectRow(db, viewer, signal, readyRow), replayed: false }
}

/** Issues a single-pathname, size-capped client upload token for files up to 50 MiB. */
export async function createSignalAttachmentUploadIntent(
  viewer: SignalViewerRecord,
  signalId: string,
  input: CreateSignalAttachmentUploadRequest,
  idempotencyKey: string | null,
  runtime: AttachmentRuntimeDeps = {},
): Promise<{ body: CreateSignalAttachmentUploadResponse; status: 200 | 201 }> {
  const token = requireSignalsBlobToken(runtime.env)
  const db = runtime.db ?? getDb()
  const blob = runtime.blob ?? defaultBlobDeps
  const now = (runtime.now ?? (() => new Date()))()

  const { signal } = await authorizeAttachmentAccess(db, viewer, signalId, null, "write")

  let displayName: string
  let spec: ReturnType<typeof resolveAttachmentSpecOrThrow>["spec"]
  try {
    ;({ displayName, spec } = resolveAttachmentSpecOrThrow(input.name))
  } catch (error) {
    if (error instanceof AttachmentTypeUnsupportedError) {
      throw new SignalRequestError(400, "unsupported_file_type", error.message)
    }
    throw error
  }

  const expected = {
    originalName: displayName,
    sha256: input.sha256.toLowerCase(),
    sizeBytes: input.sizeBytes,
  }

  const mintTokenResponse = async (row: {
    id: string
    pathname: string
    storedContentType: string
    sizeBytes: number
    expiresAt: string
  }): Promise<CreateSignalAttachmentUploadResponse> => {
    // Cap token lifetime at the reservation's expiresAt so no token outlives the cleanup horizon.
    const validUntil = Math.min(
      now.getTime() + SIGNAL_ATTACHMENT_CLIENT_TOKEN_TTL_MS,
      new Date(row.expiresAt).getTime(),
    )
    const clientToken = await blob.generateClientToken({
      token,
      pathname: row.pathname,
      maximumSizeInBytes: row.sizeBytes,
      allowedContentTypes: [row.storedContentType],
      validUntil,
      addRandomSuffix: false,
      allowOverwrite: false,
    })
    return {
      state: "upload",
      attachmentId: row.id,
      pathname: row.pathname,
      clientToken,
      contentType: row.storedContentType,
      expiresAt: new Date(validUntil).toISOString(),
      multipart: row.sizeBytes > SIGNAL_ATTACHMENT_MULTIPART_THRESHOLD_BYTES,
    }
  }

  const handleExistingReplay = async (
    existing: AttachmentRow,
  ): Promise<{ body: CreateSignalAttachmentUploadResponse; status: 200 | 201 } | null> => {
    if (existing.status === "ready" && isAttachmentPurgeDue(existing.purgeAfter, now)) {
      await expireStaleReadyRow(db, existing.id)
      return null
    }
    if (!matchesAttachmentIntent(existing, expected)) {
      throw new SignalRequestError(
        409,
        "idempotency_mismatch",
        "That Idempotency-Key was used with a different file.",
      )
    }
    if (existing.status === "ready") {
      return {
        status: 200,
        body: {
          state: "ready",
          attachment: await projectRow(db, viewer, signal, existing),
          untrustedContent: true,
        },
      }
    }
    if (existing.uploadMode !== "client") {
      throw new SignalRequestError(
        409,
        "upload_in_progress",
        "A direct upload with this Idempotency-Key is already in progress.",
      )
    }
    if (new Date(existing.expiresAt).getTime() <= now.getTime()) {
      const [claimed] = await db
        .update(signalAttachments)
        .set({ status: "failed", previewText: null, previewTruncated: false, blobDeletedAt: null })
        .where(and(eq(signalAttachments.id, existing.id), eq(signalAttachments.status, "pending")))
        .returning({ id: signalAttachments.id })
      if (claimed) {
        const deleted = await bestEffortDeleteBlob(blob, existing.pathname, token)
        if (deleted) {
          await db
            .update(signalAttachments)
            .set({ blobDeletedAt: now.toISOString() })
            .where(eq(signalAttachments.id, existing.id))
        }
      }
      return null
    }
    // If Blob already received the PUT before an earlier completion response was lost, resume at /complete.
    try {
      const meta = await blob.head(existing.pathname, { token })
      if (
        isValidBlobStorageUrl(meta.url) &&
        meta.pathname === existing.pathname &&
        meta.size === existing.sizeBytes &&
        meta.contentType === existing.storedContentType
      ) {
        return {
          status: 200,
          body: { state: "complete", attachmentId: existing.id },
        }
      }
    } catch (error) {
      if (!isBlobNotFound(error)) throw error
    }
    return { status: 200, body: await mintTokenResponse(existing) }
  }

  if (idempotencyKey) {
    const existing = await findLiveIdempotentAttachment(
      db,
      signalId,
      viewer.clerkUserId,
      idempotencyKey,
    )
    if (existing) {
      const replayed = await handleExistingReplay(existing)
      if (replayed) return replayed
    }
  }

  const id = attachmentId()
  const pathname = buildAttachmentPathname(signalId, id, displayName)
  const expiresAt = new Date(now.getTime() + SIGNAL_ATTACHMENT_PENDING_TTL_MS).toISOString()

  try {
    await insertPendingRow(
      db,
      {
        id,
        signalId,
        uploaderId: viewer.clerkUserId,
        status: "pending",
        uploadMode: "client",
        context: input.context,
        via: input.via,
        pathname,
        blobUrl: null,
        originalName: displayName,
        mimeType: spec.mimeType,
        storedContentType: spec.storedContentType,
        kind: spec.kind,
        sizeBytes: input.sizeBytes,
        sha256: expected.sha256,
        inlineSafe: spec.inlineSafe,
        previewText: null,
        previewTruncated: false,
        idempotencyKey,
        expiresAt,
      },
      now,
    )
  } catch (error) {
    if (pgCode(error) === "23505" && idempotencyKey) {
      const replay = await findLiveIdempotentAttachment(
        db,
        signalId,
        viewer.clerkUserId,
        idempotencyKey,
      )
      if (replay) {
        const handled = await handleExistingReplay(replay)
        if (handled) return handled
      }
    }
    throw error
  }

  try {
    const body = await mintTokenResponse({
      id,
      pathname,
      storedContentType: spec.storedContentType,
      sizeBytes: input.sizeBytes,
      expiresAt,
    })
    return { status: 201, body }
  } catch (error) {
    await db
      .update(signalAttachments)
      .set({ status: "failed", previewText: null, previewTruncated: false, blobDeletedAt: null })
      .where(and(eq(signalAttachments.id, id), eq(signalAttachments.status, "pending")))
    throw error
  }
}

async function hashStreamAndCaptureHead(
  stream: ReadableStream<Uint8Array>,
  maxHeadBytes: number,
  maxTotalBytes: number,
): Promise<{ sha256: string; totalBytes: number; headBytes: Uint8Array }> {
  const reader = stream.getReader()
  const hash = createHash("sha256")
  const headChunks: Uint8Array[] = []
  let headLength = 0
  let totalBytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.length === 0) continue
      totalBytes += value.length
      if (totalBytes > maxTotalBytes) {
        await reader.cancel()
        throw new SignalRequestError(
          422,
          "content_mismatch",
          "Uploaded blob exceeds declared size.",
        )
      }
      hash.update(value)
      if (headLength < maxHeadBytes) {
        const take = Math.min(value.length, maxHeadBytes - headLength)
        headChunks.push(value.subarray(0, take))
        headLength += take
      }
    }
  } finally {
    reader.releaseLock()
  }
  const headBytes = new Uint8Array(headLength)
  let offset = 0
  for (const chunk of headChunks) {
    headBytes.set(chunk, offset)
    offset += chunk.length
  }
  return { sha256: hash.digest("hex"), totalBytes, headBytes }
}

/** Verifies a completed client upload via head + streaming sha256 + magic bytes before marking ready. */
export async function completeSignalAttachmentUpload(
  viewer: SignalViewerRecord,
  signalId: string,
  attachmentIdValue: string,
  runtime: AttachmentRuntimeDeps = {},
): Promise<SignalAttachmentResponse> {
  const token = requireSignalsBlobToken(runtime.env)
  const db = runtime.db ?? getDb()
  const blob = runtime.blob ?? defaultBlobDeps
  const now = (runtime.now ?? (() => new Date()))()

  const { signal, attachment: row } = await authorizeAttachmentAccess(
    db,
    viewer,
    signalId,
    attachmentIdValue,
    "write",
  )
  if (!row || row.uploaderId !== viewer.clerkUserId) throw notFoundError()

  if (row.status === "ready") {
    if (isAttachmentPurgeDue(row.purgeAfter, now)) throw notFoundError()
    return { attachment: await projectRow(db, viewer, signal, row), untrustedContent: true }
  }
  if (row.status !== "pending") {
    throw new SignalRequestError(409, "invalid_state", "This upload can no longer be completed.")
  }

  const tokenExpired = new Date(row.expiresAt).getTime() <= now.getTime()

  const claimPendingFailedAndCleanup = async (): Promise<void> => {
    const [claimed] = await db
      .update(signalAttachments)
      .set({ status: "failed", previewText: null, previewTruncated: false, blobDeletedAt: null })
      .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "pending")))
      .returning({ id: signalAttachments.id })
    if (!claimed) return
    const deleted = await bestEffortDeleteBlob(blob, row.pathname, token)
    // Only stamp blobDeletedAt once the upload token can no longer write to this pathname.
    if (deleted && tokenExpired) {
      await db
        .update(signalAttachments)
        .set({ blobDeletedAt: now.toISOString() })
        .where(eq(signalAttachments.id, row.id))
    }
  }

  if (tokenExpired) {
    await claimPendingFailedAndCleanup()
    throw new SignalRequestError(409, "upload_expired", "This upload session expired. Start again.")
  }

  const failAndCleanup = async (message: string): Promise<never> => {
    await claimPendingFailedAndCleanup()
    throw new SignalRequestError(422, "content_mismatch", message)
  }

  let meta: { url: string; pathname: string; size: number; contentType: string }
  try {
    meta = await blob.head(row.pathname, { token })
  } catch (error) {
    if (isBlobNotFound(error)) {
      await failAndCleanup("Uploaded blob was not found in private storage.")
    }
    throw error
  }

  if (
    !isValidBlobStorageUrl(meta.url) ||
    meta.pathname !== row.pathname ||
    meta.size !== row.sizeBytes ||
    meta.contentType !== row.storedContentType
  ) {
    await failAndCleanup("Uploaded blob metadata does not match the declared file.")
  }

  const fetched = await blob.get(row.pathname, { access: "private", token, useCache: false })
  const stream = fetched && fetched.statusCode === 200 ? fetched.stream : null
  if (!stream) {
    return await failAndCleanup("Uploaded blob could not be read for verification.")
  }

  const { spec } = resolveAttachmentSpecOrThrow(row.originalName)
  let hashed: { sha256: string; totalBytes: number; headBytes: Uint8Array }
  try {
    hashed = await hashStreamAndCaptureHead(
      stream,
      SIGNAL_ATTACHMENT_PREVIEW_READ_BYTES,
      row.sizeBytes,
    )
  } catch (error) {
    if (error instanceof SignalRequestError && error.code === "content_mismatch") {
      await failAndCleanup(error.message)
    }
    throw error
  }

  if (hashed.totalBytes !== row.sizeBytes || hashed.sha256 !== row.sha256) {
    await failAndCleanup("Uploaded file digest or size does not match the declared SHA-256.")
  }
  if (!verifyAttachmentMagicBytes(spec, hashed.headBytes)) {
    await failAndCleanup(`File contents do not match the .${spec.ext} extension.`)
  }

  const { previewText, previewTruncated } = extractAttachmentPreviewText(
    spec,
    hashed.headBytes,
    row.sizeBytes,
  )

  const purgeAfter = new Date(now.getTime() + SIGNAL_ATTACHMENT_RETENTION_MS).toISOString()
  const [readyRow] = await db
    .update(signalAttachments)
    .set({
      status: "ready",
      blobUrl: meta.url,
      previewText,
      previewTruncated,
      completedAt: now.toISOString(),
      purgeAfter,
    })
    .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "pending")))
    .returning()

  if (!readyRow) {
    const [latest] = await db
      .select()
      .from(signalAttachments)
      .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.signalId, signalId)))
      .limit(1)
    if (latest && latest.status === "ready") {
      if (isAttachmentPurgeDue(latest.purgeAfter, now)) throw notFoundError()
      return { attachment: await projectRow(db, viewer, signal, latest), untrustedContent: true }
    }
    throw new SignalRequestError(409, "invalid_state", "This upload can no longer be completed.")
  }

  return { attachment: await projectRow(db, viewer, signal, readyRow), untrustedContent: true }
}

/** Bearer-authenticated stream for files <= 4 MiB (thumbnails and small downloads). */
export async function getSignalAttachmentContent(
  viewer: SignalViewerRecord,
  signalId: string,
  attachmentIdValue: string,
  runtime: AttachmentRuntimeDeps & { intent?: "preview" | "download" } = {},
): Promise<{ stream: ReadableStream<Uint8Array>; headers: Record<string, string> }> {
  const token = requireSignalsBlobToken(runtime.env)
  const db = runtime.db ?? getDb()
  const blob = runtime.blob ?? defaultBlobDeps
  const now = (runtime.now ?? (() => new Date()))()

  const { signal, attachment: row } = await authorizeAttachmentAccess(
    db,
    viewer,
    signalId,
    attachmentIdValue,
    "read",
  )
  if (!row || row.status !== "ready" || isAttachmentPurgeDue(row.purgeAfter, now)) {
    throw notFoundError()
  }
  if (row.sizeBytes > SIGNAL_ATTACHMENT_PROXY_MAX_BYTES) {
    throw new SignalRequestError(
      409,
      "use_download_url",
      "Files over 4 MiB must use POST /download-url.",
    )
  }

  const fetched = await blob.get(row.pathname, { access: "private", token, useCache: false })
  if (!fetched || fetched.statusCode !== 200 || !fetched.stream) {
    throw notFoundError()
  }

  // Only explicit download requests advance the ephemeral post-download grace timer.
  if (runtime.intent === "download") {
    await recordAttachmentDownload(db, signal, row, viewer.clerkUserId, now)
  }

  return {
    stream: fetched.stream,
    headers: buildAttachmentContentHeaders(row),
  }
}

/** Issues a short-lived signed download URL (<= 120s, capped at purgeAfter) with attachment disposition. */
export async function createSignalAttachmentDownloadUrl(
  viewer: SignalViewerRecord,
  signalId: string,
  attachmentIdValue: string,
  runtime: AttachmentRuntimeDeps = {},
): Promise<SignalAttachmentDownloadUrlResponse> {
  const token = requireSignalsBlobToken(runtime.env)
  const db = runtime.db ?? getDb()
  const blob = runtime.blob ?? defaultBlobDeps
  const now = (runtime.now ?? (() => new Date()))()

  const { signal, attachment: row } = await authorizeAttachmentAccess(
    db,
    viewer,
    signalId,
    attachmentIdValue,
    "read",
  )
  if (!row || row.status !== "ready" || isAttachmentPurgeDue(row.purgeAfter, now)) {
    throw notFoundError()
  }

  const purgeMs = row.purgeAfter ? new Date(row.purgeAfter).getTime() : Number.POSITIVE_INFINITY
  const validUntil = Math.min(now.getTime() + SIGNAL_ATTACHMENT_DOWNLOAD_URL_TTL_MS, purgeMs)
  if (validUntil <= now.getTime()) throw notFoundError()

  const signed = await blob.issueSignedToken({
    token,
    pathname: row.pathname,
    operations: ["get"],
    validUntil,
  })
  const { presignedUrl } = await blob.presignUrl(signed, {
    operation: "get",
    pathname: row.pathname,
    access: "private",
    validUntil,
    useCache: false,
  })

  await recordAttachmentDownload(db, signal, row, viewer.clerkUserId, now)

  // Appends ?download=1 (outside canonical signed keys) so browsers download as attachment.
  return {
    url: getDownloadUrl(presignedUrl),
    expiresAt: new Date(validUntil).toISOString(),
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    name: row.originalName,
  }
}

/**
 * Deletes an attachment using claim-before-delete semantics.
 * Clears previewText immediately and never stamps blobDeletedAt while a pending upload token is still live.
 */
export async function deleteSignalAttachment(
  viewer: SignalViewerRecord,
  signalId: string,
  attachmentIdValue: string,
  runtime: AttachmentRuntimeDeps = {},
): Promise<DeleteSignalAttachmentResponse> {
  const db = runtime.db ?? getDb()
  const blob = runtime.blob ?? defaultBlobDeps
  const now = (runtime.now ?? (() => new Date()))()
  const tokenCheck = resolveSignalsBlobToken(runtime.env)

  const { attachment: row } = await authorizeAttachmentAccess(
    db,
    viewer,
    signalId,
    attachmentIdValue,
    "delete",
  )
  if (!row) throw notFoundError()

  const nowIso = now.toISOString()
  let claimed:
    | { id: string; status: string; uploadMode: string; pathname: string; expiresAt: string }
    | undefined

  if (row.status === "ready") {
    const [updated] = await db
      .update(signalAttachments)
      .set({
        status: "deleted",
        deletedAt: nowIso,
        deletedBy: viewer.clerkUserId,
        previewText: null,
        previewTruncated: false,
        blobDeletedAt: null,
      })
      .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "ready")))
      .returning({
        id: signalAttachments.id,
        status: signalAttachments.status,
        uploadMode: signalAttachments.uploadMode,
        pathname: signalAttachments.pathname,
        expiresAt: signalAttachments.expiresAt,
      })
    claimed = updated
  } else if (row.status === "pending") {
    const [updatedPending] = await db
      .update(signalAttachments)
      .set({
        status: "failed",
        previewText: null,
        previewTruncated: false,
        blobDeletedAt: null,
      })
      .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "pending")))
      .returning({
        id: signalAttachments.id,
        status: signalAttachments.status,
        uploadMode: signalAttachments.uploadMode,
        pathname: signalAttachments.pathname,
        expiresAt: signalAttachments.expiresAt,
      })
    if (updatedPending) {
      claimed = updatedPending
    } else {
      // Pending -> ready may have won the race; claim the ready row before touching Blob.
      const [updatedReady] = await db
        .update(signalAttachments)
        .set({
          status: "deleted",
          deletedAt: nowIso,
          deletedBy: viewer.clerkUserId,
          previewText: null,
          previewTruncated: false,
          blobDeletedAt: null,
        })
        .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "ready")))
        .returning({
          id: signalAttachments.id,
          status: signalAttachments.status,
          uploadMode: signalAttachments.uploadMode,
          pathname: signalAttachments.pathname,
          expiresAt: signalAttachments.expiresAt,
        })
      claimed = updatedReady
    }
  }

  if (!claimed) throw notFoundError()

  if (tokenCheck.ok) {
    const deleted = await bestEffortDeleteBlob(blob, claimed.pathname, tokenCheck.token)
    // A client upload token may still be valid until expiresAt even after ready -> deleted;
    // only stamp blobDeletedAt once no client token can write to this pathname again.
    const writeWindowClosed =
      (claimed.uploadMode === "direct" && claimed.status === "deleted") ||
      new Date(claimed.expiresAt).getTime() <= now.getTime()
    if (deleted && writeWindowClosed) {
      await db
        .update(signalAttachments)
        .set({ blobDeletedAt: nowIso })
        .where(eq(signalAttachments.id, claimed.id))
    }
  }

  return { ok: true }
}

/**
 * Cron sweep with claim-before-delete:
 * - Fails pending rows past expiresAt + 5m, clears previewText, and removes blobs.
 * - Expires ready rows past purgeAfter (7d default or 15m post-download), clears previewText, and removes blobs.
 * - Retries Blob deletion on terminal rows once their upload write window is closed.
 */
export async function sweepSignalAttachments(
  db: Database,
  params: { dryRun: boolean; now?: Date },
  runtime: Pick<AttachmentRuntimeDeps, "blob" | "env"> = {},
): Promise<number> {
  const tokenCheck = resolveSignalsBlobToken(runtime.env)
  if (!tokenCheck.ok) return 0
  const blob = runtime.blob ?? defaultBlobDeps
  const now = params.now ?? new Date()
  const nowIso = now.toISOString()
  const pendingCutoff = new Date(now.getTime() - 5 * 60 * 1000).toISOString()

  const [expiredPending, dueReady, uncleaned] = await Promise.all([
    db
      .select()
      .from(signalAttachments)
      .where(
        and(
          eq(signalAttachments.status, "pending"),
          lt(signalAttachments.expiresAt, pendingCutoff),
        ),
      )
      .orderBy(asc(signalAttachments.expiresAt))
      .limit(50),
    db
      .select()
      .from(signalAttachments)
      .where(
        and(
          eq(signalAttachments.status, "ready"),
          isNotNull(signalAttachments.purgeAfter),
          lte(signalAttachments.purgeAfter, nowIso),
        ),
      )
      .orderBy(asc(signalAttachments.purgeAfter))
      .limit(50),
    db
      .select()
      .from(signalAttachments)
      .where(
        and(
          inArray(signalAttachments.status, ["failed", "deleted", "expired"]),
          isNull(signalAttachments.blobDeletedAt),
          or(
            and(eq(signalAttachments.uploadMode, "direct"), ne(signalAttachments.status, "failed")),
            lt(signalAttachments.expiresAt, pendingCutoff),
          ),
        ),
      )
      .orderBy(asc(signalAttachments.createdAt))
      .limit(50),
  ])

  if (params.dryRun) return expiredPending.length + dueReady.length + uncleaned.length

  let swept = 0
  for (const row of expiredPending) {
    const [claimed] = await db
      .update(signalAttachments)
      .set({ status: "failed", previewText: null, previewTruncated: false, blobDeletedAt: null })
      .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "pending")))
      .returning({ id: signalAttachments.id })
    if (!claimed) continue
    const deleted = await bestEffortDeleteBlob(blob, row.pathname, tokenCheck.token)
    if (deleted) {
      await db
        .update(signalAttachments)
        .set({ blobDeletedAt: nowIso })
        .where(eq(signalAttachments.id, row.id))
    }
    swept += 1
  }
  for (const row of dueReady) {
    const [claimed] = await db
      .update(signalAttachments)
      .set({ status: "expired", previewText: null, previewTruncated: false, blobDeletedAt: null })
      .where(and(eq(signalAttachments.id, row.id), eq(signalAttachments.status, "ready")))
      .returning({ id: signalAttachments.id })
    if (!claimed) continue
    const deleted = await bestEffortDeleteBlob(blob, row.pathname, tokenCheck.token)
    const writeWindowClosed =
      row.uploadMode === "direct" || new Date(row.expiresAt).getTime() <= now.getTime()
    if (deleted && writeWindowClosed) {
      await db
        .update(signalAttachments)
        .set({ blobDeletedAt: nowIso })
        .where(eq(signalAttachments.id, row.id))
    }
    swept += 1
  }
  for (const row of uncleaned) {
    const deleted = await bestEffortDeleteBlob(blob, row.pathname, tokenCheck.token)
    if (deleted) {
      await db
        .update(signalAttachments)
        .set({ blobDeletedAt: nowIso })
        .where(eq(signalAttachments.id, row.id))
      swept += 1
    }
  }
  return swept
}
