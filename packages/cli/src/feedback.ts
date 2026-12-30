import { CLI_VERSION } from "./version"
import {
  FEEDBACK_IMPACTS,
  FEEDBACK_OUTCOMES,
  FEEDBACK_TYPES,
  buildFeedbackPayload,
  isRsiTelemetryEnabled,
  isValidCommandSlug,
  isValidErrorCode,
  isValidModel,
  resolveRsiEndpoint,
  sanitizeForRsi,
  sendCliFeedback,
  type CliFeedbackInput,
  type CliFeedbackPayload,
  type FeedbackImpact,
  type FeedbackTaskOutcome,
  type FeedbackType,
} from "./rsi"

export const feedbackHelp = `crafter feedback - Send friction or bug feedback to Crafter RSI

Usage:
  crafter feedback "<note>" [options]
  crafter signals feedback "<note>" [options]

Options:
  --type <bug|friction|data_quality|feature>          What kind of feedback it is (default: friction)
  --impact <blocker|wrong_data|slow|confusing|minor>  How much it hurt (default: minor)
  --outcome <blocked|worked_around|friction>          What happened to the task (optional)
  --command <name>                                    Command that failed, e.g. signals.send (optional)
  --tool <name>                                       Tool that failed, aliases --command (optional)
  --error-code <CODE>                                 Uppercase code such as INVALID_PARAMS (optional)
  --model <id>                                        Model that hit the friction (optional)
  --dry-run                                           Print the sanitized payload and send nothing
  --yes, -y                                           Confirm sending in a non-interactive shell
  --json                                              Machine-readable output

The note is redacted before it leaves the machine: emails, phones, local paths, tokens,
JWTs and auth headers become [email], [phone], [path] and [token]. Notes are 5 to 2000
characters. Never paste secrets or private signal bodies into the note.

Opt out with DO_NOT_TRACK=1 or CRAFTER_TELEMETRY=0.`

const NOTE_MIN_LENGTH = 5
const NOTE_MAX_LENGTH = 2000

const VALUE_FLAGS = [
  "--type",
  "--impact",
  "--outcome",
  "--command",
  "--tool",
  "--error-code",
  "--model",
] as const

const BOOL_FLAGS = ["--dry-run", "--yes", "-y", "--json", "--help", "-h"] as const

export interface FeedbackIO {
  out: (text: string) => void
  err: (text: string) => void
}

export interface FeedbackOptions {
  env?: NodeJS.ProcessEnv
  fetchImpl?: typeof fetch
  cliVersion?: string
  isTTY?: boolean
  defaultTool?: string
  confirm?: (question: string) => Promise<boolean>
}

class FeedbackUsageError extends Error {}

interface ParsedFeedbackArgs {
  positionals: string[]
  values: Map<string, string>
  bools: Set<string>
}

function parseFeedbackArgs(args: readonly string[]): ParsedFeedbackArgs {
  const positionals: string[] = []
  const values = new Map<string, string>()
  const bools = new Set<string>()
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!
    if ((BOOL_FLAGS as readonly string[]).includes(arg)) {
      bools.add(arg)
      continue
    }
    if ((VALUE_FLAGS as readonly string[]).includes(arg)) {
      const value = args[index + 1]
      if (value === undefined || value.startsWith("--")) {
        throw new FeedbackUsageError(`${arg} needs a value`)
      }
      values.set(arg, value)
      index++
      continue
    }
    if (arg.startsWith("-")) throw new FeedbackUsageError(`Unknown option: ${arg}`)
    positionals.push(arg)
  }
  return { positionals, values, bools }
}

function pickEnum<T extends string>(
  raw: string | undefined,
  allowed: readonly T[],
  flag: string,
  fallback?: T,
): T | undefined {
  if (raw === undefined) return fallback
  const value = raw.trim().toLowerCase()
  if (!(allowed as readonly string[]).includes(value)) {
    throw new FeedbackUsageError(`${flag} must be one of: ${allowed.join(", ")}`)
  }
  return value as T
}

function previewLines(endpoint: string, payload: CliFeedbackPayload): string[] {
  const rows: Array<[string, string]> = [
    ["endpoint", endpoint],
    ["type", payload.type],
    ["impact", payload.impact],
    ["tool", payload.tool ?? "-"],
    ["outcome", payload.taskOutcome ?? "-"],
    ["error", payload.errorCode ?? "-"],
    ["model", payload.model ?? "-"],
    ["note", payload.note],
  ]
  return rows.map(([label, value]) => `  ${label.padEnd(9)} ${value}`)
}

function jsonText(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

async function readConfirm(question: string): Promise<boolean> {
  const { createInterface } = await import("node:readline")
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await new Promise<string>((resolve) => {
      rl.question(question, resolve)
    })
    return /^y(es)?$/i.test(answer.trim())
  } finally {
    rl.close()
  }
}

