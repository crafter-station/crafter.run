import { createHash } from "node:crypto"
import {
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  renameSync,
  unlinkSync,
  writeSync,
  closeSync,
} from "node:fs"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { basename, join, resolve, sep } from "node:path"

import { put as putBlobClient } from "@vercel/blob/client"
import {
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_MAX_BYTES,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  createSignalAttachmentUploadRequestSchema,
  createSignalAttachmentUploadResponseSchema,
  deleteSignalAttachmentResponseSchema,
  sanitizeSignalAttachmentName,
  signalAttachmentDownloadUrlResponseSchema,
  signalAttachmentIdSchema,
  signalAttachmentResponseSchema,
  signalAttachmentTypeForName,
  type CreateSignalAttachmentUploadRequest,
  type CreateSignalAttachmentUploadResponse,
  type DeleteSignalAttachmentResponse,
  type SignalAttachment,
  type SignalAttachmentContext,
  type SignalAttachmentDownloadUrlResponse,
  type SignalAttachmentResponse,
  type SignalDetailResponse,
} from "@crafter/contracts"

import type { api as apiFn, apiForm as apiFormFn, apiRaw as apiRawFn } from "./api"

export interface AttachmentsCliDeps {
  uploadDirect: (
    signalId: string,
    form: FormData,
    idempotencyKey: string,
  ) => Promise<SignalAttachmentResponse>
  createUpload: (
    signalId: string,
    input: CreateSignalAttachmentUploadRequest,
    idempotencyKey: string,
  ) => Promise<CreateSignalAttachmentUploadResponse>
  completeUpload: (signalId: string, attachmentId: string) => Promise<SignalAttachmentResponse>
  uploadToBlob?: (input: {
    pathname: string
    bytes: Uint8Array
    clientToken: string
    contentType: string
    multipart: boolean
  }) => Promise<void>
  content: (signalId: string, attachmentId: string) => Promise<Response>
  downloadUrl: (
    signalId: string,
    attachmentId: string,
  ) => Promise<SignalAttachmentDownloadUrlResponse>
  fetchExternal?: (url: string) => Promise<Response>
  deleteAttachment: (
    signalId: string,
    attachmentId: string,
  ) => Promise<DeleteSignalAttachmentResponse>
}

