import {
  MAIL_BODY_MAX,
  MAIL_LIST,
  MAIL_PREHEADER_MAX,
  MAIL_REFS_MAX,
  MAIL_SUBJECT_MAX,
  type CreateMailCampaignRequest,
  type MailDraft,
  type MailLocale,
  type MailSubscribeRequest,
  type PublicLaunchItem,
  type UpdateMailCampaignRequest,
  isSafePublicHttpsUrl,
  mailCampaignDetailResponseSchema,
  mailCampaignIdSchema,
  mailCampaignListResponseSchema,
  mailCampaignResponseSchema,
  mailConfirmResponseSchema,
  mailStatusResponseSchema,
  mailSubscribeResponseSchema,
  mailTestResponseSchema,
} from "@crafter/contracts"
import type { z } from "zod"

import { listPublicLaunches } from "./launches"
import type { SignalViewerRecord } from "./signals"
import { isCoreSignalViewer } from "./signals-core"
import { isSignalsBot } from "./signals-policy"

export const MAIL_TIMEOUT_MS = 10_000
export const MAIL_SEND_TIMEOUT_MS = 20_000

const HOUR_MS = 60 * 60 * 1000
const LOOKBACK_MS = 12 * HOUR_MS
const LOOKAHEAD_MS = 7 * 24 * HOUR_MS

export class MailError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409 | 410 | 429 | 503,
    readonly code: string,
    message: string,
    readonly unconfigured = false,
  ) {
    super(message)
    this.name = "MailError"
  }
}

function unavailable(unconfigured = false) {
  return new MailError(503, "mail_unavailable", "Mail is unavailable right now.", unconfigured)
}

function invalidToken() {
  return new MailError(404, "invalid_token", "This confirmation link is not valid.")
}

type MailConfig = { baseUrl: string; token: string }

export function mailConfig(env: Record<string, string | undefined> = process.env): MailConfig {
  const rawUrl = env.MAIL_API_URL?.trim()
  const token = env.MAIL_API_TOKEN?.trim()
  if (!rawUrl || !token) throw unavailable(true)
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw unavailable(true)
  }
  const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)
  if (url.protocol !== "https:" && !local) throw unavailable(true)
  return { baseUrl: `${url.origin}${url.pathname.replace(/\/+$/, "")}`, token }
}

function mailSenders(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.MAIL_SENDERS ?? "")
      .split(",")
      .map((handle) => handle.trim().replace(/^@/, "").toLowerCase())
      .filter(Boolean),
  )
}

export function mailDenied(access: "read" | "write") {
  return access === "read"
    ? new MailError(404, "not_found", "Not found.")
    : new MailError(403, "forbidden", "This account cannot manage mail.")
}

export function requireMailSender(
  viewer: Pick<SignalViewerRecord, "clerkUserId" | "handle" | "active" | "role" | "scopes">,
  access: "read" | "write",
): MailConfig {
  if (isSignalsBot(viewer.clerkUserId) || !isCoreSignalViewer(viewer)) throw mailDenied(access)
  const senders = mailSenders()
  if (senders.size === 0) throw unavailable(true)
  if (!senders.has(viewer.handle.toLowerCase())) throw mailDenied(access)
  return mailConfig()
}

const fallbackCodes = {
  400: "validation_error",
  404: "not_found",
  409: "conflict",
  410: "token_expired",
  429: "rate_limited",
} as const

const knownMessages: Record<string, string> = {
  validation_error: "The mail service rejected this request.",
  not_found: "Campaign not found.",
  conflict: "This campaign changed. Reload it and try again.",
  rate_limited: "Too many requests. Try again later.",
  invalid_token: "This confirmation link is not valid.",
  token_expired: "This confirmation link expired.",
  version_conflict: "This campaign has a newer version. Review it and try again.",
  not_draft: "This campaign is no longer a draft.",
  not_tested: "Send a test of this version before sending it.",
  sending_disabled: "Sending is disabled right now.",
  no_subscribers: "There are no confirmed subscribers yet.",
  send_in_progress: "Another campaign is still sending or paused.",
  cooldown: "Another campaign went out less than 3 days ago.",
  invalid_state: "This campaign cannot do that in its current state.",
}

function isMappedStatus(status: number): status is keyof typeof fallbackCodes {
  return Object.hasOwn(fallbackCodes, status)
}

