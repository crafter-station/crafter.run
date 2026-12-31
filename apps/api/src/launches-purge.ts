import { createHmac, timingSafeEqual } from "node:crypto"

import type { LaunchStatus } from "@crafter/contracts"

const DEFAULT_ALLOWED_ORIGIN = "https://launchcard.crafter.run"
const PURGE_ATTEMPT_TIMEOUT_MS = 1800
const PURGE_RETRY_DELAY_MS = 200

export type LaunchPurgePayload =
  | {
      event: "launches.changed"
      id: string
      slug: string
      status: LaunchStatus
      updatedAt: string
    }
  | {
      event: "launches.changed"
      scope: "settings"
      defaultTeaserDays: number
      updatedAt: string
    }

export type LaunchPurgeInput =
  | Omit<Extract<LaunchPurgePayload, { id: string }>, "event">
  | Omit<Extract<LaunchPurgePayload, { scope: "settings" }>, "event">

export type LaunchPurgeResult = {
  attempted: boolean
  delivered: boolean
  status: number | null
  error: string | null
}

/** Pin the purge destination to the known LaunchCard origin so an env typo cannot SSRF. */
export function resolvePurgeUrl(
  rawUrl: string | undefined,
  allowedOrigin: string = DEFAULT_ALLOWED_ORIGIN,
): string | null {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    const allowed = new URL(allowedOrigin)
    if (parsed.protocol !== "https:") return null
    if (parsed.username || parsed.password) return null
    if (parsed.origin !== allowed.origin) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function signPurgePayload(timestampSec: string, rawBody: string, secret: string): string {
  const digest = createHmac("sha256", secret).update(`${timestampSec}.${rawBody}`).digest("hex")
  return `sha256=${digest}`
}

export function verifyPurgeSignature(input: {
  timestampSec: string
  rawBody: string
  signatureHeader: string | null
  secret: string
  nowSec?: number
  toleranceSec?: number
}): boolean {
  if (!input.signatureHeader) return false
  const parsedTs = Number(input.timestampSec)
  if (!Number.isInteger(parsedTs)) return false
  const now = input.nowSec ?? Math.floor(Date.now() / 1000)
  const tolerance = input.toleranceSec ?? 300
  if (Math.abs(now - parsedTs) > tolerance) return false
  const expected = signPurgePayload(input.timestampSec, input.rawBody, input.secret)
  const a = Buffer.from(input.signatureHeader, "utf8")
  const b = Buffer.from(expected, "utf8")
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Awaited after the DB write with a tight timeout so Vercel serverless functions do not freeze
 * mid-request. Never throws: a LaunchCard outage must never break a Crafter Signals mutation.
 */
export async function notifyLaunchCardPurge(
  payload: LaunchPurgeInput,
  options: {
    url?: string
    secret?: string
    allowedOrigin?: string
    fetchImpl?: typeof fetch
    now?: Date
  } = {},
): Promise<LaunchPurgeResult> {
  const url = resolvePurgeUrl(
    options.url ?? process.env.LAUNCHCARD_PURGE_URL,
    options.allowedOrigin ?? DEFAULT_ALLOWED_ORIGIN,
  )
  const secret = (options.secret ?? process.env.LAUNCHCARD_PURGE_SECRET)?.trim()
  if (!url || !secret) {
    return { attempted: false, delivered: false, status: null, error: null }
  }

  const body: LaunchPurgePayload = { event: "launches.changed", ...payload }
  const rawBody = JSON.stringify(body)
  const timestampSec = String(Math.floor((options.now ?? new Date()).getTime() / 1000))
  const signature = signPurgePayload(timestampSec, rawBody, secret)
  const fetcher = options.fetchImpl ?? fetch
  let lastStatus: number | null = null
  let lastError: string | null = null

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetcher(url, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          "X-Crafter-Timestamp": timestampSec,
          "X-Crafter-Signature": signature,
        },
        body: rawBody,
        signal: AbortSignal.timeout(PURGE_ATTEMPT_TIMEOUT_MS),
      })
      if (response.ok) {
        return { attempted: true, delivered: true, status: response.status, error: null }
      }
      lastStatus = response.status
      lastError = `HTTP ${response.status}`
      if (response.status < 500 && response.status !== 429) break
    } catch (cause) {
      lastStatus = null
      lastError = cause instanceof Error ? cause.message.slice(0, 200) : "Purge request failed"
    }
    if (attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, PURGE_RETRY_DELAY_MS))
    }
  }

  return {
    attempted: true,
    delivered: false,
    status: lastStatus,
    error: lastError,
  }
}
