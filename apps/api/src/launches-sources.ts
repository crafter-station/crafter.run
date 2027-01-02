import type { LaunchSourceStatus } from "@crafter/contracts"
import { z } from "zod"

import {
  cleanLaunchDisplayName,
  sanitizeHexColor,
  sanitizeImageUrl,
  sanitizeUpstreamText,
} from "./launches-policy"

export const LUMA_CRAFTER_CALENDAR_URL = "https://api2.luma.com/url?url=crafter"
export const LAUNCHCARD_PLACEMENT_ORIGIN = "https://launchcard.crafter.run"
const FETCH_TIMEOUT_MS = 5000
const MAX_RESPONSE_BYTES = 512 * 1024
const PLACEMENT_KEY_PATTERN = /^[A-Za-z0-9]{8,32}$/
const LUMA_SLUG_PATTERN = /^[a-z0-9-]+$/

export type LumaLaunchItem = {
  lumaEventId: string
  name: string
  rawName: string
  eventAt: string
  eventUrl: string
  coverUrl: string | null
  accentColor: string | null
}

export type LaunchCardBootstrapItem = {
  slug: string
  name: string
  launchAt: string
  logoUrl: string | null
  coverUrl: string | null
  accentColor: string | null
  priority: number
  taglineEs: string | null
  taglineEn: string | null
  descriptionEs: string | null
  descriptionEn: string | null
}

export type SourceFetchResult<T> = {
  status: LaunchSourceStatus
  items: T[]
  dropped: number
  error: string | null
}

async function readBoundedJson(
  url: string,
  fetchImpl: typeof fetch,
): Promise<
  | { ok: true; data: unknown }
  | {
      ok: false
      status: Exclude<LaunchSourceStatus, "ok" | "skipped" | "config_error">
      error: string
    }
> {
  let response: Response
  try {
    response = await fetchImpl(url, {
      method: "GET",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
  } catch (cause) {
    const isTimeout =
      cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError")
    return {
      ok: false,
      status: isTimeout ? "timeout" : "http_error",
      error: cause instanceof Error ? cause.message.slice(0, 200) : "Upstream fetch failed",
    }
  }

  if (!response.ok) {
    return { ok: false, status: "http_error", error: `HTTP ${response.status}` }
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase()
  if (!contentType.includes("application/json")) {
    return { ok: false, status: "schema_error", error: "Upstream response was not JSON" }
  }

  const reader = response.body?.getReader()
  if (!reader) {
    return { ok: false, status: "schema_error", error: "Empty upstream body" }
  }

  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel()
        return { ok: false, status: "too_large", error: "Upstream response exceeded 512 KB" }
      }
      chunks.push(value)
    }
  } catch (cause) {
    return {
      ok: false,
      status: "http_error",
      error: cause instanceof Error ? cause.message.slice(0, 200) : "Failed reading stream",
    }
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }

  try {
    return { ok: true, data: JSON.parse(new TextDecoder().decode(merged)) }
  } catch {
    return { ok: false, status: "schema_error", error: "Upstream response contained invalid JSON" }
  }
}

const lumaItemSchema = z.object({
  event: z.object({
    api_id: z.string().min(3).max(64),
    name: z.string().min(1).max(200),
    start_at: z.string().datetime(),
    url: z.string().min(1).max(120),
    cover_url: z.string().max(2048).nullable().optional(),
  }),
  cover_image: z
    .object({
      palette: z
        .object({
          vibrant: z.array(z.object({ color: z.string().max(32) })).optional(),
        })
        .optional(),
    })
    .nullable()
    .optional(),
})

const lumaUpcomingSchema = z.object({
  entries: z.array(z.unknown()).optional(),
  has_more: z.boolean().optional(),
})

const lumaEnvelopeSchema = z.object({
  data: z.object({
    upcoming: lumaUpcomingSchema.nullish(),
    featured_items: z.array(z.unknown()).nullish(),
  }),
})

const LUMA_SHAPE_ERROR =
  "Luma response included neither data.upcoming.entries nor data.featured_items"
const LUMA_PAGINATED_ERROR = "Luma upcoming feed is paginated (has_more=true) and incomplete"

type LumaUpcoming = { entries?: unknown[]; has_more?: boolean } | null | undefined

function selectLumaRawItems(
  upcoming: LumaUpcoming,
  featuredItems: unknown[] | null | undefined,
): unknown[] | null {
  const entries = upcoming?.entries
  if (entries?.length) return entries
  if (featuredItems?.length) return featuredItems
  return entries ?? featuredItems ?? null
}

function lumaIssuePath(error: z.ZodError): string {
  const segments = error.issues[0]?.path ?? []
  const path = segments
    .map((segment) => String(segment).replace(/[^A-Za-z0-9_-]/g, ""))
    .filter((segment) => segment.length > 0)
    .join(".")
  return path.slice(0, 120)
}

