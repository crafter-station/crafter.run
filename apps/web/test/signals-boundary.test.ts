import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"

import { locales } from "../lib/i18n"
import { signalsCopy } from "../lib/signals-copy"
import { hasScope, sharedScopes } from "../components/signals/new-signal-drawer"

const webRoot = join(import.meta.dir, "..")

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

/** Every string the interface can print, including the results of the copy helpers. */
function collectStrings(value: unknown, path: string, out: string[]) {
  if (typeof value === "string") {
    out.push(`${path}: ${value}`)
    return
  }
  if (typeof value === "function") {
    const calls: unknown[][] = [[1], [2], ["Railly"], ["Railly", 10], ["x", "y"]]
    for (const args of calls) {
      try {
        const result = (value as (...args: unknown[]) => unknown)(...args)
        if (typeof result === "string") out.push(`${path}(): ${result}`)
      } catch {
        // A helper that rejects these sample arguments proves nothing about the copy.
      }
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectStrings(item, `${path}[${index}]`, out))
    return
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) collectStrings(item, `${path}.${key}`, out)
  }
}

describe("signals boundary", () => {
  test("the signals UI never imports the database", () => {
    const dirs = [
      join(webRoot, "app", "[lang]", "signals"),
      join(webRoot, "components", "signals"),
      join(webRoot, "app", "api", "cron", "signals-reminders"),
      join(webRoot, "app", "api", "signals", "feedback"),
    ]
    const files = dirs
      .flatMap(walk)
      .filter((file) => file.endsWith(".ts") || file.endsWith(".tsx"))
      .filter((file) => !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"))

    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const source = readFileSync(file, "utf8")
      const name = relative(webRoot, file)
      expect(source, name).not.toContain("@crafter/db")
      expect(source, name).not.toContain("drizzle-orm")
    }
  })

  test("signals copy covers every locale", () => {
    expect(Object.keys(signalsCopy).sort()).toEqual([...locales].sort())
    for (const locale of locales) {
      expect(signalsCopy[locale].brand.length, locale).toBeGreaterThan(0)
      expect(signalsCopy[locale].tabLabels.cerradas.length, locale).toBeGreaterThan(0)
      expect(signalsCopy[locale].actions.confirm.length, locale).toBeGreaterThan(0)
      expect(signalsCopy[locale].settingsDialog.pushEnable.length, locale).toBeGreaterThan(0)
      expect(signalsCopy[locale].settingsDialog.emailDigestMode.length, locale).toBeGreaterThan(0)
    }
  })

  test("signals copy uses no em dashes", () => {
    const strings: string[] = []
    for (const locale of locales) collectStrings(signalsCopy[locale], locale, strings)
    const offenders = strings.filter((line) => line.includes("\u2014") || line.includes("\u2013"))
    expect(offenders).toEqual([])
  })

  test("signals copy keeps routing jargon out of the interface", () => {
    const strings: string[] = []
    for (const locale of locales) collectStrings(signalsCopy[locale], locale, strings)
    const offenders = strings.filter((line) => /unicast|anycast|multicast/i.test(line))
    expect(offenders).toEqual([])
  })
})

describe("direct-send scopes mirror the API policy", () => {
  const member = (scopes: ("core" | "crew:hack0" | "crew:research")[], active = true) => ({
    scopes,
    active,
  })

  test("core covers every scope, crew scopes only themselves", () => {
    expect(hasScope(["core"], "crew:hack0")).toBe(true)
    expect(hasScope(["core"], "crew:research")).toBe(true)
    expect(hasScope(["crew:hack0"], "crew:research")).toBe(false)
    expect(hasScope(["crew:hack0"], "core")).toBe(false)
  })

  test("core to a hack0-only member falls back to the crew scope", () => {
    expect(sharedScopes(["core"], member(["crew:hack0"]))).toEqual(["crew:hack0"])
  })

  test("core to core prefers the core scope", () => {
    expect(sharedScopes(["core"], member(["core"]))).toEqual([
      "core",
      "crew:hack0",
      "crew:research",
    ])
  })

  test("crew sends in its own scope only", () => {
    expect(sharedScopes(["crew:hack0"], member(["core"]))).toEqual(["crew:hack0"])
    expect(sharedScopes(["crew:research"], member(["crew:hack0"]))).toEqual([])
  })

  test("inactive members never receive a direct send", () => {
    expect(sharedScopes(["core"], member(["core"], false))).toEqual([])
  })
})
