import { describe, expect, test } from "bun:test"
import type { MailCampaign, MailStatusResponse } from "@crafter/contracts"

import { SignalsUsageError, runSignals, signalsHelp, type SignalsDeps } from "../src/signals"
import { mailApiDeps } from "../src/signals-mail"

const id = "cmp_0123456789abcdef"
const root = "/v1/signals/mail"
const one = `${root}/campaigns/${id}`

const campaign: MailCampaign = {
  id,
  list: "launches",
  status: "draft",
  version: 3,
  subject: "\x1b[31mThis week\x1b[0m",
  preheader: "Pre",
  body: "## Orbit\n\nHello\x07 there",
  locale: "en",
  refs: ["orbit"],
  createdBy: "ana",
  createdAt: "2027-01-04T15:00:00.000Z",
  updatedAt: "2027-01-04T15:00:00.000Z",
  testedVersion: 3,
  testedAt: "2027-01-04T15:00:00.000Z",
  sentBy: null,
  startedAt: null,
  finishedAt: null,
  pauseReason: null,
  stats: {
    recipients: 0,
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    unsubscribed: 0,
    failed: 0,
    skipped: 0,
  },
}

const status: MailStatusResponse = {
  list: "launches",
  sending: { enabled: true, reason: null, review: null },
  subscribers: { active: 42, pending: 2, deferred: 1, unsubscribed: 0, bounced: 0, complained: 0 },
  campaigns: [campaign],
}

function harness(current: MailCampaign = campaign) {
  const calls: Array<{ method: string; path: string; body?: Record<string, unknown> }> = []
  const files = new Map<string, string>([["body.md", "## From file\n"]])
  const out: string[] = []
  const api = async (path: string, init?: RequestInit) => {
    const method = init?.method ?? "GET"
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method, path, body })
    if (path === root) return status
    if (path.includes("?limit=")) return { campaigns: [current] }
    if (body?.dryRun) {
      const { subject, preheader, locale, refs } = current
      return { draft: { subject, preheader, body: current.body, locale, refs } }
    }
    if (method === "GET") return { campaign: current, preview: { html: "<p>hi</p>", text: "hi" } }
    if (path.endsWith("/test")) return { campaign: current, to: "ana@example.com" }
    return { campaign: current }
  }
  const deps = {
    mail: {
      ...mailApiDeps(api),
      readFile: (path: string) => {
        const content = files.get(path)
        if (content === undefined) throw new Error("missing")
        return content
      },
      writeFile: (path: string, content: string) => void files.set(path, content),
    },
  } as unknown as SignalsDeps
  const run = async (...args: string[]) => {
    out.length = 0
    const code = await runSignals(["mail", ...args], deps, {
      out: (text) => out.push(text),
      err: (text) => out.push(text),
    })
    expect(code).toBe(0)
    return out.join("\n")
  }
  const writes = () => calls.filter((call) => call.method !== "GET")
  return { run, calls, writes, files }
}