export async function runFeedback(
  args: readonly string[],
  io: FeedbackIO,
  opts: FeedbackOptions = {},
): Promise<number> {
  const json = args.includes("--json")
  const invalid = (message: string): number => {
    io.err(
      json
        ? jsonText({ ok: false, error: { code: "INVALID_PARAMS", message } })
        : `Invalid feedback: ${message}`,
    )
    return 2
  }

  let parsed: ParsedFeedbackArgs
  try {
    parsed = parseFeedbackArgs(args)
  } catch (error) {
    if (error instanceof FeedbackUsageError) return invalid(error.message)
    throw error
  }

  if (parsed.bools.has("--help") || parsed.bools.has("-h")) {
    io.out(feedbackHelp)
    return 0
  }

  const note = sanitizeForRsi(parsed.positionals.join(" "))
  if (note.length < NOTE_MIN_LENGTH) {
    return invalid(`the note must be ${NOTE_MIN_LENGTH} to ${NOTE_MAX_LENGTH} characters`)
  }
  if (note.length > NOTE_MAX_LENGTH) {
    return invalid(
      `the note must be ${NOTE_MIN_LENGTH} to ${NOTE_MAX_LENGTH} characters after redaction, got ${note.length}`,
    )
  }

  let type: FeedbackType
  let impact: FeedbackImpact
  let taskOutcome: FeedbackTaskOutcome | undefined
  let tool: string | undefined
  let errorCode: string | undefined
  let model: string | undefined
  try {
    type = pickEnum(parsed.values.get("--type"), FEEDBACK_TYPES, "--type", "friction")!
    impact = pickEnum(parsed.values.get("--impact"), FEEDBACK_IMPACTS, "--impact", "minor")!
    taskOutcome = pickEnum(parsed.values.get("--outcome"), FEEDBACK_OUTCOMES, "--outcome")
    tool = parsed.values.get("--tool") ?? parsed.values.get("--command") ?? opts.defaultTool
    if (tool !== undefined && !isValidCommandSlug(tool)) {
      throw new FeedbackUsageError(
        "--command must be a command slug such as signals or signals.send",
      )
    }
    errorCode = parsed.values.get("--error-code")
    if (errorCode !== undefined && !isValidErrorCode(errorCode)) {
      throw new FeedbackUsageError("--error-code must be uppercase letters, digits and underscores")
    }
    model = parsed.values.get("--model")
    if (model !== undefined && !isValidModel(model)) {
      throw new FeedbackUsageError("--model must be a model identifier such as gpt-5.6-luna")
    }
  } catch (error) {
    if (error instanceof FeedbackUsageError) return invalid(error.message)
    throw error
  }

  const env = opts.env ?? process.env
  const endpoint = resolveRsiEndpoint(env)
  const input: CliFeedbackInput = {
    type,
    impact,
    ...(taskOutcome ? { taskOutcome } : {}),
    ...(tool !== undefined ? { tool } : {}),
    note,
    ...(errorCode !== undefined ? { errorCode } : {}),
    ...(model !== undefined ? { model } : {}),
    cliVersion: opts.cliVersion ?? CLI_VERSION,
  }
  const payload = buildFeedbackPayload(input)

  if (parsed.bools.has("--dry-run")) {
    if (json) {
      io.out(jsonText({ ok: true, dryRun: true, endpoint, payload }))
    } else {
      io.out(["Feedback preview (nothing was sent)", ...previewLines(endpoint, payload)].join("\n"))
    }
    return 0
  }

  if (!isRsiTelemetryEnabled(env)) {
    const reason = "Telemetry/feedback disabled by environment."
    if (json) {
      io.out(jsonText({ ok: false, status: "disabled", reason }))
    } else {
      io.out(`Feedback disabled: ${reason}`)
    }
    return 0
  }

  const isTTY = opts.isTTY ?? Boolean(process.stdin.isTTY && process.stdout.isTTY)
  const confirmed = parsed.bools.has("--yes") || parsed.bools.has("-y")

  if (!confirmed && !isTTY) {
    const message = "Review the sanitized preview and re-run with --yes to send to Crafter RSI."
    if (json) {
      io.out(
        jsonText({
          ok: false,
          error: { code: "CONFIRMATION_REQUIRED", message },
          preview: payload,
        }),
      )
    } else {
      io.out(["Feedback preview (nothing was sent)", ...previewLines(endpoint, payload)].join("\n"))
      io.err(message)
    }
    return 2
  }

  if (!confirmed) {
    if (!json) io.out(["Feedback preview", ...previewLines(endpoint, payload)].join("\n"))
    const confirm = opts.confirm ?? readConfirm
    const accepted = await confirm("Send this feedback to Crafter RSI? [y/N] ")
    if (!accepted) {
      if (json) {
        io.out(jsonText({ ok: false, status: "cancelled", reason: "Feedback not sent." }))
      } else {
        io.out("Feedback not sent.")
      }
      return 0
    }
  }

  const result = await sendCliFeedback(input, { env, fetchImpl: opts.fetchImpl })
  if (!result.ok) {
    if (json) {
      io.out(
        jsonText({
          ok: false,
          ...(result.status !== undefined ? { status: result.status } : {}),
          error: result.error,
        }),
      )
    } else {
      io.err(`Feedback was not sent: ${result.error}`)
    }
    return 1
  }

  if (json) {
    io.out(
      jsonText({
        ok: true,
        id: result.id,
        status: result.status,
        ...(result.count !== undefined ? { count: result.count } : {}),
        endpoint,
      }),
    )
    return 0
  }

  const receipt = result.id ?? "no receipt id"
  const counts = result.count !== undefined ? `, count ${result.count}` : ""
  io.out(`Feedback sent to Crafter RSI: ${receipt} (status ${result.status}${counts})`)
  return 0
}
