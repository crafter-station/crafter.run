import { describe, expect, test } from "bun:test"
import { normalizeCommand } from "../src/commands"

describe("normalizeCommand", () => {
  test("forwards the auth aliases to the flat commands", () => {
    expect(normalizeCommand(["auth", "login"])).toEqual(["login"])
    expect(normalizeCommand(["auth", "logout"])).toEqual(["logout"])
    expect(normalizeCommand(["auth", "whoami"])).toEqual(["whoami"])
  })

  test("keeps the remaining arguments", () => {
    expect(normalizeCommand(["auth", "whoami", "--json"])).toEqual(["whoami", "--json"])
    expect(normalizeCommand(["auth", "login", "--verbose", "now"])).toEqual([
      "login",
      "--verbose",
      "now",
    ])
  })

  test("leaves every other invocation alone", () => {
    expect(normalizeCommand([])).toEqual([])
    expect(normalizeCommand(["auth"])).toEqual(["auth"])
    expect(normalizeCommand(["auth", "status"])).toEqual(["auth", "status"])
    expect(normalizeCommand(["auth", "login-extra"])).toEqual(["auth", "login-extra"])
    expect(normalizeCommand(["auth", "--help"])).toEqual(["auth", "--help"])
    expect(normalizeCommand(["login"])).toEqual(["login"])
    expect(normalizeCommand(["whoami", "auth", "login"])).toEqual(["whoami", "auth", "login"])
  })

  test("does not mutate its input", () => {
    const args = ["auth", "login", "--json"]
    expect(normalizeCommand(args)).not.toBe(args)
    expect(args).toEqual(["auth", "login", "--json"])
  })
})
