import { createHash } from "node:crypto"

import { afterEach, describe, expect, spyOn, test } from "bun:test"
import {
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_DOWNLOAD_URL_TTL_MS,
  SIGNAL_ATTACHMENT_MAX_BYTES,
  SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS,
  SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  SIGNAL_ATTACHMENT_RETENTION_MS,
  SIGNAL_EVENT_KINDS,
  SIGNAL_INPUT_VIAS,
  SIGNAL_VIAS,
  sanitizeSignalAttachmentName,
  signalAttachmentTypeForName,
  signalDetailResponseSchema,
  signalSummarySchema,
  storageNameForSignalAttachment,
} from "@crafter/contracts"
import type { Database } from "@crafter/db"

import { app } from "../src/index"
import {
  authorizeAttachmentAccess,
  completeSignalAttachmentUpload,
  createSignalAttachmentDownloadUrl,
  createSignalAttachmentUploadIntent,
  deleteSignalAttachment,
  getSignalAttachmentContent,
  recordAttachmentDownloadStatement,
  sweepSignalAttachments,
  uploadSignalAttachmentDirect,
  type AttachmentBlobDeps,
} from "../src/signals-attachments"
import {
  buildAttachmentContentDisposition,
  buildAttachmentContentHeaders,
  buildAttachmentPathname,
  canAttachToSignal,
  canDeleteSignalAttachment,
  computePostDownloadPurge,
  extractAttachmentPreviewText,
  extractBlobStoreId,
  isAttachmentPurgeDue,
  projectSignalAttachment,
  resolveSignalsBlobToken,
  verifyAttachmentMagicBytes,
} from "../src/signals-attachments-policy"
import { hashSignalsBotToken } from "../src/signals-bot"
import * as signalsStore from "../src/signals"
import {
  projectSignalSummary,
  SIGNALS_BOT_ID,
  type PolicySignal,
  type PolicyViewer,
} from "../src/signals-policy"
import { normalizeApiRoute } from "../src/telemetry"

const SIGNALS_TOKEN = "vercel_blob_rw_sigpriv12345_secretvalue"
const PUBLIC_TOKEN = "vercel_blob_rw_pubships9999_othersecret"
const SAME_STORE_PUBLIC_TOKEN = "vercel_blob_rw_sigpriv12345_differentsecret"
const ENV_ISOLATED = {
  SIGNALS_BLOB_READ_WRITE_TOKEN: SIGNALS_TOKEN,
  BLOB_READ_WRITE_TOKEN: PUBLIC_TOKEN,
}

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n")
const SVG_BYTES = new TextEncoder().encode('  <svg xmlns="http://www.w3.org/2000/svg"></svg>')
const MD_BYTES = new TextEncoder().encode("# Notes\r\nHello\u202E world\tok\x07!")

function sha(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })
}

const now = new Date("2027-01-02T12:00:00.000Z")

const raillyViewer: signalsStore.SignalViewerRecord = {
  clerkUserId: "u_railly",
  handle: "railly",
  displayName: "Railly Hugo",
  role: "core",
  scopes: ["core", "crew:hack0", "crew:research"],
  timezone: "America/Lima",
  phoneE164: "+51999999999",
  email: "railly@crafter.run",
  emailMode: "digest",
  quietHoursEnabled: false,
  quietStartHour: 22,
  quietEndHour: 8,
  hidePushPreview: false,
  pushSubscriptionCount: 1,
  active: true,
  lastCursorSeq: 0,
}

const nachoViewer: signalsStore.SignalViewerRecord = {
  ...raillyViewer,
  clerkUserId: "u_nacho",
  handle: "nacho",
  displayName: "Ignacio Velásquez",
}

const outsiderViewer: signalsStore.SignalViewerRecord = {
  ...raillyViewer,
  clerkUserId: "u_outsider",
  handle: "outsider",
  displayName: "Crew Outsider",
  role: "crew",
  scopes: ["crew:research"],
}

const signalRow = {
  id: "sig_abc123456789",
  authorId: "u_nacho",
  scope: "core",
  audienceIds: ["u_railly"],
  toKind: "user",
  toTarget: "railly",
  ask: "do",
  title: "Covers de Taste y Agent hacking",
  body: null,
  sourceUrl: null,
  dueAt: "2027-01-04T04:00:00.000Z",
  ownerId: "u_railly",
  leaseUntil: null,
  status: "open",
  resolutionNote: null,
  version: 1,
  idempotencyKey: null,
  createdAt: "2027-01-02T04:00:00.000Z",
  updatedAt: "2027-01-02T04:00:00.000Z",
}

const policySignal: PolicySignal = {
  ...signalRow,
  scope: "core",
  toKind: "user",
  ask: "do",
  status: "open",
}

const policyRailly: PolicyViewer = {
  clerkUserId: "u_railly",
  active: true,
  scopes: ["core", "crew:hack0", "crew:research"],
  lastCursorSeq: 0,
}

type FakeState = {
  signals: (typeof signalRow)[]
  attachments: Record<string, unknown>[]
  members: {
    clerkUserId: string
    handle: string
    displayName: string
    phoneE164: string | null
    active: boolean
    role: string
    scopes: string[]
  }[]
  failBatchWith?: unknown
}

