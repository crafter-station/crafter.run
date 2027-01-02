import { createHash } from "node:crypto"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, test } from "bun:test"
import {
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  type SignalAttachment,
  type SignalDetailResponse,
  type SignalSummary,
} from "@crafter/contracts"

import { buildApiHeaders } from "../src/api"
import { formatDetail, runSignals, SIGNALS_SAFETY_NOTE, type SignalsDeps } from "../src/signals"
import {
  isSensitiveLocalPath,
  prepareLocalAttachment,
  pullSignalAttachments,
  resolveSafePullFilePath,
  type AttachmentsCliDeps,
} from "../src/signals-attachments"

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01])
const MD_BYTES = new TextEncoder().encode("# Notes\nLine 2\u001b[31mred\u001b[0m\n")

function sha(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

const dirs: string[] = []
function makeTempDir(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "crafter-att-test-")))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop()!
    rmSync(dir, { recursive: true, force: true })
  }
})

const baseSignal: SignalSummary = {
  id: "sig_abc123456789",
  authorHandle: "nacho",
  authorName: "Ignacio Velásquez",
  scope: "core",
  toKind: "user",
  toTarget: "railly",
  routingMode: "unicast",
  ask: "do",
  title: "Covers *hacking",
  body: null,
  sourceUrl: null,
  dueAt: "2027-01-04T04:00:00.000Z",
  ownerHandle: "railly",
  ownerName: "Railly Hugo",
  leaseUntil: null,
  status: "open",
  effectiveStatus: "open",
  resolutionNote: null,
  version: 1,
  counts: { total: 1, confirmed: 0, passed: 0, objected: 0, seen: 0, pending: 1 },
  attachmentCount: 1,
  viewerState: {
    seen: true,
    myResponse: "pending",
    isAuthor: false,
    isOwner: true,
    isInAudience: true,
    needsAction: true,
  },
  waUrl: null,
  createdAt: "2027-01-02T04:00:00.000Z",
  updatedAt: "2027-01-02T04:00:00.000Z",
}

function makeAttachment(overrides: Partial<SignalAttachment> = {}): SignalAttachment {
  return {
    id: "sat_0123456789abcdef",
    signalId: baseSignal.id,
    uploaderHandle: "railly",
    uploaderName: "Railly Hugo",
    name: "cover.png",
    mimeType: "image/png",
    kind: "image",
    sizeBytes: PNG_BYTES.length,
    sha256: sha(PNG_BYTES),
    inlineSafe: true,
    previewText: null,
    previewTruncated: false,
    context: "attach",
    via: "cli",
    createdAt: "2027-01-02T05:00:00.000Z",
    expiresAt: null,
    downloadedCount: 0,
    canDelete: true,
    ...overrides,
  }
}

function makeDeps(attachments: AttachmentsCliDeps, detail?: SignalDetailResponse): SignalsDeps {
  const det: SignalDetailResponse = detail ?? {
    signal: baseSignal,
    events: [],
    participants: [],
    attachments: [makeAttachment()],
    untrustedContent: true,
  }
  return {
    inbox: async () => {
      throw new Error("unused")
    },
    detail: async () => det,
    seen: async () => ({ ok: true, cursorSeq: 0 }),
    respond: async () => ({
      signal: { ...baseSignal, version: 2, status: "done", effectiveStatus: "done" },
      event: {
        id: "11111111-1111-4111-8111-111111111111",
        seq: 2,
        signalId: baseSignal.id,
        actorHandle: "railly",
        actorName: "Railly Hugo",
        kind: "done",
        via: "cli",
        note: null,
        metadata: null,
        createdAt: "2027-01-02T05:00:00.000Z",
      },
      untrustedContent: true,
    }),
    create: async () => ({ signal: baseSignal, waUrl: null, untrustedContent: true }),
    members: async () => ({ members: [] }),
    updateMe: async () => {
      throw new Error("unused")
    },
    listMeetings: async () => ({ meetings: [], untrustedContent: true }),
    getMeeting: async () => {
      throw new Error("unused")
    },
    publishMeeting: async () => {
      throw new Error("unused")
    },
    listInventory: async () => ({ assets: [], canEdit: false, untrustedContent: true }),
    verifyAsset: async () => {
      throw new Error("unused")
    },
    attachments,
    isTTY: false,
    now: () => new Date("2027-01-02T10:00:00.000Z"),
  }
}

