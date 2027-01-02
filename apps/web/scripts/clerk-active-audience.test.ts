import { afterEach, describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

import {
  AUDIENCE_NOTICE,
  AudienceError,
  CLERK_USERS_URL,
  PAGE_SIZE,
  audienceFileName,
  audienceJsonl,
  classifyUser,
  clerkUsersUrl,
  emptyTally,
  nextOffset,
  parseAudienceArgs,
  parseEnvFile,
  readEnvFile,
  resolveTmpRoot,
  tallyPage,
  writeAudience,
  type ClerkAudienceUser,
} from "@/scripts/clerk-active-audience"

const DAY = 86_400_000
const NOW = Date.UTC(2027, 0, 2)
const CUTOFF = NOW - 90 * DAY
const SCRIPT = path.join(import.meta.dir, "clerk-active-audience.ts")

const verifiedAddress = (id: string, emailAddress: string) => ({
  id,
  email_address: emailAddress,
  verification: { status: "verified" },
})

function user(overrides: Partial<ClerkAudienceUser> = {}): ClerkAudienceUser {
  return {
    primary_email_address_id: "id_1",
    email_addresses: [verifiedAddress("id_1", "ada@example.com")],
    last_active_at: NOW - DAY,
    ...overrides,
  }
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex")

/** The fixed code a failing call throws, so tests never depend on a message that may carry a path. */
function codeOf(run: () => unknown): string | null {
  try {
    run()
    return null
  } catch (error) {
    return error instanceof AudienceError ? error.code : "not-an-audience-error"
  }
}

const dirs: string[] = []
function makeTmp(): string {
  const dir = fs.mkdtempSync(path.join(resolveTmpRoot(), "crafter-audience-test-"))
  dirs.push(dir)
  return dir
}
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe("paging", () => {
  test("requests the newest users first", () => {
    expect(clerkUsersUrl(0).toString()).toBe(
      `${CLERK_USERS_URL}?limit=${PAGE_SIZE}&offset=0&order_by=-last_active_at`,
    )
    expect(clerkUsersUrl(1000, 10).searchParams.get("offset")).toBe("1000")
    expect(clerkUsersUrl(0).searchParams.get("limit")).toBe("500")
  })

  test("stops on an empty page, a short page or the cutoff", () => {
    expect(nextOffset([], CUTOFF, 0)).toBeNull()
    expect(nextOffset([user()], CUTOFF, 0)).toBeNull()
    const full = Array.from({ length: PAGE_SIZE }, () => user())
    expect(nextOffset(full, CUTOFF, 0)).toBe(PAGE_SIZE)
    expect(nextOffset(full, CUTOFF, PAGE_SIZE)).toBe(PAGE_SIZE * 2)
    expect(nextOffset([...full, user({ last_active_at: CUTOFF - 1 })], CUTOFF, 0)).toBeNull()
  })

  test("a user without last_active_at ends the walk", () => {
    const full = Array.from({ length: PAGE_SIZE }, () => user())
    expect(nextOffset([...full, user({ last_active_at: null })], CUTOFF, 0)).toBeNull()
  })
})

describe("filtering", () => {
  const seen = new Set<string>()

  test("keeps a verified address of an active user", () => {
    expect(classifyUser(user(), CUTOFF, undefined, seen)).toEqual({
      entry: { email: "ada@example.com", lastActiveAt: NOW - DAY },
    })
  })

  test("skips banned and locked accounts", () => {
    expect(classifyUser(user({ banned: true }), CUTOFF, undefined, seen)).toEqual({
      reason: "bannedOrLocked",
    })
    expect(classifyUser(user({ locked: true }), CUTOFF, undefined, seen)).toEqual({
      reason: "bannedOrLocked",
    })
  })

  test("skips anyone older than the cutoff", () => {
    expect(classifyUser(user({ last_active_at: CUTOFF - 1 }), CUTOFF, undefined, seen)).toEqual({
      reason: "inactive",
    })
    expect(classifyUser(user({ last_active_at: null }), CUTOFF, undefined, seen)).toEqual({
      reason: "inactive",
    })
  })

  test("skips unverified addresses and GitHub noreply addresses", () => {
    expect(
      classifyUser(
        user({
          email_addresses: [
            {
              id: "id_1",
              email_address: "ada@example.com",
              verification: { status: "unverified" },
            },
          ],
        }),
        CUTOFF,
        undefined,
        seen,
      ),
    ).toEqual({ reason: "unverifiedOrNoEmail" })
    expect(
      classifyUser(
        user({
          email_addresses: [verifiedAddress("id_1", "42+railly@users.noreply.github.com")],
        }),
        CUTOFF,
        undefined,
        seen,
      ),
    ).toEqual({ reason: "githubNoreply" })
    expect(classifyUser(user({ email_addresses: [] }), CUTOFF, undefined, seen)).toEqual({
      reason: "unverifiedOrNoEmail",
    })
  })

  test("skips suppressed addresses", () => {
    const suppress = sha256("ada@example.com")
    expect(classifyUser(user(), CUTOFF, suppress, seen)).toEqual({ reason: "suppressed" })
    expect(classifyUser(user(), CUTOFF, sha256("@example.com"), seen)).toEqual({
      reason: "suppressed",
    })
    expect(classifyUser(user(), CUTOFF, sha256("other@example.com"), seen)).not.toEqual({
      reason: "suppressed",
    })
  })

  test("counts repeats once", () => {
    const tally = emptyTally("crafter", 90)
    tallyPage(tally, [user(), user({ last_active_at: NOW - 2 * DAY })], CUTOFF, undefined)

    expect(tally.summary).toEqual({
      product: "crafter",
      days: 90,
      scanned: 2,
      active: 2,
      eligible: 1,
      excluded: {
        inactive: 0,
        bannedOrLocked: 0,
        unverifiedOrNoEmail: 0,
        githubNoreply: 0,
        suppressed: 0,
        duplicate: 1,
      },
    })
    expect(tally.rows).toEqual([{ email: "ada@example.com", lastActiveAt: NOW - DAY }])
  })

  test("the summary never carries an address", () => {
    const tally = emptyTally("crafter", 90)
    tallyPage(
      tally,
      [
        user(),
        user({ banned: true, email_addresses: [verifiedAddress("id_1", "banned@example.com")] }),
        user({ last_active_at: CUTOFF - 1 }),
        user({
          email_addresses: [
            {
              id: "id_1",
              email_address: "unverified@example.com",
              verification: { status: "unverified" },
            },
          ],
        }),
      ],
      CUTOFF,
      undefined,
    )
    expect(tally.summary.scanned).toBe(4)
    expect(JSON.stringify(tally.summary)).not.toContain("@")
  })
})

describe("jsonl output", () => {
  test("a meta line first, then one inert object per recipient", () => {
    const jsonl = audienceJsonl(
      [
        { email: "ada@example.com", lastActiveAt: NOW - DAY },
        { email: '=HYPERLINK("http://x")@example.com', lastActiveAt: NOW },
      ],
      { product: "crafter", days: 90 },
    )
    const lines = jsonl.trimEnd().split("\n")

    expect(lines).toHaveLength(3)
    expect(JSON.parse(lines[0])).toEqual({
      kind: "meta",
      notice: AUDIENCE_NOTICE,
      product: "crafter",
      days: 90,
    })
    expect(JSON.parse(lines[1])).toEqual({
      kind: "recipient",
      email: '=HYPERLINK("http://x")@example.com',
      lastActiveAt: "2027-01-02T00:00:00.000Z",
    })
    expect(JSON.parse(lines[2])).toEqual({
      kind: "recipient",
      email: "ada@example.com",
      lastActiveAt: "2027-01-01T00:00:00.000Z",
    })
    expect(AUDIENCE_NOTICE).toBe(
      "product-origin audience; NOT consent for crafter-mail; never import",
    )
    for (const line of lines) expect(() => JSON.parse(line)).not.toThrow()
  })

  test("an empty audience still writes the meta line", () => {
    const lines = audienceJsonl([], { product: "petdex", days: 7 }).trimEnd().split("\n")
    expect(lines).toHaveLength(1)
    expect(JSON.parse(lines[0]).product).toBe("petdex")
  })
})

describe("--out destination", () => {
  const root = resolveTmpRoot()

  test("accepts a plain file name or a path directly in the temp root", () => {
    expect(audienceFileName("audience.jsonl", root)).toBe("audience.jsonl")
    expect(audienceFileName("  audience.jsonl  ", root)).toBe("audience.jsonl")
    expect(audienceFileName(path.join(root, "audience.jsonl"), root)).toBe("audience.jsonl")
  })

  test("refuses traversal, nested paths and unsafe names", () => {
    for (const value of [
      "",
      "   ",
      "..",
      ".",
      "../../etc/passwd",
      "/etc/passwd",
      path.join(root, "..", "audience.jsonl"),
      path.join(root, "nested", "audience.jsonl"),
      "sub/audience.jsonl",
      "ada@example.com.jsonl",
      "with space.jsonl",
      `${"a".repeat(130)}.jsonl`,
      "a\nb.jsonl",
    ])
      expect(
        codeOf(() => audienceFileName(value, root)),
        JSON.stringify(value),
      ).toBe("invalid_out")
  })

  test("refuses a symlinked parent directory", () => {
    const dir = makeTmp()
    const real = path.join(dir, "real")
    fs.mkdirSync(real, { mode: 0o700 })
    const link = path.join(root, `crafter-audience-link-${process.pid}-${Date.now()}`)
    dirs.push(link)
    fs.symlinkSync(real, link)

    expect(codeOf(() => audienceFileName(path.join(link, "audience.jsonl"), root))).toBe(
      "invalid_out",
    )
    expect(codeOf(() => audienceFileName(path.join(real, "audience.jsonl"), root))).toBe(
      "invalid_out",
    )
  })

  test("writes into a fresh owner-only directory, never the caller's parent", () => {
    const { dir, file } = writeAudience(
      "audience.jsonl",
      [{ email: "ada@example.com", lastActiveAt: NOW }],
      { product: "crafter", days: 90 },
    )
    dirs.push(dir)

    expect(path.dirname(file)).toBe(dir)
    expect(path.basename(dir).startsWith("crafter-audience-")).toBe(true)
    expect(path.dirname(dir)).toBe(root)
    expect(fs.statSync(dir).mode & 0o777).toBe(0o700)
    expect(fs.statSync(file).mode & 0o777).toBe(0o600)
    expect(fs.readFileSync(file, "utf8")).toContain("ada@example.com")
    expect(codeOf(() => writeAudience("../escape.jsonl", [], { product: "p", days: 1 }))).toBe(
      "invalid_out",
    )
  })
})

describe("arguments", () => {
  test("defaults to 90 days and the crafter product", () => {
    expect(parseAudienceArgs([])).toEqual({
      envFile: undefined,
      days: 90,
      product: "crafter",
      out: undefined,
    })
    expect(parseAudienceArgs(["--days", "30", "--product", "petdex", "--out", "a.jsonl"])).toEqual({
      envFile: undefined,
      days: 30,
      product: "petdex",
      out: "a.jsonl",
    })
  })

  test("rejects nonsense with a fixed code, never echoing the argument", () => {
    for (const argv of [
      ["--days", "0"],
      ["--days", "abc"],
      ["--product", "Not A Name"],
      ["--nope"],
      ["positional"],
    ])
      expect(codeOf(() => parseAudienceArgs(argv))).not.toBeNull()
    expect(codeOf(() => parseAudienceArgs(["--days", "0"]))).toBe("invalid_arguments")
    expect(codeOf(() => parseAudienceArgs(["--nope"]))).toBe("invalid_arguments")
  })

  test("reads an env file without keeping comments or quotes", () => {
    expect(
      parseEnvFile(
        [
          "# comment",
          "export CLERK_SECRET_KEY=sk_test_123",
          "",
          'MAIL_SUPPRESS="abc,def"',
          "bad line",
        ].join("\n"),
      ),
    ).toEqual({ CLERK_SECRET_KEY: "sk_test_123", MAIL_SUPPRESS: "abc,def" })
    expect(codeOf(() => readEnvFile("/nonexistent/env/file"))).toBe("invalid_env_file")
  })
})

describe("command line", () => {
  const run = (...args: string[]) => {
    const result = spawnSync(process.execPath, [SCRIPT, ...args], {
      encoding: "utf8",
      env: { ...process.env, CLERK_SECRET_KEY: "" },
    })
    return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
  }

  test("an email-bearing --out fails before Clerk with a fixed message", () => {
    const { status, stdout, stderr } = run("--out", "ada@example.com.jsonl", "--days", "7")

    expect(status).toBe(1)
    expect(stdout).toBe("")
    expect(stderr).toBe("audience export failed: invalid_out\n")
    expect(stderr).not.toContain("@")
    expect(stderr).not.toContain("example")
    expect(stderr).not.toContain("ada")
  })

  test("a valid --out still refuses to talk to Clerk without a key, and prints no path", () => {
    const { status, stdout, stderr } = run("--out", "audience.jsonl", "--days", "7")

    expect(status).toBe(1)
    expect(stdout).toBe("")
    expect(stderr).toBe("audience export failed: missing_secret\n")
    expect(stderr).not.toContain("@")
    expect(stderr).not.toContain(os.tmpdir())
  })

  test("an empty --out fails before Clerk with invalid_out", () => {
    for (const args of [
      ["--out=", "--days", "7"],
      ["--out", "", "--days", "7"],
    ]) {
      const { status, stdout, stderr } = run(...args)
      expect(status).toBe(1)
      expect(stdout).toBe("")
      expect(stderr).toBe("audience export failed: invalid_out\n")
    }
  })

  test("bad flags fail with a fixed code", () => {
    const { status, stderr, stdout } = run("--days", "0")
    expect(status).toBe(1)
    expect(stdout).toBe("")
    expect(stderr).toBe("audience export failed: invalid_arguments\n")
  })
})

describe("isolation from the mail engine", () => {
  const source = fs.readFileSync(SCRIPT, "utf8")

  test("never touches the apps/api mail routes or the web signup", () => {
    for (const forbidden of ["/v1/mail", "launches/subscribe", "CRON_SECRET", "MAIL_API_"])
      expect(source, forbidden).not.toContain(forbidden)
  })

  test("never imports the launcher mail module", () => {
    expect(source).not.toContain("launches-mail")
    expect(source).toContain("launches-email")
  })

  test("states that the export is not a mailing list", () => {
    expect(source).toContain("never import")
    expect(source).toContain("opt-in")
  })
})
