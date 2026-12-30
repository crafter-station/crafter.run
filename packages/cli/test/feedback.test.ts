import { describe, expect, test } from "bun:test"
import { runFeedback } from "../src/feedback"
import {
  DEFAULT_RSI_REPORT_URL,
  buildFeedbackPayload,
  isRsiTelemetryEnabled,
  reportCliError,
  resolveRsiEndpoint,
  sanitizeCommandSlug,
  sanitizeForRsi,
  sendCliFeedback,
} from "../src/rsi"
import { runSignals, signalsHelp, type SignalsDeps } from "../src/signals"

const CLI_VERSION = "0.10.0"
const NOTE = "crafter signals send failed with a confusing error"

function capture() {
  const out: string[] = []
  const err: string[] = []
  const io = {
    out: (text: string) => out.push(text),
    err: (text: string) => err.push(text),
  }
  return {
    io,
    out,
    err,
    text: () => [...out, ...err].join("\n"),
    json: () => JSON.parse(out.join("\n")),
  }
}

function recorder(reply: { status: number; body?: unknown } = { status: 202, body: {} }) {
  const calls: Array<{
    url: string
    body: Record<string, unknown>
    headers: Record<string, string>
  }> = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      headers: (init?.headers ?? {}) as Record<string, string>,
    })
    return new Response(JSON.stringify(reply.body ?? {}), {
      status: reply.status,
      headers: { "content-type": "application/json" },
    })
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}

const failingFetch = (async () => {
  throw new Error("network down")
}) as unknown as typeof fetch

const feedbackDeps = (fetchImpl: typeof fetch, env: Record<string, string | undefined> = {}) => ({
  env,
  fetchImpl,
  cliVersion: CLI_VERSION,
  isTTY: false,
})

const emptySignalsDeps = { isTTY: false } as unknown as SignalsDeps

