/**
 * Which browser origins may call the launches signup from another site.
 *
 * Partner apps post directly from the browser, so the route answers CORS for exact origins only:
 * no wildcard, no credentials, no trailing slash, no empty origin and no Vercel preview host.
 */

export const LAUNCHES_PARTNER_ORIGINS = ["https://petdex.dev", "https://hack0.dev"] as const

const SITE_ORIGINS = ["https://crafter.run", "https://www.crafter.run"] as const

/** Preview deployments are ephemeral and attacker-registerable, so they never pass for trusted. */
const VERCEL_HOST = /(^|\.)vercel\.app$/i

export type LaunchesOriginDecision = { allowed: true; cors: string | null } | { allowed: false }

/** An exact browser origin: scheme and host, and nothing else. */
export function isExactOrigin(value: string): boolean {
  if (!/^https?:\/\//.test(value) || value.includes("*")) return false
  try {
    const parsed = new URL(value)
    return parsed.origin === value && parsed.pathname === "/" && !value.endsWith("/")
  } catch {
    return false
  }
}

export function isVercelOrigin(value: string): boolean {
  try {
    const hostname = new URL(value).hostname.replace(/\.+$/, "")
    return VERCEL_HOST.test(hostname)
  } catch {
    return false
  }
}

/**
 * `LAUNCHES_CORS_ORIGINS` is a comma-separated list. Malformed entries and Vercel hosts are dropped
 * rather than trusted, so the list itself can never widen the allow set beyond real partner origins.
 */
export function extraPartnerOrigins(extra: string | undefined): string[] {
  if (!extra) return []
  return extra
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && isExactOrigin(entry) && !isVercelOrigin(entry))
}

export function launchesPartnerOrigins(extra?: string): string[] {
  return [...LAUNCHES_PARTNER_ORIGINS, ...extraPartnerOrigins(extra)]
}

export function launchesOriginDecision(
  origin: string | null,
  requestOrigin: string,
  extra?: string,
): LaunchesOriginDecision {
  // Only a missing header means "not a browser". An empty or malformed origin is refused.
  if (origin === null) return { allowed: true, cors: null }
  if (!isExactOrigin(origin)) return { allowed: false }
  // Checked on the caller's Origin before every allow rule, including same-origin and env extras.
  if (isVercelOrigin(origin)) return { allowed: false }
  if (origin === requestOrigin || SITE_ORIGINS.some((site) => site === origin))
    return { allowed: true, cors: null }
  if (launchesPartnerOrigins(extra).includes(origin)) return { allowed: true, cors: origin }
  return { allowed: false }
}

export function launchesCorsHeaders(
  cors: string | null,
  options?: { preflight?: boolean },
): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin", "Cache-Control": "no-store" }
  if (!cors) return headers
  headers["Access-Control-Allow-Origin"] = cors
  if (options?.preflight) {
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    headers["Access-Control-Allow-Headers"] = "Content-Type"
    headers["Access-Control-Max-Age"] = "600"
  }
  return headers
}
