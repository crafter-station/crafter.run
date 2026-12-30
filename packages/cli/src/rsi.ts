export const DEFAULT_RSI_REPORT_URL = "https://rsi.crafter.run/api/public/cli-report"

export const RSI_APP = "crafter-cli"
export const RSI_FEEDBACK_SCHEMA = "crafter.feedback/v1"

export const FEEDBACK_TYPES = ["bug", "friction", "data_quality", "feature"] as const
export const FEEDBACK_IMPACTS = ["blocker", "wrong_data", "slow", "confusing", "minor"] as const
export const FEEDBACK_OUTCOMES = ["blocked", "worked_around", "friction"] as const

export type FeedbackType = (typeof FEEDBACK_TYPES)[number]
export type FeedbackImpact = (typeof FEEDBACK_IMPACTS)[number]
export type FeedbackTaskOutcome = (typeof FEEDBACK_OUTCOMES)[number]

const COMMAND_PATTERN = /^[a-z][a-z0-9]*(?:[.\s-][a-z][a-z0-9]*){0,2}$/
const ERROR_CODE_PATTERN = /^[A-Z0-9_]{2,64}$/
const ERROR_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{1,63}$/
const MODEL_PATTERN = /^[A-Za-z0-9_.:/+-]{1,96}$/
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/

const OSC_SEQUENCE = new RegExp(String.raw`\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)?`, "g")
const CSI_SEQUENCE = new RegExp(String.raw`\u001B\[[0-?]*[ -/]*[@-~]`, "g")
const ESC_SEQUENCE = new RegExp(String.raw`\u001B[@-Z\\-_]`, "g")
const C0_CONTROLS = new RegExp(String.raw`[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]`, "g")
const C1_CONTROLS = new RegExp(String.raw`[\u0080-\u009F]`, "g")

const JWT_RX = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g
const BEARER_RX = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi
const SECRET_TOKEN_RX =
  /\b(?:sk_live_|sk_test_|rk_live_|rk_test_|sk-|ghp_|gho_|ghu_|ghs_|ghr_|github_pat_|xox[bpar]-|re_|AIza)[A-Za-z0-9_-]{8,}\b/g
const EMAIL_RX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
const E164_RX = /(?<!\d)\+[1-9]\d{6,14}(?!\d)/g
const LOCAL_PHONE_RX = /(?<!\d)(?:\+?51[\s.-]?)?9\d{2}[\s.-]?\d{3}[\s.-]?\d{3}(?!\d)/g
const LOCAL_PATH_RX = /(?:[A-Za-z]:\\|\/(?:Users|home|root|var|tmp|private)\/)[^\s"'`]*/g

function isTruthy(value: string | undefined): boolean {
  if (!value) return false
  const low = value.trim().toLowerCase()
  return low === "1" || low === "true" || low === "yes"
}

function isFalsy(value: string | undefined): boolean {
  if (!value) return false
  const low = value.trim().toLowerCase()
  return low === "0" || low === "false" || low === "no"
}

export function resolveRsiEndpoint(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.CRAFTER_RSI_URL?.trim()
  return custom || DEFAULT_RSI_REPORT_URL
}

export function isRsiTelemetryEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (isFalsy(env.CRAFTER_TELEMETRY)) return false
  if (isTruthy(env.CRAFTER_NO_TELEMETRY)) return false
  if (isTruthy(env.DO_NOT_TRACK)) return false
  if (!env.CRAFTER_RSI_URL?.trim()) {
    if (isTruthy(env.CI)) return false
    const nodeEnv = env.NODE_ENV?.trim().toLowerCase()
    const bunEnv = env.BUN_ENV?.trim().toLowerCase()
    if (nodeEnv === "test" || bunEnv === "test") return false
  }
  return true
}

export function sanitizeForRsi(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "")
    .replace(OSC_SEQUENCE, "")
    .replace(CSI_SEQUENCE, "")
    .replace(ESC_SEQUENCE, "")
    .replace(C0_CONTROLS, "")
    .replace(C1_CONTROLS, "")
    .replace(JWT_RX, "[token]")
    .replace(SECRET_TOKEN_RX, "[token]")
    .replace(BEARER_RX, "[token]")
    .replace(EMAIL_RX, "[email]")
    .replace(E164_RX, "[phone]")
    .replace(LOCAL_PHONE_RX, "[phone]")
    .replace(LOCAL_PATH_RX, "[path]")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, " ")
    .trim()
}

export function isValidCommandSlug(raw: string): boolean {
  return COMMAND_PATTERN.test(raw.trim())
}

export function sanitizeCommandSlug(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s.-]+/g, "")
    .replace(/\s+/g, ".")
    .slice(0, 48)
  return COMMAND_PATTERN.test(clean) ? clean : "cli"
}

export function isValidErrorCode(raw: string): boolean {
  return ERROR_CODE_PATTERN.test(raw.trim())
}

export function sanitizeErrorCode(raw: string): string {
  const clean = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_")
    .slice(0, 64)
  return ERROR_CODE_PATTERN.test(clean) ? clean : "INTERNAL_ERROR"
}