describe("buildApiHeaders FormData handling", () => {
  test("does not set JSON content-type for FormData bodies", () => {
    const form = new FormData()
    form.append("file", new Blob([PNG_BYTES], { type: "image/png" }), "cover.png")
    const formHeaders = buildApiHeaders({ method: "POST", body: form }, "tok")
    expect(formHeaders.get("authorization")).toBe("Bearer tok")
    expect(formHeaders.has("content-type")).toBe(false)

    const jsonHeaders = buildApiHeaders({ method: "POST", body: '{"ok":true}' }, "tok")
    expect(jsonHeaders.get("content-type")).toBe("application/json")
  })
})

describe("sensitive file guard and local preparation", () => {
  test("blocks .env, SSH keys, .npmrc and ~/.ssh paths unless --allow-sensitive", async () => {
    const home = makeTempDir()
    expect(isSensitiveLocalPath(join(home, ".env.local"), home)).toBe(true)
    expect(isSensitiveLocalPath(join(home, "id_rsa"), home)).toBe(true)
    expect(isSensitiveLocalPath(join(home, "server.pem"), home)).toBe(true)
    expect(isSensitiveLocalPath(join(home, ".npmrc"), home)).toBe(true)
    expect(isSensitiveLocalPath(join(home, ".ssh", "config.txt"), home)).toBe(true)
    expect(isSensitiveLocalPath(join(home, "cover.png"), home)).toBe(false)

    const keyFile = join(home, "credentials.json")
    writeFileSync(keyFile, '{"token":"x"}')
    await expect(prepareLocalAttachment(keyFile, { homeDir: home })).rejects.toThrow(
      /--allow-sensitive/,
    )
    const allowed = await prepareLocalAttachment(keyFile, { allowSensitive: true, homeDir: home })
    expect(allowed.fileName).toBe("credentials.json")

    const real = join(home, "cover.png")
    writeFileSync(real, PNG_BYTES)
    const link = join(home, "link.png")
    symlinkSync(real, link)
    await expect(prepareLocalAttachment(link, { homeDir: home })).rejects.toThrow(/regular file/)
  })
})

