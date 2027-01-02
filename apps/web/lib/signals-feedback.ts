import { z } from "zod"

/** Where in the app the report came from. Kept small so the tool name stays valid upstream. */
export const feedbackSections = [
  "signals",
  "meetings",
  "inventory",
  "treasury",
  "onboarding",
  "settings",
] as const

export type FeedbackSection = (typeof feedbackSections)[number]

export const feedbackInputSchema = z.object({
  type: z.enum(["bug", "friction", "data_quality", "feature"]).default("friction"),
  impact: z.enum(["blocker", "wrong_data", "slow", "confusing", "minor"]).default("minor"),
  note: z.string().trim().min(5).max(2000),
  section: z.enum(feedbackSections).optional(),
})

export type FeedbackInput = z.infer<typeof feedbackInputSchema>

export const FEEDBACK_SCHEMA = "crafter.feedback/v1"

/** The public CLI report endpoint accepts a fixed set of apps; this one is the Crafter CLI. */
export const FEEDBACK_APP = "crafter-cli"

const DEFAULT_ENDPOINT = "https://rsi.crafter.run/api/public/cli-report"

export function feedbackEndpoint() {
  return process.env.CRAFTER_RSI_URL?.trim() || DEFAULT_ENDPOINT
}

export function feedbackTool(section?: FeedbackSection) {
  return `web.${section ?? "signals"}`
}

const redactions: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [token]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[token]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, "[key]"],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, "[key]"],
  [/\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{12,}\b/g, "[key]"],
  [/\b(?:sk-|whsec_|vck_|xox[abp]-)[A-Za-z0-9_-]{12,}\b/g, "[key]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[key]"],
  [/(?:postgres(?:ql)?|mysql|redis):\/\/[^:\s/@]+:[^@\s/]+@/gi, "[database]://"],
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[email]"],
  [/\b[A-Za-z]:\\[^\s"'`]+/g, "[path]"],
  [/(?:file:\/\/)?\/(?:Users|home|private|var|opt|tmp|workspace|app)\/[^\s"'`)]*/g, "[path]"],
  [/~\/[^\s"'`)]+/g, "[path]"],
]

const phonePattern = /\+?\d[\d\s().-]{7,}\d/g

/** Long digit runs are phone numbers; shorter ones are ids, versions or dates and stay. */
function redactPhone(match: string) {
  const digits = match.replace(/\D/g, "")
  return digits.length >= 9 ? "[phone]" : match
}

/**
 * The note travels to another service, so emails, phones, tokens and local paths
 * are replaced before it leaves this app.
 */
export function redactFeedbackText(input: string) {
  let output = input
  for (const [pattern, replacement] of redactions) output = output.replace(pattern, replacement)
  return output.replace(phonePattern, redactPhone)
}

export function feedbackPayload(input: FeedbackInput, note: string) {
  return {
    kind: "feedback" as const,
    schema: FEEDBACK_SCHEMA,
    app: FEEDBACK_APP,
    type: input.type,
    impact: input.impact,
    tool: feedbackTool(input.section),
    note,
  }
}
