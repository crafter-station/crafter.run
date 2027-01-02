import { randomUUID } from "node:crypto"

import {
  SIGNAL_SCOPES,
  type SignalCronDispatchResponse,
  type SignalEmailMode,
  type SignalNotificationKind,
  type SignalSummary,
} from "@crafter/contracts"
import type { Database } from "@crafter/db"
import {
  signalEvents,
  signalNotificationLog,
  signalPushSubscriptions,
  signals,
  teamMemberships,
} from "@crafter/db/schema"
import { and, eq, gte, inArray, ne, or, sql } from "drizzle-orm"
import { sendNotification, setVapidDetails, WebPushError } from "web-push"

import {
  canSeeSignal,
  computeEffectiveStatus,
  participantStatus,
  projectInbox,
  resolvePolicyMember,
  projectSignalSummary,
  type PolicyEvent,
  type PolicyMember,
  type PolicySignal,
  type PolicyViewer,
} from "./signals-policy"

/** A direct `do` signal is rescued once it has waited a day without an answer. */
export const DIRECT_RESCUE_MS = 24 * 60 * 60 * 1000
/** The last nudge a multicast signal sends before its objection window closes. */
export const DEADLINE_WINDOW_MS = 6 * 60 * 60 * 1000
/** Unread updates older than a week no longer trigger a morning digest on their own. */
export const UPDATE_DIGEST_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
/** Digest hour in the member's own time zone. */
export const DIGEST_HOUR = 9
/** A response that means the owner is already moving, so a rescue would be noise. */
const ownerResponseKinds = new Set(["ack", "pass", "object", "take", "done"])

const defaultWebOrigin = "https://crafter.run"
const defaultVapidSubject = "mailto:signals@updates.crafter.run"
const defaultEmailFrom = "Crafter Signals <signals@updates.crafter.run>"

export type NotificationChannel = "push" | "email"

export type NotificationKey = {
  signalId: string
  recipientId: string
  kind: SignalNotificationKind
  channel: NotificationChannel
}

export type PushPayload = {
  title: string
  body: string
  url: string
  tag: string
}

export type EmailMessage = {
  to: string
  subject: string
  html: string
  text: string
  /** Stable key so a retried send does not deliver twice. */
  idempotencyKey?: string
}

export type DeliveryOutcome = {
  delivered: number
  removed: number
  reason: string | null
}

export type EmailOutcome = {
  sent: boolean
  reason: "sent" | "suppressed" | "unconfigured" | "failed"
}

export type VapidConfig = {
  enabled: boolean
  publicKey: string | null
  privateKey: string | null
  subject: string
}

export type SignalTimezone = string
export type SignalEmailPreferences = {
  timezone: SignalTimezone
  emailMode: SignalEmailMode
  email: string | null
  lastDigestDate: string | null
}

export type QuietHoursPreferences = {
  timezone: SignalTimezone
  quietHoursEnabled: boolean
  quietStartHour: number
  quietEndHour: number
}

/** Everything the notifier needs about one member, without the rest of the membership row. */
export type NotifyMember = QuietHoursPreferences &
  SignalEmailPreferences & {
    clerkUserId: string
    handle: string
    displayName: string
    active: boolean
    hidePushPreview: boolean
    /** Filtered to the scopes this membership may act with; `canSeeSignal` reads it. */
    scopes: string[]
  }

type MembershipRow = typeof teamMemberships.$inferSelect
type SignalRow = typeof signals.$inferSelect
type SignalEventRow = typeof signalEvents.$inferSelect

/**
 * Claims the `(signal, recipient, kind, channel)` slot before anything leaves the process, so two
 * concurrent workers can never deliver the same message twice.
 */
export type Tracker = {
  claim(key: NotificationKey): Promise<boolean>
  /** Gives the slot back when nothing was sent, so a later run may retry. */
  release(key: NotificationKey): Promise<void>
}

export type NotifyRuntime = {
  tracker: Tracker
  push(recipientId: string, payload: PushPayload): Promise<DeliveryOutcome>
  email(message: EmailMessage): Promise<EmailOutcome>
}

export type NotifyOutcome = {
  pushDelivered: number
  emailsSent: number
}

export type SignalNotifyParams = {
  signal: PolicySignal
  summary: SignalSummary
  membersById: Readonly<Record<string, NotifyMember>>
  now?: Date
  runtime?: NotifyRuntime
  webOrigin?: string
}

export type SignalRespondNotifyParams = SignalNotifyParams & {
  event: PolicyEvent
  actor: { clerkUserId: string; handle: string }
}

export type CronDispatchParams = {
  dryRun: boolean
  now?: Date
  runtime?: NotifyRuntime
  webOrigin?: string
}

// MARK: clocks and preferences

function timezoneOrUtc(timezone: string): string {
  return isValidTimezone(timezone) ? timezone : "UTC"
}

export function isValidTimezone(timezone: string | null | undefined): boolean {
  if (typeof timezone !== "string" || timezone.trim() === "") return false
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: timezone })
    return true
  } catch {
    return false
  }
}

export type LocalClock = { hour: number; minute: number; dateKey: string }

/** Wall clock of one member, so quiet hours and digests follow their day, not the server's. */
export function getLocalClock(timezone: string, now: Date = new Date()): LocalClock {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezoneOrUtc(timezone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
  const parts = formatter.formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0")
  const year = parts.find((part) => part.type === "year")?.value ?? "0000"
  const month = parts.find((part) => part.type === "month")?.value ?? "00"
  const day = parts.find((part) => part.type === "day")?.value ?? "00"
  return { hour: read("hour"), minute: read("minute"), dateKey: `${year}-${month}-${day}` }
}

export function isQuietHours(prefs: QuietHoursPreferences, now: Date = new Date()): boolean {
  if (!prefs.quietHoursEnabled) return false
  const start = prefs.quietStartHour
  const end = prefs.quietEndHour
  if (start === end) return false
  const { hour } = getLocalClock(prefs.timezone, now)
  if (start > end) return hour >= start || hour < end
  return hour >= start && hour < end
}

/** One digest per member per local day, delivered at 09:00 their time. */
export function isDigestDue(prefs: SignalEmailPreferences, now: Date = new Date()): string | null {
  if (prefs.emailMode === "off" || !prefs.email) return null
  const clock = getLocalClock(prefs.timezone, now)
  if (clock.hour !== DIGEST_HOUR) return null
  return prefs.lastDigestDate === clock.dateKey ? null : clock.dateKey
}

// MARK: push endpoint allow list

type PushProvider = { host: string; subdomains: boolean }

/**
 * Push services we accept. Anything else could be pointed at an internal address, so a host outside
 * this table never receives a request from us.
 */
const pushProviders: readonly PushProvider[] = [
  { host: "fcm.googleapis.com", subdomains: false },
  { host: "android.googleapis.com", subdomains: false },
  { host: "push.services.mozilla.com", subdomains: true },
  { host: "push.apple.com", subdomains: true },
  { host: "notify.windows.com", subdomains: true },
  { host: "push.samsungosp.com", subdomains: true },
]

/** Control characters, whitespace and backslashes have no business in a push endpoint. */
function hasEndpointNoise(raw: string): boolean {
  for (const character of raw) {
    const code = character.codePointAt(0) ?? 0
    if (code <= 0x20 || code === 0x7f) return true
    if (character === "\\" || character.trim() === "") return true
  }
  return false
}

function isIpLiteral(hostname: string): boolean {
  if (hostname.startsWith("[") || hostname.includes(":")) return true
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)
}

