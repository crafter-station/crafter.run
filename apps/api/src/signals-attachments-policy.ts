import {
  SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS,
  SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS,
  SIGNAL_ATTACHMENT_RETENTION_MS,
  sanitizeSignalAttachmentName,
  signalAttachmentTypeForName,
  storageNameForSignalAttachment,
  type SignalAttachment,
  type SignalAttachmentContext,
  type SignalAttachmentKind,
  type SignalAttachmentTypeSpec,
} from "@crafter/contracts"

import { canSeeSignal, isSignalsBot, type PolicySignal, type PolicyViewer } from "./signals-policy"

const PREVIEW_CONTROL_AND_BIDI = new RegExp(
  String.raw`[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]`,
  "g",
)

const BLOB_TOKEN_STORE_PATTERN = /^vercel_blob_rw_([a-z0-9]+)_/i

export type AttachmentTokenCheck =
  { ok: true; token: string } | { ok: false; code: "attachments_unavailable"; message: string }

/** Extracts the store-id segment from a Vercel Blob RW token (`vercel_blob_rw_<storeId>_...`). */
export function extractBlobStoreId(token: string | undefined | null): string | null {
  const trimmed = (token ?? "").trim()
  if (!trimmed) return null
  const hit = BLOB_TOKEN_STORE_PATTERN.exec(trimmed)
  return hit?.[1]?.toLowerCase() ?? null
}

/**
 * Resolves the dedicated private Blob token for Signals attachments.
 * Fails closed (503) if unset, identical to the public Ship token, or pointing at the same store.
 */
export function resolveSignalsBlobToken(
  env: Readonly<Record<string, string | undefined>> = process.env,
): AttachmentTokenCheck {
  const signalsToken = (env.SIGNALS_BLOB_READ_WRITE_TOKEN ?? "").trim()
  if (!signalsToken) {
    return {
      ok: false,
      code: "attachments_unavailable",
      message: "Signal attachments storage is not configured.",
    }
  }
  const publicToken = (env.BLOB_READ_WRITE_TOKEN ?? "").trim()
  if (publicToken && signalsToken === publicToken) {
    return {
      ok: false,
      code: "attachments_unavailable",
      message: "Signal attachments must use a dedicated private Blob store.",
    }
  }
  const signalsStore = extractBlobStoreId(signalsToken)
  const publicStore = extractBlobStoreId(publicToken)
  if (signalsStore && publicStore && signalsStore === publicStore) {
    return {
      ok: false,
      code: "attachments_unavailable",
      message: "Signal attachments must use a dedicated private Blob store.",
    }
  }
  return { ok: true, token: signalsToken }
}

/** Any non-bot participant who can see a non-cancelled signal may attach files to it. */
export function canAttachToSignal(viewer: PolicyViewer, signal: PolicySignal): boolean {
  if (isSignalsBot(viewer.clerkUserId)) return false
  if (!canSeeSignal(viewer, signal)) return false
  return signal.status !== "cancelled"
}

/** Only the uploader or the signal author (while still able to see the signal) may delete a file. */
export function canDeleteSignalAttachment(
  viewer: PolicyViewer,
  signal: PolicySignal,
  uploaderId: string,
): boolean {
  if (isSignalsBot(viewer.clerkUserId)) return false
  if (!canSeeSignal(viewer, signal)) return false
  return viewer.clerkUserId === uploaderId || viewer.clerkUserId === signal.authorId
}

/** Canonical unique Blob pathname owned by one attachment row. */
export function buildAttachmentPathname(
  signalId: string,
  attachmentId: string,
  originalName: string,
): string {
  const storageName = storageNameForSignalAttachment(originalName)
  return `signals/${signalId}/${attachmentId}/${storageName}`
}

/** Validates that a Blob URL uses HTTPS on Vercel Blob storage. */
export function isValidBlobStorageUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".blob.vercel-storage.com")
  } catch {
    return false
  }
}

