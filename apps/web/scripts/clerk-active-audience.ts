/**
 * Read-only Clerk audience export.
 *
 *   bun scripts/clerk-active-audience.ts
 *   bun scripts/clerk-active-audience.ts --days 30 --out audience.jsonl
 *
 * Needs CLERK_SECRET_KEY, optionally from `--env-file`. Stdout is counts only and never carries an
 * address. With `--out`, the export lands as JSON Lines inside a fresh `crafter-audience-*` directory
 * under the temp root, owner-only, so no caller-supplied path is ever echoed back.
 *
 * This is a product-origin audience, not a mailing list: every address it writes still needs its own
 * opt-in and confirmation, so nothing here may supply another send list, ever.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"

import {
  isGithubNoreplyEmail,
  pickLaunchesEmailRest,
  type ClerkRestUserEmails,
} from "../lib/launches-email"
import { isSuppressed } from "../lib/mail-suppress"

export const CLERK_USERS_URL = "https://api.clerk.com/v1/users"
export const PAGE_SIZE = 500
export const PAGE_DELAY_MS = 100
export const MAX_PAGES = 200
export const AUDIENCE_NOTICE = "product-origin audience; NOT consent for crafter-mail; never import"
const REQUEST_TIMEOUT_MS = 20_000
const DAY_MS = 86_400_000
const EXPORT_DIR_PREFIX = "crafter-audience-"
const SAFE_FILE_NAME = /^[a-zA-Z0-9._-]{1,120}$/

export type AudienceErrorCode =
  | "invalid_arguments"
  | "invalid_out"
  | "invalid_env_file"
  | "missing_secret"
  | "clerk_failed"
  | "too_many_pages"
  | "write_failed"

/**
 * Every failure carries a fixed code. Raw filesystem and HTTP messages can embed a path, and a path
 * can embed an address, so nothing from an underlying error is ever surfaced.
 */
export class AudienceError extends Error {
  constructor(readonly code: AudienceErrorCode) {
    super(code)
    this.name = "AudienceError"
  }
}

export type ClerkAudienceUser = ClerkRestUserEmails & {
  last_active_at?: number | null
  banned?: boolean
  locked?: boolean
}

export type ExclusionReason =
  | "inactive"
  | "bannedOrLocked"
  | "unverifiedOrNoEmail"
  | "githubNoreply"
  | "suppressed"
  | "duplicate"

export type AudienceEntry = { email: string; lastActiveAt: number }

export type AudienceSummary = {
  product: string
  days: number
  scanned: number
  active: number
  eligible: number
  excluded: Record<ExclusionReason, number>
}

export type AudienceTally = {
  summary: AudienceSummary
  rows: AudienceEntry[]
  seen: Set<string>
}

export type AudienceMeta = { product: string; days: number }

export function emptyTally(product: string, days: number): AudienceTally {
  return {
    summary: {
      product,
      days,
      scanned: 0,
      active: 0,
      eligible: 0,
      excluded: {
        inactive: 0,
        bannedOrLocked: 0,
        unverifiedOrNoEmail: 0,
        githubNoreply: 0,
        suppressed: 0,
        duplicate: 0,
      },
    },
    rows: [],
    seen: new Set(),
  }
}

/** `order_by=-last_active_at`, so anything older than the cutoff ends the walk. */
export function isInactive(user: ClerkAudienceUser, cutoff: number): boolean {
  return typeof user.last_active_at !== "number" || user.last_active_at < cutoff
}

export function clerkUsersUrl(offset: number, limit = PAGE_SIZE): URL {
  const url = new URL(CLERK_USERS_URL)
  url.searchParams.set("limit", String(limit))
  url.searchParams.set("offset", String(offset))
  url.searchParams.set("order_by", "-last_active_at")
  return url
}

/** The next offset to fetch, or null when the page was empty or already past the cutoff. */
export function nextOffset(
  users: readonly ClerkAudienceUser[],
  cutoff: number,
  offset: number,
  pageSize = PAGE_SIZE,
): number | null {
  if (users.length === 0) return null
  if (users.some((user) => isInactive(user, cutoff))) return null
  if (users.length < pageSize) return null
  return offset + users.length
}

export type Classification = { entry: AudienceEntry } | { reason: ExclusionReason }

