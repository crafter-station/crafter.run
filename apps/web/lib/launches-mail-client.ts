export type SubscribeOutcome = "queued" | "deferred" | "invalid" | "rate_limited" | "unavailable"
export type ConfirmOutcome = "confirmed" | "expired" | "invalid" | "unavailable"

type Body = { status?: unknown; delivery?: unknown } | null

export function subscribeOutcome(httpStatus: number, body: Body): SubscribeOutcome {
  if (httpStatus === 400) return "invalid"
  if (httpStatus === 429) return "rate_limited"
  if (httpStatus < 200 || httpStatus >= 300 || body?.status !== "accepted") return "unavailable"
  return body.delivery === "queued" || body.delivery === "deferred" ? body.delivery : "unavailable"
}

export function confirmOutcome(httpStatus: number, body: Body): ConfirmOutcome {
  if (httpStatus === 200 && body?.status === "confirmed") return "confirmed"
  if (httpStatus === 410 && body?.status === "expired") return "expired"
  if (httpStatus === 404 && body?.status === "invalid") return "invalid"
  return "unavailable"
}

export function dropConfirmEvents<T extends { url: string }>(event: T): T | null {
  return /\/launches\/confirm(?:[/?#]|$)/.test(event.url) ? null : event
}

export function sourceCandidates(search: string) {
  const params = new URLSearchParams(search)
  return {
    ref: params.get("ref")?.slice(0, 100) || undefined,
    utmSource: params.get("utm_source")?.slice(0, 100) || undefined,
  }
}