function engineError(status: number, payload: unknown, detail: boolean): MailError {
  if (!isMappedStatus(status)) return unavailable()
  const error = (payload as { error?: { code?: unknown; message?: unknown } } | null)?.error
  const code =
    typeof error?.code === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(error.code)
      ? error.code
      : fallbackCodes[status]
  const fallback = knownMessages[code] ?? knownMessages[fallbackCodes[status]]!
  const upstream =
    detail && typeof error?.message === "string" ? plainText(error.message).slice(0, 300) : ""
  const message =
    upstream && (code === "validation_error" || !knownMessages[code]) ? upstream : fallback
  return new MailError(status, code, message)
}

async function engine<S extends z.ZodType>(
  config: MailConfig,
  schema: S,
  method: "GET" | "POST" | "PATCH",
  path: string,
  options: { body?: unknown; timeoutMs?: number; detail?: boolean } = {},
): Promise<z.infer<S>> {
  let status: number
  let ok: boolean
  let payload: unknown
  try {
    const response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: "application/json",
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      redirect: "error",
      signal: AbortSignal.timeout(options.timeoutMs ?? MAIL_TIMEOUT_MS),
    })
    status = response.status
    ok = response.ok
    payload = await response.json().catch(() => null)
  } catch {
    console.error("mail_engine_error", { method, reason: "network" })
    throw unavailable()
  }
  if (!ok) {
    const error = engineError(status, payload, options.detail ?? true)
    if (error.status === 503) console.error("mail_engine_error", { method, status })
    throw error
  }
  const parsed = schema.safeParse(payload)
  if (!parsed.success) {
    console.error("mail_engine_error", { method, status, reason: "schema" })
    throw unavailable()
  }
  return parsed.data
}

export async function subscribeToMail(input: MailSubscribeRequest) {
  const { email, locale, source, consent, clientIp } = input
  return engine(mailConfig(), mailSubscribeResponseSchema, "POST", "/v1/subscriptions", {
    body: { list: MAIL_LIST, email, locale, source, consent, ...(clientIp ? { clientIp } : {}) },
    detail: false,
  })
}

export async function confirmMailSubscription(token: string | null) {
  const config = mailConfig()
  if (token === null) throw invalidToken()
  try {
    return await engine(config, mailConfirmResponseSchema, "POST", "/v1/subscriptions/confirm", {
      body: { token },
      detail: false,
    })
  } catch (error) {
    if (error instanceof MailError && error.status === 400) throw invalidToken()
    throw error
  }
}

function campaignPath(id: string, action?: string) {
  const parsed = mailCampaignIdSchema.safeParse(id)
  if (!parsed.success) throw new MailError(400, "validation_error", "Invalid campaign ID.")
  return `/v1/campaigns/${parsed.data}${action ? `/${action}` : ""}`
}

export function getMailStatus(config: MailConfig) {
  return engine(config, mailStatusResponseSchema, "GET", `/v1/status?list=${MAIL_LIST}`)
}

export async function getMailDelivery() {
  const status = await getMailStatus(mailConfig())
  return { delivery: status.sending.enabled ? ("queued" as const) : ("deferred" as const) }
}

export function listMailCampaigns(config: MailConfig, limit: number) {
  return engine(
    config,
    mailCampaignListResponseSchema,
    "GET",
    `/v1/campaigns?list=${MAIL_LIST}&limit=${limit}`,
  )
}

export async function getMailCampaign(config: MailConfig, id: string) {
  return engine(config, mailCampaignDetailResponseSchema, "GET", campaignPath(id))
}

export async function createMailCampaign(config: MailConfig, actor: string, draft: MailDraft) {
  return engine(config, mailCampaignResponseSchema, "POST", "/v1/campaigns", {
    body: { list: MAIL_LIST, ...draft, actor },
  })
}

export async function updateMailCampaign(
  config: MailConfig,
  actor: string,
  id: string,
  input: UpdateMailCampaignRequest,
) {
  const { version, subject, preheader, body, locale } = input
  return engine(config, mailCampaignResponseSchema, "PATCH", campaignPath(id), {
    body: { version, actor, subject, preheader, body, locale },
  })
}

export async function testMailCampaign(
  config: MailConfig,
  viewer: Pick<SignalViewerRecord, "handle" | "email">,
  id: string,
  version: number,
) {
  const to = viewer.email?.trim()
  if (!to) throw new MailError(409, "no_email", "Your Signals profile has no email address.")
  return engine(config, mailTestResponseSchema, "POST", campaignPath(id, "test"), {
    body: { version, to, actor: viewer.handle },
    timeoutMs: MAIL_SEND_TIMEOUT_MS,
  })
}