/** Why a verified address was dropped, so the counts stay honest without naming anyone. */
export function exclusionFor(user: ClerkAudienceUser): ExclusionReason {
  const verified = (user.email_addresses ?? []).filter(
    (address) =>
      address.verification?.status === "verified" && typeof address.email_address === "string",
  )
  return verified.some((address) => isGithubNoreplyEmail(String(address.email_address)))
    ? "githubNoreply"
    : "unverifiedOrNoEmail"
}

export function classifyUser(
  user: ClerkAudienceUser,
  cutoff: number,
  suppress: string | undefined,
  seen: ReadonlySet<string>,
): Classification {
  if (user.banned || user.locked) return { reason: "bannedOrLocked" }
  if (isInactive(user, cutoff)) return { reason: "inactive" }

  const email = pickLaunchesEmailRest(user)
  if (!email) return { reason: exclusionFor(user) }
  if (isSuppressed(email, suppress)) return { reason: "suppressed" }
  if (seen.has(email)) return { reason: "duplicate" }
  return { entry: { email, lastActiveAt: user.last_active_at as number } }
}

export function tallyPage(
  tally: AudienceTally,
  users: readonly ClerkAudienceUser[],
  cutoff: number,
  suppress: string | undefined,
): AudienceTally {
  for (const user of users) {
    tally.summary.scanned += 1
    const result = classifyUser(user, cutoff, suppress, tally.seen)
    if ("reason" in result) {
      tally.summary.excluded[result.reason] += 1
      if (result.reason !== "bannedOrLocked" && result.reason !== "inactive")
        tally.summary.active += 1
      continue
    }
    tally.summary.active += 1
    tally.seen.add(result.entry.email)
    tally.rows.push(result.entry)
  }
  tally.summary.eligible = tally.rows.length
  return tally
}

/** JSON Lines: no CSV delimiters, so a spreadsheet formula in an address stays inert data. */
export function audienceJsonl(rows: readonly AudienceEntry[], meta: AudienceMeta): string {
  const lines = [
    JSON.stringify({
      kind: "meta",
      notice: AUDIENCE_NOTICE,
      product: meta.product,
      days: meta.days,
    }),
  ]
  for (const row of [...rows].sort((a, b) => b.lastActiveAt - a.lastActiveAt))
    lines.push(
      JSON.stringify({
        kind: "recipient",
        email: row.email,
        lastActiveAt: new Date(row.lastActiveAt).toISOString(),
      }),
    )
  return `${lines.join("\n")}\n`
}

/** `KEY=VALUE` lines, with quotes stripped. Values are never printed. */
export function parseEnvFile(text: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const raw of text.split("\n")) {
    const line = raw.trim().replace(/^export\s+/, "")
    if (!line || line.startsWith("#")) continue
    const separator = line.indexOf("=")
    if (separator <= 0) continue
    const key = line.slice(0, separator).trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue
    let value = line.slice(separator + 1).trim()
    if (
      value.length > 1 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    )
      value = value.slice(1, -1)
    values[key] = value
  }
  return values
}

export function resolveTmpRoot(tmp = os.tmpdir()): string {
  try {
    return fs.realpathSync(tmp)
  } catch {
    throw new AudienceError("invalid_out")
  }
}

/**
 * A plain file name, or a path whose parent resolves to exactly the temp root. Nested directories
 * and symlinked parents are refused, so `--out` can never point at a directory someone else owns.
 */
export function audienceFileName(outArg: string, tmpRoot: string): string {
  const raw = outArg.trim()
  if (!raw) throw new AudienceError("invalid_out")
  const hasSeparator = raw.includes("/") || raw.includes("\\")
  const name = hasSeparator ? path.basename(path.resolve(raw)) : raw
  if (!SAFE_FILE_NAME.test(name) || name === "." || name === "..")
    throw new AudienceError("invalid_out")
  if (!hasSeparator) return name

  let parent: string
  try {
    parent = fs.realpathSync(path.dirname(path.resolve(raw)))
  } catch {
    throw new AudienceError("invalid_out")
  }
  if (parent !== tmpRoot) throw new AudienceError("invalid_out")
  return name
}

/**
 * Writes inside a directory this process just created under the temp root, so there is no shared
 * parent to swap out between the check and the write.
 */