function makeFakeDb(state: FakeState): Database {
  const selectChain = (rows: unknown[]) => {
    let filtered = [...rows]
    const chain: Record<string, unknown> = {
      from(table: unknown) {
        const name = (table as { [key: symbol]: string })[Symbol.for("drizzle:Name")]
        if (name === "signals") filtered = [...state.signals]
        else if (name === "signal_attachments") filtered = [...state.attachments]
        else if (name === "team_memberships") filtered = [...state.members]
        else filtered = []
        return chain
      },
      where() {
        return chain
      },
      orderBy() {
        return chain
      },
      limit(n: number) {
        return Promise.resolve(filtered.slice(0, n))
      },
      then(resolve: (value: unknown[]) => void) {
        return Promise.resolve(filtered).then(resolve)
      },
    }
    return chain
  }

  return {
    select() {
      return selectChain([])
    },
    insert() {
      return {
        values(values: Record<string, unknown>) {
          return { __insertValues: values }
        },
      }
    },
    update() {
      let patch: Record<string, unknown> = {}
      const chain: Record<string, unknown> = {
        set(next: Record<string, unknown>) {
          patch = next
          return chain
        },
        where() {
          return chain
        },
        returning() {
          const target = state.attachments[0]
          if (!target) return Promise.resolve([])
          Object.assign(target, patch)
          return Promise.resolve([target])
        },
        then(resolve: (value: unknown) => void) {
          const target = state.attachments[0]
          if (target) Object.assign(target, patch)
          return Promise.resolve([]).then(resolve)
        },
      }
      return chain
    },
    execute() {
      return Promise.resolve({ rows: [] })
    },
    async batch(ops: unknown[]) {
      if (state.failBatchWith) throw state.failBatchWith
      for (const op of ops) {
        if (op && typeof op === "object" && "__insertValues" in op) {
          const v = (op as { __insertValues: Record<string, unknown> }).__insertValues
          state.attachments.push({
            blobUrl: null,
            previewText: null,
            previewTruncated: false,
            idempotencyKey: null,
            completedAt: null,
            deletedAt: null,
            deletedBy: null,
            blobDeletedAt: null,
            createdAt: now.toISOString(),
            ...v,
          })
        }
      }
      return []
    },
  } as unknown as Database
}

function makeFakeBlob(overrides: Partial<AttachmentBlobDeps> = {}) {
  const calls: { method: string; token: string; pathname?: string; options?: unknown }[] = []
  const stored = new Map<string, { bytes: Uint8Array; contentType: string; url: string }>()
  const deps: AttachmentBlobDeps = {
    put: async (pathname, body, options) => {
      calls.push({ method: "put", token: options.token, pathname, options })
      expect(options.token).toBe(SIGNALS_TOKEN)
      expect(options.access).toBe("private")
      expect(options.allowOverwrite).toBe(false)
      expect(options.addRandomSuffix).toBe(false)
      const url = `https://sigpriv12345.private.blob.vercel-storage.com/${pathname}`
      stored.set(pathname, {
        bytes: new Uint8Array(body),
        contentType: options.contentType,
        url,
      })
      return { url, pathname, contentType: options.contentType }
    },
    head: async (pathname, options) => {
      calls.push({ method: "head", token: options.token, pathname, options })
      expect(options.token).toBe(SIGNALS_TOKEN)
      const hit = stored.get(pathname)
      if (!hit) {
        const err = new Error("Blob not found")
        err.name = "BlobNotFoundError"
        throw err
      }
      return {
        url: hit.url,
        pathname,
        size: hit.bytes.length,
        contentType: hit.contentType,
      }
    },
    get: async (pathname, options) => {
      calls.push({ method: "get", token: options.token, pathname, options })
      expect(options.token).toBe(SIGNALS_TOKEN)
      expect(options.access).toBe("private")
      const hit = stored.get(pathname)
      if (!hit) return null
      return { statusCode: 200, stream: streamOf(hit.bytes) }
    },
    del: async (pathname, options) => {
      calls.push({ method: "del", token: options.token, pathname, options })
      expect(options.token).toBe(SIGNALS_TOKEN)
      stored.delete(pathname)
    },
    generateClientToken: async (options) => {
      calls.push({
        method: "generateClientToken",
        token: options.token,
        pathname: options.pathname,
        options,
      })
      expect(options.token).toBe(SIGNALS_TOKEN)
      expect(options.allowOverwrite).toBe(false)
      expect(options.addRandomSuffix).toBe(false)
      return `vercel_blob_client_sigpriv12345_${options.pathname}`
    },
    issueSignedToken: async (options) => {
      calls.push({
        method: "issueSignedToken",
        token: options.token,
        pathname: options.pathname,
        options,
      })
      expect(options.token).toBe(SIGNALS_TOKEN)
      expect(options.operations).toEqual(["get"])
      return {
        delegationToken: "del_tok",
        clientSigningToken: "sign_tok",
        validUntil: options.validUntil,
      }
    },
    presignUrl: async (_signed, options) => {
      calls.push({
        method: "presignUrl",
        token: SIGNALS_TOKEN,
        pathname: options.pathname,
        options,
      })
      expect(options.access).toBe("private")
      expect(options.operation).toBe("get")
      return {
        presignedUrl: `https://sigpriv12345.private.blob.vercel-storage.com/${options.pathname}?sig=ok`,
      }
    },
    ...overrides,
  }
  return { deps, calls, stored }
}

describe("signal attachment token isolation", () => {
  test("fails closed when unset, equal to public token, or sharing store id", () => {
    expect(resolveSignalsBlobToken({}).ok).toBe(false)
    expect(
      resolveSignalsBlobToken({
        SIGNALS_BLOB_READ_WRITE_TOKEN: PUBLIC_TOKEN,
        BLOB_READ_WRITE_TOKEN: PUBLIC_TOKEN,
      }).ok,
    ).toBe(false)
    expect(
      resolveSignalsBlobToken({
        SIGNALS_BLOB_READ_WRITE_TOKEN: SIGNALS_TOKEN,
        BLOB_READ_WRITE_TOKEN: SAME_STORE_PUBLIC_TOKEN,
      }).ok,
    ).toBe(false)
    expect(extractBlobStoreId(SIGNALS_TOKEN)).toBe("sigpriv12345")
    expect(resolveSignalsBlobToken(ENV_ISOLATED)).toEqual({ ok: true, token: SIGNALS_TOKEN })
  })
})

