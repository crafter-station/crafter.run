/**
 * Incident telemetry for Crafter RSI.
 *
 * Everything here is deliberately dependency free and fail soft: a broken or slow
 * ingest endpoint must never turn a 500 into a different failure, never delay a
 * response beyond the timeout, and never copy request data into logs.
 */

const appName = "crafter-api"
const repoName = "crafter-station/crafter.run"
const platformName = "vercel-node"
const maxMessageChars = 300

type RouteFamily = readonly [pattern: RegExp, replacement: string]

const routeFamilies: readonly RouteFamily[] = [
  [/^\/v1\/signals\/meetings\/([^/]+)\/?$/, "/v1/signals/meetings/:slug"],
  [/^\/v1\/signals\/inventory\/([^/]+)(\/verify)?\/?$/, "/v1/signals/inventory/:slug$2"],
  [
    /^\/v1\/signals\/launches\/(?!(?:sync|cron|settings)(?:\/|$))([^/]+)(\/publish|\/pause|\/drop|\/restore|\/ship)?\/?$/,
    "/v1/signals/launches/:slug$2",
  ],
  [/^\/v1\/ships\/([^/]+)(\/vote|\/updates)?\/?$/, "/v1/ships/:slug$2"],
  [/^\/v1\/ship-drafts\/([^/]+)(\/publish)?\/?$/, "/v1/ship-drafts/:id$2"],
  [/^\/v1\/members\/([^/]+)(\/ships)?\/?$/, "/v1/members/:handle$2"],
  [/^\/v1\/handles\/([^/]+)\/?$/, "/v1/handles/:handle"],
]

const dynamicSegmentPatterns: readonly RegExp[] = [
  /sig_[a-z0-9]{6,24}/gi,
  /sat_[a-z0-9]{16}/gi,
  /lch_[a-z0-9]{6,24}/gi,
  /cmp_[a-f0-9]{16}/gi,
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
]

/** Collapse per-request path segments so incidents fingerprint per route, not per row. */
export function normalizeApiRoute(method: string, pathname: string): string {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`
  let normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path

  for (const [pattern, replacement] of routeFamilies) {
    if (pattern.test(normalized)) {
      normalized = normalized.replace(pattern, replacement)
      break
    }
  }

  for (const pattern of dynamicSegmentPatterns) normalized = normalized.replace(pattern, ":id")

  return `${method.toUpperCase()} ${normalized || "/"}`
}

type Redaction = readonly [pattern: RegExp, replacement: string]

const redactions: readonly Redaction[] = [
  [/\bparams?\s*[:=]\s*\[[^\]]*\]/gi, "params: [redacted]"],
  [/\bparams?\s*[:=]\s*\([^)]*\)/gi, "params: [redacted]"],
  [/(\$\d+)\s*=\s*'[^']*'/g, "$1 = '[redacted]'"],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9\-._~+/=]{6,}/gi, "$1 [redacted]"],
  [/\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{4,}/g, "[jwt]"],
  [/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{4,}/g, "[key]"],
  [/\bgithub_pat_[A-Za-z0-9_]{10,}/g, "[key]"],
  [/\bgh[pousr]_[A-Za-z0-9]{10,}/g, "[key]"],
  [/\bre_[A-Za-z0-9]{10,}/g, "[key]"],
  [/\b(?:xox[abprs]-|AIza|whsec_)[A-Za-z0-9_-]{6,}/g, "[key]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  [/\/Users\/[^\s"',;)]+/g, "[path]"],
  [/\/home\/[^\s"',;)]+/g, "[path]"],
  [/\bfile:\/\/[^\s"',;)]+/g, "[path]"],
  [/[A-Za-z]:\\Users\\[^\s"',;)]+/g, "[path]"],
  [/\+\d[\d\s().-]{6,}\d/g, "[phone]"],
  [/\(\d{2,4}\)\s*\d{3,4}[\s.-]?\d{3,4}/g, "[phone]"],
  [/\b\d{9,15}\b/g, "[phone]"],
]

/** Strip credentials, identifiers and SQL parameter dumps, then cap the message for ingest. */
export function redactTelemetryText(raw: string): string {
  let text = raw
  for (const [pattern, replacement] of redactions) text = text.replace(pattern, replacement)
  return text.replace(/\s+/g, " ").trim().slice(0, maxMessageChars)
}

export interface ApiIncidentInput {
  method: string
  pathname: string
  status: number
  code?: string
  requestId?: string
  errorName?: string
  errorMessage?: string
}

export interface ApiIncidentRecord {
  timestamp: string
  level: "error"
  app: string
  repo: string
  release: string
  environment: string
  platform: string
  route: string
  method: string
  event: string
  status: number
  requestId?: string
  traceId?: string
  msg: string
  error: { name: string; code?: string; message: string }
  attributes: { status: number; code?: string; requestId?: string }
}

export type TelemetryEnv = Record<string, string | undefined>

export interface TelemetryOptions {
  env?: TelemetryEnv
  now?: () => Date
}

function clampStatus(status: number): number {
  if (!Number.isFinite(status)) return 500
  return Math.min(599, Math.max(100, Math.round(status)))
}

/** Shape one server error as a canonical log record RSI accepts at `/api/ingest/event`. */
export function buildApiIncidentRecord(
  input: ApiIncidentInput,
  options: TelemetryOptions = {},
): ApiIncidentRecord {
  const env = options.env ?? process.env
  const route = normalizeApiRoute(input.method, input.pathname)
  const code = input.code?.trim() || undefined
  const requestId = input.requestId?.trim() || undefined
  const status = clampStatus(input.status)
  const message = redactTelemetryText(
    input.errorMessage?.trim() || `${route} failed with ${status}`,
  )

  return {
    timestamp: (options.now?.() ?? new Date()).toISOString(),
    level: "error",
    app: appName,
    repo: repoName,
    release: env.VERCEL_GIT_COMMIT_SHA?.trim() || "local",
    environment: env.VERCEL_ENV?.trim() || "production",
    platform: platformName,
    route,
    method: input.method.toUpperCase(),
    event: "api.error",
    status,
    ...(requestId ? { requestId, traceId: requestId } : {}),
    msg: redactTelemetryText(`${route} failed with ${status}${code ? ` (${code})` : ""}`),
    error: {
      name: input.errorName?.trim() || "Error",
      ...(code ? { code } : {}),
      message,
    },
    attributes: { status, ...(code ? { code } : {}), ...(requestId ? { requestId } : {}) },
  }
}

export interface ReportApiIncidentOptions extends TelemetryOptions {
  fetch?: typeof fetch
  timeoutMs?: number
}

/**
 * POST a 5xx incident to RSI. Returns false instead of throwing for every failure
 * mode: missing configuration, aborted request, DNS error, or a non-2xx answer.
 */
export async function reportApiIncident(
  input: ApiIncidentInput,
  options: ReportApiIncidentOptions = {},
): Promise<boolean> {
  if (clampStatus(input.status) < 500) return false

  const env = options.env ?? process.env
  if (env.CRAFTER_TELEMETRY === "0") return false

  const url = env.CRAFTER_TELEMETRY_INGEST_URL?.trim()
  const token = env.CRAFTER_TELEMETRY_INGEST_TOKEN?.trim()
  if (!url || !token) return false

  const send = options.fetch ?? globalThis.fetch
  if (typeof send !== "function") return false

  const record = buildApiIncidentRecord(input, { env, now: options.now })
  try {
    const response = await send(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(record),
      redirect: "error",
      signal: AbortSignal.timeout(options.timeoutMs ?? 1200),
    })
    return response.ok
  } catch {
    return false
  }
}
