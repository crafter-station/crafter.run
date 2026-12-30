import { timingSafeEqual } from "node:crypto"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Same origin the browser client talks to; no database import belongs in this app. */
const apiUrl = (process.env.API_URL || "https://api.crafter.run").replace(/\/$/, "")

/** Leave room inside `maxDuration = 60` for response serialization and cold-start overhead. */
const totalBudgetMs = 52_000
const launchSyncTimeoutMs = 10_000
const minDispatchTimeoutMs = 15_000

function isAuthorized(header: string | null, secret: string) {
  if (!header) return false
  const provided = Buffer.from(header)
  const expected = Buffer.from(`Bearer ${secret}`)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

/**
 * `dryRun` is opt-in and spelled out. An unknown value, a repeated parameter or an
 * empty flag is a bad request instead of a silent real send.
 */
export function parseDryRun(params: URLSearchParams): boolean | null {
  const values = params.getAll("dryRun")
  if (values.length === 0) return false
  if (values.length > 1) return null
  const raw = values[0]
  if (raw === "" || raw === "0" || raw === "false") return false
  if (raw === "1" || raw === "true") return true
  return null
}

async function dispatch(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 })
  }

  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const dryRun = parseDryRun(new URL(request.url).searchParams)
  if (dryRun === null) {
    return Response.json(
      { error: "dryRun must be 1, true, 0 or false, at most once" },
      { status: 400 },
    )
  }

  const query = dryRun ? "?dryRun=1" : ""
  const headers = { Authorization: `Bearer ${secret}` }
  const deadline = Date.now() + totalBudgetMs

  let launchesSync: unknown
  try {
    const syncResponse = await fetch(`${apiUrl}/v1/signals/launches/cron/sync${query}`, {
      method: "POST",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(launchSyncTimeoutMs),
    })
    launchesSync = (await syncResponse.json().catch(() => null)) ?? {
      ok: syncResponse.ok,
      status: syncResponse.status,
    }
  } catch (cause) {
    // Launch sync failure must never block hourly reminder delivery.
    launchesSync = {
      ok: false,
      error: cause instanceof Error ? cause.message : "Launches sync failed",
    }
  }

  const dispatchTimeoutMs = Math.max(minDispatchTimeoutMs, deadline - Date.now())
  try {
    const upstream = await fetch(`${apiUrl}/v1/signals/cron/dispatch${query}`, {
      method: "POST",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(dispatchTimeoutMs),
    })
    const body = await upstream.json().catch(() => null)
    const payload =
      body && typeof body === "object" && !Array.isArray(body)
        ? { ...body, launchesSync }
        : { ok: false, launchesSync }
    return Response.json(payload, { status: upstream.status })
  } catch (cause) {
    return Response.json(
      {
        error: cause instanceof Error ? cause.message : "Signals dispatch failed",
        launchesSync,
      },
      { status: 502 },
    )
  }
}

// Vercel Cron issues GET; the handler always forwards POST to the API.
export async function GET(request: Request) {
  return dispatch(request)
}

export async function POST(request: Request) {
  return dispatch(request)
}

/** Next would answer HEAD by running GET, and a HEAD must never send reminders. */
export function HEAD() {
  return new Response(null, { status: 405 })
}