export function attachmentsApiDeps(
  api: typeof apiFn,
  apiForm: typeof apiFormFn,
  apiRaw: typeof apiRawFn,
): AttachmentsCliDeps {
  return {
    uploadDirect: async (signalId, form, idempotencyKey) =>
      signalAttachmentResponseSchema.parse(
        await apiForm(`/v1/signals/${encodeURIComponent(signalId)}/attachments`, form, {
          "Idempotency-Key": idempotencyKey,
        }),
      ),
    createUpload: async (signalId, input, idempotencyKey) =>
      createSignalAttachmentUploadResponseSchema.parse(
        await api(`/v1/signals/${encodeURIComponent(signalId)}/attachments/uploads`, {
          method: "POST",
          headers: { "Idempotency-Key": idempotencyKey },
          body: JSON.stringify(createSignalAttachmentUploadRequestSchema.parse(input)),
        }),
      ),
    completeUpload: async (signalId, attachmentId) =>
      signalAttachmentResponseSchema.parse(
        await api(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachmentId)}/complete`,
          { method: "POST" },
        ),
      ),
    content: (signalId, attachmentId) =>
      apiRaw(
        `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachmentId)}/content?intent=download`,
        { method: "GET", headers: { accept: "*/*" } },
      ),
    downloadUrl: async (signalId, attachmentId) =>
      signalAttachmentDownloadUrlResponseSchema.parse(
        await api(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachmentId)}/download-url`,
          { method: "POST" },
        ),
      ),
    deleteAttachment: async (signalId, attachmentId) =>
      deleteSignalAttachmentResponseSchema.parse(
        await api(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachmentId)}`,
          { method: "DELETE" },
        ),
      ),
  }
}

const SENSITIVE_NAME_PATTERNS = [
  /^\.env($|\.)/i,
  /^id_rsa($|\.)/i,
  /^id_ed25519($|\.)/i,
  /^id_ecdsa($|\.)/i,
  /\.pem$/i,
  /\.key$/i,
  /^\.npmrc$/i,
  /^credentials($|\.)/i,
]

/** Blocks common credential files unless the user explicitly passes `--allow-sensitive`. */
export function isSensitiveLocalPath(fullPath: string, homeDir: string = homedir()): boolean {
  const normalized = resolve(fullPath)
  const name = basename(normalized)
  if (SENSITIVE_NAME_PATTERNS.some((pattern) => pattern.test(name))) return true
  const sensitiveDirs = [
    resolve(homeDir, ".ssh"),
    resolve(homeDir, ".aws"),
    resolve(homeDir, ".config", "gcloud"),
  ]
  return sensitiveDirs.some((dir) => normalized === dir || normalized.startsWith(`${dir}${sep}`))
}

export async function sha256File(filePath: string): Promise<string> {
  return new Promise((resolveHash, rejectHash) => {
    const hash = createHash("sha256")
    const stream = createReadStream(filePath)
    stream.on("data", (chunk) => hash.update(chunk))
    stream.on("end", () => resolveHash(hash.digest("hex")))
    stream.on("error", rejectHash)
  })
}

export function attachmentIdempotencyKey(
  signalId: string,
  context: SignalAttachmentContext,
  fileSha256: string,
  fileName: string,
): string {
  const digest = createHash("sha256")
    .update(`${signalId}|${context}|${fileSha256}|${fileName}`)
    .digest("hex")
  return `crafter-signals-att-${digest}`
}

export type PreparedLocalFile = {
  fullPath: string
  fileName: string
  sizeBytes: number
  sha256: string
  mimeType: string
}

export async function prepareLocalAttachment(
  rawPath: string,
  options: { allowSensitive?: boolean; homeDir?: string } = {},
): Promise<PreparedLocalFile> {
  const fullPath = resolve(rawPath)
  let stats: ReturnType<typeof lstatSync>
  try {
    stats = lstatSync(fullPath)
  } catch {
    throw new Error(`File not found: ${fullPath}`)
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new Error(`Not a regular file (symlinks and directories are refused): ${fullPath}`)
  }
  if (!options.allowSensitive && isSensitiveLocalPath(fullPath, options.homeDir)) {
    throw new Error(
      `Refusing sensitive file "${basename(fullPath)}". Pass --allow-sensitive only if you explicitly intend to share it.`,
    )
  }
  if (stats.size <= 0) {
    throw new Error(`File is empty: ${fullPath}`)
  }
  if (stats.size > SIGNAL_ATTACHMENT_MAX_BYTES) {
    throw new Error(`File exceeds 50 MiB limit (${stats.size} bytes): ${fullPath}`)
  }
  const fileName = sanitizeSignalAttachmentName(basename(fullPath))
  const spec = signalAttachmentTypeForName(fileName)
  if (!spec) {
    throw new Error(`Unsupported file type "${fileName}".`)
  }
  const sha256 = await sha256File(fullPath)
  return {
    fullPath,
    fileName,
    sizeBytes: stats.size,
    sha256,
    mimeType: spec.mimeType,
  }
}

export type UploadBatchResult = {
  uploaded: SignalAttachment[]
  failed: { file: string; error: string }[]
}

export async function uploadLocalAttachments(
  signalId: string,
  rawPaths: readonly string[],
  context: SignalAttachmentContext,
  deps: AttachmentsCliDeps,
  options: { allowSensitive?: boolean; homeDir?: string } = {},
): Promise<UploadBatchResult> {
  const uploaded: SignalAttachment[] = []
  const failed: { file: string; error: string }[] = []

  const uploadBlob =
    deps.uploadToBlob ??
    (async ({ pathname, bytes, clientToken, contentType, multipart }) => {
      await putBlobClient(pathname, Buffer.from(bytes), {
        access: "private",
        token: clientToken,
        contentType,
        multipart,
      })
    })

  for (const rawPath of rawPaths) {
    try {
      const prepared = await prepareLocalAttachment(rawPath, options)
      const idemKey = attachmentIdempotencyKey(
        signalId,
        context,
        prepared.sha256,
        prepared.fileName,
      )
      const bytes = await readFile(prepared.fullPath)
      if (prepared.sizeBytes <= SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES) {
        const form = new FormData()
        form.append("file", new Blob([bytes], { type: prepared.mimeType }), prepared.fileName)
        form.append("context", context)
        form.append("via", "cli")
        form.append("sha256", prepared.sha256)
        const res = await deps.uploadDirect(signalId, form, idemKey)
        uploaded.push(res.attachment)
      } else {
        const intent = await deps.createUpload(
          signalId,
          {
            name: prepared.fileName,
            sizeBytes: prepared.sizeBytes,
            sha256: prepared.sha256,
            context,
            via: "cli",
          },
          idemKey,
        )
        if (intent.state === "ready") {
          uploaded.push(intent.attachment)
        } else {
          await uploadBlob({
            pathname: intent.pathname,
            bytes,
            clientToken: intent.clientToken,
            contentType: intent.contentType,
            multipart: intent.multipart,
          })
          const done = await deps.completeUpload(signalId, intent.attachmentId)
          uploaded.push(done.attachment)
        }
      }
    } catch (error) {
      failed.push({
        file: rawPath,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return { uploaded, failed }
}

/** Builds a safe local destination path confined strictly inside `destDir` (zero path traversal). */
export function resolveSafePullFilePath(
  destDir: string,
  displayName: string,
  attachmentId: string,
  force: boolean,
): string {
  const root = resolve(destDir)
  let clean = sanitizeSignalAttachmentName(displayName)
    .replace(/[<>:"|?*]/g, "_")
    .replace(/^[.\s]+|[.\s]+$/g, "")
  if (!clean || clean === "." || clean === "..") clean = `file-${attachmentId}`

  const candidatePath = (name: string): string => {
    const resolved = resolve(root, name)
    if (!resolved.startsWith(`${root}${sep}`)) {
      throw new Error(`Refusing unsafe destination path for "${displayName}"`)
    }
    return resolved
  }

  let target = candidatePath(clean)
  if (!force && existsSync(target)) {
    const dot = clean.lastIndexOf(".")
    const disambiguated =
      dot > 0 && dot < clean.length - 1
        ? `${clean.slice(0, dot)} (${attachmentId})${clean.slice(dot)}`
        : `${clean} (${attachmentId})`
    target = candidatePath(disambiguated)
    if (existsSync(target)) {
      throw new Error(`Destination already exists: ${target}. Pass --force to overwrite.`)
    }
  }
  return target
}

export type PulledAttachmentItem = {
  id: string
  name: string
  path: string
  sizeBytes: number
  sha256: string
}

/** Downloads attachments to `destDir` using O_EXCL `.part` staging and SHA-256 verification. */
export async function pullSignalAttachments(
  detail: SignalDetailResponse,
  deps: AttachmentsCliDeps,
  options: { destDir?: string; onlyId?: string; force?: boolean; homeDir?: string } = {},
): Promise<{ dest: string; downloaded: PulledAttachmentItem[] }> {
  const signalId = detail.signal.id
  const targets = options.onlyId
    ? detail.attachments.filter((item) => item.id === options.onlyId)
    : detail.attachments

  const dest = options.destDir
    ? resolve(options.destDir)
    : join(options.homeDir ?? homedir(), "Downloads", "crafter-signals", signalId)

  if (options.onlyId && targets.length === 0) {
    throw new Error(`Attachment ${options.onlyId} not found on ${signalId}.`)
  }
  if (targets.length === 0) {
    return { dest, downloaded: [] }
  }

  if (existsSync(dest)) {
    const st = lstatSync(dest)
    if (st.isSymbolicLink() || !st.isDirectory()) {
      throw new Error(`Destination is not a real directory: ${dest}`)
    }
  } else {
    mkdirSync(dest, { recursive: true })
  }

  const externalFetch = deps.fetchExternal ?? ((url: string) => fetch(url))
  const downloaded: PulledAttachmentItem[] = []

  for (const att of targets) {
    const finalPath = resolveSafePullFilePath(dest, att.name, att.id, Boolean(options.force))
    if (existsSync(finalPath)) {
      const existingStat = lstatSync(finalPath)
      if (existingStat.isSymbolicLink()) {
        throw new Error(`Refusing to overwrite symlink: ${finalPath}`)
      }
    }

    const response =
      att.sizeBytes <= SIGNAL_ATTACHMENT_PROXY_MAX_BYTES
        ? await deps.content(signalId, att.id)
        : await (async () => {
            const signed = await deps.downloadUrl(signalId, att.id)
            // Signed Blob URL carries its own HMAC; never forward the Crafter Bearer token here.
            const ext = await externalFetch(signed.url)
            if (!ext.ok) throw new Error(`Download failed for ${att.name}: HTTP ${ext.status}`)
            return ext
          })()

    const partPath = `${finalPath}.${att.id}.part`
    const fd = openSync(partPath, "wx")
    const hash = createHash("sha256")
    let written = 0
    try {
      if (response.body) {
        const reader = response.body.getReader()
        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            if (!value || value.length === 0) continue
            hash.update(value)
            writeSync(fd, value)
            written += value.length
          }
        } finally {
          reader.releaseLock()
        }
      } else {
        const buf = new Uint8Array(await response.arrayBuffer())
        hash.update(buf)
        writeSync(fd, buf)
        written = buf.length
      }
      closeSync(fd)
    } catch (error) {
      try {
        closeSync(fd)
      } catch {
        // Already closed.
      }
      try {
        unlinkSync(partPath)
      } catch {
        // Best-effort cleanup.
      }
      throw error
    }

    const actualSha = hash.digest("hex")
    if (actualSha !== att.sha256 || written !== att.sizeBytes) {
      try {
        unlinkSync(partPath)
      } catch {
        // Best-effort cleanup.
      }
      throw new Error(
        `Integrity mismatch downloading "${att.name}": expected sha256 ${att.sha256} (${att.sizeBytes} bytes), got ${actualSha} (${written} bytes).`,
      )
    }

    if (!options.force && existsSync(finalPath)) {
      try {
        unlinkSync(partPath)
      } catch {
        // Best-effort cleanup.
      }
      throw new Error(`Destination already exists: ${finalPath}. Pass --force to overwrite.`)
    }
    renameSync(partPath, finalPath)
    downloaded.push({
      id: att.id,
      name: att.name,
      path: finalPath,
      sizeBytes: att.sizeBytes,
      sha256: att.sha256,
    })
  }

  return { dest, downloaded }
}

export function requireAttachmentId(
  raw: string | undefined,
  usageError: (msg: string) => Error,
): string {
  if (!raw) throw usageError("An attachment ID is required, e.g. sat_0123456789abcdef")
  const parsed = signalAttachmentIdSchema.safeParse(raw.trim())
  if (!parsed.success) throw usageError(`Invalid attachment ID: ${raw}`)
  return parsed.data
}

export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