describe("crafter signals attach, send --attach and partial failures", () => {
  test("supports repeatable --attach on send and exits 1 with structured JSON on partial failure", async () => {
    const dir = makeTempDir()
    const good = join(dir, "cover.png")
    const bad = join(dir, "missing.png")
    writeFileSync(good, PNG_BYTES)

    const uploadedForms: FormData[] = []
    const attDeps: AttachmentsCliDeps = {
      uploadDirect: async (_id, form) => {
        uploadedForms.push(form)
        return { attachment: makeAttachment(), untrustedContent: true }
      },
      createUpload: async () => {
        throw new Error("unexpected")
      },
      completeUpload: async () => {
        throw new Error("unexpected")
      },
      content: async () => new Response(PNG_BYTES),
      downloadUrl: async () => {
        throw new Error("unexpected")
      },
      deleteAttachment: async () => ({ ok: true }),
    }

    const out: string[] = []
    const err: string[] = []
    const code = await runSignals(
      [
        "send",
        "--to",
        "nacho",
        "--ask",
        "update",
        "--title",
        "Covers listos",
        "--attach",
        good,
        "--attach",
        bad,
        "--json",
      ],
      makeDeps(attDeps),
      { out: (s) => out.push(s), err: (s) => err.push(s) },
    )
    expect(code).toBe(1)
    expect(uploadedForms).toHaveLength(1)
    const parsed = JSON.parse(out.join("\n"))
    expect(parsed.safetyNote).toBe(SIGNALS_SAFETY_NOTE)
    expect(parsed.uploaded).toHaveLength(1)
    expect(parsed.failed).toHaveLength(1)
    expect(parsed.retryHint).toBeUndefined()
    expect(parsed.retryArgv).toEqual(["crafter", "signals", "attach", baseSignal.id, bad])
  })

  test("routes files > 3.5 MiB through createUpload -> uploadToBlob -> completeUpload", async () => {
    const dir = makeTempDir()
    const bigPath = join(dir, "big.bin.png")
    const bigBytes = new Uint8Array(SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES + 16)
    bigBytes.set(PNG_BYTES, 0)
    writeFileSync(bigPath, bigBytes)

    const steps: string[] = []
    const attDeps: AttachmentsCliDeps = {
      uploadDirect: async () => {
        throw new Error("should not call direct")
      },
      createUpload: async () => {
        steps.push("createUpload")
        return {
          state: "upload",
          attachmentId: "sat_0123456789abcdef",
          pathname: "signals/sig_abc123456789/sat_0123456789abcdef/big.bin.png",
          clientToken: "client_tok",
          contentType: "image/png",
          expiresAt: "2027-01-02T10:15:00.000Z",
          multipart: false,
        }
      },
      uploadToBlob: async (arg) => {
        steps.push(`blob:${arg.clientToken}`)
      },
      completeUpload: async () => {
        steps.push("completeUpload")
        return {
          attachment: makeAttachment({
            name: "big.bin.png",
            sizeBytes: bigBytes.length,
            sha256: sha(bigBytes),
          }),
          untrustedContent: true,
        }
      },
      content: async () => new Response(),
      downloadUrl: async () => {
        throw new Error("unused")
      },
      deleteAttachment: async () => ({ ok: true }),
    }

    const out: string[] = []
    const code = await runSignals(["attach", baseSignal.id, bigPath, "--json"], makeDeps(attDeps), {
      out: (s) => out.push(s),
      err: () => {},
    })
    expect(code).toBe(0)
    expect(steps).toEqual(["createUpload", "blob:client_tok", "completeUpload"])
  })

  test("detach requires --yes when non-interactive and deletes when passed", async () => {
    const deleted: string[] = []
    const attDeps: AttachmentsCliDeps = {
      uploadDirect: async () => {
        throw new Error("unused")
      },
      createUpload: async () => {
        throw new Error("unused")
      },
      completeUpload: async () => {
        throw new Error("unused")
      },
      content: async () => new Response(),
      downloadUrl: async () => {
        throw new Error("unused")
      },
      deleteAttachment: async (_sig, att) => {
        deleted.push(att)
        return { ok: true }
      },
    }
    await expect(
      runSignals(["detach", baseSignal.id, "sat_0123456789abcdef", "--json"], makeDeps(attDeps), {
        out: () => {},
        err: () => {},
      }),
    ).rejects.toThrow(/--yes/)

    const out: string[] = []
    const code = await runSignals(
      ["detach", baseSignal.id, "sat_0123456789abcdef", "--yes", "--json"],
      makeDeps(attDeps),
      { out: (s) => out.push(s), err: () => {} },
    )
    expect(code).toBe(0)
    expect(deleted).toEqual(["sat_0123456789abcdef"])
  })
})

