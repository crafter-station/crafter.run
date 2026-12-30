const AUTH_SUBCOMMANDS = new Set(["login", "logout", "whoami"])

/**
 * `crafter auth login|logout|whoami` is the older spelling of the flat commands, so both
 * reach the same handler. Every other invocation passes through untouched.
 */
export function normalizeCommand(args: readonly string[]): string[] {
  const [first, second, ...rest] = args
  if (first === "auth" && second !== undefined && AUTH_SUBCOMMANDS.has(second)) {
    return [second, ...rest]
  }
  return [...args]
}