describe("signal attachment types, names, magic bytes and headers", () => {
  test("rejects unsupported extensions, double extensions and extensionless names", () => {
    for (const bad of [
      "a.png.exe",
      "README",
      "payload.html",
      "run.sh",
      "script.js",
      "installer.dmg",
    ]) {
      expect(signalAttachmentTypeForName(bad), bad).toBeNull()
    }
    const svg = signalAttachmentTypeForName("logo.SVG")
    expect(svg).toMatchObject({
      mimeType: "image/svg+xml",
      storedContentType: "application/octet-stream",
      inlineSafe: false,
      textPreview: false,
    })
    const png = signalAttachmentTypeForName("cover.png")
    expect(png).toMatchObject({
      mimeType: "image/png",
      storedContentType: "image/png",
      inlineSafe: true,
    })
  })

  test("sanitizes path traversal, RTLO, CRLF and quotes in names and Content-Disposition", () => {
    expect(sanitizeSignalAttachmentName("../../etc/passwd")).toBe("passwd")
    expect(sanitizeSignalAttachmentName('a\u202E"bad"\r\n.png')).toBe('a"bad".png')
    expect(storageNameForSignalAttachment("../../mi foto (final).png")).toBe("mi_foto__final_.png")
    const disp = buildAttachmentContentDisposition('cover "ed 02" niño.png')
    expect(disp).toStartWith("attachment; ")
    expect(disp).not.toContain("\r")
    expect(disp).not.toContain("\n")
    expect(disp).toContain("filename*=UTF-8''")
    expect(disp).toContain("ni%C3%B1o.png")
  })

  test("validates magic bytes and rejects mismatched payloads or NUL in text", () => {
    const pngSpec = signalAttachmentTypeForName("a.png")!
    const pdfSpec = signalAttachmentTypeForName("a.pdf")!
    const svgSpec = signalAttachmentTypeForName("a.svg")!
    const mdSpec = signalAttachmentTypeForName("a.md")!
    expect(verifyAttachmentMagicBytes(pngSpec, PNG_BYTES)).toBe(true)
    expect(verifyAttachmentMagicBytes(pngSpec, PDF_BYTES)).toBe(false)
    expect(verifyAttachmentMagicBytes(pdfSpec, PDF_BYTES)).toBe(true)
    expect(verifyAttachmentMagicBytes(svgSpec, SVG_BYTES)).toBe(true)
    expect(verifyAttachmentMagicBytes(svgSpec, new TextEncoder().encode("<html></html>"))).toBe(
      false,
    )
    expect(verifyAttachmentMagicBytes(svgSpec, PNG_BYTES)).toBe(false)
    expect(verifyAttachmentMagicBytes(mdSpec, MD_BYTES)).toBe(true)
    expect(verifyAttachmentMagicBytes(mdSpec, new Uint8Array([0x61, 0x00, 0x62]))).toBe(false)
  })

  test("extracts sanitized bounded previewText only for text files", () => {
    const mdSpec = signalAttachmentTypeForName("notes.md")!
    const res = extractAttachmentPreviewText(mdSpec, MD_BYTES, MD_BYTES.length)
    expect(res.previewText).toBe("# Notes\nHello world\tok!")
    expect(res.previewTruncated).toBe(false)

    const longText = new TextEncoder().encode("a".repeat(SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS + 50))
    const cut = extractAttachmentPreviewText(mdSpec, longText, longText.length)
    expect(cut.previewText?.length).toBe(SIGNAL_ATTACHMENT_PREVIEW_MAX_CHARS)
    expect(cut.previewTruncated).toBe(true)

    const pngSpec = signalAttachmentTypeForName("a.png")!
    expect(extractAttachmentPreviewText(pngSpec, PNG_BYTES, PNG_BYTES.length)).toEqual({
      previewText: null,
      previewTruncated: false,
    })
  })

  test("content headers enforce attachment, sandbox CSP, nosniff, no-store and octet-stream for non-inline", () => {
    const svgHeaders = buildAttachmentContentHeaders({
      originalName: "logo.svg",
      mimeType: "image/svg+xml",
      inlineSafe: false,
      sizeBytes: 120,
    })
    expect(svgHeaders["Content-Type"]).toBe("application/octet-stream")
    expect(svgHeaders["Content-Security-Policy"]).toBe("default-src 'none'; sandbox")
    expect(svgHeaders["X-Content-Type-Options"]).toBe("nosniff")
    expect(svgHeaders["Cache-Control"]).toBe("private, no-store")
    expect(svgHeaders["Referrer-Policy"]).toBe("no-referrer")
    expect(svgHeaders["Content-Disposition"]).toStartWith("attachment;")

    const pngHeaders = buildAttachmentContentHeaders({
      originalName: "cover.png",
      mimeType: "image/png",
      inlineSafe: true,
      sizeBytes: 512,
    })
    expect(pngHeaders["Content-Type"]).toBe("image/png")
    expect(pngHeaders["Content-Security-Policy"]).toBe("default-src 'none'; sandbox")
  })

  test("authorizes attach and delete strictly for visible non-bot members", () => {
    const botPolicy: PolicyViewer = { ...policyRailly, clerkUserId: SIGNALS_BOT_ID }
    expect(canAttachToSignal(policyRailly, policySignal)).toBe(true)
    expect(canAttachToSignal(botPolicy, policySignal)).toBe(false)
    expect(canAttachToSignal(policyRailly, { ...policySignal, status: "cancelled" })).toBe(false)
    expect(canAttachToSignal(policyRailly, { ...policySignal, status: "done" })).toBe(true)
    expect(canDeleteSignalAttachment(policyRailly, policySignal, "u_railly")).toBe(true)
    expect(
      canDeleteSignalAttachment(
        { ...policyRailly, clerkUserId: "u_nacho" },
        policySignal,
        "u_railly",
      ),
    ).toBe(true)
    expect(
      canDeleteSignalAttachment(
        { ...policyRailly, clerkUserId: "u_other" },
        { ...policySignal, audienceIds: ["u_railly", "u_other"] },
        "u_railly",
      ),
    ).toBe(false)
  })

  test("projection never exposes pathname or blobUrl", () => {
    const projected = projectSignalAttachment(
      {
        id: "sat_0123456789abcdef",
        signalId: signalRow.id,
        uploaderId: "u_railly",
        originalName: "cover.png",
        mimeType: "image/png",
        kind: "image",
        sizeBytes: 100,
        sha256: sha(PNG_BYTES),
        inlineSafe: true,
        previewText: null,
        previewTruncated: false,
        context: "attach",
        via: "cli",
        createdAt: now.toISOString(),
      },
      policyRailly,
      policySignal,
      new Map([["u_railly", { handle: "railly", displayName: "Railly Hugo" }]]),
    )
    expect(projected.uploaderHandle).toBe("railly")
    expect(projected.canDelete).toBe(true)
    expect("pathname" in projected).toBe(false)
    expect("blobUrl" in projected).toBe(false)
  })
})

