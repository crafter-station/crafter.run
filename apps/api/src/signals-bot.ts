import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

export const SIGNALS_BOT_TOKEN_PREFIX = "csbot_"
export const SIGNALS_BOT_DAILY_LIMIT = 20
export const SIGNALS_BOT_WINDOW_MS = 24 * 60 * 60 * 1000
export const SIGNALS_BOT_CHANNEL = "whatsapp"

const tokenPattern = /^csbot_[A-Za-z0-9_-]{43,128}$/
const hashPattern = /^[a-f0-9]{64}$/

export function generateSignalsBotToken(): string {
  return `${SIGNALS_BOT_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`
}

export function hashSignalsBotToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex")
}

function bearerOf(request: Request): string | null {
  const header = (request.headers.get("authorization") ?? "").trim()
  return /^bearer\s+(.+)$/i.exec(header)?.[1] ?? null
}

export function presentsSignalsBotToken(request: Request): boolean {
  return bearerOf(request)?.startsWith(SIGNALS_BOT_TOKEN_PREFIX) ?? false
}

export function isSignalsBotAuthorized(
  request: Request,
  configured: string | undefined = process.env.SIGNALS_BOT_TOKEN_SHA256,
): boolean {
  const token = bearerOf(request)
  if (token === null || !tokenPattern.test(token)) return false
  const provided = Buffer.from(hashSignalsBotToken(token), "hex")
  let matched = false
  for (const entry of (configured ?? "").split(",")) {
    const hash = entry.trim().toLowerCase()
    if (!hashPattern.test(hash)) continue
    if (timingSafeEqual(provided, Buffer.from(hash, "hex"))) matched = true
  }
  return matched
}
