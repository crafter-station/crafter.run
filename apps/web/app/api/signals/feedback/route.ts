import { auth } from "@clerk/nextjs/server"

import {
  feedbackEndpoint,
  feedbackInputSchema,
  feedbackPayload,
  redactFeedbackText,
} from "@/lib/signals-feedback"

export const dynamic = "force-dynamic"

const REQUEST_TIMEOUT_MS = 5000
const MAX_BODY_BYTES = 8 * 1024
const USER_BURST_MAX = 5
const USER_BURST_WINDOW_MS = 10 * 60_000
const userBurst = new Map<string, { count: number; resetAt: number }>()

type UpstreamBody = { id?: unknown; status?: unknown } | null

function checkUserBurst(userId: string, now = Date.now()): boolean {
  if (userBurst.size > 2000) {
    for (const [key, entry] of userBurst) {
      if (entry.resetAt <= now) userBurst.delete(key)
    }
  }
  const current = userBurst.get(userId)
  if (!current || current.resetAt <= now) {
    userBurst.set(userId, { count: 1, resetAt: now + USER_BURST_WINDOW_MS })
    return true
  }
  if (current.count >= USER_BURST_MAX) return false
  current.count += 1
  return true
}

async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(declared) && declared > maxBytes) return null
  if (!request.body) {
    const raw = await request.text()
    return new TextEncoder().encode(raw).byteLength <= maxBytes ? raw : null
  }
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

/** A feedback note from someone inside the team, forwarded to Crafter RSI. */
export async function POST(request: Request) {
  const identity = await auth()
  if (!identity.userId) return Response.json({ error: "signed_out" }, { status: 401 })

  const rawBody = await readBoundedText(request, MAX_BODY_BYTES)
  if (rawBody === null) return Response.json({ error: "payload_too_large" }, { status: 413 })

  let bodyJson: unknown = null
  try {
    bodyJson = JSON.parse(rawBody)
  } catch {
    bodyJson = null
  }

  const parsed = feedbackInputSchema.safeParse(bodyJson)
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 })

  const note = redactFeedbackText(parsed.data.note).slice(0, 2000).trim()
  if (note.length < 5) return Response.json({ error: "too_short" }, { status: 400 })

  if (!checkUserBurst(identity.userId)) {
    return Response.json({ error: "rate_limited" }, { status: 429 })
  }

  let upstream: Response
  try {
    upstream = await fetch(feedbackEndpoint(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(feedbackPayload(parsed.data, note)),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    return Response.json({ error: "unreachable" }, { status: 502 })
  }

  if (upstream.status === 429) {
    const retryAfter = upstream.headers.get("retry-after")
    return Response.json(
      { error: "rate_limited" },
      { status: 429, headers: retryAfter ? { "retry-after": retryAfter } : undefined },
    )
  }

  if (!upstream.ok) return Response.json({ error: "upstream_failed" }, { status: 502 })

  const body = (await upstream.json().catch(() => null)) as UpstreamBody
  const id = typeof body?.id === "string" ? body.id : null
  if (!id) return Response.json({ error: "upstream_failed" }, { status: 502 })

  return Response.json(
    { ok: true, id, status: typeof body?.status === "string" ? body.status : "received" },
    { headers: { "Cache-Control": "no-store" } },
  )
}