describe("signal attachment service flows", () => {
  const members = [
    {
      clerkUserId: "u_railly",
      handle: "railly",
      displayName: "Railly Hugo",
      phoneE164: "+51999999999",
      active: true,
      role: "core",
      scopes: ["core", "crew:hack0", "crew:research"],
    },
  ]

  test("direct upload writes private blob with signals token, checks magic bytes and supports idempotency", async () => {
    const state: FakeState = { signals: [signalRow], attachments: [], members }
    const db = makeFakeDb(state)
    const { deps, calls } = makeFakeBlob()

    const first = await uploadSignalAttachmentDirect(
      raillyViewer,
      signalRow.id,
      {
        fileName: "cover.png",
        bytes: PNG_BYTES,
        context: "attach",
        via: "cli",
        idempotencyKey: "key-cover-png-1",
      },
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(first.replayed).toBe(false)
    expect(first.attachment.mimeType).toBe("image/png")
    expect(first.attachment.inlineSafe).toBe(true)
    expect(calls.map((c) => c.method)).toEqual(["put"])

    const replay = await uploadSignalAttachmentDirect(
      raillyViewer,
      signalRow.id,
      {
        fileName: "cover.png",
        bytes: PNG_BYTES,
        context: "attach",
        via: "cli",
        idempotencyKey: "key-cover-png-1",
      },
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(replay.replayed).toBe(true)
    expect(replay.attachment.id).toBe(first.attachment.id)
    expect(calls).toHaveLength(1)

    await expect(
      uploadSignalAttachmentDirect(
        raillyViewer,
        signalRow.id,
        {
          fileName: "cover.png",
          bytes: new Uint8Array([...PNG_BYTES, 0x01]),
          context: "attach",
          via: "cli",
          idempotencyKey: "key-cover-png-1",
        },
        { db, blob: deps, env: ENV_ISOLATED, now: () => now },
      ),
    ).rejects.toMatchObject({ status: 409, code: "idempotency_mismatch" })
  })

  test("direct upload rejects > 3.5 MiB with 413 use_client_upload, magic mismatch with 422, and quota 22012 with 429", async () => {
    const state: FakeState = { signals: [signalRow], attachments: [], members }
    const db = makeFakeDb(state)
    const { deps, calls } = makeFakeBlob()

    await expect(
      uploadSignalAttachmentDirect(
        raillyViewer,
        signalRow.id,
        {
          fileName: "big.png",
          bytes: new Uint8Array(SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES + 1),
          context: "attach",
          via: "web",
        },
        { db, blob: deps, env: ENV_ISOLATED, now: () => now },
      ),
    ).rejects.toMatchObject({ status: 413, code: "use_client_upload" })

    await expect(
      uploadSignalAttachmentDirect(
        raillyViewer,
        signalRow.id,
        {
          fileName: "fake.png",
          bytes: PDF_BYTES,
          context: "attach",
          via: "web",
        },
        { db, blob: deps, env: ENV_ISOLATED, now: () => now },
      ),
    ).rejects.toMatchObject({ status: 422, code: "content_mismatch" })
    expect(calls).toHaveLength(0)

    state.failBatchWith = { code: "22012" }
    await expect(
      uploadSignalAttachmentDirect(
        raillyViewer,
        signalRow.id,
        {
          fileName: "cover.png",
          bytes: PNG_BYTES,
          context: "attach",
          via: "web",
        },
        { db, blob: deps, env: ENV_ISOLATED, now: () => now },
      ),
    ).rejects.toMatchObject({ status: 429, code: "attachment_quota" })
  })

  test("client upload intent + complete verifies sha256/magic and cleans up blob on mismatch", async () => {
    const state: FakeState = { signals: [signalRow], attachments: [], members }
    const db = makeFakeDb(state)
    const { deps, calls, stored } = makeFakeBlob()

    const intent = await createSignalAttachmentUploadIntent(
      raillyViewer,
      signalRow.id,
      {
        name: "notes.md",
        sizeBytes: MD_BYTES.length,
        sha256: sha(MD_BYTES),
        context: "send",
        via: "cli",
      },
      "intent-key-1",
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(intent.status).toBe(201)
    expect(intent.body.state).toBe("upload")
    if (intent.body.state !== "upload") throw new Error("expected upload")

    stored.set(intent.body.pathname, {
      bytes: MD_BYTES,
      contentType: "text/plain",
      url: `https://sigpriv12345.private.blob.vercel-storage.com/${intent.body.pathname}`,
    })

    const done = await completeSignalAttachmentUpload(
      raillyViewer,
      signalRow.id,
      intent.body.attachmentId,
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(done.attachment.previewText).toBe("# Notes\nHello world\tok!")

    // Second complete is idempotent
    const doneAgain = await completeSignalAttachmentUpload(
      raillyViewer,
      signalRow.id,
      intent.body.attachmentId,
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(doneAgain.attachment.id).toBe(done.attachment.id)

    // Mismatched sha on a second upload deletes the blob and marks failed
    const badState: FakeState = { signals: [signalRow], attachments: [], members }
    const badDb = makeFakeDb(badState)
    const badBlob = makeFakeBlob()
    const badIntent = await createSignalAttachmentUploadIntent(
      raillyViewer,
      signalRow.id,
      {
        name: "cover.png",
        sizeBytes: PNG_BYTES.length,
        sha256: sha(PNG_BYTES),
        context: "attach",
        via: "web",
      },
      null,
      { db: badDb, blob: badBlob.deps, env: ENV_ISOLATED, now: () => now },
    )
    if (badIntent.body.state !== "upload") throw new Error("expected upload")
    badBlob.stored.set(badIntent.body.pathname, {
      bytes: new Uint8Array(PNG_BYTES.length).fill(0x41),
      contentType: "image/png",
      url: `https://sigpriv12345.private.blob.vercel-storage.com/${badIntent.body.pathname}`,
    })
    await expect(
      completeSignalAttachmentUpload(raillyViewer, signalRow.id, badIntent.body.attachmentId, {
        db: badDb,
        blob: badBlob.deps,
        env: ENV_ISOLATED,
        now: () => now,
      }),
    ).rejects.toMatchObject({ status: 422, code: "content_mismatch" })
    expect(badBlob.calls.some((c) => c.method === "del")).toBe(true)
    expect(badState.attachments[0]?.status).toBe("failed")
    expect(calls.every((c) => c.token === SIGNALS_TOKEN)).toBe(true)
  })

  test("content rejects > 4 MiB with 409 use_download_url and download-url scopes signed token to 120s GET", async () => {
    const bigPathname = buildAttachmentPathname(signalRow.id, "sat_0123456789abcdef", "video.mp4")
    const state: FakeState = {
      signals: [signalRow],
      members,
      attachments: [
        {
          id: "sat_0123456789abcdef",
          signalId: signalRow.id,
          uploaderId: "u_railly",
          status: "ready",
          uploadMode: "client",
          context: "attach",
          via: "web",
          pathname: bigPathname,
          blobUrl: `https://sigpriv12345.private.blob.vercel-storage.com/${bigPathname}`,
          originalName: "video.mp4",
          mimeType: "video/mp4",
          storedContentType: "video/mp4",
          kind: "video",
          sizeBytes: SIGNAL_ATTACHMENT_PROXY_MAX_BYTES + 1,
          sha256: sha(PNG_BYTES),
          inlineSafe: false,
          previewText: null,
          previewTruncated: false,
          expiresAt: now.toISOString(),
          completedAt: now.toISOString(),
          createdAt: now.toISOString(),
        },
      ],
    }
    const db = makeFakeDb(state)
    const { deps, calls } = makeFakeBlob()

    await expect(
      getSignalAttachmentContent(raillyViewer, signalRow.id, "sat_0123456789abcdef", {
        db,
        blob: deps,
        env: ENV_ISOLATED,
      }),
    ).rejects.toMatchObject({ status: 409, code: "use_download_url" })

    const signed = await createSignalAttachmentDownloadUrl(
      raillyViewer,
      signalRow.id,
      "sat_0123456789abcdef",
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(signed.url).toContain("download=1")
    expect(signed.expiresAt).toBe(
      new Date(now.getTime() + SIGNAL_ATTACHMENT_DOWNLOAD_URL_TTL_MS).toISOString(),
    )
    expect(calls.map((c) => c.method)).toEqual(["issueSignedToken", "presignUrl"])

    // Signed URL TTL is capped at purgeAfter when less than 120s remain
    const soonPurge = new Date(now.getTime() + 30_000).toISOString()
    state.attachments[0]!.purgeAfter = soonPurge
    const capped = await createSignalAttachmentDownloadUrl(
      raillyViewer,
      signalRow.id,
      "sat_0123456789abcdef",
      { db, blob: deps, env: ENV_ISOLATED, now: () => now },
    )
    expect(capped.expiresAt).toBe(soonPurge)
  })

  test("authorization returns uniform 404 for invisible signal or missing attachment, and 403 for cancelled write", async () => {
    const state: FakeState = { signals: [signalRow], attachments: [], members }
    const db = makeFakeDb(state)

    await expect(
      authorizeAttachmentAccess(db, outsiderViewer, signalRow.id, null, "read"),
    ).rejects.toMatchObject({ status: 404, message: "Attachment not found." })

    const emptyDb = makeFakeDb({ signals: [], attachments: [], members })
    await expect(
      authorizeAttachmentAccess(emptyDb, raillyViewer, "sig_doesnotexist", null, "read"),
    ).rejects.toMatchObject({ status: 404, message: "Attachment not found." })

    const cancelledDb = makeFakeDb({
      signals: [{ ...signalRow, status: "cancelled" }],
      attachments: [],
      members,
    })
    await expect(
      authorizeAttachmentAccess(cancelledDb, raillyViewer, signalRow.id, null, "write"),
    ).rejects.toMatchObject({ status: 403, code: "forbidden" })

    // Completing another member's pending row returns uniform 404; expired pending returns 409 + del
    const pendingPath = buildAttachmentPathname(signalRow.id, "sat_pending012345678", "cover.png")
    const otherPendingDb = makeFakeDb({
      signals: [signalRow],
      members,
      attachments: [
        {
          id: "sat_pending012345678",
          signalId: signalRow.id,
          uploaderId: "u_railly",
          status: "pending",
          uploadMode: "client",
          context: "attach",
          via: "web",
          pathname: pendingPath,
          blobUrl: null,
          originalName: "cover.png",
          mimeType: "image/png",
          storedContentType: "image/png",
          kind: "image",
          sizeBytes: PNG_BYTES.length,
          sha256: sha(PNG_BYTES),
          inlineSafe: true,
          previewText: null,
          previewTruncated: false,
          expiresAt: "2027-01-02T11:00:00.000Z",
          completedAt: null,
          blobDeletedAt: null,
          createdAt: "2027-01-02T10:30:00.000Z",
        },
      ],
    })
    const { deps, calls } = makeFakeBlob()
    await expect(
      completeSignalAttachmentUpload(nachoViewer, signalRow.id, "sat_pending012345678", {
        db: otherPendingDb,
        blob: deps,
        env: ENV_ISOLATED,
        now: () => now,
      }),
    ).rejects.toMatchObject({ status: 404, message: "Attachment not found." })
    await expect(
      completeSignalAttachmentUpload(raillyViewer, signalRow.id, "sat_pending012345678", {
        db: otherPendingDb,
        blob: deps,
        env: ENV_ISOLATED,
        now: () => now,
      }),
    ).rejects.toMatchObject({ status: 409, code: "upload_expired" })
    expect(calls.some((c) => c.method === "del")).toBe(true)
  })

  test("delete marks ready row deleted, deletes private blob, and rejects non-uploader/non-author", async () => {
    const pathname = buildAttachmentPathname(signalRow.id, "sat_abcdef0123456789", "cover.png")
    const state: FakeState = {
      signals: [signalRow],
      members,
      attachments: [
        {
          id: "sat_abcdef0123456789",
          signalId: signalRow.id,
          uploaderId: "u_railly",
          status: "ready",
          uploadMode: "direct",
          context: "attach",
          via: "cli",
          pathname,
          blobUrl: `https://sigpriv12345.private.blob.vercel-storage.com/${pathname}`,
          originalName: "cover.png",
          mimeType: "image/png",
          storedContentType: "image/png",
          kind: "image",
          sizeBytes: PNG_BYTES.length,
          sha256: sha(PNG_BYTES),
          inlineSafe: true,
          previewText: null,
          previewTruncated: false,
          expiresAt: now.toISOString(),
          completedAt: now.toISOString(),
          createdAt: now.toISOString(),
        },
      ],
    }
    const db = makeFakeDb(state)
    const { deps, calls } = makeFakeBlob()

    // Author (@nacho) can delete @railly's attachment and previewText is cleared
    state.attachments[0]!.previewText = "secret note"
    state.attachments[0]!.previewTruncated = true
    const res = await deleteSignalAttachment(nachoViewer, signalRow.id, "sat_abcdef0123456789", {
      db,
      blob: deps,
      env: ENV_ISOLATED,
      now: () => now,
    })
    expect(res).toEqual({ ok: true })
    expect(state.attachments[0]?.status).toBe("deleted")
    expect(state.attachments[0]?.previewText).toBeNull()
    expect(state.attachments[0]?.previewTruncated).toBe(false)
    expect(state.attachments[0]?.blobDeletedAt).toBe(now.toISOString())
    expect(calls.map((c) => c.method)).toEqual(["del"])

    // Client upload deleted while its upload token window (expiresAt) is still live keeps blobDeletedAt null
    const liveClientState: FakeState = {
      signals: [signalRow],
      members,
      attachments: [
        {
          id: "sat_clientlive123456",
          signalId: signalRow.id,
          uploaderId: "u_railly",
          status: "ready",
          uploadMode: "client",
          context: "attach",
          via: "web",
          pathname: buildAttachmentPathname(signalRow.id, "sat_clientlive123456", "big.zip"),
          blobUrl: "https://sigpriv12345.private.blob.vercel-storage.com/signals/x",
          originalName: "big.zip",
          mimeType: "application/zip",
          storedContentType: "application/zip",
          kind: "archive",
          sizeBytes: 100,
          sha256: sha(PNG_BYTES),
          inlineSafe: false,
          previewText: null,
          previewTruncated: false,
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000).toISOString(),
          completedAt: now.toISOString(),
          createdAt: now.toISOString(),
        },
      ],
    }
    const liveClientDb = makeFakeDb(liveClientState)
    const liveBlob = makeFakeBlob()
    await deleteSignalAttachment(raillyViewer, signalRow.id, "sat_clientlive123456", {
      db: liveClientDb,
      blob: liveBlob.deps,
      env: ENV_ISOLATED,
      now: () => now,
    })
    expect(liveClientState.attachments[0]?.status).toBe("deleted")
    expect(liveClientState.attachments[0]?.blobDeletedAt).toBeNull()
  })

  test("cron sweep respects dryRun and deletes uncleaned blobs", async () => {
    const pathname = buildAttachmentPathname(signalRow.id, "sat_deadbeef01234567", "old.png")
    const state: FakeState = {
      signals: [signalRow],
      members,
      attachments: [
        {
          id: "sat_deadbeef01234567",
          signalId: signalRow.id,
          uploaderId: "u_railly",
          status: "pending",
          uploadMode: "client",
          context: "attach",
          via: "web",
          pathname,
          blobUrl: null,
          originalName: "old.png",
          mimeType: "image/png",
          storedContentType: "image/png",
          kind: "image",
          sizeBytes: 100,
          sha256: sha(PNG_BYTES),
          inlineSafe: true,
          previewText: null,
          previewTruncated: false,
          expiresAt: "2027-01-02T10:00:00.000Z",
          completedAt: null,
          blobDeletedAt: null,
          createdAt: "2027-01-02T09:30:00.000Z",
        },
      ],
    }
    const db = makeFakeDb(state)
    const { deps, calls } = makeFakeBlob()

    const dryCount = await sweepSignalAttachments(
      db,
      { dryRun: true, now },
      { blob: deps, env: ENV_ISOLATED },
    )
    expect(dryCount).toBe(3)
    expect(calls).toHaveLength(0)

    const liveCount = await sweepSignalAttachments(
      db,
      { dryRun: false, now },
      { blob: deps, env: ENV_ISOLATED },
    )
    expect(liveCount).toBeGreaterThan(0)
    expect(calls.every((c) => c.method === "del" && c.token === SIGNALS_TOKEN)).toBe(true)
  })

  test("ephemeral retention: 7-day default, uploader download does not burn, recipient download sets 15m grace, group waits for all recipients", async () => {
    const sevenDaysLater = new Date(now.getTime() + SIGNAL_ATTACHMENT_RETENTION_MS).toISOString()
    const fifteenMinLater = new Date(
      now.getTime() + SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS,
    ).toISOString()

    // 1:1 signal (@nacho -> @railly), @railly uploads covers for @nacho
    const uploaderCheck = computePostDownloadPurge({
      signal: policySignal,
      uploaderId: "u_railly",
      downloaderId: "u_railly",
      existingDownloadedBy: [],
      currentPurgeAfter: sevenDaysLater,
      now,
    })
    expect(uploaderCheck.changed).toBe(false)
    expect(uploaderCheck.purgeAfter).toBe(sevenDaysLater)

    const nachoDownload = computePostDownloadPurge({
      signal: policySignal,
      uploaderId: "u_railly",
      downloaderId: "u_nacho",
      existingDownloadedBy: [],
      currentPurgeAfter: sevenDaysLater,
      now,
    })
    expect(nachoDownload.changed).toBe(true)
    expect(nachoDownload.downloadedByIds).toEqual(["u_nacho"])
    expect(nachoDownload.purgeAfter).toBe(fifteenMinLater)

    // Group signal waits until every other recipient downloads
    const groupSignal = {
      ...policySignal,
      authorId: "u_railly",
      ownerId: null,
      audienceIds: ["u_nacho", "u_cris"],
    }
    const firstRecipient = computePostDownloadPurge({
      signal: groupSignal,
      uploaderId: "u_railly",
      downloaderId: "u_nacho",
      existingDownloadedBy: [],
      currentPurgeAfter: sevenDaysLater,
      now,
    })
    expect(firstRecipient.changed).toBe(true)
    expect(firstRecipient.purgeAfter).toBe(sevenDaysLater)

    const secondRecipient = computePostDownloadPurge({
      signal: groupSignal,
      uploaderId: "u_railly",
      downloaderId: "u_cris",
      existingDownloadedBy: firstRecipient.downloadedByIds,
      currentPurgeAfter: sevenDaysLater,
      now,
    })
    expect(secondRecipient.changed).toBe(true)
    expect(secondRecipient.purgeAfter).toBe(fifteenMinLater)

    // Bot author is excluded from expected recipients so human download triggers grace window
    const botSignal = {
      ...policySignal,
      authorId: SIGNALS_BOT_ID,
      ownerId: "u_nacho",
      audienceIds: ["u_railly", "u_nacho"],
    }
    const botSignalDownload = computePostDownloadPurge({
      signal: botSignal,
      uploaderId: "u_railly",
      downloaderId: "u_nacho",
      existingDownloadedBy: [],
      currentPurgeAfter: sevenDaysLater,
      now,
    })
    expect(botSignalDownload.purgeAfter).toBe(fifteenMinLater)

    // Atomic SQL statement builds jsonb union + least(purge_after, grace)
    const stmt = recordAttachmentDownloadStatement({
      id: "sat_ephemeral0123456",
      downloaderId: "u_nacho",
      expectedRecipients: ["u_nacho"],
      graceIso: fifteenMinLater,
    })
    expect(stmt.queryChunks.length).toBeGreaterThan(0)

    // Preview intent never records download; download intent calls db.execute; expired returns 404
    const pathname = buildAttachmentPathname(signalRow.id, "sat_ephemeral0123456", "cover.png")
    const state: FakeState = {
      signals: [signalRow],
      members,
      attachments: [
        {
          id: "sat_ephemeral0123456",
          signalId: signalRow.id,
          uploaderId: "u_railly",
          status: "ready",
          uploadMode: "direct",
          context: "attach",
          via: "cli",
          pathname,
          blobUrl: `https://sigpriv12345.private.blob.vercel-storage.com/${pathname}`,
          originalName: "cover.png",
          mimeType: "image/png",
          storedContentType: "image/png",
          kind: "image",
          sizeBytes: PNG_BYTES.length,
          sha256: sha(PNG_BYTES),
          inlineSafe: true,
          previewText: null,
          previewTruncated: false,
          downloadedByIds: [],
          purgeAfter: sevenDaysLater,
          expiresAt: now.toISOString(),
          completedAt: now.toISOString(),
          createdAt: now.toISOString(),
        },
      ],
    }
    const executedSql: unknown[] = []
    const db = makeFakeDb(state)
    ;(db as unknown as { execute: (q: unknown) => Promise<{ rows: unknown[] }> }).execute = (q) => {
      executedSql.push(q)
      return Promise.resolve({ rows: [] })
    }
    const { deps, stored } = makeFakeBlob()
    stored.set(pathname, {
      bytes: PNG_BYTES,
      contentType: "image/png",
      url: `https://sigpriv12345.private.blob.vercel-storage.com/${pathname}`,
    })

    await getSignalAttachmentContent(nachoViewer, signalRow.id, "sat_ephemeral0123456", {
      db,
      blob: deps,
      env: ENV_ISOLATED,
      now: () => now,
      intent: "preview",
    })
    expect(executedSql).toHaveLength(0)

    await getSignalAttachmentContent(nachoViewer, signalRow.id, "sat_ephemeral0123456", {
      db,
      blob: deps,
      env: ENV_ISOLATED,
      now: () => now,
      intent: "download",
    })
    expect(executedSql).toHaveLength(1)

    state.attachments[0]!.purgeAfter = fifteenMinLater
    const afterGrace = new Date(now.getTime() + SIGNAL_ATTACHMENT_POST_DOWNLOAD_GRACE_MS + 1000)
    expect(isAttachmentPurgeDue(state.attachments[0]?.purgeAfter as string, afterGrace)).toBe(true)
    await expect(
      getSignalAttachmentContent(nachoViewer, signalRow.id, "sat_ephemeral0123456", {
        db,
        blob: deps,
        env: ENV_ISOLATED,
        now: () => afterGrace,
      }),
    ).rejects.toMatchObject({ status: 404, message: "Attachment not found." })
  })
})

describe("backward compatibility, bot projection and HTTP routes", () => {
  const prevBotHash = process.env.SIGNALS_BOT_TOKEN_SHA256
  const botToken = `csbot_${"b".repeat(48)}`
  const spies: { mockRestore(): void }[] = []

  afterEach(() => {
    process.env.SIGNALS_BOT_TOKEN_SHA256 = prevBotHash
    while (spies.length > 0) spies.pop()?.mockRestore()
  })

  test("existing Signals enum snapshots stay unchanged for @crafter/cli@0.16.0 compatibility", () => {
    expect([...SIGNAL_EVENT_KINDS]).toEqual([
      "created",
      "seen",
      "ack",
      "pass",
      "take",
      "done",
      "object",
      "cancel",
      "assign",
      "expired",
    ])
    expect([...SIGNAL_INPUT_VIAS]).toEqual(["web", "cli", "tui", "mcp"])
    expect([...SIGNAL_VIAS]).toEqual(["web", "cli", "tui", "mcp", "system"])
  })

  test("older API payloads without attachmentCount or attachments parse cleanly with defaults", () => {
    const summary = projectSignalSummary(
      policyRailly,
      { ...policySignal, attachmentCount: 3 },
      [],
      {
        u_railly: { handle: "railly", displayName: "Railly" },
        u_nacho: { handle: "nacho", displayName: "Nacho" },
      },
      "https://crafter.run",
      now,
    )
    expect(summary.attachmentCount).toBe(3)

    const botSummary = projectSignalSummary(
      { ...policyRailly, clerkUserId: SIGNALS_BOT_ID },
      { ...policySignal, attachmentCount: 3 },
      [],
      {
        u_railly: { handle: "railly", displayName: "Railly" },
        u_nacho: { handle: "nacho", displayName: "Nacho" },
      },
      "https://crafter.run",
      now,
    )
    expect(botSummary.attachmentCount).toBe(0)

    const legacySummary = { ...summary } as Record<string, unknown>
    delete legacySummary.attachmentCount
    expect(signalSummarySchema.parse(legacySummary).attachmentCount).toBe(0)

    const legacyDetail = signalDetailResponseSchema.parse({
      signal: legacySummary,
      events: [],
      participants: [],
      untrustedContent: true,
    })
    expect(legacyDetail.attachments).toEqual([])
  })

  test("telemetry normalizes sat_ attachment IDs to :id", () => {
    expect(
      normalizeApiRoute(
        "GET",
        "/v1/signals/sig_abc123456789/attachments/sat_0123456789abcdef/content",
      ),
    ).toBe("GET /v1/signals/:id/attachments/:id/content")
  })

  test("every attachment HTTP route requires human auth and refuses bot tokens with 401", async () => {
    process.env.SIGNALS_BOT_TOKEN_SHA256 = hashSignalsBotToken(botToken)
    const routes: [string, string, unknown?][] = [
      ["POST", `/v1/signals/${signalRow.id}/attachments`],
      [
        "POST",
        `/v1/signals/${signalRow.id}/attachments/uploads`,
        { name: "cover.png", sizeBytes: 10, sha256: sha(PNG_BYTES) },
      ],
      ["POST", `/v1/signals/${signalRow.id}/attachments/sat_0123456789abcdef/complete`],
      ["GET", `/v1/signals/${signalRow.id}/attachments/sat_0123456789abcdef/content`],
      ["POST", `/v1/signals/${signalRow.id}/attachments/sat_0123456789abcdef/download-url`],
      ["DELETE", `/v1/signals/${signalRow.id}/attachments/sat_0123456789abcdef`],
    ]

    for (const [method, path, body] of routes) {
      const unauth = await app.fetch(
        new Request(`http://localhost${path}`, {
          method,
          headers: body ? { "Content-Type": "application/json" } : {},
          body: body ? JSON.stringify(body) : undefined,
        }),
      )
      expect(unauth.status, `unauth ${method} ${path}`).toBe(401)
      expect(unauth.headers.get("WWW-Authenticate")).toContain("Bearer")

      const asBot = await app.fetch(
        new Request(`http://localhost${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${botToken}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        }),
      )
      expect(asBot.status, `bot ${method} ${path}`).toBe(401)
    }

    // Over 50 MiB fails validation before auth/DB
    const tooBig = await app.fetch(
      new Request(`http://localhost/v1/signals/${signalRow.id}/attachments/uploads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "huge.zip",
          sizeBytes: SIGNAL_ATTACHMENT_MAX_BYTES + 1,
          sha256: sha(PNG_BYTES),
        }),
      }),
    )
    expect(tooBig.status).toBe(400)
    spies.push(spyOn(console, "error").mockImplementation(() => {}))
  })
})
