import { z } from "zod"

export const SIGNAL_ATTACHMENT_MAX_BYTES = 52_428_800
export const SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES = 3_670_016
export const SIGNAL_ATTACHMENT_PROXY_MAX_BYTES = 4_194_304
export const SIGNAL_ATTACHMENT_MULTIPART_THRESHOLD_BYTES = 8 * 1024 * 1024
export const SIGNAL_ATTACHMENT_MAX_PER_SIGNAL = 10
export const SIGNAL_ATTACHMENT_MAX_SIGNAL_BYTES = 209_715_200
export const SIGNAL_ATTACHMENT_MAX_PER_UPLOADER_HOUR = 30
export const SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS = 16_000
export const SIGNAL_ATTACHMENT_PREVIEW_READ_BYTES = 65_536
export const SIGNAL_ATTACHMENT_CLIENT_TOKEN_TTL_MS = 15 * 60 * 1000
export const SIGNAL_ATTACHMENT_PENDING_TTL_MS = 30 * 60 * 1000
export const SIGNAL_ATTACHMENT_DOWNLOAD_URL_TTL_MS = 120 * 1000
export const SIGNAL_ATTACHMENT_RETENTION_DAYS = 7
export const SIGNAL_ATTACHMENT_RETENTION_MS = SIGNAL_ATTACHMENT_RETENTION_DAYS * 24 * 60 * 60 * 1000
export const SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS = 15 * 60 * 1000

export const SIGNAL_ATTACHMENT_CONTEXTS = ["send", "attach", "ack", "done", "take"] as const
export const SIGNAL_ATTACHMENT_KINDS = [
  "image",
  "video",
  "audio",
  "pdf",
  "text",
  "archive",
  "document",
] as const
export const SIGNAL_ATTACHMENT_STATUSES = [
  "pending",
  "ready",
  "failed",
  "deleted",
  "expired",
] as const
export const SIGNAL_ATTACHMENT_UPLOAD_MODES = ["direct", "client"] as const
export const SIGNAL_ATTACHMENT_INLINE_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const

export type SignalAttachmentContext = (typeof SIGNAL_ATTACHMENT_CONTEXTS)[number]
export type SignalAttachmentKind = (typeof SIGNAL_ATTACHMENT_KINDS)[number]
export type SignalAttachmentStatus = (typeof SIGNAL_ATTACHMENT_STATUSES)[number]
export type SignalAttachmentUploadMode = (typeof SIGNAL_ATTACHMENT_UPLOAD_MODES)[number]
export type SignalAttachmentInlineMime = (typeof SIGNAL_ATTACHMENT_INLINE_MIMES)[number]

export type SignalAttachmentTypeSpec = {
  readonly ext: string
  readonly mimeType: string
  readonly kind: SignalAttachmentKind
  readonly storedContentType: string
  readonly inlineSafe: boolean
  readonly textPreview: boolean
}