function hasPrefix(bytes: Uint8Array, expected: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + expected.length) return false
  for (let i = 0; i < expected.length; i += 1) {
    if (bytes[offset + i] !== expected[i]) return false
  }
  return true
}

function hasAscii(bytes: Uint8Array, text: string, offset = 0): boolean {
  if (bytes.length < offset + text.length) return false
  for (let i = 0; i < text.length; i += 1) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false
  }
  return true
}

function containsNul(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; i += 1) {
    if (bytes[i] === 0) return true
  }
  return false
}

const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "mif1", "msf1", "heis", "heim"])
const MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "M4A ",
  "M4V ",
  "M4B ",
  "avc1",
  "qt  ",
  "dash",
  "MSNV",
  "f4v ",
  "3gp4",
  "3gp5",
  "3gp6",
])

function readAscii4(bytes: Uint8Array, offset: number): string | null {
  if (bytes.length < offset + 4) return null
  return String.fromCharCode(
    bytes[offset]!,
    bytes[offset + 1]!,
    bytes[offset + 2]!,
    bytes[offset + 3]!,
  )
}

function looksLikeSvgRoot(headBytes: Uint8Array): boolean {
  if (containsNul(headBytes)) return false
  const start =
    headBytes.length >= 3 && headBytes[0] === 0xef && headBytes[1] === 0xbb && headBytes[2] === 0xbf
      ? 3
      : 0
  let text = new TextDecoder("utf-8").decode(headBytes.subarray(start)).trimStart()
  // Skip XML declaration, comments, or DOCTYPE without resolving entities.
  for (let i = 0; i < 8; i += 1) {
    if (text.startsWith("<?xml")) {
      const end = text.indexOf("?>")
      if (end < 0) return false
      text = text.slice(end + 2).trimStart()
      continue
    }
    if (text.startsWith("<!--")) {
      const end = text.indexOf("-->")
      if (end < 0) return false
      text = text.slice(end + 3).trimStart()
      continue
    }
    if (/^<!doctype\b/i.test(text)) {
      const end = text.indexOf(">")
      if (end < 0) return false
      text = text.slice(end + 1).trimStart()
      continue
    }
    break
  }
  return /^<svg(?=[\s/>])/i.test(text)
}

/**
 * Verifies file bytes match the declared extension's magic signature.
 * Client-supplied MIME headers are ignored. Office OOXML formats validate the ZIP container header.
 */