/**
 * Strictly canonicalizes a Web Push endpoint, or answers `null`. Only https on the default port, no
 * credentials, no IP literal, no trailing dot, and a hostname from the provider table.
 */
export function normalizeAllowedPushEndpoint(raw: string): string | null {
  if (typeof raw !== "string" || raw === "") return null
  if (hasEndpointNoise(raw)) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== "https:") return null
  if (url.port !== "") return null
  if (url.username !== "" || url.password !== "") return null
  const host = url.hostname
  if (host === "" || host.endsWith(".") || isIpLiteral(host)) return null
  const lower = host.toLowerCase()
  // A wildcard provider authorizes its subdomains only, never the bare apex.
  const allowed = pushProviders.some((provider) =>
    provider.subdomains ? lower.endsWith(`.${provider.host}`) : lower === provider.host,
  )
  return allowed ? url.href : null
}

export function isAllowedPushEndpoint(raw: string): boolean {
  return normalizeAllowedPushEndpoint(raw) !== null
}

// MARK: payloads

export function buildPushPayload(params: {
  signalId: string
  title: string
  body: string
  tag: string
  hidePreview: boolean
  hiddenBody?: string
}): PushPayload {
  const url =
    params.signalId === ""
      ? "/es/signals"
      : `/es/signals?signal=${encodeURIComponent(params.signalId)}`
  if (params.hidePreview)
    return {
      title: "Crafter Signals",
      body: params.hiddenBody ?? "Tienes una señal pendiente.",
      url,
      tag: params.tag,
    }
  return { title: params.title, body: params.body, url, tag: params.tag }
}

// MARK: rendering

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ??
      character,
  )
}

function signalUrl(webOrigin: string, id: string): string {
  return `${webOrigin}/es/signals?signal=${encodeURIComponent(id)}`
}

function preferencesUrl(webOrigin: string): string {
  return `${webOrigin}/es/signals`
}

function formatDue(dueAt: string | null, timezone: string): string {
  if (!dueAt) return ""
  const date = new Date(dueAt)
  if (Number.isNaN(date.getTime())) return ""
  try {
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: timezoneOrUtc(timezone),
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ")
  }
}

const ink = "#1f1f1c"
const muted = "#6f6a5f"
const paper = "#fffdf7"
const canvas = "#f4f2ec"
const line = "#e2ded1"

function emailDocument(params: {
  preheader: string
  title: string
  intro: string
  blocks: string
  footer: string
}): string {
  return `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(
    params.title,
  )}</title></head>
<body style="margin:0;padding:24px 12px;background:${canvas};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${ink}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(params.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;border-collapse:collapse;background:${paper};border:1px solid ${line};border-radius:16px">
<tr><td style="padding:28px 28px 0">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:${muted}">Crafter Signals</p>
<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;font-weight:600">${escapeHtml(
    params.title,
  )}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:${muted}">${escapeHtml(params.intro)}</p>
</td></tr>
<tr><td style="padding:18px 28px 26px">${params.blocks}</td></tr>
<tr><td style="padding:18px 28px 26px;border-top:1px solid ${line};font-size:12px;line-height:1.6;color:${muted}">${params.footer}</td></tr>
</table>
</td></tr></table>
</body></html>`
}

function emailSection(title: string, items: readonly string[]): string {
  return `<p style="margin:22px 0 10px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:${muted}">${escapeHtml(
    title,
  )}</p>${items.join("")}`
}

function emailSignalItem(summary: SignalSummary, webOrigin: string, label: string): string {
  const url = signalUrl(webOrigin, summary.id)
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 10px"><tr><td style="padding:12px 14px;border:1px solid ${line};border-radius:12px">
<p style="margin:0 0 4px;font-size:15px;font-weight:600;line-height:1.4"><a href="${escapeHtml(
    url,
  )}" style="color:${ink};text-decoration:none">${escapeHtml(summary.title)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:${muted}">${escapeHtml(label)}</p>
</td></tr></table>`
}

function emailButton(label: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:18px 0 0"><tr><td style="border-radius:999px;background:${ink}"><a href="${escapeHtml(
    url,
  )}" style="display:inline-block;padding:11px 20px;font-size:14px;font-weight:600;color:${paper};text-decoration:none">${escapeHtml(
    label,
  )}</a></td></tr></table>`
}

function emailNote(note: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:6px 0 0"><tr><td style="padding:12px 14px;border-left:3px solid ${ink}">
<p style="margin:0;font-size:14px;line-height:1.6;color:${ink}">${escapeHtml(note)}</p>
</td></tr></table>`
}

/** Shared by digest and alert emails so both stay one clean, readable editorial mail. */
function emailFooter(webOrigin: string): string {
  return `Recibes este correo porque eres parte del Core o Crew de Crafter Station. <a href="${escapeHtml(
    preferencesUrl(webOrigin),
  )}" style="color:${ink}">Ajusta tus avisos</a> cuando quieras.`
}

