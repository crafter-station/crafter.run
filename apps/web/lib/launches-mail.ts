import {
  LAUNCH_DEFAULT_TEASER_DAYS,
  MAIL_SOURCE_PATTERN,
  type MailDelivery,
  type MailLocale,
  type PublicLaunchItem,
  apiErrorResponseSchema,
  mailClientIpSchema,
  mailConfirmResponseSchema,
  mailDeliveryResponseSchema,
  mailEmailSchema,
  mailSubscribeResponseSchema,
  mailTokenSchema,
  publicLaunchesFeedResponseSchema,
} from "@crafter/contracts"
import { z } from "zod"

import { type Locale, locales } from "@/lib/i18n"
import type { ConfirmOutcome } from "@/lib/launches-mail-client"
import { launchesMailCopy } from "@/lib/launches-mail-copy"
import { isSuppressed } from "@/lib/mail-suppress"

export const DEFAULT_LAUNCHES_SOURCE = "launches-page"
export const LAUNCHES_REVALIDATE_SECONDS = 300

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const TIMEOUT_MS = 15_000

export type LaunchesMailConfig = { apiUrl?: string; secret?: string; suppress?: string }

export type LaunchesSubscribeResult =
  | { status: "accepted"; delivery: MailDelivery }
  | { status: "invalid" | "rate_limited" | "unavailable" }

const candidate = z.string().max(200).optional().catch(undefined)

const subscribeSchema = z.object({
  email: mailEmailSchema,
  locale: z.enum(locales),
  ref: candidate,
  utmSource: candidate,
  company: z.string().nullish(),
})

export function launchesApiUrl(configured: string | undefined, nodeEnv = process.env.NODE_ENV) {
  if (configured) return configured
  return nodeEnv === "production" ? "https://api.crafter.run" : "http://localhost:3001"
}

export function mailLocaleFor(locale: Locale): MailLocale {
  return locale === "es" || locale === "pt" ? "es" : "en"
}

export function launchesSource(ref?: string, utmSource?: string): string {
  return (
    [ref, utmSource].find((value) => value !== undefined && MAIL_SOURCE_PATTERN.test(value)) ??
    DEFAULT_LAUNCHES_SOURCE
  )
}

export function clientIpFrom(headers: Headers): string | undefined {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  const parsed = mailClientIpSchema.safeParse(first)
  return parsed.success ? parsed.data : undefined
}