describe("pull security, integrity and terminal sanitization", () => {
  test("confines paths inside dest, disambiguates collisions without --force, verifies sha256 and deletes .part on mismatch", async () => {
    const dest = makeTempDir()
    const safe = resolveSafePullFilePath(dest, "../../etc/passwd", "sat_0123456789abcdef", false)
    expect(safe).toBe(join(dest, "passwd"))

    writeFileSync(join(dest, "cover.png"), "existing")
    const clash = resolveSafePullFilePath(dest, "cover.png", "sat_0123456789abcdef", false)
    expect(clash).toBe(join(dest, "cover (sat_0123456789abcdef).png"))

    const att = makeAttachment()
    const detail: SignalDetailResponse = {
      signal: baseSignal,
      events: [],
      participants: [],
      attachments: [att],
      untrustedContent: true,
    }

    // Mismatched sha256 fails and deletes .part file
    const badDeps: AttachmentsCliDeps = {
      uploadDirect: async () => {
        throw new Error("unused")
      },
      createUpload: async () => {
        throw new Error("unused")
      },
      completeUpload: async () => {
        throw new Error("unused")
      },
      content: async () => new Response(new Uint8Array([0, 1, 2, 3])),
      downloadUrl: async () => {
        throw new Error("unused")
      },
      deleteAttachment: async () => ({ ok: true }),
    }
    await expect(pullSignalAttachments(detail, badDeps, { destDir: dest })).rejects.toThrow(
      /Integrity mismatch/,
    )
    expect(existsSync(`${clash}.${att.id}.part`)).toBe(false)

    // Matching bytes succeed without overwriting existing file
    const goodDeps: AttachmentsCliDeps = {
      ...badDeps,
      content: async () => new Response(PNG_BYTES),
    }
    const pulled = await pullSignalAttachments(detail, goodDeps, { destDir: dest })
    expect(pulled.downloaded).toHaveLength(1)
    expect(pulled.downloaded[0]!.path).toBe(clash)
    expect(new Uint8Array(readFileSync(clash))).toEqual(PNG_BYTES)
    expect(readFileSync(join(dest, "cover.png"), "utf8")).toBe("existing")
  })

  test("pulls > 4 MiB via signed downloadUrl using fetchExternal without any Authorization header", async () => {
    const dest = makeTempDir()
    const bigBytes = new Uint8Array(SIGNAL_ATTACHMENT_PROXY_MAX_BYTES + 10)
    bigBytes[0] = 0x50
    const att = makeAttachment({
      name: "kit.zip",
      kind: "archive",
      mimeType: "application/zip",
      inlineSafe: false,
      sizeBytes: bigBytes.length,
      sha256: sha(bigBytes),
    })
    const externalCalls: string[] = []
    const deps: AttachmentsCliDeps = {
      uploadDirect: async () => {
        throw new Error("unused")
      },
      createUpload: async () => {
        throw new Error("unused")
      },
      completeUpload: async () => {
        throw new Error("unused")
      },
      content: async () => {
        throw new Error("must not call /content for > 4 MiB")
      },
      downloadUrl: async () => ({
        url: "https://sigpriv.private.blob.vercel-storage.com/signals/x?sig=abc",
        expiresAt: "2027-01-02T10:02:00.000Z",
        sizeBytes: bigBytes.length,
        sha256: att.sha256,
        name: att.name,
      }),
      fetchExternal: async (url) => {
        externalCalls.push(url)
        return new Response(bigBytes)
      },
      deleteAttachment: async () => ({ ok: true }),
    }

    const res = await pullSignalAttachments(
      {
        signal: baseSignal,
        events: [],
        participants: [],
        attachments: [att],
        untrustedContent: true,
      },
      deps,
      { destDir: dest },
    )
    expect(externalCalls).toEqual([
      "https://sigpriv.private.blob.vercel-storage.com/signals/x?sig=abc",
    ])
    expect(res.downloaded[0]!.sizeBytes).toBe(bigBytes.length)
  })

  test("formatDetail sanitizes terminal escapes in attachment names and previews", () => {
    const rendered = formatDetail({
      signal: baseSignal,
      events: [],
      participants: [],
      attachments: [
        makeAttachment({
          name: "notes\u001b[31m.md",
          kind: "text",
          mimeType: "text/markdown",
          inlineSafe: false,
          sizeBytes: MD_BYTES.length,
          sha256: sha(MD_BYTES),
          previewText: new TextDecoder().decode(MD_BYTES),
        }),
      ],
      untrustedContent: true,
    })
    expect(rendered).toContain("attachments 1")
    expect(rendered).toContain("notes.md")
    expect(rendered).toContain("│ # Notes")
    expect(rendered).toContain("│ Line 2red")
    expect(rendered).not.toContain("\u001b")
  })
})