export function renderDigestEmail(params: {
  displayName: string
  timezone: string
  teToca: readonly SignalSummary[]
  overdueWaiting: readonly SignalSummary[]
  updates?: readonly SignalSummary[]
  webOrigin: string
}): { subject: string; html: string; text: string } {
  const updates = params.updates ?? []
  const actionTotal = params.teToca.length + params.overdueWaiting.length
  const updateTotal = updates.length
  const subject =
    actionTotal > 0 && updateTotal > 0
      ? `Hoy: ${actionTotal === 1 ? "1 señal pendiente" : `${actionTotal} señales pendientes`} y ${updateTotal === 1 ? "1 update" : `${updateTotal} updates`}`
      : actionTotal === 0 && updateTotal > 0
        ? updateTotal === 1
          ? "Hoy tienes 1 update del equipo"
          : `Hoy tienes ${updateTotal} updates del equipo`
        : actionTotal === 1
          ? "Hoy tienes 1 señal pendiente"
          : `Hoy tienes ${actionTotal} señales pendientes`
  const blocks: string[] = []
  if (updates.length > 0)
    blocks.push(
      emailSection(
        "Updates",
        updates.map((summary) => {
          const snippet = (summary.body ?? "").replace(/\s+/g, " ").trim()
          const detail = snippet
            ? `De ${summary.authorName} · ${snippet.length > 120 ? `${snippet.slice(0, 117)}...` : snippet}`
            : `De ${summary.authorName} · solo informativo`
          return emailSignalItem(summary, params.webOrigin, detail)
        }),
      ),
    )
  if (params.teToca.length > 0)
    blocks.push(
      emailSection(
        "Te toca",
        params.teToca.map((summary) =>
          emailSignalItem(
            summary,
            params.webOrigin,
            summary.dueAt
              ? `De ${summary.authorName}, vence el ${formatDue(summary.dueAt, params.timezone)}`
              : `De ${summary.authorName}`,
          ),
        ),
      ),
    )
  if (params.overdueWaiting.length > 0)
    blocks.push(
      emailSection(
        "Esperando respuesta atrasada",
        params.overdueWaiting.map((summary) =>
          emailSignalItem(
            summary,
            params.webOrigin,
            `Venció el ${formatDue(summary.dueAt, params.timezone)} y sigue esperando.`,
          ),
        ),
      ),
    )
  blocks.push(emailButton("Abrir Crafter Signals", preferencesUrl(params.webOrigin)))

  const preheader =
    actionTotal > 0 && updateTotal > 0
      ? `${actionTotal} señales pendientes y ${updateTotal} updates en Crafter Signals`
      : actionTotal === 0 && updateTotal > 0
        ? `${updateTotal} ${updateTotal === 1 ? "update del equipo" : "updates del equipo"} en Crafter Signals`
        : `${actionTotal} señales pendientes en Crafter Signals`
  const intro =
    actionTotal === 0 && updateTotal > 0
      ? "Este es tu resumen del día con las últimas novedades del equipo (sin acción requerida)."
      : updateTotal > 0
        ? "Este es tu resumen del día: novedades del equipo, lo que te toca y lo que sigue esperando respuesta."
        : "Este es tu resumen del día: lo que te toca a ti y lo que sigue esperando respuesta."

  const html = emailDocument({
    preheader,
    title: `Hola, ${params.displayName}`,
    intro,
    blocks: blocks.join(""),
    footer: emailFooter(params.webOrigin),
  })

  const lines: string[] = [`Hola, ${params.displayName}`, "", "Este es tu resumen del día."]
  if (updates.length > 0) {
    lines.push("", "Updates:")
    for (const summary of updates) {
      const snippet = (summary.body ?? "").replace(/\s+/g, " ").trim()
      lines.push(
        `- ${summary.title} (de ${summary.authorName}, solo informativo${snippet ? `: ${snippet.length > 120 ? `${snippet.slice(0, 117)}...` : snippet}` : ""})`,
        `  ${signalUrl(params.webOrigin, summary.id)}`,
      )
    }
  }
  if (params.teToca.length > 0) {
    lines.push("", "Te toca:")
    for (const summary of params.teToca)
      lines.push(
        `- ${summary.title} (de ${summary.authorName}${summary.dueAt ? `, vence el ${formatDue(summary.dueAt, params.timezone)}` : ""})`,
        `  ${signalUrl(params.webOrigin, summary.id)}`,
      )
  }
  if (params.overdueWaiting.length > 0) {
    lines.push("", "Esperando respuesta atrasada:")
    for (const summary of params.overdueWaiting)
      lines.push(
        `- ${summary.title} (venció el ${formatDue(summary.dueAt, params.timezone)})`,
        `  ${signalUrl(params.webOrigin, summary.id)}`,
      )
  }
  lines.push("", `Abrir Crafter Signals: ${preferencesUrl(params.webOrigin)}`)
  lines.push("", "Ajusta tus avisos cuando quieras en esa misma página.")

  return { subject, html, text: lines.join("\n") }
}

type AlertCopy = { subject: string; heading: string; lead: string }

function alertCopy(kind: SignalNotificationKind, actor: string | null, title: string): AlertCopy {
  switch (kind) {
    case "direct_created":
      return {
        subject: `Te asignaron una señal: ${title}`,
        heading: "Alguien te asignó una señal",
        lead: `${actor ?? "Alguien"} te la asignó y espera tu respuesta.`,
      }
    case "multicast_created":
      return {
        subject: `Nueva señal: ${title}`,
        heading: "Nueva señal para el equipo",
        lead: `${actor ?? "Alguien"} abrió esta señal para el equipo.`,
      }
    case "update_created":
    case "update_digest":
      return {
        subject: `Update: ${title}`,
        heading: "Nuevo update del equipo",
        lead: `${actor ?? "Alguien"} compartió esta novedad (no requiere respuesta).`,
      }
    case "rescue_24h":
      return {
        subject: `Sigue esperando respuesta: ${title}`,
        heading: "Esta señal sigue esperándote",
        lead: "Pasaron más de 24 horas y sigue abierta.",
      }
    case "deadline_6h":
      return {
        subject: `Quedan 6 horas: ${title}`,
        heading: "Quedan menos de 6 horas",
        lead: "El plazo se cierra en menos de 6 horas.",
      }
    case "author_alert":
      return actor === null
        ? {
            subject: `Tu señal expiró: ${title}`,
            heading: "Tu señal expiró",
            lead: "El plazo terminó sin que se moviera.",
          }
        : {
            subject: `Respondieron tu señal: ${title}`,
            heading: "Respondieron tu señal",
            lead: `${actor} respondió y quieres verlo.`,
          }
  }
}

