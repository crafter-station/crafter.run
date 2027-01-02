import type {
  MailCampaign,
  MailLocale,
  MailStatusResponse,
  UpdateMailCampaignRequest,
} from "@crafter/contracts"

export const MAIL_ERROR_CODES = [
  "no_launches",
  "no_email",
  "version_conflict",
  "not_draft",
  "not_tested",
  "sending_disabled",
  "no_subscribers",
  "send_in_progress",
  "cooldown",
  "invalid_state",
  "rate_limited",
  "mail_unavailable",
  "validation_error",
] as const

export type MailErrorCode = (typeof MAIL_ERROR_CODES)[number]

export function mailErrorCode(code: string | null | undefined): MailErrorCode | null {
  return (MAIL_ERROR_CODES as readonly string[]).includes(code ?? "")
    ? (code as MailErrorCode)
    : null
}

export type MailFields = { subject: string; preheader: string; body: string; locale: MailLocale }

export function mailFields(campaign: MailCampaign | null, locale: MailLocale): MailFields {
  if (!campaign) return { subject: "", preheader: "", body: "", locale }
  const { subject, preheader, body } = campaign
  return { subject, preheader, body, locale: campaign.locale }
}

export function mailPatch(
  campaign: MailCampaign,
  fields: MailFields,
): UpdateMailCampaignRequest | null {
  const patch: UpdateMailCampaignRequest = { version: campaign.version }
  if (fields.subject.trim() !== campaign.subject) patch.subject = fields.subject.trim()
  if (fields.preheader.trim() !== campaign.preheader) patch.preheader = fields.preheader.trim()
  if (fields.body.trim() !== campaign.body.trim()) patch.body = fields.body.trim()
  if (fields.locale !== campaign.locale) patch.locale = fields.locale
  return Object.keys(patch).length > 1 ? patch : null
}

export function isMailTested(campaign: MailCampaign): boolean {
  return campaign.testedVersion === campaign.version
}

export function canSendMail(campaign: MailCampaign, status: MailStatusResponse): boolean {
  return (
    campaign.status === "draft" &&
    isMailTested(campaign) &&
    status.sending.enabled &&
    status.subscribers.active > 0
  )
}

export function canCancelMail(campaign: MailCampaign): boolean {
  return (
    campaign.status === "draft" || campaign.status === "sending" || campaign.status === "paused"
  )
}

export function upsertMailCampaign(
  status: MailStatusResponse,
  campaign: MailCampaign,
): MailStatusResponse {
  const known = status.campaigns.some((item) => item.id === campaign.id)
  return {
    ...status,
    campaigns: known
      ? status.campaigns.map((item) => (item.id === campaign.id ? campaign : item))
      : [campaign, ...status.campaigns].slice(0, 10),
  }
}

const PREVIEW_HEAD =
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; form-action 'none'">` +
  "<style>a{pointer-events:none}</style>"

export function mailPreviewDocument(html: string): string {
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)?.[0] ?? "<!doctype html>"
  const rest = /^\s*<!doctype[^>]*>/i.test(html) ? html.slice(doctype.length) : html
  return `${doctype}${PREVIEW_HEAD}${rest}`
}
