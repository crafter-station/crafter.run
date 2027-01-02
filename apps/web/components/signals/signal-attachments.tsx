"use client"

import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import {
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_MAX_BYTES,
  SIGNAL_ATTACHMENT_MAX_PER_SIGNAL,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  isInlineSafeAttachmentMime,
  signalAttachmentTypeForName,
  type SignalAttachment,
  type SignalAttachmentContext,
  type SignalAttachmentDownloadUrlResponse,
} from "@crafter/contracts"
import {
  Download,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Paperclip,
  Trash2,
  X,
} from "lucide-react"

import { SignalsSessionError } from "@/components/signals/signals-api"
import type { SignalsCopy } from "@/lib/signals-copy"

const MAX_THUMBNAIL_CONCURRENCY = 3
const MAX_MB = Math.round(SIGNAL_ATTACHMENT_MAX_BYTES / (1024 * 1024))

export type AttachmentUploadFn = (
  signalId: string,
  file: File,
  context: SignalAttachmentContext,
  options?: { idempotencyKey?: string; onProgress?: (pct: number) => void },
) => Promise<SignalAttachment>

export type QueuedAttachment = {
  id: string
  file: File
  idempotencyKey: string
  status: "queued" | "uploading" | "done" | "error"
  error?: string
}

/** Chooses direct multipart (<= 3.5 MiB) vs direct-to-Blob client upload (> 3.5 MiB). */
export function attachmentUploadMode(sizeBytes: number): "direct" | "client" {
  return sizeBytes <= SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES ? "direct" : "client"
}

/** True only for safe raster images up to 4 MiB; never SVG, PDF or text. */
export function isInlinePreviewableAttachment(
  attachment: Pick<SignalAttachment, "inlineSafe" | "kind" | "sizeBytes" | "mimeType">,
): boolean {
  return (
    attachment.inlineSafe &&
    attachment.kind === "image" &&
    attachment.sizeBytes <= SIGNAL_ATTACHMENT_PROXY_MAX_BYTES &&
    isInlineSafeAttachmentMime(attachment.mimeType)
  )
}

/** Builds a thumbnail Blob strictly from the contract MIME allowlist, never the response header. */
export function safeThumbnailBlob(bytes: BlobPart, mimeType: string): Blob {
  const safeType = isInlineSafeAttachmentMime(mimeType) ? mimeType : "application/octet-stream"
  return new Blob([bytes], { type: safeType })
}

export function formatAttachmentBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function validateAttachmentFile(
  file: Pick<File, "name" | "size">,
  existingCount: number,
  copy: SignalsCopy["attachments"],
): string | null {
  if (existingCount >= SIGNAL_ATTACHMENT_MAX_PER_SIGNAL) {
    return copy.tooMany(SIGNAL_ATTACHMENT_MAX_PER_SIGNAL)
  }
  if (file.size <= 0 || file.size > SIGNAL_ATTACHMENT_MAX_BYTES) {
    return copy.tooLarge(MAX_MB)
  }
  if (!signalAttachmentTypeForName(file.name)) {
    return copy.unsupported(file.name)
  }
  return null
}