export function renderAlertEmail(params: {
  displayName: string
  kind: SignalNotificationKind
  signal: SignalSummary
  actorHandle?: string
  note?: string | null
  webOrigin: string
}): { subject: string; html: string; text: string } {
  const actor = params.actorHandle === undefined ? null : `@${params.actorHandle}`
  const { subject, heading, lead } = alertCopy(params.kind, actor, params.signal.title)
  const url = signalUrl(params.webOrigin, params.signal.id)

  const blocks: string[] = [
    emailSignalItem(params.signal, params.webOrigin, `Enviada por ${params.signal.authorName}`),
  ]
  if (params.note) blocks.push(emailNote(params.note))
  blocks.push(emailButton("Abrir la señal", url))

  const html = emailDocument({
    preheader: subject,
    title: heading,
    intro: `${params.displayName}, ${lead}`,
    blocks: blocks.join(""),
    footer: emailFooter(params.webOrigin),
  })

  const lines: string[] = [
    `Hola, ${params.displayName}`,
    "",
    heading,
    lead,
    "",
    params.signal.title,
  ]
  if (params.note) lines.push("", params.note)
  lines.push("", url, "", "Ajusta tus avisos cuando quieras.")
  return { subject, html, text: lines.join("\n") }
}

// MARK: transport

export function getVapidConfig(): VapidConfig {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || null
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || null
  const subject = process.env.VAPID_SUBJECT?.trim() || defaultVapidSubject
  return { enabled: publicKey !== null && privateKey !== null, publicKey, privateKey, subject }
}

function pushStatusCode(error: unknown): number | null {
  if (error instanceof WebPushError) return error.statusCode
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    const value = (error as { statusCode?: unknown }).statusCode
    return typeof value === "number" ? value : null
  }
  return null
}

/** Sends one payload to every browser this member registered, and forgets dead subscriptions. */
export async function sendWebPushToUser(
  db: Database,
  userId: string,
  payload: PushPayload,
  options: { vapid?: VapidConfig } = {},
): Promise<DeliveryOutcome> {
  const vapid = options.vapid ?? getVapidConfig()
  if (!vapid.enabled || vapid.publicKey === null || vapid.privateKey === null)
    return { delivered: 0, removed: 0, reason: "unconfigured" }
  const rows = await db
    .select()
    .from(signalPushSubscriptions)
    .where(eq(signalPushSubscriptions.clerkUserId, userId))
  if (rows.length === 0) return { delivered: 0, removed: 0, reason: "no_subscriptions" }

  let delivered = 0
  let removed = 0
  const body = JSON.stringify(payload)
  try {
    setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)
  } catch {
    return { delivered: 0, removed: 0, reason: "invalid_vapid" }
  }

  /** Only this member's own row for this exact endpoint may be deleted. */
  const forget = async (endpoint: string) => {
    await db
      .delete(signalPushSubscriptions)
      .where(
        and(
          eq(signalPushSubscriptions.clerkUserId, userId),
          eq(signalPushSubscriptions.endpoint, endpoint),
        ),
      )
    removed += 1
  }

  for (const row of rows) {
    // Stored endpoints are re-normalized: a legacy or tampered row never reaches the network.
    const endpoint = normalizeAllowedPushEndpoint(row.endpoint)
    if (endpoint === null) {
      await forget(row.endpoint)
      continue
    }
    try {
      await sendNotification({ endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, body, {
        TTL: 3600,
        timeout: 8000,
        urgency: "high",
      })
      delivered += 1
      await db
        .update(signalPushSubscriptions)
        .set({ lastUsedAt: new Date().toISOString() })
        .where(eq(signalPushSubscriptions.id, row.id))
    } catch (error) {
      const statusCode = pushStatusCode(error)
      if (statusCode === 404 || statusCode === 410) {
        await forget(row.endpoint)
        continue
      }
      // Never the endpoint, the keys or the payload: push URLs are credentials.
      console.error("signals_push_error", { statusCode })
    }
  }
  return { delivered, removed, reason: null }
}

/** Resend accepts one line in the subject; a title with a newline would otherwise break it. */
function singleLineSubject(subject: string): string {
  return subject
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 200)
}

export async function sendResendEmail(message: EmailMessage): Promise<EmailOutcome> {
  const suppress = process.env.MAIL_SUPPRESS?.trim().toLowerCase()
  if (suppress === "1" || suppress === "true") return { sent: false, reason: "suppressed" }
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return { sent: false, reason: "unconfigured" }
  const from = process.env.SIGNALS_EMAIL_FROM?.trim() || defaultEmailFrom
  const headers: Record<string, string> = {
    authorization: `Bearer ${apiKey}`,
    "content-type": "application/json",
  }
  if (message.idempotencyKey) headers["Idempotency-Key"] = message.idempotencyKey
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: singleLineSubject(message.subject),
        html: message.html,
        text: message.text,
        reply_to: "railly@crafterstation.com",
      }),
    })
    if (!response.ok) {
      console.error("signals_email_error", { status: response.status })
      return { sent: false, reason: "failed" }
    }
    return { sent: true, reason: "sent" }
  } catch {
    console.error("signals_email_error", { status: 0 })
    return { sent: false, reason: "failed" }
  }
}

// MARK: notification log

type NotificationKeyFields = {
  signalId: string
  recipientId: string
  kind: string
  channel: string
}

function logKey(key: NotificationKeyFields): string {
  return [key.signalId, key.recipientId, key.kind, key.channel].join("|")
}

export function memoryTracker(seeded: Iterable<string> = []): Tracker {
  const keys = new Set(seeded)
  return {
    async claim(key) {
      const value = logKey(key)
      if (keys.has(value)) return false
      keys.add(value)
      return true
    },
    async release(key) {
      keys.delete(logKey(key))
    },
  }
}

function keyConditions(key: NotificationKey) {
  return and(
    eq(signalNotificationLog.signalId, key.signalId),
    eq(signalNotificationLog.recipientId, key.recipientId),
    eq(signalNotificationLog.kind, key.kind),
    eq(signalNotificationLog.channel, key.channel),
  )
}