export const SIGNAL_ATTACHMENT_TYPES: readonly SignalAttachmentTypeSpec[] = [
  {
    ext: "png",
    mimeType: "image/png",
    kind: "image",
    storedContentType: "image/png",
    inlineSafe: true,
    textPreview: false,
  },
  {
    ext: "jpg",
    mimeType: "image/jpeg",
    kind: "image",
    storedContentType: "image/jpeg",
    inlineSafe: true,
    textPreview: false,
  },
  {
    ext: "jpeg",
    mimeType: "image/jpeg",
    kind: "image",
    storedContentType: "image/jpeg",
    inlineSafe: true,
    textPreview: false,
  },
  {
    ext: "webp",
    mimeType: "image/webp",
    kind: "image",
    storedContentType: "image/webp",
    inlineSafe: true,
    textPreview: false,
  },
  {
    ext: "gif",
    mimeType: "image/gif",
    kind: "image",
    storedContentType: "image/gif",
    inlineSafe: true,
    textPreview: false,
  },
  {
    ext: "svg",
    mimeType: "image/svg+xml",
    kind: "image",
    storedContentType: "application/octet-stream",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "heic",
    mimeType: "image/heic",
    kind: "image",
    storedContentType: "image/heic",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "heif",
    mimeType: "image/heif",
    kind: "image",
    storedContentType: "image/heif",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "pdf",
    mimeType: "application/pdf",
    kind: "pdf",
    storedContentType: "application/pdf",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "zip",
    mimeType: "application/zip",
    kind: "archive",
    storedContentType: "application/zip",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    kind: "document",
    storedContentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    kind: "document",
    storedContentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "pptx",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    kind: "document",
    storedContentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "txt",
    mimeType: "text/plain",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "log",
    mimeType: "text/plain",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "md",
    mimeType: "text/markdown",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "markdown",
    mimeType: "text/markdown",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "csv",
    mimeType: "text/csv",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "json",
    mimeType: "application/json",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "yaml",
    mimeType: "application/yaml",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "yml",
    mimeType: "application/yaml",
    kind: "text",
    storedContentType: "text/plain",
    inlineSafe: false,
    textPreview: true,
  },
  {
    ext: "mp4",
    mimeType: "video/mp4",
    kind: "video",
    storedContentType: "video/mp4",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "mov",
    mimeType: "video/quicktime",
    kind: "video",
    storedContentType: "video/quicktime",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "webm",
    mimeType: "video/webm",
    kind: "video",
    storedContentType: "video/webm",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "m4a",
    mimeType: "audio/mp4",
    kind: "audio",
    storedContentType: "audio/mp4",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "mp3",
    mimeType: "audio/mpeg",
    kind: "audio",
    storedContentType: "audio/mpeg",
    inlineSafe: false,
    textPreview: false,
  },
  {
    ext: "wav",
    mimeType: "audio/wav",
    kind: "audio",
    storedContentType: "audio/wav",
    inlineSafe: false,
    textPreview: false,
  },
] as const

const TYPES_BY_EXT = new Map<string, SignalAttachmentTypeSpec>(
  SIGNAL_ATTACHMENT_TYPES.map((spec) => [spec.ext, spec]),
)

const INLINE_MIME_SET = new Set<string>(SIGNAL_ATTACHMENT_INLINE_MIMES)
const CONTROL_AND_BIDI = new RegExp(
  String.raw`[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]`,
  "g",
)

/** Cleans a user-provided filename into a safe display basename (<= 200 chars, no path/controls/bidi). */
export function sanitizeSignalAttachmentName(raw: string): string {
  const normalized = raw.normalize("NFC")
  const afterSlash = normalized.slice(
    Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\")) + 1,
  )
  const cleaned = afterSlash.replace(CONTROL_AND_BIDI, "").trim()
  if (!cleaned || cleaned === "." || cleaned === "..") return "file"
  return cleaned.length <= 200 ? cleaned : trimPreservingExtension(cleaned, 200)
}

function trimPreservingExtension(name: string, max: number): string {
  const dot = name.lastIndexOf(".")
  if (dot <= 0 || dot === name.length - 1) return name.slice(0, max)
  const ext = name.slice(dot)
  if (ext.length >= max) return name.slice(0, max)
  return `${name.slice(0, max - ext.length)}${ext}`
}

/** ASCII-only storage basename (<= 100 chars) for private Blob pathnames. */
export function storageNameForSignalAttachment(displayName: string): string {
  const safe = sanitizeSignalAttachmentName(displayName)
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+/, "")
  if (!safe || safe === "." || safe === "..") return "file"
  return safe.length <= 100 ? safe : trimPreservingExtension(safe, 100)
}

/** Resolves an attachment type strictly from the last file extension (case-insensitive). */
export function signalAttachmentTypeForName(name: string): SignalAttachmentTypeSpec | null {
  const clean = sanitizeSignalAttachmentName(name)
  const dot = clean.lastIndexOf(".")
  if (dot <= 0 || dot === clean.length - 1) return null
  const ext = clean.slice(dot + 1).toLowerCase()
  return TYPES_BY_EXT.get(ext) ?? null
}