export function writeAudience(
  fileName: string,
  rows: readonly AudienceEntry[],
  meta: AudienceMeta,
  tmp = os.tmpdir(),
): { dir: string; file: string } {
  if (!SAFE_FILE_NAME.test(fileName) || fileName === "." || fileName === "..")
    throw new AudienceError("invalid_out")
  const root = resolveTmpRoot(tmp)
  let dir: string
  try {
    dir = fs.mkdtempSync(path.join(root, EXPORT_DIR_PREFIX))
    fs.chmodSync(dir, 0o700)
  } catch {
    throw new AudienceError("write_failed")
  }
  const file = path.join(dir, fileName)
  try {
    fs.writeFileSync(file, audienceJsonl(rows, meta), { flag: "wx", mode: 0o600 })
  } catch {
    throw new AudienceError("write_failed")
  }
  return { dir, file }
}

export type AudienceOptions = {
  envFile?: string
  days: number
  product: string
  out?: string
}

export function parseAudienceArgs(argv: readonly string[]): AudienceOptions {
  let values: Record<string, string | undefined>
  try {
    values = parseArgs({
      args: [...argv],
      options: {
        "env-file": { type: "string" },
        days: { type: "string", default: "90" },
        product: { type: "string", default: "crafter" },
        out: { type: "string" },
      },
    }).values
  } catch {
    // The parser quotes the offending argument, which may be anything, so it is never re-thrown.
    throw new AudienceError("invalid_arguments")
  }
  const days = Number(values.days)
  if (!Number.isInteger(days) || days < 1 || days > 3650)
    throw new AudienceError("invalid_arguments")
  const product = (values.product ?? "").trim()
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(product)) throw new AudienceError("invalid_arguments")
  return { envFile: values["env-file"], days, product, out: values.out }
}

export function readEnvFile(file: string): Record<string, string> {
  try {
    return parseEnvFile(fs.readFileSync(file, "utf8"))
  } catch {
    throw new AudienceError("invalid_env_file")
  }
}

async function fetchPage(secret: string, offset: number): Promise<ClerkAudienceUser[]> {
  let response: Response
  try {
    response = await fetch(clerkUsersUrl(offset), {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new AudienceError("clerk_failed")
  }
  if (!response.ok) throw new AudienceError("clerk_failed")
  const payload: unknown = await response.json().catch(() => null)
  if (!Array.isArray(payload)) throw new AudienceError("clerk_failed")
  return payload as ClerkAudienceUser[]
}

const pause = () => new Promise((resolve) => setTimeout(resolve, PAGE_DELAY_MS))

export async function runAudience(
  options: AudienceOptions,
  now = Date.now(),
): Promise<AudienceTally> {
  const secret = process.env.CLERK_SECRET_KEY
  if (!secret) throw new AudienceError("missing_secret")
  const cutoff = now - options.days * DAY_MS
  const tally = emptyTally(options.product, options.days)

  let offset = 0
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const users = await fetchPage(secret, offset)
    tallyPage(tally, users, cutoff, process.env.MAIL_SUPPRESS)
    const next = nextOffset(users, cutoff, offset)
    if (next === null) return tally
    offset = next
    await pause()
  }
  throw new AudienceError("too_many_pages")
}

async function main() {
  const options = parseAudienceArgs(process.argv.slice(2))
  // `--out` is validated before Clerk is contacted, so a bad or empty destination fails without any query.
  const fileName =
    options.out !== undefined ? audienceFileName(options.out, resolveTmpRoot()) : null
  if (options.envFile) {
    const loaded = readEnvFile(options.envFile)
    for (const key of ["CLERK_SECRET_KEY", "MAIL_SUPPRESS"])
      if (!process.env[key] && loaded[key]) process.env[key] = loaded[key]
  }

  const tally = await runAudience(options)
  if (fileName)
    writeAudience(fileName, tally.rows, { product: options.product, days: options.days })
  // Only a boolean is reported: the caller's path is never echoed back on any stream.
  const written = fileName !== null
  process.stdout.write(
    `${JSON.stringify(written ? { ...tally.summary, written } : tally.summary, null, 2)}\n`,
  )
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    const code = error instanceof AudienceError ? error.code : "unexpected"
    process.stderr.write(`audience export failed: ${code}\n`)
    process.exit(1)
  })
}