function databaseTracker(db: Database): Tracker {
  return {
    async claim(key) {
      const [row] = await db
        .insert(signalNotificationLog)
        .values({
          id: `snt_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
          signalId: key.signalId,
          recipientId: key.recipientId,
          kind: key.kind,
          channel: key.channel,
        })
        .onConflictDoNothing()
        .returning({ id: signalNotificationLog.id })
      return row !== undefined
    },
    async release(key) {
      await db.delete(signalNotificationLog).where(keyConditions(key))
    },
  }
}

export function databaseRuntime(db: Database): NotifyRuntime {
  return {
    tracker: databaseTracker(db),
    push: (recipientId, payload) => sendWebPushToUser(db, recipientId, payload),
    email: (message) => sendResendEmail(message),
  }
}

// MARK: member shapes

/** Mirrors `scopesForRow` in `signals.ts`; importing it back would close an import cycle. */
function scopesForRow(row: { role: string; scopes: readonly string[] }): string[] {
  const allowed: readonly string[] =
    row.role === "crew" ? SIGNAL_SCOPES.filter((scope) => scope.startsWith("crew:")) : SIGNAL_SCOPES
  return row.scopes.filter((scope) => allowed.includes(scope))
}

function emailModeOf(value: string): SignalEmailMode {
  return value === "immediate" || value === "off" ? value : "digest"
}

function hourOf(value: number, fallback: number): number {
  return Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback
}

export function toNotifyMember(row: MembershipRow): NotifyMember {
  return {
    clerkUserId: row.clerkUserId,
    handle: row.handle,
    displayName: row.displayName,
    active: row.active,
    email: row.email,
    emailMode: emailModeOf(row.emailMode),
    timezone: row.timezone,
    quietHoursEnabled: row.quietHoursEnabled,
    quietStartHour: hourOf(row.quietStartHour, 22),
    quietEndHour: hourOf(row.quietEndHour, 8),
    hidePushPreview: row.hidePushPreview,
    lastDigestDate: row.lastDigestDate,
    scopes: scopesForRow(row),
  }
}

export function toPolicyViewer(member: NotifyMember): PolicyViewer {
  return {
    clerkUserId: member.clerkUserId,
    active: member.active,
    scopes: member.scopes,
    lastCursorSeq: 0,
  }
}

/**
 * The subset of signals a member may still see. A membership that lost a scope drops out of every
 * channel, including the digest.
 */
export function signalsVisibleTo(
  member: NotifyMember,
  loaded: readonly { signal: PolicySignal; events: readonly PolicyEvent[] }[],
): { signal: PolicySignal; events: readonly PolicyEvent[] }[] {
  const viewer = toPolicyViewer(member)
  return loaded.filter(({ signal }) => canSeeSignal(viewer, signal))
}

export function loadNotifyMembers(
  db: Database,
  ids: readonly string[],
): Promise<Record<string, NotifyMember>> {
  const unique = [...new Set(ids)].filter(Boolean)
  if (unique.length === 0) return Promise.resolve({})
  return db
    .select()
    .from(teamMemberships)
    .where(inArray(teamMemberships.clerkUserId, unique))
    .then((rows) => Object.fromEntries(rows.map((row) => [row.clerkUserId, toNotifyMember(row)])))
}

function policyViewerFor(row: {
  clerkUserId: string
  role: string
  scopes: readonly string[]
  active: boolean
  lastCursorSeq: number
}): PolicyViewer {
  return {
    clerkUserId: row.clerkUserId,
    active: row.active,
    scopes: scopesForRow(row),
    lastCursorSeq: Number(row.lastCursorSeq),
  }
}

/**
 * `signals.ts` keeps its row mappers private and importing them would close an import cycle, so
 * the notifier maps only the columns it reads.
 */
function policySignalFromRow(row: SignalRow): PolicySignal {
  return {
    id: row.id,
    authorId: row.authorId,
    scope: row.scope as PolicySignal["scope"],
    audienceIds: row.audienceIds,
    toKind: row.toKind as PolicySignal["toKind"],
    toTarget: row.toTarget,
    ask: row.ask as PolicySignal["ask"],
    title: row.title,
    body: row.body,
    sourceUrl: row.sourceUrl,
    dueAt: row.dueAt,
    ownerId: row.ownerId,
    leaseUntil: row.leaseUntil,
    status: row.status as PolicySignal["status"],
    resolutionNote: row.resolutionNote,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function policyEventFromRow(row: SignalEventRow): PolicyEvent {
  return {
    id: row.id,
    seq: Number(row.seq),
    signalId: row.signalId,
    actorId: row.actorId,
    kind: row.kind as PolicyEvent["kind"],
    via: row.via as PolicyEvent["via"],
    note: row.note,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt,
  }
}

// MARK: delivery helpers

type NotifyContext = {
  runtime: NotifyRuntime
  now: Date
  webOrigin: string
  dryRun: boolean
  pushDelivered: number
  pushRemoved: number
}

function webOriginOf(value: string | undefined): string {
  return (value?.trim() || process.env.WEB_URL?.trim() || defaultWebOrigin).replace(/\/+$/, "")
}

function notifyContext(
  db: Database | null,
  params: { now?: Date; runtime?: NotifyRuntime; webOrigin?: string; dryRun?: boolean },
): NotifyContext | null {
  const runtime = params.runtime ?? (db === null ? null : databaseRuntime(db))
  if (!runtime) return null
  return {
    runtime,
    now: params.now ?? new Date(),
    webOrigin: webOriginOf(params.webOrigin),
    dryRun: params.dryRun === true,
    pushDelivered: 0,
    pushRemoved: 0,
  }
}

function pushBody(summary: SignalSummary, kind: SignalNotificationKind): string {
  const snippet = (summary.body ?? "").replace(/\s+/g, " ").trim()
  if (snippet) return snippet.length > 140 ? `${snippet.slice(0, 137)}...` : snippet
  if (kind === "update_created") return `Update de ${summary.authorName}.`
  if (kind === "deadline_6h") return "El plazo se cierra pronto."
  if (kind === "rescue_24h") return "Sigue sin respuesta."
  if (kind === "author_alert") return "Tu señal se movió."
  return `De ${summary.authorName}.`
}

type PushAttempt = { delivered: number; logged: boolean }

async function deliverPush(
  ctx: NotifyContext,
  key: NotificationKey,
  payload: PushPayload,
): Promise<PushAttempt> {
  // The claim happens before the send, so a second worker never fires the same push.
  if (!(await ctx.runtime.tracker.claim(key))) return { delivered: 0, logged: true }
  if (ctx.dryRun) return { delivered: 0, logged: true }
  const outcome = await ctx.runtime.push(key.recipientId, payload).catch(() => ({
    delivered: 0,
    removed: 0,
    reason: "failed",
  }))
  ctx.pushDelivered += outcome.delivered
  ctx.pushRemoved += outcome.removed
  if (outcome.delivered === 0) {
    await ctx.runtime.tracker.release(key)
    return { delivered: 0, logged: false }
  }
  return { delivered: outcome.delivered, logged: true }
}

async function deliverEmail(
  ctx: NotifyContext,
  key: NotificationKey,
  message: EmailMessage,
): Promise<boolean> {
  if (!(await ctx.runtime.tracker.claim(key))) return false
  if (ctx.dryRun) return true
  const outcome = await ctx.runtime
    .email({
      ...message,
      idempotencyKey:
        message.idempotencyKey ?? `signals-${key.kind}-${key.signalId}-${key.recipientId}`,
    })
    .catch(() => ({ sent: false, reason: "failed" as const }))
  if (!outcome.sent) {
    // Nothing left the building, so the slot stays open for a later run.
    await ctx.runtime.tracker.release(key)
    return false
  }
  return true
}

/** Push only outside the member's quiet hours, deduplicated per signal, kind and channel. */
async function pushMember(
  ctx: NotifyContext,
  params: {
    signal: PolicySignal
    summary: SignalSummary
    member: NotifyMember | undefined
    recipientId: string
    kind: SignalNotificationKind
  },
): Promise<PushAttempt> {
  const { member } = params
  if (!member || !member.active) return { delivered: 0, logged: false }
  // A member who lost the signal's scope is not a recipient, whatever the audience says.
  if (!canSeeSignal(toPolicyViewer(member), params.signal)) return { delivered: 0, logged: false }
  if (isQuietHours(member, ctx.now)) return { delivered: 0, logged: false }
  const payload = buildPushPayload({
    signalId: params.signal.id,
    title: params.summary.title,
    body: pushBody(params.summary, params.kind),
    tag: `signals-${params.kind}-${params.signal.id}`,
    hidePreview: member.hidePushPreview,
    hiddenBody: params.kind === "update_created" ? "Tienes un nuevo update del equipo." : undefined,
  })
  return deliverPush(
    ctx,
    {
      signalId: params.signal.id,
      recipientId: params.recipientId,
      kind: params.kind,
      channel: "push",
    },
    payload,
  )
}

async function emailMember(
  ctx: NotifyContext,
  params: {
    signal: PolicySignal
    summary: SignalSummary
    member: NotifyMember | undefined
    recipientId: string
    kind: SignalNotificationKind
    actorHandle?: string
    note?: string | null
  },
): Promise<boolean> {
  const { member } = params
  if (!member || !member.active || !member.email || member.emailMode === "off") return false
  if (!canSeeSignal(toPolicyViewer(member), params.signal)) return false
  const rendered = renderAlertEmail({
    displayName: member.displayName,
    kind: params.kind,
    signal: params.summary,
    actorHandle: params.actorHandle,
    note: params.note ?? null,
    webOrigin: ctx.webOrigin,
  })
  return deliverEmail(
    ctx,
    {
      signalId: params.signal.id,
      recipientId: params.recipientId,
      kind: params.kind,
      channel: "email",
    },
    { to: member.email, ...rendered },
  )
}

// MARK: routing matrix

function emptyOutcome(): NotifyOutcome {
  return { pushDelivered: 0, emailsSent: 0 }
}

/**
 * A new signal notifies exactly one person for `do` and the whole audience for a decision ask.
 * A group `do` is anycast: nothing immediate, because whoever is free takes it from the inbox.
 */
export async function notifyOnSignalCreated(
  db: Database | null,
  params: SignalNotifyParams,
): Promise<NotifyOutcome> {
  const ctx = notifyContext(db, params)
  if (!ctx) return emptyOutcome()
  const { signal, summary } = params
  if (signal.toKind === "group" && signal.ask === "do") return emptyOutcome()

  const direct = signal.toKind === "user" && signal.ask === "do"
  const kind: SignalNotificationKind =
    signal.ask === "update" ? "update_created" : direct ? "direct_created" : "multicast_created"
  const recipients = direct
    ? signal.ownerId === null
      ? []
      : [signal.ownerId]
    : signal.audienceIds.filter((id) => id !== signal.authorId)

  const outcome = emptyOutcome()
  for (const recipientId of recipients) {
    if (recipientId === signal.authorId) continue
    const member = params.membersById[recipientId]
    const push = await pushMember(ctx, {
      signal,
      summary,
      member,
      recipientId,
      kind,
    })
    outcome.pushDelivered += push.delivered
    if (member?.emailMode === "immediate") {
      const sent = await emailMember(ctx, {
        signal,
        summary,
        member,
        recipientId,
        kind,
        actorHandle: summary.authorHandle,
        note: summary.body,
      })
      if (sent) outcome.emailsSent += 1
    }
  }
  return outcome
}

/**
 * A response alerts the author, and an assignment alerts the new owner. The alert is push first and
 * falls back to email when the push never landed, so a silent phone never hides a decision.
 */
export async function notifyOnSignalResponded(
  db: Database | null,
  params: SignalRespondNotifyParams,
): Promise<NotifyOutcome> {
  const ctx = notifyContext(db, params)
  if (!ctx) return emptyOutcome()
  const { signal, summary, event, actor } = params
  const outcome = emptyOutcome()

  if (event.kind === "assign") {
    const recipientId = signal.ownerId
    if (recipientId === null || recipientId === signal.authorId) return outcome
    const member = params.membersById[recipientId]
    const push = await pushMember(ctx, {
      signal,
      summary,
      member,
      recipientId,
      kind: "direct_created",
    })
    outcome.pushDelivered += push.delivered
    if (member?.emailMode === "immediate") {
      const sent = await emailMember(ctx, {
        signal,
        summary,
        member,
        recipientId,
        kind: "direct_created",
        actorHandle: actor.handle,
        note: summary.body,
      })
      if (sent) outcome.emailsSent += 1
    }
    return outcome
  }

  if (event.kind !== "object" && event.kind !== "pass") return outcome
  const authorId = signal.authorId
  if (authorId === actor.clerkUserId) return outcome
  const author = params.membersById[authorId]
  const push = await pushMember(ctx, {
    signal,
    summary,
    member: author,
    recipientId: authorId,
    kind: "author_alert",
  })
  outcome.pushDelivered += push.delivered
  const wantsEmail = author !== undefined && author.email !== null && author.emailMode !== "off"
  if (wantsEmail && (push.delivered === 0 || author.emailMode === "immediate")) {
    const sent = await emailMember(ctx, {
      signal,
      summary,
      member: author,
      recipientId: authorId,
      kind: "author_alert",
      actorHandle: actor.handle,
      note: event.note,
    })
    if (sent) outcome.emailsSent += 1
  }
  return outcome
}

// MARK: scheduled dispatch

/** Unread recent updates that have not already been emailed to this member. */
export function selectDigestUpdates(
  updates: readonly SignalSummary[],
  recipientId: string,
  emailedUpdateKeys: ReadonlySet<string>,
  now: Date,
): SignalSummary[] {
  return updates.filter(
    (summary) =>
      !summary.viewerState.isAuthor &&
      !summary.viewerState.seen &&
      now.getTime() - new Date(summary.createdAt).getTime() <= UPDATE_DIGEST_WINDOW_MS &&
      !emailedUpdateKeys.has(`${summary.id}|${recipientId}`),
  )
}

/**
 * Selects digest-eligible updates directly from visible loaded signals so the 50-item UI cap on
 * `projectInbox` can never hide an unread update behind 50 newer read or emailed ones.
 */
export function selectDigestUpdatesFromLoaded(
  viewer: PolicyViewer,
  visible: readonly { signal: PolicySignal; events: readonly PolicyEvent[] }[],
  membersByClerkId: Readonly<Record<string, PolicyMember>>,
  webOrigin: string,
  emailedUpdateKeys: ReadonlySet<string>,
  now: Date,
): SignalSummary[] {
  const eligible: SignalSummary[] = []
  const cutoff = now.getTime() - UPDATE_DIGEST_WINDOW_MS
  for (const { signal, events } of visible) {
    if (signal.ask !== "update" || signal.status !== "open") continue
    if (signal.authorId === viewer.clerkUserId) continue
    if (new Date(signal.createdAt).getTime() < cutoff) continue
    if (emailedUpdateKeys.has(`${signal.id}|${viewer.clerkUserId}`)) continue
    if (events.some((event) => event.actorId === viewer.clerkUserId && event.kind === "seen"))
      continue
    eligible.push(projectSignalSummary(viewer, signal, events, membersByClerkId, webOrigin, now))
  }
  return eligible.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Releases every claimed update-digest slot without letting one failure skip the rest. */
export async function releaseUpdateDigestBatch(
  tracker: Tracker,
  recipientId: string,
  summaries: readonly Pick<SignalSummary, "id">[],
): Promise<void> {
  await Promise.allSettled(
    summaries.map((summary) =>
      tracker.release({
        signalId: summary.id,
        recipientId,
        kind: "update_digest",
        channel: "email",
      }),
    ),
  )
}

/**
 * Claims update-digest slots for one recipient. If any claim throws partway through, every slot
 * already claimed in this pass is released before returning failure so no unsent update is stuck.
 */
export async function claimUpdateDigestBatch(
  tracker: Tracker,
  recipientId: string,
  candidates: readonly SignalSummary[],
): Promise<{ ok: true; claimed: SignalSummary[] } | { ok: false }> {
  const claimed: SignalSummary[] = []
  try {
    for (const summary of candidates) {
      const ok = await tracker.claim({
        signalId: summary.id,
        recipientId,
        kind: "update_digest",
        channel: "email",
      })
      if (ok) claimed.push(summary)
    }
    return { ok: true, claimed }
  } catch {
    await releaseUpdateDigestBatch(tracker, recipientId, claimed)
    return { ok: false }
  }
}

/**
 * One cron pass covers the four scheduled messages: the 09:00 digest, the 24 hour rescue, the 6 hour
 * deadline nudge and the author alert on an expired signal. Every channel is deduplicated.
 */
export async function dispatchScheduledNotifications(
  db: Database,
  params: CronDispatchParams,
): Promise<SignalCronDispatchResponse> {
  const now = params.now ?? new Date()
  const webOrigin = webOriginOf(params.webOrigin)
  const dryRun = params.dryRun
  const updateCutoff = new Date(now.getTime() - UPDATE_DIGEST_WINDOW_MS).toISOString()

  const [memberRows, signalRows] = await Promise.all([
    db.select().from(teamMemberships),
    db
      .select()
      .from(signals)
      .where(
        or(
          and(ne(signals.ask, "update"), inArray(signals.status, ["open", "accepted"])),
          and(
            eq(signals.ask, "update"),
            eq(signals.status, "open"),
            gte(signals.createdAt, updateCutoff),
          ),
        ),
      ),
  ])
  const signalIds = signalRows.map((row) => row.id)
  const [eventRows, logRows] = await Promise.all([
    signalIds.length === 0
      ? Promise.resolve([] as (typeof signalEvents.$inferSelect)[])
      : db.select().from(signalEvents).where(inArray(signalEvents.signalId, signalIds)),
    // Only the log of signals this pass can touch, never the whole table.
    signalIds.length === 0
      ? Promise.resolve([] as (typeof signalNotificationLog.$inferSelect)[])
      : db
          .select()
          .from(signalNotificationLog)
          .where(inArray(signalNotificationLog.signalId, signalIds)),
  ])

  const eventsBySignal = new Map<string, PolicyEvent[]>()
  for (const row of eventRows) {
    const event = policyEventFromRow(row)
    const list = eventsBySignal.get(event.signalId)
    if (list) list.push(event)
    else eventsBySignal.set(event.signalId, [event])
  }
  const loaded = signalRows.map((row) => ({
    signal: policySignalFromRow(row),
    events: eventsBySignal.get(row.id) ?? [],
  }))
  const memberRecord: Record<string, PolicyMember> = {}
  const membersById: Record<string, NotifyMember> = {}
  const rowsById = new Map<string, MembershipRow>()
  for (const row of memberRows) {
    memberRecord[row.clerkUserId] = {
      handle: row.handle,
      displayName: row.displayName,
      phoneE164: row.phoneE164,
      active: row.active,
      scopes: scopesForRow(row),
    }
    membersById[row.clerkUserId] = toNotifyMember(row)
    rowsById.set(row.clerkUserId, row)
  }
  const base = params.runtime ?? databaseRuntime(db)
  const runtime: NotifyRuntime = dryRun
    ? { ...base, tracker: memoryTracker(logRows.map((row) => logKey(row))) }
    : base
  const ctx = notifyContext(db, { now, runtime, webOrigin, dryRun })
  if (!ctx) throw new Error("A notification runtime is required")

  const signalById = new Map(loaded.map((entry) => [entry.signal.id, entry.signal]))
  const summaryFor = (recipientId: string, signalId: string): SignalSummary => {
    const row = rowsById.get(recipientId)
    const signal = signalById.get(signalId)
    if (!row || !signal) throw new Error("A summary needs a member and a signal")
    return projectSignalSummary(
      policyViewerFor(row),
      signal,
      eventsBySignal.get(signalId) ?? [],
      memberRecord,
      webOrigin,
      now,
    )
  }

  const counts = {
    ok: true as const,
    dryRun,
    digestsSent: 0,
    rescuesSent: 0,
    deadlineNudgesSent: 0,
    authorAlertsSent: 0,
    pushDelivered: 0,
    pushRemoved: 0,
    attachmentsSwept: 0,
  }

  const emailedUpdateKeys = new Set<string>()
  for (const row of logRows) {
    if (row.channel === "email" && (row.kind === "update_created" || row.kind === "update_digest"))
      emailedUpdateKeys.add(`${row.signalId}|${row.recipientId}`)
  }

  // 1. The 09:00 local digest.
  for (const row of memberRows) {
    if (!row.active) continue
    const member = toNotifyMember(row)
    const dateKey = isDigestDue(member, now)
    if (dateKey === null || member.email === null) continue
    const viewer = policyViewerFor(row)
    // Only signals this member may still see, so a lost scope never leaks into the digest.
    const visible = signalsVisibleTo(member, loaded)
    const projection = projectInbox(viewer, visible, memberRecord, webOrigin, now)
    const teToca = projection.teToca
    const overdueWaiting = projection.esperando.filter(
      (summary) =>
        summary.dueAt !== null &&
        summary.effectiveStatus !== "expired" &&
        new Date(summary.dueAt).getTime() < now.getTime(),
    )
    const candidateUpdates = selectDigestUpdatesFromLoaded(
      viewer,
      visible,
      memberRecord,
      webOrigin,
      emailedUpdateKeys,
      now,
    )
    if (teToca.length === 0 && overdueWaiting.length === 0 && candidateUpdates.length === 0)
      continue
    if (dryRun) {
      counts.digestsSent += 1
      continue
    }
    const [claimed] = await db
      .update(teamMemberships)
      .set({ lastDigestDate: dateKey, updatedAt: now.toISOString() })
      .where(
        and(
          eq(teamMemberships.clerkUserId, member.clerkUserId),
          sql`"last_digest_date" is distinct from ${dateKey}`,
        ),
      )
      .returning({ clerkUserId: teamMemberships.clerkUserId })
    // Another worker already sent today's digest for this member.
    if (!claimed) continue

    const restoreDigestDate = async () => {
      try {
        await db
          .update(teamMemberships)
          .set({ lastDigestDate: member.lastDigestDate })
          .where(
            and(
              eq(teamMemberships.clerkUserId, member.clerkUserId),
              sql`"last_digest_date" = ${dateKey}`,
            ),
          )
      } catch {
        // Best-effort cleanup so one database hiccup does not abort other recipients.
      }
    }

    const batch = await claimUpdateDigestBatch(
      ctx.runtime.tracker,
      member.clerkUserId,
      candidateUpdates,
    )
    if (!batch.ok) {
      await restoreDigestDate()
      continue
    }
    const claimedUpdates = batch.claimed
    if (teToca.length === 0 && overdueWaiting.length === 0 && claimedUpdates.length === 0) {
      await restoreDigestDate()
      continue
    }
    const rendered = renderDigestEmail({
      displayName: member.displayName,
      timezone: member.timezone,
      teToca,
      overdueWaiting,
      updates: claimedUpdates,
      webOrigin,
    })
    const outcome = await runtime
      .email({
        to: member.email,
        ...rendered,
        idempotencyKey: `signals-digest-${member.clerkUserId}-${dateKey}`,
      })
      .catch(() => ({ sent: false, reason: "failed" as const }))
    if (!outcome.sent) {
      // Mail never left, so the day and update slots stay open for a retry on the next pass.
      await releaseUpdateDigestBatch(ctx.runtime.tracker, member.clerkUserId, claimedUpdates)
      await restoreDigestDate()
      continue
    }
    counts.digestsSent += 1
  }

  for (const { signal, events } of loaded) {
    const audienceMembers = signal.audienceIds
      .map((id) => membersById[id])
      .filter((member): member is NotifyMember => member !== undefined)

    // 2. The 24 hour rescue of a direct `do` nobody answered.
    if (signal.toKind === "user" && signal.ask === "do" && signal.ownerId !== null) {
      const ownerId = signal.ownerId
      const waited = now.getTime() - new Date(signal.createdAt).getTime()
      const answered = events.some(
        (event) => event.actorId === ownerId && ownerResponseKinds.has(event.kind),
      )
      if (signal.status === "open" && waited >= DIRECT_RESCUE_MS && !answered) {
        const member = membersById[ownerId]
        const projected = summaryFor(ownerId, signal.id)
        const push = await pushMember(ctx, {
          signal,
          summary: projected,
          member,
          recipientId: ownerId,
          kind: "rescue_24h",
        })
        const emailed = await emailMember(ctx, {
          signal,
          summary: projected,
          member,
          recipientId: ownerId,
          kind: "rescue_24h",
          actorHandle: resolvePolicyMember(memberRecord, signal.authorId)?.handle,
        })
        if (push.delivered > 0 || emailed) counts.rescuesSent += 1
      }
    }

    // 3. The last nudge before a decision window closes.
    if (
      signal.status === "open" &&
      signal.dueAt !== null &&
      (signal.ask === "confirm" || signal.ask === "object")
    ) {
      const remaining = new Date(signal.dueAt).getTime() - now.getTime()
      if (remaining > 0 && remaining <= DEADLINE_WINDOW_MS) {
        for (const member of audienceMembers) {
          if (member.clerkUserId === signal.authorId) continue
          if (participantStatus(member.clerkUserId, events) !== "pending") continue
          const projected = summaryFor(member.clerkUserId, signal.id)
          const push = await pushMember(ctx, {
            signal,
            summary: projected,
            member,
            recipientId: member.clerkUserId,
            kind: "deadline_6h",
          })
          let emailed = false
          if (push.delivered === 0 && !push.logged)
            emailed = await emailMember(ctx, {
              signal,
              summary: projected,
              member,
              recipientId: member.clerkUserId,
              kind: "deadline_6h",
              actorHandle: resolvePolicyMember(memberRecord, signal.authorId)?.handle,
            })
          if (push.delivered > 0 || emailed) counts.deadlineNudgesSent += 1
        }
      }
    }

    // 4. The author of an expired signal needs to know it lapsed.
    if (computeEffectiveStatus(signal, events, now) === "expired") {
      const author = membersById[signal.authorId]
      if (author !== undefined && author.active) {
        const projected = summaryFor(signal.authorId, signal.id)
        const push = await pushMember(ctx, {
          signal,
          summary: projected,
          member: author,
          recipientId: signal.authorId,
          kind: "author_alert",
        })
        let emailed = false
        if (push.delivered === 0 && !push.logged)
          emailed = await emailMember(ctx, {
            signal,
            summary: projected,
            member: author,
            recipientId: signal.authorId,
            kind: "author_alert",
            note: signal.resolutionNote,
          })
        if (push.delivered > 0 || emailed) counts.authorAlertsSent += 1
      }
    }
  }

  counts.pushDelivered = ctx.pushDelivered
  counts.pushRemoved = ctx.pushRemoved
  return counts
}