export async function hashFileSha256(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer()
  const digest = await crypto.subtle.digest("SHA-256", buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

function KindIcon({ kind }: { kind: SignalAttachment["kind"] }) {
  if (kind === "image") return <FileImage size={16} aria-hidden="true" />
  if (kind === "video") return <FileVideo size={16} aria-hidden="true" />
  if (kind === "audio") return <FileAudio size={16} aria-hidden="true" />
  if (kind === "archive") return <FileArchive size={16} aria-hidden="true" />
  return <FileText size={16} aria-hidden="true" />
}

/** Displays private attachments on a signal detail and lets authorized participants attach more. */
export function SignalAttachmentsSection({
  signalId,
  attachments,
  canAttach,
  copy,
  fetchBlob,
  onUpload,
  onDelete,
  onDownloadUrl,
}: {
  signalId: string
  attachments: readonly SignalAttachment[]
  canAttach: boolean
  copy: SignalsCopy
  fetchBlob: (path: string, init?: RequestInit) => Promise<Blob>
  onUpload: AttachmentUploadFn
  onDelete: (signalId: string, attachmentId: string) => Promise<boolean>
  onDownloadUrl: (
    signalId: string,
    attachmentId: string,
  ) => Promise<SignalAttachmentDownloadUrlResponse>
}) {
  const t = copy.attachments
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const [expandedText, setExpandedText] = useState<Record<string, boolean>>({})
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [uploadingName, setUploadingName] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)

  const previewableKey = attachments
    .filter(isInlinePreviewableAttachment)
    .map((item) => item.id)
    .join(",")

  useEffect(() => {
    const targets = attachments.filter(isInlinePreviewableAttachment)
    if (targets.length === 0) {
      setThumbs({})
      return
    }
    let cancelled = false
    const createdUrls: string[] = []
    const controller = new AbortController()

    async function loadAll() {
      let cursor = 0
      const workers = Array.from(
        { length: Math.min(MAX_THUMBNAIL_CONCURRENCY, targets.length) },
        async () => {
          while (!cancelled && cursor < targets.length) {
            const item = targets[cursor++]
            if (!item) break
            try {
              const raw = await fetchBlob(
                `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(item.id)}/content?intent=preview`,
                { signal: controller.signal },
              )
              if (cancelled) return
              const bytes = await raw.arrayBuffer()
              if (cancelled) return
              const url = URL.createObjectURL(safeThumbnailBlob(bytes, item.mimeType))
              createdUrls.push(url)
              setThumbs((current) => ({ ...current, [item.id]: url }))
            } catch {
              // Unavailable thumbnail falls back to the file card without breaking the detail view.
            }
          }
        },
      )
      await Promise.all(workers)
    }

    void loadAll()
    return () => {
      cancelled = true
      controller.abort()
      for (const url of createdUrls) URL.revokeObjectURL(url)
      setThumbs({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchBlob, previewableKey, signalId])

  if (attachments.length === 0 && !canAttach) return null

  async function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList)
    if (files.length === 0) return
    setError(null)
    let count = attachments.length
    for (const file of files) {
      const problem = validateAttachmentFile(file, count, t)
      if (problem) {
        setError(problem)
        continue
      }
      setUploadingName(file.name)
      try {
        await onUpload(signalId, file, "attach", { idempotencyKey: crypto.randomUUID() })
        count += 1
      } catch (cause) {
        if (cause instanceof SignalsSessionError) break
        setError(cause instanceof Error ? cause.message : t.failed(file.name))
      }
    }
    setUploadingName(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  async function download(attachment: SignalAttachment) {
    setError(null)
    setBusyId(attachment.id)
    try {
      if (attachment.sizeBytes <= SIGNAL_ATTACHMENT_PROXY_MAX_BYTES) {
        const raw = await fetchBlob(
          `/v1/signals/${encodeURIComponent(signalId)}/attachments/${encodeURIComponent(attachment.id)}/content?intent=download`,
        )
        const bytes = await raw.arrayBuffer()
        const safeBlob = new Blob([bytes], { type: "application/octet-stream" })
        const url = URL.createObjectURL(safeBlob)
        const anchor = document.createElement("a")
        anchor.href = url
        anchor.download = attachment.name
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      } else {
        const signed = await onDownloadUrl(signalId, attachment.id)
        window.location.assign(signed.url)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.failed(attachment.name))
    } finally {
      setBusyId(null)
    }
  }

  async function remove(attachmentId: string) {
    setError(null)
    setBusyId(attachmentId)
    try {
      const ok = await onDelete(signalId, attachmentId)
      if (ok) {
        setConfirmDelete(null)
        if (previewId === attachmentId) setPreviewId(null)
      }
    } finally {
      setBusyId(null)
    }
  }

  const lightboxItem = previewId ? attachments.find((item) => item.id === previewId) : undefined
  const lightboxUrl = lightboxItem ? thumbs[lightboxItem.id] : undefined

  return (
    <section
      className="sig-block sig-attachments"
      aria-label={t.title}
      data-dragging={dragActive || undefined}
      onDragOver={(event: DragEvent<HTMLElement>) => {
        if (!canAttach) return
        event.preventDefault()
        setDragActive(true)
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(event: DragEvent<HTMLElement>) => {
        if (!canAttach) return
        event.preventDefault()
        setDragActive(false)
        if (event.dataTransfer.files.length > 0) void handleFiles(event.dataTransfer.files)
      }}
    >
      <div className="sig-att-head">
        <h3 className="sig-block-title">
          <Paperclip size={15} aria-hidden="true" />
          {t.title}
          {attachments.length > 0 ? <span className="sig-num">{attachments.length}</span> : null}
        </h3>
        {canAttach && attachments.length < SIGNAL_ATTACHMENT_MAX_PER_SIGNAL ? (
          <>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              multiple
              className="sr-only"
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                if (event.target.files) void handleFiles(event.target.files)
              }}
            />
            <button
              type="button"
              className="sig-text-button sig-att-add"
              disabled={Boolean(uploadingName)}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingName ? t.uploading(uploadingName) : t.add}
            </button>
          </>
        ) : null}
      </div>

      {attachments.length > 0 ? <p className="sig-field-hint">{t.untrusted}</p> : null}
      {error ? (
        <p className="sig-error" role="alert">
          {error}
        </p>
      ) : null}

      {attachments.length > 0 ? (
        <ul className="sig-att-list">
          {attachments.map((att) => {
            const thumb = thumbs[att.id]
            const isExpanded = Boolean(expandedText[att.id])
            const previewLines = att.previewText ? att.previewText.split("\n") : []
            const canCollapse = previewLines.length > 8 || (att.previewText?.length ?? 0) > 480
            const shownPreview =
              att.previewText && !isExpanded && canCollapse
                ? `${previewLines.slice(0, 8).join("\n").slice(0, 480)}…`
                : att.previewText
            return (
              <li key={att.id} className="sig-att-item">
                {thumb ? (
                  <button
                    type="button"
                    className="sig-att-thumb-btn"
                    onClick={() => setPreviewId(att.id)}
                    aria-label={att.name}
                  >
                    <img src={thumb} alt={att.name} className="sig-att-thumb" />
                  </button>
                ) : null}
                <div className="sig-att-row">
                  <span className="sig-att-icon">
                    <KindIcon kind={att.kind} />
                  </span>
                  <div className="sig-att-meta">
                    <span className="sig-att-name">{att.name}</span>
                    <span className="sig-att-sub sig-num">
                      {formatAttachmentBytes(att.sizeBytes)} · {att.uploaderName}
                    </span>
                  </div>
                  <div className="sig-att-actions">
                    <button
                      type="button"
                      className="sig-icon-button"
                      title={t.download}
                      aria-label={`${t.download}: ${att.name}`}
                      disabled={busyId === att.id}
                      onClick={() => void download(att)}
                    >
                      <Download size={16} aria-hidden="true" />
                    </button>
                    {att.canDelete ? (
                      confirmDelete === att.id ? (
                        <button
                          type="button"
                          className="sig-button"
                          data-tone="danger"
                          disabled={busyId === att.id}
                          onClick={() => void remove(att.id)}
                        >
                          {t.deleteConfirm}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="sig-icon-button"
                          title={t.delete}
                          aria-label={`${t.delete}: ${att.name}`}
                          disabled={busyId === att.id}
                          onClick={() => setConfirmDelete(att.id)}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      )
                    ) : null}
                  </div>
                </div>
                {shownPreview ? (
                  <div className="sig-att-text-wrap">
                    <pre className="sig-att-preview">{shownPreview}</pre>
                    {canCollapse ? (
                      <button
                        type="button"
                        className="sig-text-button"
                        onClick={() =>
                          setExpandedText((current) => ({ ...current, [att.id]: !current[att.id] }))
                        }
                      >
                        {isExpanded ? t.showLess : t.showMore}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}

      {lightboxItem && lightboxUrl ? (
        <div
          className="sig-att-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.name}
          onClick={() => setPreviewId(null)}
        >
          <div className="sig-att-lightbox-in" onClick={(event) => event.stopPropagation()}>
            <header className="sig-att-lightbox-head">
              <span>{lightboxItem.name}</span>
              <button
                type="button"
                className="sig-icon-button"
                aria-label={copy.common.close}
                onClick={() => setPreviewId(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>
            <img src={lightboxUrl} alt={lightboxItem.name} className="sig-att-lightbox-img" />
          </div>
        </div>
      ) : null}
    </section>
  )
}

/** File queue picker for the NewSignalDrawer (pick, drag-and-drop, or paste an image). */
export function AttachmentQueuePicker({
  items,
  onAdd,
  onRemove,
  error,
  disabled,
  copy,
}: {
  items: readonly QueuedAttachment[]
  onAdd: (files: File[]) => void
  onRemove: (id: string) => void
  error: string | null
  disabled: boolean
  copy: SignalsCopy["attachments"]
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <div className="sig-field">
      <div className="sig-att-head">
        <label className="sig-label" htmlFor={inputId}>
          {copy.title}
        </label>
        {items.length > 0 ? (
          <span className="sig-quiet sig-num">{copy.count(items.length)}</span>
        ) : null}
      </div>
      <div
        className="sig-att-dropzone"
        data-dragging={dragging || undefined}
        onDragOver={(event: DragEvent<HTMLDivElement>) => {
          if (disabled) return
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event: DragEvent<HTMLDivElement>) => {
          if (disabled) return
          event.preventDefault()
          setDragging(false)
          if (event.dataTransfer.files.length > 0) onAdd(Array.from(event.dataTransfer.files))
        }}
        onPaste={(event: ClipboardEvent<HTMLDivElement>) => {
          if (disabled) return
          const pasted = Array.from(event.clipboardData.files)
          if (pasted.length > 0) onAdd(pasted)
        }}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          disabled={disabled}
          className="sr-only"
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            if (event.target.files) onAdd(Array.from(event.target.files))
            if (inputRef.current) inputRef.current.value = ""
          }}
        />
        <button
          type="button"
          className="sig-text-button"
          disabled={disabled || items.length >= SIGNAL_ATTACHMENT_MAX_PER_SIGNAL}
          onClick={() => inputRef.current?.click()}
        >
          <Paperclip size={15} aria-hidden="true" />
          {copy.drop}
        </button>
      </div>
      {error ? (
        <p className="sig-error" role="alert">
          {error}
        </p>
      ) : null}
      {items.length > 0 ? (
        <ul className="sig-att-queue">
          {items.map((item) => (
            <li key={item.id} className="sig-att-queue-item">
              <span className="sig-att-name">{item.file.name}</span>
              <span className="sig-att-sub sig-num">{formatAttachmentBytes(item.file.size)}</span>
              <button
                type="button"
                className="sig-icon-button"
                aria-label={`${copy.remove}: ${item.file.name}`}
                disabled={disabled}
                onClick={() => onRemove(item.id)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