export function isInlineSafeAttachmentMime(mime: string): mime is SignalAttachmentInlineMime {
  return INLINE_MIME_SET.has(mime)
}

export const signalAttachmentIdSchema = z
  .string()
  .trim()
  .regex(/^sat_[a-z0-9]{16}$/, "Invalid attachment ID")

export const signalAttachmentSha256Schema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{64}$/, "Invalid SHA-256 hex digest")

export const signalAttachmentContextSchema = z.enum(SIGNAL_ATTACHMENT_CONTEXTS)
export const signalAttachmentKindSchema = z.enum(SIGNAL_ATTACHMENT_KINDS)

const attachmentSignalIdSchema = z
  .string()
  .trim()
  .regex(/^sig_[a-z0-9]{6,24}$/, "Invalid signal ID")

const attachmentHandleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{1,38}$/, "Invalid handle")

const attachmentViaSchema = z.enum(["web", "cli", "tui", "mcp"])

export const signalAttachmentSchema = z.object({
  id: signalAttachmentIdSchema,
  signalId: attachmentSignalIdSchema,
  uploaderHandle: attachmentHandleSchema,
  uploaderName: z.string().min(1).max(80),
  name: z.string().min(1).max(200),
  mimeType: z.string().min(3).max(120),
  kind: signalAttachmentKindSchema,
  sizeBytes: z.number().int().min(1).max(SIGNAL_ATTACHMENT_MAX_BYTES),
  sha256: signalAttachmentSha256Schema,
  inlineSafe: z.boolean(),
  previewText: z.string().max(SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS).nullable(),
  previewTruncated: z.boolean(),
  context: signalAttachmentContextSchema,
  via: attachmentViaSchema,
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable().default(null),
  downloadedCount: z.number().int().nonnegative().default(0),
  canDelete: z.boolean(),
})

export const createSignalAttachmentUploadRequestSchema = z.object({
  name: z.string().trim().min(1).max(255),
  sizeBytes: z.number().int().min(1).max(SIGNAL_ATTACHMENT_MAX_BYTES),
  sha256: signalAttachmentSha256Schema,
  context: signalAttachmentContextSchema.default("attach"),
  via: attachmentViaSchema.default("web"),
})

export const createSignalAttachmentUploadResponseSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("upload"),
    attachmentId: signalAttachmentIdSchema,
    pathname: z.string().min(1).max(300),
    clientToken: z.string().min(1),
    contentType: z.string().min(3).max(120),
    expiresAt: z.string().datetime(),
    multipart: z.boolean(),
  }),
  z.object({
    state: z.literal("complete"),
    attachmentId: signalAttachmentIdSchema,
  }),
  z.object({
    state: z.literal("ready"),
    attachment: signalAttachmentSchema,
    untrustedContent: z.literal(true),
  }),
])

export const signalAttachmentResponseSchema = z.object({
  attachment: signalAttachmentSchema,
  untrustedContent: z.literal(true),
})

export const signalAttachmentDownloadUrlResponseSchema = z.object({
  url: z.string().url(),
  expiresAt: z.string().datetime(),
  sizeBytes: z.number().int().min(1).max(SIGNAL_ATTACHMENT_MAX_BYTES),
  sha256: signalAttachmentSha256Schema,
  name: z.string().min(1).max(200),
})

export const deleteSignalAttachmentResponseSchema = z.object({
  ok: z.literal(true),
})

export type SignalAttachment = z.infer<typeof signalAttachmentSchema>
export type CreateSignalAttachmentUploadRequest = z.infer<
  typeof createSignalAttachmentUploadRequestSchema
>
export type CreateSignalAttachmentUploadResponse = z.infer<
  typeof createSignalAttachmentUploadResponseSchema
>
export type SignalAttachmentResponse = z.infer<typeof signalAttachmentResponseSchema>
export type SignalAttachmentDownloadUrlResponse = z.infer<
  typeof signalAttachmentDownloadUrlResponseSchema
>
export type DeleteSignalAttachmentResponse = z.infer<typeof deleteSignalAttachmentResponseSchema>