describe("crafter feedback", () => {
  test("--dry-run redacts emails, phones, tokens and paths and exits 0", async () => {
    const capture1 = capture()
    const rec = recorder()
    const note =
      "crash at /Users/railly/Programming/app for railly@crafter.run on +51 999 888 777 with key sk_live_abcd12345678 and token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk plus Bearer abcdefghijklmnop"
    const code = await runFeedback(
      [note, "--dry-run", "--json"],
      capture1.io,
      feedbackDeps(rec.fetchImpl),
    )
    expect(code).toBe(0)
    expect(rec.calls).toHaveLength(0)
    const preview = capture1.json()
    expect(preview).toMatchObject({ ok: true, dryRun: true, endpoint: DEFAULT_RSI_REPORT_URL })
    expect(preview.payload.app).toBe("crafter-cli")
    expect(preview.payload.schema).toBe("crafter.feedback/v1")
    const sanitized = String(preview.payload.note)
    expect(sanitized).toContain("[email]")
    expect(sanitized).toContain("[phone]")
    expect(sanitized).toContain("[token]")
    expect(sanitized).toContain("[path]")
    expect(sanitized).not.toContain("railly@crafter.run")
    expect(sanitized).not.toContain("999 888 777")
    expect(sanitized).not.toContain("sk_live_")
    expect(sanitized).not.toContain("/Users/")
    expect(sanitized).not.toContain("eyJ")
  })

  test("non-TTY without --yes requires confirmation and never calls fetch", async () => {
    const capture1 = capture()
    const rec = recorder()
    const code = await runFeedback([NOTE, "--json"], capture1.io, feedbackDeps(rec.fetchImpl))
    expect(code).toBe(2)
    expect(rec.calls).toHaveLength(0)
    expect(capture1.json()).toMatchObject({
      ok: false,
      error: { code: "CONFIRMATION_REQUIRED" },
      preview: { app: "crafter-cli", note: NOTE },
    })
  })

  test("opt-out environments return disabled and never send, even with --yes", async () => {
    for (const env of [
      { DO_NOT_TRACK: "1" },
      { DO_NOT_TRACK: "true" },
      { CRAFTER_TELEMETRY: "0" },
      { CRAFTER_TELEMETRY: "false" },
      { CRAFTER_NO_TELEMETRY: "1" },
      { CRAFTER_NO_TELEMETRY: "yes" },
    ]) {
      const capture1 = capture()
      const rec = recorder()
      const code = await runFeedback(
        [NOTE, "--yes", "--json"],
        capture1.io,
        feedbackDeps(rec.fetchImpl, env),
      )
      expect(code).toBe(0)
      expect(rec.calls).toHaveLength(0)
      expect(capture1.json()).toMatchObject({ ok: false, status: "disabled" })
    }
  })

  test("rejects notes that are too short or too long", async () => {
    const capture1 = capture()
    const rec = recorder()
    expect(await runFeedback(["hi", "--json"], capture1.io, feedbackDeps(rec.fetchImpl))).toBe(2)
    expect(capture1.text()).toContain("INVALID_PARAMS")
    const capture2 = capture()
    const long = "x".repeat(2001)
    expect(await runFeedback([long, "--json"], capture2.io, feedbackDeps(rec.fetchImpl))).toBe(2)
    expect(capture2.text()).toContain("INVALID_PARAMS")
    expect(rec.calls).toHaveLength(0)
  })

  test("rejects invalid flags with INVALID_PARAMS and exit 2", async () => {
    const cases: string[][] = [
      [NOTE, "--type", "rant"],
      [NOTE, "--impact", "huge"],
      [NOTE, "--outcome", "shipped"],
      [NOTE, "--command", "Signals Send"],
      [NOTE, "--error-code", "lower_case"],
      [NOTE, "--model", "bad model!"],
      [NOTE, "--nope"],
    ]
    for (const args of cases) {
      const capture1 = capture()
      const rec = recorder()
      const code = await runFeedback(
        [...args, "--yes", "--json"],
        capture1.io,
        feedbackDeps(rec.fetchImpl),
      )
      expect(code).toBe(2)
      expect(capture1.text()).toContain("INVALID_PARAMS")
      expect(rec.calls).toHaveLength(0)
    }
  })

  test("--yes --json posts the crafter.feedback/v1 payload and prints the receipt", async () => {
    const capture1 = capture()
    const rec = recorder({ status: 202, body: { id: "fb_test_123", count: 2 } })
    const code = await runFeedback(
      [
        NOTE,
        "--type",
        "bug",
        "--impact",
        "blocker",
        "--command",
        "signals.send",
        "--error-code",
        "INVALID_PARAMS",
        "--model",
        "gpt-5.6-luna",
        "--yes",
        "--json",
      ],
      capture1.io,
      feedbackDeps(rec.fetchImpl),
    )
    expect(code).toBe(0)
    expect(rec.calls).toHaveLength(1)
    expect(rec.calls[0]!.url).toBe(DEFAULT_RSI_REPORT_URL)
    expect(rec.calls[0]!.body).toEqual({
      kind: "feedback",
      schema: "crafter.feedback/v1",
      app: "crafter-cli",
      type: "bug",
      impact: "blocker",
      tool: "signals.send",
      note: NOTE,
      errorCode: "INVALID_PARAMS",
      version: CLI_VERSION,
      model: "gpt-5.6-luna",
    })
    expect(capture1.json()).toMatchObject({ ok: true, id: "fb_test_123", status: 202, count: 2 })
  })

  test("normalizes a spaced --command into a dotted tool slug", async () => {
    const capture1 = capture()
    const rec = recorder()
    const code = await runFeedback(
      [NOTE, "--command", "signals show", "--dry-run", "--json"],
      capture1.io,
      feedbackDeps(rec.fetchImpl),
    )
    expect(code).toBe(0)
    expect(rec.calls).toHaveLength(0)
    expect(capture1.json().payload.tool).toBe("signals.show")
  })

  test("plain output prints the receipt id", async () => {
    const capture1 = capture()
    const rec = recorder({ status: 202, body: { id: "fb_plain_1" } })
    const code = await runFeedback([NOTE, "--yes"], capture1.io, feedbackDeps(rec.fetchImpl))
    expect(code).toBe(0)
    expect(capture1.text()).toContain("fb_plain_1")
  })

  test("reports a rejection without throwing", async () => {
    const capture1 = capture()
    const rec = recorder({ status: 500 })
    const code = await runFeedback(
      [NOTE, "--yes", "--json"],
      capture1.io,
      feedbackDeps(rec.fetchImpl),
    )
    expect(code).toBe(1)
    expect(capture1.json()).toMatchObject({ ok: false, status: 500 })
  })

  test("swallows network failures", async () => {
    const capture1 = capture()
    const code = await runFeedback(
      [NOTE, "--yes", "--json"],
      capture1.io,
      feedbackDeps(failingFetch),
    )
    expect(code).toBe(1)
    expect(capture1.json()).toMatchObject({ ok: false, error: "Could not reach Crafter RSI." })
  })

  test("an interactive terminal sends after the confirm prompt", async () => {
    const capture1 = capture()
    const rec = recorder({ status: 202, body: { id: "fb_tty_1" } })
    let asked = ""
    const code = await runFeedback([NOTE, "--json"], capture1.io, {
      ...feedbackDeps(rec.fetchImpl),
      isTTY: true,
      confirm: async (question) => {
        asked = question
        return true
      },
    })
    expect(code).toBe(0)
    expect(asked).toContain("[y/N]")
    expect(rec.calls).toHaveLength(1)
    expect(capture1.json()).toMatchObject({ ok: true, id: "fb_tty_1" })
  })

  test("a declined prompt sends nothing", async () => {
    const capture1 = capture()
    const rec = recorder()
    const code = await runFeedback([NOTE, "--json"], capture1.io, {
      ...feedbackDeps(rec.fetchImpl),
      isTTY: true,
      confirm: async () => false,
    })
    expect(code).toBe(0)
    expect(rec.calls).toHaveLength(0)
    expect(capture1.json()).toMatchObject({ ok: false, status: "cancelled" })
  })
})