export function verifyAttachmentMagicBytes(
  spec: SignalAttachmentTypeSpec,
  headBytes: Uint8Array,
): boolean {
  if (headBytes.length === 0) return false
  switch (spec.ext) {
    case "png":
      return hasPrefix(headBytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case "jpg":
    case "jpeg":
      return hasPrefix(headBytes, [0xff, 0xd8, 0xff])
    case "webp":
      return hasAscii(headBytes, "RIFF", 0) && hasAscii(headBytes, "WEBP", 8)
    case "gif":
      return hasAscii(headBytes, "GIF87a", 0) || hasAscii(headBytes, "GIF89a", 0)
    case "svg":
      return looksLikeSvgRoot(headBytes)
    case "heic":
    case "heif": {
      if (!hasAscii(headBytes, "ftyp", 4)) return false
      const brand = readAscii4(headBytes, 8)
      return brand !== null && HEIF_BRANDS.has(brand.toLowerCase())
    }
    case "pdf":
      return hasAscii(headBytes, "%PDF-", 0)
    case "zip":
      return (
        hasPrefix(headBytes, [0x50, 0x4b, 0x03, 0x04]) ||
        hasPrefix(headBytes, [0x50, 0x4b, 0x05, 0x06])
      )
    case "docx":
    case "xlsx":
    case "pptx":
      return hasPrefix(headBytes, [0x50, 0x4b, 0x03, 0x04])
    case "mp4":
    case "m4a": {
      if (!hasAscii(headBytes, "ftyp", 4)) return false
      const brand = readAscii4(headBytes, 8)
      return brand !== null && MP4_BRANDS.has(brand)
    }
    case "mov":
      return (
        hasAscii(headBytes, "ftyp", 4) ||
        hasAscii(headBytes, "moov", 4) ||
        hasAscii(headBytes, "wide", 4) ||
        hasAscii(headBytes, "mdat", 4) ||
        hasAscii(headBytes, "free", 4) ||
        hasAscii(headBytes, "skip", 4)
      )
    case "webm":
      return hasPrefix(headBytes, [0x1a, 0x45, 0xdf, 0xa3])
    case "mp3":
      return (
        hasAscii(headBytes, "ID3", 0) ||
        (headBytes.length >= 2 && headBytes[0] === 0xff && (headBytes[1]! & 0xe0) === 0xe0)
      )
    case "wav":
      return hasAscii(headBytes, "RIFF", 0) && hasAscii(headBytes, "WAVE", 8)
    default:
      if (spec.textPreview) return !containsNul(headBytes)
      return false
  }
}

/**
 * Extracts bounded, sanitized plain-text preview strictly on the server for kind="text" files.
 * Never trusts client-supplied preview text.
 */
export function extractAttachmentPreviewText(
  spec: SignalAttachmentTypeSpec,
  headBytes: Uint8Array,
  totalSizeBytes: number,
): { previewText: string | null; previewTruncated: boolean } {
  if (!spec.textPreview) return { previewText: null, previewTruncated: false }
  const decoded = new TextDecoder("utf-8").decode(headBytes)
  const cleaned = decoded.replace(/\r\n?/g, "\n").replace(PREVIEW_CONTROL_AND_BIDI, "")
  const overChars = cleaned.length > SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS
  const previewText = overChars ? cleaned.slice(0, SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS) : cleaned
  const previewTruncated = overChars || totalSizeBytes > headBytes.length
  return { previewText, previewTruncated }
}

/** RFC 6266 / RFC 5987 Content-Disposition header with safe ASCII fallback and UTF-8 filename*. */
export function buildAttachmentContentDisposition(displayName: string): string {
  const clean = sanitizeSignalAttachmentName(displayName)
  const asciiFallback =
    clean
      .replace(/[^A-Za-z0-9._ -]/g, "_")
      .replace(/["\\\r\n]/g, "_")
      .trim() || "file"
  const encoded = encodeURIComponent(clean).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`
}

/** Security headers for Bearer-authenticated proxy downloads of attachments <= 4 MiB. */
export function buildAttachmentContentHeaders(attachment: {
  originalName: string
  mimeType: string
  inlineSafe: boolean
  sizeBytes: number
}): Record<string, string> {
  return {
    "Content-Type": attachment.inlineSafe ? attachment.mimeType : "application/octet-stream",
    "Content-Disposition": buildAttachmentContentDisposition(attachment.originalName),
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "Content-Length": String(attachment.sizeBytes),
  }
}

export type StoredAttachmentRow = {
  id: string
  signalId: string
  uploaderId: string
  originalName: string
  mimeType: string
  kind: string
  sizeBytes: number
  sha256: string
  inlineSafe: boolean
  previewText: string | null
  previewTruncated: boolean
  downloadedByIds?: readonly string[] | null
  purgeAfter?: string | Date | null
  context: string
  via: string
  createdAt: string | Date
}

export type AttachmentMemberInfo = {
  handle: string
  displayName: string
}

/** True when a ready attachment has passed its retention or post-download purge deadline. */
export function isAttachmentPurgeDue(
  purgeAfter: string | Date | null | undefined,
  now: Date,
): boolean {
  if (!purgeAfter) return false
  return new Date(purgeAfter).getTime() <= now.getTime()
}

export function expectedAttachmentRecipients(
  signal: Pick<PolicySignal, "authorId" | "ownerId" | "audienceIds">,
  uploaderId: string,
): string[] {
  const expected = new Set<string>([
    signal.authorId,
    ...signal.audienceIds,
    ...(signal.ownerId ? [signal.ownerId] : []),
  ])
  expected.delete(uploaderId)
  for (const id of [...expected]) {
    if (isSignalsBot(id)) expected.delete(id)
  }
  return [...expected]
}

/**
 * Computes updated downloader list and next `purgeAfter` after an explicit download.
 * - Uploader checking their own upload never burns the file for recipients.
 * - Bot identities are excluded because the bot cannot read attachments.
 * - Once every expected recipient downloads it, `purgeAfter` shortens to
 *   `min(currentPurgeAfter, now + 15m)` so active transfers finish cleanly.
 */
export function computePostDownloadPurge(params: {
  signal: Pick<PolicySignal, "authorId" | "ownerId" | "audienceIds">
  uploaderId: string
  downloaderId: string
  existingDownloadedBy: readonly string[]
  currentPurgeAfter: string | Date | null | undefined
  now: Date
}): { downloadedByIds: string[]; purgeAfter: string; changed: boolean } {
  const defaultPurgeMs = params.currentPurgeAfter
    ? new Date(params.currentPurgeAfter).getTime()
    : params.now.getTime() + SIGNAL_ATTACHMENT_RETENTION_MS
  const existingSet = new Set(params.existingDownloadedBy)
  const expectedRecipients = expectedAttachmentRecipients(params.signal, params.uploaderId)

  if (expectedRecipients.length > 0 && params.downloaderId === params.uploaderId) {
    return {
      downloadedByIds: [...existingSet],
      purgeAfter: new Date(defaultPurgeMs).toISOString(),
      changed: false,
    }
  }

  const hadDownloader = existingSet.has(params.downloaderId)
  existingSet.add(params.downloaderId)

  const allDownloaded =
    expectedRecipients.length === 0 ||
    expectedRecipients.every((recipientId) => existingSet.has(recipientId))
  const nextPurgeMs = allDownloaded
    ? Math.min(defaultPurgeMs, params.now.getTime() + SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS)
    : defaultPurgeMs
  const nextPurgeIso = new Date(nextPurgeMs).toISOString()
  const prevPurgeIso = params.currentPurgeAfter
    ? new Date(params.currentPurgeAfter).toISOString()
    : null

  return {
    downloadedByIds: [...existingSet],
    purgeAfter: nextPurgeIso,
    changed: !hadDownloader || nextPurgeIso !== prevPurgeIso,
  }
}

/** Projects a ready attachment row to the public API shape, never exposing pathname or blobUrl. */
export function projectSignalAttachment(
  row: StoredAttachmentRow,
  viewer: PolicyViewer,
  signal: PolicySignal,
  members: ReadonlyMap<string, AttachmentMemberInfo>,
): SignalAttachment {
  const uploader = members.get(row.uploaderId)
  return {
    id: row.id,
    signalId: row.signalId,
    uploaderHandle: uploader?.handle ?? "unknown",
    uploaderName: uploader?.displayName ?? "Unknown member",
    name: row.originalName,
    mimeType: row.mimeType,
    kind: row.kind as SignalAttachmentKind,
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    inlineSafe: row.inlineSafe,
    previewText: row.previewText,
    previewTruncated: row.previewTruncated,
    context: row.context as SignalAttachmentContext,
    via: row.via as SignalAttachment["via"],
    createdAt: new Date(row.createdAt).toISOString(),
    expiresAt: row.purgeAfter ? new Date(row.purgeAfter).toISOString() : null,
    downloadedCount: Array.isArray(row.downloadedByIds) ? row.downloadedByIds.length : 0,
    canDelete: canDeleteSignalAttachment(viewer, signal, row.uploaderId),
  }
}

export function resolveAttachmentSpecOrThrow(rawName: string): {
  displayName: string
  spec: SignalAttachmentTypeSpec
} {
  const displayName = sanitizeSignalAttachmentName(rawName)
  const spec = signalAttachmentTypeForName(displayName)
  if (!spec) {
    throw new AttachmentTypeUnsupportedError(
      `Unsupported file type for "${displayName}". Upload an image, PDF, text, office document, archive, audio or video file.`,
    )
  }
  return { displayName, spec }
}

export class AttachmentTypeUnsupportedError extends Error {}