export function sanitizeErrorName(raw: string): string {
  const clean = raw
    .trim()
    .replace(/[^A-Za-z0-9_]+/g, "")
    .slice(0, 64)
  return ERROR_NAME_PATTERN.test(clean) ? clean : "InternalError"
}

export function isValidModel(raw: string): boolean {
  return MODEL_PATTERN.test(raw.trim())
}

function normalizeOs(): "darwin" | "linux" | "win32" {
  if (process.platform === "darwin" || process.platform === "win32") return process.platform
  return "linux"
}

export interface CliErrorReportInput {
  command: string
  errorCode: string
  errorName: string
  cliVersion: string
  exitCode?: 1 | 2
  durationMs?: number
}

export interface RsiRequestOptions {
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
}

const ERROR_TIMEOUT_MS = 1500
const FEEDBACK_TIMEOUT_MS = 5000
const NOTE_MAX_LENGTH = 2000
const NOTE_MIN_LENGTH = 5

export async function reportCliError(
  input: CliErrorReportInput,
  opts: RsiRequestOptions = {},
): Promise<boolean> {
  const env = opts.env ?? process.env
  if (!isRsiTelemetryEnabled(env)) return false
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== "function") return false
  const cliVersion = input.cliVersion.trim()
  if (!SEMVER_PATTERN.test(cliVersion)) return false

  const payload = {
    kind: "error" as const,
    app: RSI_APP,
    command: sanitizeCommandSlug(input.command),
    errorCode: sanitizeErrorCode(input.errorCode),
    errorName: sanitizeErrorName(input.errorName),
    cliVersion,
    nodeVersion: process.version,
    os: normalizeOs(),
    exitCode: input.exitCode ?? 1,
    durationMs: Math.max(0, Math.min(3_600_000, Math.round(input.durationMs ?? 0))),
  }

  try {
    const response = await fetchImpl(resolveRsiEndpoint(env), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": `crafter-cli/${cliVersion}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(ERROR_TIMEOUT_MS),
    })
    return response.ok
  } catch {
    return false
  }
}

export interface CliFeedbackInput {
  type: FeedbackType
  impact: FeedbackImpact
  taskOutcome?: FeedbackTaskOutcome
  tool?: string
  note: string
  errorCode?: string
  model?: string
  cliVersion: string
}

export interface CliFeedbackPayload {
  kind: "feedback"
  schema: typeof RSI_FEEDBACK_SCHEMA
  app: string
  type: FeedbackType
  impact: FeedbackImpact
  taskOutcome?: FeedbackTaskOutcome
  tool?: string
  note: string
  errorCode?: string
  version: string
  model?: string
}

export function buildFeedbackPayload(input: CliFeedbackInput): CliFeedbackPayload {
  return {
    kind: "feedback",
    schema: RSI_FEEDBACK_SCHEMA,
    app: RSI_APP,
    type: input.type,
    impact: input.impact,
    ...(input.taskOutcome ? { taskOutcome: input.taskOutcome } : {}),
    ...(input.tool ? { tool: sanitizeCommandSlug(input.tool) } : {}),
    note: sanitizeForRsi(input.note).slice(0, NOTE_MAX_LENGTH),
    ...(input.errorCode ? { errorCode: sanitizeErrorCode(input.errorCode) } : {}),
    version: input.cliVersion.trim(),
    ...(input.model ? { model: input.model.trim() } : {}),
  }
}

export type CliFeedbackResult =
  | { ok: true; id?: string; status: number; count?: number }
  | { ok: false; status?: number; error: string }

export async function sendCliFeedback(
  input: CliFeedbackInput,
  opts: RsiRequestOptions = {},
): Promise<CliFeedbackResult> {
  const env = opts.env ?? process.env
  if (!isRsiTelemetryEnabled(env)) {
    return { ok: false, error: "Telemetry/feedback disabled by environment." }
  }
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== "function") return { ok: false, error: "No fetch available." }
  if (!SEMVER_PATTERN.test(input.cliVersion.trim())) {
    return { ok: false, error: "Unknown CLI version." }
  }

  const payload = buildFeedbackPayload(input)
  if (payload.note.length < NOTE_MIN_LENGTH) {
    return { ok: false, error: "Feedback note is too short." }
  }

  let response: Response
  try {
    response = await fetchImpl(resolveRsiEndpoint(env), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": `crafter-cli/${payload.version}`,
      },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(FEEDBACK_TIMEOUT_MS),
    })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError"
    return {
      ok: false,
      error: timedOut ? "Crafter RSI did not answer in time." : "Could not reach Crafter RSI.",
    }
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: `Crafter RSI rejected the feedback (HTTP ${response.status}).`,
    }
  }

  let id: string | undefined
  let count: number | undefined
  try {
    const body = (await response.json()) as { id?: unknown; count?: unknown }
    if (typeof body.id === "string" && body.id.trim().length > 0) id = body.id.trim()
    if (typeof body.count === "number") count = body.count
  } catch {
    id = undefined
  }
  if (!id) {
    return {
      ok: false,
      status: response.status,
      error: "Crafter RSI returned an invalid receipt.",
    }
  }
  return { ok: true, id, status: response.status, count }
}