async function callApi(config: LaunchesMailConfig, path: string, body?: unknown) {
  if (!config.apiUrl || !config.secret) return null
  try {
    const response = await fetch(new URL(path, config.apiUrl), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${config.secret}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const payload: unknown = await response.json().catch(() => null)
    const error = apiErrorResponseSchema.safeParse(payload)
    return {
      status: response.status,
      payload,
      code: error.success ? error.data.error.code : null,
    }
  } catch {
    return null
  }
}

export async function subscribeToLaunches(
  input: unknown,
  config: LaunchesMailConfig,
  clientIp?: string,
): Promise<LaunchesSubscribeResult> {
  const parsed = subscribeSchema.safeParse(input)
  if (!parsed.success) return { status: "invalid" }
  const { email, locale, ref, utmSource, company } = parsed.data

  if (company || isSuppressed(email, config.suppress)) {
    const probe = await callApi(config, "/v1/mail/delivery")
    const current =
      probe?.status === 200 ? mailDeliveryResponseSchema.safeParse(probe.payload) : null
    return current?.success
      ? { status: "accepted", delivery: current.data.delivery }
      : { status: "unavailable" }
  }

  const response = await callApi(config, "/v1/mail/subscribe", {
    email,
    locale: mailLocaleFor(locale),
    source: launchesSource(ref, utmSource),
    consent: launchesMailCopy[locale].form.consent,
    ...(clientIp ? { clientIp } : {}),
  })
  if (!response) return { status: "unavailable" }
  if (response.status === 429) return { status: "rate_limited" }
  if (response.status === 400) return { status: "invalid" }
  const accepted = mailSubscribeResponseSchema.safeParse(response.payload)
  if (response.status !== 202 || !accepted.success) return { status: "unavailable" }
  return accepted.data
}

export function parseConfirmToken(value: unknown): string | null {
  const parsed = mailTokenSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export async function confirmLaunchesSubscription(
  input: unknown,
  config: LaunchesMailConfig,
): Promise<{ status: ConfirmOutcome }> {
  const token = parseConfirmToken((input as { token?: unknown } | null)?.token)
  if (!token) return { status: "invalid" }
  const response = await callApi(config, "/v1/mail/confirm", { token })
  if (!response) return { status: "unavailable" }
  if (response.status === 200 && mailConfirmResponseSchema.safeParse(response.payload).success)
    return { status: "confirmed" }
  if (response.code === "token_expired" && (response.status === 410 || response.status === 409))
    return { status: "expired" }
  if (response.code === "invalid_token" && response.status === 404) return { status: "invalid" }
  return { status: "unavailable" }
}

const statusCodes: Record<LaunchesSubscribeResult["status"] | ConfirmOutcome, number> = {
  accepted: 202,
  confirmed: 200,
  invalid: 400,
  expired: 410,
  rate_limited: 429,
  unavailable: 503,
}

export function subscribeStatusCode(result: LaunchesSubscribeResult) {
  return statusCodes[result.status]
}

export function confirmStatusCode(result: { status: ConfirmOutcome }) {
  return result.status === "invalid" ? 404 : statusCodes[result.status]
}

export type VisibleLaunch = {
  slug: string
  name: string
  tagline: string
  live: boolean
  at: string
  hasTime: boolean
  eventUrl: string | null
  productUrl: string | null
  onProductHunt: boolean
}

export function visibleLaunches(
  launches: readonly PublicLaunchItem[],
  locale: Locale,
  now: Date = new Date(),
): VisibleLaunch[] {
  const t = now.getTime()
  const mailLocale = mailLocaleFor(locale)
  return [...launches]
    .sort((a, b) => Date.parse(a.launchAt) - Date.parse(b.launchAt))
    .flatMap((launch) => {
      const launchAt = Date.parse(launch.launchAt)
      const teaserAt = launchAt - (launch.teaserDays ?? LAUNCH_DEFAULT_TEASER_DAYS) * DAY_MS
      const liveUntil = launchAt + launch.liveHours * HOUR_MS
      if (!(t >= teaserAt && t < liveUntil)) return []
      const live = t >= launchAt
      const productUrl = live
        ? (launch.productHuntUrl ?? launch.websiteUrl)
        : (launch.teaserUrl ?? launch.websiteUrl)
      const copy = (mailLocale === "en" ? launch.copy.en : null) ?? launch.copy.es
      return [
        {
          slug: launch.slug,
          name: launch.name,
          tagline: copy.tagline,
          live,
          at: launch.eventAt ?? launch.launchAt,
          hasTime: launch.eventAt !== null,
          eventUrl: launch.eventUrl,
          productUrl: productUrl === launch.eventUrl ? null : productUrl,
          onProductHunt:
            productUrl !== null && /(^|\.)producthunt\.com$/.test(new URL(productUrl).hostname),
        },
      ]
    })
}

export async function getVisibleLaunches(
  apiUrl: string | undefined,
  locale: Locale,
  now?: Date,
): Promise<VisibleLaunch[]> {
  if (!apiUrl) return []
  try {
    const response = await fetch(new URL("/v1/launches/public", apiUrl), {
      next: { revalidate: LAUNCHES_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) return []
    const feed = publicLaunchesFeedResponseSchema.safeParse(await response.json())
    return feed.success ? visibleLaunches(feed.data.launches, locale, now ?? new Date()) : []
  } catch {
    return []
  }
}

export function formatVisibleLaunchDate(launch: VisibleLaunch, locale: Locale): string {
  const day: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }
  if (!launch.hasTime)
    return new Intl.DateTimeFormat(locale, { ...day, timeZone: "America/Los_Angeles" }).format(
      new Date(launch.at),
    )
  const when = new Intl.DateTimeFormat(locale, {
    ...day,
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Lima",
  }).format(new Date(launch.at))
  return `${when} (${launchesMailCopy[locale].limaTime})`
}