export async function fetchLumaCrafterLaunches(
  fetchImpl: typeof fetch = fetch,
): Promise<SourceFetchResult<LumaLaunchItem>> {
  const fetched = await readBoundedJson(LUMA_CRAFTER_CALENDAR_URL, fetchImpl)
  if (!fetched.ok) {
    return { status: fetched.status, items: [], dropped: 0, error: fetched.error }
  }

  const envelope = lumaEnvelopeSchema.safeParse(fetched.data)
  if (!envelope.success) {
    const path = lumaIssuePath(envelope.error)
    return {
      status: "schema_error",
      items: [],
      dropped: 0,
      error: `Luma response schema error at ${path || "root"}`,
    }
  }

  if (envelope.data.data.upcoming?.has_more === true) {
    return { status: "schema_error", items: [], dropped: 0, error: LUMA_PAGINATED_ERROR }
  }

  const rawItems = selectLumaRawItems(
    envelope.data.data.upcoming,
    envelope.data.data.featured_items,
  )
  if (rawItems === null) {
    return { status: "schema_error", items: [], dropped: 0, error: LUMA_SHAPE_ERROR }
  }

  const items: LumaLaunchItem[] = []
  let dropped = 0
  for (const rawItem of rawItems) {
    const parsed = lumaItemSchema.safeParse(rawItem)
    if (!parsed.success) {
      dropped += 1
      continue
    }
    const { event, cover_image } = parsed.data
    const slug = event.url.trim().toLowerCase()
    if (!LUMA_SLUG_PATTERN.test(slug)) {
      dropped += 1
      continue
    }
    const rawName = sanitizeUpstreamText(event.name, 120)
    const name = cleanLaunchDisplayName(rawName)
    if (!name) {
      dropped += 1
      continue
    }
    items.push({
      lumaEventId: event.api_id.trim(),
      name,
      rawName,
      eventAt: new Date(event.start_at).toISOString(),
      eventUrl: `https://luma.com/${slug}`,
      coverUrl: sanitizeImageUrl(event.cover_url),
      accentColor: sanitizeHexColor(cover_image?.palette?.vibrant?.[0]?.color),
    })
  }

  if (rawItems.length > 0 && items.length === 0) {
    return {
      status: "schema_error",
      items: [],
      dropped,
      error: `Luma response contained ${rawItems.length} entries but none matched the expected event schema`,
    }
  }

  return { status: "ok", items, dropped, error: null }
}

const launchCardCopyLocaleSchema = z.object({
  tagline: z.string().max(200).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
})

const launchCardItemSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1).max(120),
  logoUrl: z.string().max(2048).nullable().optional(),
  coverUrl: z.string().max(2048).nullable().optional(),
  accentColor: z.string().max(32).nullable().optional(),
  priority: z.number().int().min(0).max(100).optional(),
  launchAt: z.number().int().positive(),
  copy: z
    .object({
      es: launchCardCopyLocaleSchema.optional(),
      en: launchCardCopyLocaleSchema.optional(),
    })
    .optional(),
})

const launchCardEnvelopeSchema = z.object({
  launches: z.array(z.unknown()),
})

export async function fetchLaunchCardBootstrap(
  rawPlacementKey: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<SourceFetchResult<LaunchCardBootstrapItem>> {
  const key = rawPlacementKey?.trim()
  if (!key) {
    return { status: "skipped", items: [], dropped: 0, error: null }
  }
  if (!PLACEMENT_KEY_PATTERN.test(key)) {
    return {
      status: "config_error",
      items: [],
      dropped: 0,
      error: "LAUNCHCARD_PLACEMENT_KEY must be 8-32 alphanumeric characters",
    }
  }

  const url = `${LAUNCHCARD_PLACEMENT_ORIGIN}/api/v1/placements/${key}`
  const fetched = await readBoundedJson(url, fetchImpl)
  if (!fetched.ok) {
    return { status: fetched.status, items: [], dropped: 0, error: fetched.error }
  }

  const envelope = launchCardEnvelopeSchema.safeParse(fetched.data)
  if (!envelope.success) {
    return {
      status: "schema_error",
      items: [],
      dropped: 0,
      error: "LaunchCard response did not include launches[]",
    }
  }

  const items: LaunchCardBootstrapItem[] = []
  let dropped = 0
  for (const rawItem of envelope.data.launches) {
    const parsed = launchCardItemSchema.safeParse(rawItem)
    if (!parsed.success) {
      dropped += 1
      continue
    }
    const item = parsed.data
    const name = sanitizeUpstreamText(item.name, 80)
    if (!name) {
      dropped += 1
      continue
    }
    const launchDate = new Date(item.launchAt)
    if (Number.isNaN(launchDate.getTime())) {
      dropped += 1
      continue
    }
    const taglineEs = item.copy?.es?.tagline
      ? sanitizeUpstreamText(item.copy.es.tagline, 140)
      : null
    const taglineEn = item.copy?.en?.tagline
      ? sanitizeUpstreamText(item.copy.en.tagline, 140)
      : null
    const descriptionEs = item.copy?.es?.description
      ? sanitizeUpstreamText(item.copy.es.description, 600)
      : null
    const descriptionEn = item.copy?.en?.description
      ? sanitizeUpstreamText(item.copy.en.description, 600)
      : null
    items.push({
      slug: item.slug,
      name,
      launchAt: launchDate.toISOString(),
      logoUrl: sanitizeImageUrl(item.logoUrl),
      coverUrl: sanitizeImageUrl(item.coverUrl),
      accentColor: sanitizeHexColor(item.accentColor),
      priority: item.priority ?? 0,
      taglineEs: taglineEs || null,
      taglineEn: taglineEn || null,
      descriptionEs: descriptionEs || null,
      descriptionEn: descriptionEn || null,
    })
  }

  return { status: "ok", items, dropped, error: null }
}