describe("crafter signals mail", () => {
  test("help is listed globally and locally", async () => {
    expect(signalsHelp).toContain("crafter signals mail send <id>")
    const h = harness()
    expect(await h.run("--help")).toContain("--confirm")
    expect(await h.run("send", "--help")).toContain("crafter signals mail")
    expect(h.calls).toHaveLength(0)
  })

  test("status and list", async () => {
    const h = harness()
    const text = await h.run()
    expect(text).toContain("sending enabled")
    expect(text).toContain("42 active")
    expect(text).not.toContain("\x1b")
    const json = JSON.parse(await h.run("status", "--json"))
    expect(json.untrustedContent).toBe(true)
    expect(json.subscribers.active).toBe(42)
    await h.run("list", "--limit", "5")
    expect(h.calls.at(-1)?.path).toBe(`${root}/campaigns?limit=5`)
    await expect(h.run("list", "--limit", "0")).rejects.toBeInstanceOf(SignalsUsageError)
  })

  test("draft previews and creates", async () => {
    const h = harness()
    expect(await h.run("draft", "--dry-run")).toContain("not saved")
    expect(h.calls[0]?.body).toEqual({ locale: "es", dryRun: true })
    await h.run(
      "draft",
      "--locale",
      "en",
      "--subject",
      "Hi",
      "--preheader",
      "Pre",
      "--body-file",
      "body.md",
      "--launches",
      "orbit, moon",
    )
    expect(h.calls[1]?.body).toEqual({
      locale: "en",
      subject: "Hi",
      preheader: "Pre",
      body: "## From file",
      launches: ["orbit", "moon"],
      dryRun: false,
    })
    for (const bad of [
      ["--locale", "fr"],
      ["--body", "a", "--body-file", "body.md"],
      ["--body-file", "missing.md"],
      ["--launches", ","],
    ])
      await expect(h.run("draft", ...bad)).rejects.toBeInstanceOf(SignalsUsageError)
  })

  test("show keeps line breaks, strips controls and saves html", async () => {
    const h = harness()
    const text = await h.run("show", id, "--html", "out.html")
    expect(text).toContain("## Orbit\n\nHello there")
    expect(h.files.get("out.html")).toBe("<p>hi</p>")
    await expect(h.run("show", id, "--html", ".zshrc")).rejects.toBeInstanceOf(SignalsUsageError)
    await expect(h.run("show", "../x")).rejects.toBeInstanceOf(SignalsUsageError)
  })

  test("edit and test resolve the current version", async () => {
    const h = harness()
    await h.run("edit", id, "--subject", "New")
    expect(await h.run("test", id)).toContain("ana@example.com")
    await h.run("test", id, "--version", "2")
    expect(h.writes()).toEqual([
      { method: "PATCH", path: one, body: { version: 3, subject: "New" } },
      { method: "POST", path: `${one}/test`, body: { version: 3 } },
      { method: "POST", path: `${one}/test`, body: { version: 2 } },
    ])
    await expect(h.run("edit", id)).rejects.toBeInstanceOf(SignalsUsageError)
  })

  test("send without --confirm only previews", async () => {
    const h = harness()
    const text = await h.run("send", id, "--version", "3")
    expect(text).toContain("subject     This week")
    expect(text).toContain("version     3")
    expect(text).toContain("tested      yes")
    expect(text).toContain("42 active")
    expect(text).toContain("--confirm --version 3")
    const json = JSON.parse(await h.run("send", id, "--json"))
    expect(json).toMatchObject({ dryRun: true, sent: false, version: 3, activeSubscribers: 42 })
    expect(h.writes()).toHaveLength(0)
  })

  test("send --confirm requires an explicit version", async () => {
    const h = harness()
    await expect(h.run("send", id, "--confirm")).rejects.toBeInstanceOf(SignalsUsageError)
    await expect(
      h.run("send", id, "--confirm", "--version", "2", "--version", "3"),
    ).rejects.toBeInstanceOf(SignalsUsageError)
    expect(h.calls).toHaveLength(0)
    await h.run("send", id, "--confirm", "--version", "3")
    expect(h.calls).toEqual([{ method: "POST", path: `${one}/send`, body: { version: 3 } }])
  })

  test("an untested version is flagged", async () => {
    const h = harness({ ...campaign, testedVersion: null })
    expect(await h.run("send", id)).toContain(`crafter signals mail test ${id} --version 3`)
  })

  test("cancel and resume need --confirm", async () => {
    const h = harness()
    for (const action of ["cancel", "resume"]) {
      expect(await h.run(action, id)).toContain("--confirm")
      expect(JSON.parse(await h.run(action, id, "--json")).applied).toBe(false)
    }
    expect(h.writes()).toHaveLength(0)
    await h.run("cancel", id, "--confirm")
    await h.run("resume", id, "--confirm")
    expect(h.writes().map((call) => call.path)).toEqual([`${one}/cancel`, `${one}/resume`])
  })
})