describe("crafter signals feedback", () => {
  test("delegates to feedback with tool signals", async () => {
    const capture1 = capture()
    const code = await runSignals(
      ["feedback", "the signals inbox shows stale counts", "--dry-run", "--json"],
      emptySignalsDeps,
      capture1.io,
    )
    expect(code).toBe(0)
    const preview = capture1.json()
    expect(preview.payload.tool).toBe("signals")
    expect(preview.payload.note).toBe("the signals inbox shows stale counts")
  })

  test("--command wins over the signals default", async () => {
    const capture1 = capture()
    const code = await runSignals(
      ["feedback", "signals take fails", "--command", "signals.take", "--dry-run", "--json"],
      emptySignalsDeps,
      capture1.io,
    )
    expect(code).toBe(0)
    expect(capture1.json().payload.tool).toBe("signals.take")
  })

  test("signals help lists the feedback command", () => {
    expect(signalsHelp).toContain('crafter signals feedback "<note>"')
  })
})

describe("rsi telemetry", () => {
  test("resolveRsiEndpoint honors CRAFTER_RSI_URL", () => {
    expect(resolveRsiEndpoint({})).toBe(DEFAULT_RSI_REPORT_URL)
    expect(resolveRsiEndpoint({ CRAFTER_RSI_URL: "https://example.test/report" })).toBe(
      "https://example.test/report",
    )
  })

  test("isRsiTelemetryEnabled follows opt-outs and test environments", () => {
    expect(isRsiTelemetryEnabled({})).toBe(true)
    expect(isRsiTelemetryEnabled({ CRAFTER_TELEMETRY: "no" })).toBe(false)
    expect(isRsiTelemetryEnabled({ CRAFTER_NO_TELEMETRY: "true" })).toBe(false)
    expect(isRsiTelemetryEnabled({ DO_NOT_TRACK: "yes" })).toBe(false)
    expect(isRsiTelemetryEnabled({ NODE_ENV: "test" })).toBe(false)
    expect(isRsiTelemetryEnabled({ BUN_ENV: "test" })).toBe(false)
    expect(isRsiTelemetryEnabled({ CI: "1" })).toBe(false)
    expect(isRsiTelemetryEnabled({ CI: "1", CRAFTER_RSI_URL: "https://example.test/report" })).toBe(
      true,
    )
  })

  test("reportCliError posts the exact error schema", async () => {
    const rec = recorder({ status: 202, body: {} })
    const ok = await reportCliError(
      {
        command: "signals.send",
        errorCode: "ETIMEDOUT",
        errorName: "TypeError",
        cliVersion: CLI_VERSION,
        exitCode: 1,
        durationMs: 1234,
      },
      { env: {}, fetchImpl: rec.fetchImpl },
    )
    expect(ok).toBe(true)
    expect(rec.calls).toHaveLength(1)
    expect(rec.calls[0]!.url).toBe(DEFAULT_RSI_REPORT_URL)
    const body = rec.calls[0]!.body
    expect(body).toEqual({
      kind: "error",
      app: "crafter-cli",
      command: "signals.send",
      errorCode: "ETIMEDOUT",
      errorName: "TypeError",
      cliVersion: CLI_VERSION,
      nodeVersion: process.version,
      os:
        process.platform === "win32" ? "win32" : process.platform === "darwin" ? "darwin" : "linux",
      exitCode: 1,
      durationMs: 1234,
    })
  })

  test("reportCliError skips test and opt-out environments", async () => {
    const rec = recorder()
    for (const env of [
      { NODE_ENV: "test" },
      { BUN_ENV: "test" },
      { CI: "1" },
      { DO_NOT_TRACK: "1" },
      { CRAFTER_TELEMETRY: "0" },
      { CRAFTER_NO_TELEMETRY: "1" },
    ]) {
      const ok = await reportCliError(
        { command: "signals", errorCode: "INTERNAL", errorName: "Error", cliVersion: CLI_VERSION },
        { env, fetchImpl: rec.fetchImpl },
      )
      expect(ok).toBe(false)
    }
    expect(rec.calls).toHaveLength(0)
  })

  test("reportCliError swallows network failures", async () => {
    const ok = await reportCliError(
      { command: "signals", errorCode: "INTERNAL", errorName: "Error", cliVersion: CLI_VERSION },
      { env: {}, fetchImpl: failingFetch },
    )
    expect(ok).toBe(false)
  })

  test("sendCliFeedback refuses without telemetry even when called directly", async () => {
    const rec = recorder()
    const result = await sendCliFeedback(
      { type: "bug", impact: "minor", note: NOTE, cliVersion: CLI_VERSION },
      { env: { DO_NOT_TRACK: "1" }, fetchImpl: rec.fetchImpl },
    )
    expect(result.ok).toBe(false)
    expect(rec.calls).toHaveLength(0)
  })

  test("buildFeedbackPayload strips PII and caps the note", () => {
    const payload = buildFeedbackPayload({
      type: "friction",
      impact: "confusing",
      note: `mail a@b.co and call +51 999 111 222 from /home/user/project`,
      cliVersion: CLI_VERSION,
    })
    expect(payload.note).toBe("mail [email] and call [phone] from [path]")
    const long = buildFeedbackPayload({
      type: "friction",
      impact: "minor",
      note: "y".repeat(2100),
      cliVersion: CLI_VERSION,
    })
    expect(long.note).toHaveLength(2000)
  })

  test("sanitizeForRsi strips terminal escapes", () => {
    expect(sanitizeForRsi("\u001B[31mred\u001B[0m text")).toBe("red text")
  })

  test("sanitizeCommandSlug folds whitespace into dots", () => {
    expect(sanitizeCommandSlug("signals show")).toBe("signals.show")
    expect(sanitizeCommandSlug("  Signals   Show  ")).toBe("signals.show")
    expect(sanitizeCommandSlug("signals.send")).toBe("signals.send")
    expect(sanitizeCommandSlug("../etc/passwd")).toBe("cli")
  })
})