export async function sendMailCampaign(
  config: MailConfig,
  actor: string,
  id: string,
  version: number,
) {
  return engine(config, mailCampaignResponseSchema, "POST", campaignPath(id, "send"), {
    body: { version, actor },
    timeoutMs: MAIL_SEND_TIMEOUT_MS,
  })
}

export async function controlMailCampaign(
  config: MailConfig,
  actor: string,
  id: string,
  action: "cancel" | "resume",
) {
  return engine(config, mailCampaignResponseSchema, "POST", campaignPath(id, action), {
    body: { actor },
  })
}

function plainText(value: string): string {
  return value
    .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function clip(value: string, max: number): string {
  if (value.length <= max) return value
  const head = value.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, "")
  const space = head.lastIndexOf(" ")
  return `${(space > max / 2 ? head.slice(0, space) : head).trimEnd()}…`
}

export function escapeMailMarkdown(value: string): string {
  return plainText(value)
    .replace(/[\\[]/g, "\\$&")
    .replace(/\*{2,}/g, (run) => run.replaceAll("*", "\\*"))
    .replace(/^([#>*-])/, "\\$1")
}

export function mailLink(raw: string | null): string | null {
  if (!raw || !isSafePublicHttpsUrl(raw)) return null
  const url = new URL(raw)
  const host = url.hostname.toLowerCase().replace(/\.$/, "")
  if (host !== "producthunt.com" && !host.endsWith(".producthunt.com")) {
    url.searchParams.set("utm_source", "crafter")
    url.searchParams.set("utm_medium", "email")
    url.searchParams.set("utm_campaign", "launches")
  }
  const href = url.toString().replaceAll("(", "%28").replaceAll(")", "%29")
  return href.length <= 2000 ? href : null
}

const launchTime = (launch: PublicLaunchItem) => Date.parse(launch.launchAt)

export function selectMailLaunches(
  feed: readonly PublicLaunchItem[],
  now: Date,
  slugs?: readonly string[],
): PublicLaunchItem[] {
  if (slugs !== undefined) {
    const bySlug = new Map(feed.map((launch) => [launch.slug, launch]))
    return [...new Set(slugs)].map((slug) => {
      const launch = bySlug.get(slug)
      if (!launch)
        throw new MailError(404, "launch_not_found", `Launch "${slug}" is not in the public feed.`)
      return launch
    })
  }
  const t = now.getTime()
  const sorted = [...feed].sort((a, b) => launchTime(a) - launchTime(b))
  const week = sorted.filter(
    (launch) => launchTime(launch) >= t - LOOKBACK_MS && launchTime(launch) <= t + LOOKAHEAD_MS,
  )
  if (week.length > 0) return week.slice(0, MAIL_REFS_MAX)
  return sorted.filter((launch) => launchTime(launch) > t).slice(0, 1)
}

const draftCopy = {
  es: {
    generic: "Novedades de Crafter Station",
    week: (names: string) => `Esta semana en Crafter: ${names}`,
    next: (names: string) => `Próximamente en Crafter: ${names}`,
    mixed: (names: string) => `Lanzamientos de Crafter: ${names}`,
    and: " y ",
    more: (n: number) => ` y ${n} más`,
    introWeek: (n: number) =>
      n === 1
        ? "Hola. Esto es lo que lanzamos esta semana."
        : "Hola. Estos son los lanzamientos de la semana.",
    introNext: "Hola. Esto es lo próximo que vamos a lanzar.",
    introMixed: "Hola. Estos son los lanzamientos que queremos compartirte.",
    when: "Cuándo",
    at: (day: string, time: string) => `${day}, ${time} (hora de Lima)`,
    event: "Inscríbete en Luma",
    productHunt: "Ver en Product Hunt",
    website: "Visitar el sitio",
    outro: "Nos vemos ahí.\n\nEl equipo de Crafter Station",
  },
  en: {
    generic: "News from Crafter Station",
    week: (names: string) => `This week at Crafter: ${names}`,
    next: (names: string) => `Coming up at Crafter: ${names}`,
    mixed: (names: string) => `Crafter launches: ${names}`,
    and: " and ",
    more: (n: number) => ` and ${n} more`,
    introWeek: (n: number) =>
      n === 1
        ? "Hi. Here is what we are launching this week."
        : "Hi. Here are this week's launches.",
    introNext: "Hi. Here is what we are launching next.",
    introMixed: "Hi. Here are the launches we want to share with you.",
    when: "When",
    at: (day: string, time: string) => `${day}, ${time} (Lima time)`,
    event: "Join on Luma",
    productHunt: "See it on Product Hunt",
    website: "Visit the website",
    outro: "See you there.\n\nThe Crafter Station team",
  },
} satisfies Record<MailLocale, unknown>

function launchCopy(launch: PublicLaunchItem, locale: MailLocale) {
  return (locale === "en" ? launch.copy.en : null) ?? launch.copy.es
}

function formatDay(instant: Date, locale: MailLocale, timeZone: string) {
  const day = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(instant)
  return locale === "es" ? day.replace(",", "") : day
}

function formatLaunchDate(launch: PublicLaunchItem, locale: MailLocale): string {
  if (!launch.eventAt) return formatDay(new Date(launch.launchAt), locale, "America/Los_Angeles")
  const instant = new Date(launch.eventAt)
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: "America/Lima",
    minute: "2-digit",
    ...(locale === "es"
      ? { hour: "2-digit", hourCycle: "h23" }
      : { hour: "numeric", hour12: true }),
  }).format(instant)
  return draftCopy[locale].at(formatDay(instant, locale, "America/Lima"), plainText(time))
}

function launchSection(launch: PublicLaunchItem, locale: MailLocale, describe: boolean): string {
  const t = draftCopy[locale]
  const copy = launchCopy(launch, locale)
  const tagline = plainText(copy.tagline)
  const description = describe ? plainText(copy.description ?? "") : ""
  const links: string[] = []
  const event = mailLink(launch.eventUrl)
  if (event) links.push(`- [${t.event}](${event})`)
  const product = mailLink(launch.productHuntUrl ?? launch.websiteUrl)
  if (product && product !== event)
    links.push(`- [${launch.productHuntUrl ? t.productHunt : t.website}](${product})`)
  return [
    `## ${escapeMailMarkdown(launch.name) || launch.slug}`,
    escapeMailMarkdown(tagline),
    description && description !== tagline ? escapeMailMarkdown(description) : "",
    `**${t.when}:** ${formatLaunchDate(launch, locale)}`,
    links.join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n")
}

function joinNames(names: string[], locale: MailLocale): string {
  const t = draftCopy[locale]
  if (names.length <= 2) return names.join(t.and)
  return `${names.slice(0, 2).join(", ")}${t.more(names.length - 2)}`
}

export function buildMailDraft(
  input: CreateMailCampaignRequest,
  feed: readonly PublicLaunchItem[],
  now: Date = new Date(),
): MailDraft {
  const locale = input.locale ?? "es"
  const t = draftCopy[locale]
  const launches = selectMailLaunches(feed, now, input.launches)
  if (launches.length === 0 && !input.body)
    throw new MailError(
      409,
      "no_launches",
      "There are no upcoming launches. Provide a body to write this email yourself.",
    )

  const ms = now.getTime()
  const inWeek = launches.every(
    (launch) => launchTime(launch) >= ms - LOOKBACK_MS && launchTime(launch) <= ms + LOOKAHEAD_MS,
  )
  const ahead = launches.every((launch) => launchTime(launch) > ms)
  const names = joinNames(
    launches.map((launch) => clip(plainText(launch.name) || launch.slug, 50)),
    locale,
  )
  const subject = inWeek ? t.week(names) : ahead ? t.next(names) : t.mixed(names)
  const preheader =
    launches.length === 1
      ? plainText(launchCopy(launches[0]!, locale).tagline)
      : launches.map((launch) => plainText(launch.name)).join(", ")

  const compose = (describe: boolean) =>
    [
      inWeek ? t.introWeek(launches.length) : ahead ? t.introNext : t.introMixed,
      ...launches.map((launch) => launchSection(launch, locale, describe)),
      t.outro,
    ].join("\n\n")
  let body = input.body ?? compose(true)
  if (body.length > MAIL_BODY_MAX) body = compose(false)
  if (body.length > MAIL_BODY_MAX)
    throw new MailError(400, "validation_error", "Too many launches for one email.")

  return {
    subject: input.subject ?? (launches.length > 0 ? clip(subject, MAIL_SUBJECT_MAX) : t.generic),
    preheader: input.preheader ?? clip(preheader, MAIL_PREHEADER_MAX),
    body,
    locale,
    refs: launches.map((launch) => launch.slug),
  }
}

export async function draftMailCampaign(input: CreateMailCampaignRequest): Promise<MailDraft> {
  const now = new Date()
  const feed = input.launches?.length === 0 ? [] : (await listPublicLaunches()).launches
  return buildMailDraft(input, feed, now)
}
