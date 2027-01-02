import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import {
  handleAvailabilityResponseSchema,
  listOwnedShipsResponseSchema,
  meResponseSchema,
  createShipUpdateRequestSchema,
  createSignalLaunchRequestSchema,
  createSignalRequestSchema,
  createSignalResponseSchema,
  dropSignalLaunchRequestSchema,
  launchSyncResponseSchema,
  launchSyncRunsListResponseSchema,
  launchVersionActionRequestSchema,
  linkSignalLaunchShipRequestSchema,
  privateMemberResponseSchema,
  publishShipRequestSchema,
  publishSignalMeetingRequestSchema,
  publishSignalMeetingResponseSchema,
  respondSignalRequestSchema,
  respondSignalResponseSchema,
  seenSignalResponseSchema,
  shipDraftInputSchema,
  shipResponseSchema,
  shipUpdateResponseSchema,
  signalAssetResponseSchema,
  signalDetailResponseSchema,
  signalInboxResponseSchema,
  signalInventoryListResponseSchema,
  signalLaunchDetailResponseSchema,
  signalLaunchListResponseSchema,
  signalLaunchMutationResponseSchema,
  signalLaunchSettingsMutationResponseSchema,
  signalLaunchSettingsResponseSchema,
  signalMeetingDetailResponseSchema,
  signalMeetingsListResponseSchema,
  signalMeResponseSchema,
  signalMembersResponseSchema,
  updatePublishedShipRequestSchema,
  updateSignalLaunchRequestSchema,
  updateSignalLaunchSettingsRequestSchema,
  updateSignalMeRequestSchema,
  upsertMemberRequestSchema,
} from "@crafter/contracts"
import { api, apiForm, apiRaw, publicApi } from "./api"
import { login, logout, openBrowser } from "./auth"
import { runChangelog } from "./changelog"
import { normalizeCommand } from "./commands"
import { runFeedback } from "./feedback"
import { runProfile } from "./profile"
import { isValidErrorCode, reportCliError } from "./rsi"
import {
  runSignals,
  SignalsUsageError,
  isInteractiveTerminal,
  sanitizeTerminalLine,
} from "./signals"
import { attachmentsApiDeps } from "./signals-attachments"
import { mailApiDeps } from "./signals-mail"
import { treasuryApiDeps } from "./signals-treasury"
import { runSkills } from "./skills"
import { CLI_VERSION } from "./version"
import { webPath } from "./config"
import { inferShipMetadata } from "./metadata"

const execFileAsync = promisify(execFile)
const startedAt = Date.now()
let activeCommand = "cli"

const help = `Crafter Ships CLI

Usage:
  crafter help
  crafter version
  crafter login
  crafter logout
  crafter auth <login|logout|whoami>
  crafter onboard [--file <json-file> --confirm]
  crafter handle <handle>
  crafter whoami
  crafter profile get [--json]
  crafter profile update --file <path|-> [--confirm] [--json]
  crafter ships
  crafter ship [--file <json-file>]
  crafter publish <id> --revision <updated-at> --confirm
  crafter edit <ship-slug> --file <json-file> --revision <updated-at> --confirm
  crafter update <ship-slug> --file <json-file> --confirm
  crafter changelog new <slug> [--area <research|lab|games|station>] [--kind <ship|update|event|roundup>]
  crafter changelog check <dir> [--json]
  crafter changelog submit <dir> [--confirm]
  crafter signals [--json] [--plain]
  crafter signals tui | list | show <id> | send | attach | pull | detach | ack | pass | take | done | object | cancel | assign | members | me
  crafter signals meetings [list | show <slug> | publish <summary.md> [transcript.md]]
  crafter signals inventory [list | show <slug> | verify <slug>]
  crafter signals launches [list | show <slug> | create | edit <slug> | publish|pause|drop|restore|ship <slug> | settings | sync | runs]
  crafter signals mail [status | list | draft | show|edit|test|send|cancel|resume <id>]
  crafter signals feedback "<note>" [--type <bug|friction|data_quality|feature>] [--impact <blocker|wrong_data|slow|confusing|minor>] [--dry-run] [--yes] [--json]
  crafter feedback "<note>" [--type <bug|friction|data_quality|feature>] [--impact <blocker|wrong_data|slow|confusing|minor>] [--command <name>] [--dry-run] [--yes] [--json]
  crafter skills [list|get <name> [--full|--ref <ref>]|get --all|path [name]] [--json]

Environment:
  CRAFTER_ACCESS_TOKEN              Use an access token without storing it
  CRAFTER_API_URL                   API origin (default https://api.crafter.run)
  CRAFTER_WEB_URL                   Web locale origin (default https://crafter.run/en)
  CRAFTER_RSI_URL                   Crafter RSI endpoint (default https://rsi.crafter.run/api/public/cli-report)
  CRAFTER_TELEMETRY=0               Disable anonymous error and feedback reporting
  DO_NOT_TRACK=1                    Same opt-out as CRAFTER_TELEMETRY=0`

function print(value: unknown): void {
  console.log(JSON.stringify(value, null, 2))
}

/** API errors and note text reach stderr too, so each line is sanitized before it prints. */
function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message
    .split("\n")
    .map((line) => sanitizeTerminalLine(line))
    .join("\n")
}

function idempotencyKey(value: unknown): string {
  return `crafter-${createHash("sha256").update(JSON.stringify(value)).digest("hex")}`
}

async function optionalFile(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
}

async function gitRemote(): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync("git", ["config", "--get", "remote.origin.url"], {
      encoding: "utf8",
    })
    return stdout.trim() || undefined
  } catch {
    return undefined
  }
}

async function inferredDraft() {
  const [packageJson, readme, shipConfig, remote] = await Promise.all([
    optionalFile("package.json"),
    optionalFile("README.md"),
    optionalFile("crafter.ship.json"),
    gitRemote(),
  ])
  return inferShipMetadata({
    packageJson: packageJson ? JSON.parse(packageJson) : undefined,
    readme,
    shipConfig: shipConfig ? JSON.parse(shipConfig) : undefined,
    gitRemote: remote,
  })
}

function crashErrorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === "string" && isValidErrorCode(code) ? code : "CLI_INTERNAL_ERROR"
}

const KNOWN_COMMANDS = new Set([
  "help",
  "version",
  "skills",
  "profile",
  "changelog",
  "feedback",
  "signals",
  "login",
  "logout",
  "whoami",
  "onboard",
  "handle",
  "ships",
  "ship",
  "publish",
  "update",
  "upload",
])

async function reportUnexpectedError(error: unknown): Promise<void> {
  if (error instanceof SignalsUsageError) return
  if ((error as { code?: unknown } | null)?.code === "EPIPE") return
  await reportCliError({
    command: KNOWN_COMMANDS.has(activeCommand) ? activeCommand : "unknown",
    errorCode: crashErrorCode(error),
    errorName: error instanceof Error ? error.name : "InternalError",
    cliVersion: CLI_VERSION,
    exitCode: 1,
    durationMs: Date.now() - startedAt,
  })
}

async function main(args: string[]): Promise<void> {
  const [command = "help", ...rest] = normalizeCommand(args)
  activeCommand = command
  if (command === "help" || command === "--help" || command === "-h") {
    console.log(help)
    return
  }
  if (command === "version" || command === "--version" || command === "-v") {
    console.log(CLI_VERSION)
    return
  }
  if (command === "skills") {
    process.exitCode = runSkills(rest)
    return
  }
  if (command === "profile") {
    process.exitCode = await runProfile(
      rest,
      {
        getMe: () => api("/v1/me"),
        putMe: (input) => api("/v1/me", { method: "PUT", body: JSON.stringify(input) }),
        readFile: (path) => readFile(path, "utf8"),
        readStdin: async () => {
          const chunks: Buffer[] = []
          for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk))
          return Buffer.concat(chunks).toString("utf8")
        },
        profileUrl: (handle) => webPath(`/crafters/${handle}`),
        onboardingUrl: () => webPath("/onboarding"),
      },
      { out: (text) => console.log(text), err: (text) => console.error(text) },
    )
    return
  }
  if (command === "changelog") {
    process.exitCode = await runChangelog(rest)
    return
  }
  if (command === "feedback") {
    process.exitCode = await runFeedback(rest, {
      out: (text) => console.log(text),
      err: (text) => console.error(text),
    })
    return
  }
  if (command === "signals") {
    try {
      process.exitCode = await runSignals(
        rest,
        {
          inbox: async () => signalInboxResponseSchema.parse(await api("/v1/signals/inbox")),
          detail: async (id) =>
            signalDetailResponseSchema.parse(await api(`/v1/signals/${encodeURIComponent(id)}`)),
          seen: async (id) =>
            seenSignalResponseSchema.parse(
              await api(`/v1/signals/${encodeURIComponent(id)}/seen`, {
                method: "POST",
                body: JSON.stringify({ via: "cli" }),
              }),
            ),
          respond: async (input) => {
            const body = respondSignalRequestSchema.parse({
              action: input.action,
              expectedVersion: input.expectedVersion,
              note: input.note ?? null,
              leaseUntil: input.leaseUntil ?? null,
              assignToHandle: input.assignToHandle ?? null,
              via: input.via,
            })
            return respondSignalResponseSchema.parse(
              await api(`/v1/signals/${encodeURIComponent(input.id)}/respond`, {
                method: "POST",
                body: JSON.stringify(body),
              }),
            )
          },
          create: async (input) => {
            const body = createSignalRequestSchema.parse({
              toKind: input.toKind,
              toTarget: input.toTarget,
              scope: input.scope,
              ask: input.ask,
              title: input.title,
              body: input.body ?? null,
              sourceUrl: input.sourceUrl ?? null,
              dueAt: input.dueAt,
              via: input.via,
            })
            return createSignalResponseSchema.parse(
              await api("/v1/signals", {
                method: "POST",
                headers: { "Idempotency-Key": input.idempotencyKey },
                body: JSON.stringify(body),
              }),
            )
          },
          members: async () => signalMembersResponseSchema.parse(await api("/v1/signals/members")),
          listMeetings: async () =>
            signalMeetingsListResponseSchema.parse(await api("/v1/signals/meetings")),
          getMeeting: async (slug) =>
            signalMeetingDetailResponseSchema.parse(
              await api(`/v1/signals/meetings/${encodeURIComponent(slug)}`),
            ),
          publishMeeting: async (input) =>
            publishSignalMeetingResponseSchema.parse(
              await api("/v1/signals/meetings", {
                method: "POST",
                body: JSON.stringify(publishSignalMeetingRequestSchema.parse(input)),
              }),
            ),
          listInventory: async () =>
            signalInventoryListResponseSchema.parse(await api("/v1/signals/inventory")),
          verifyAsset: async (slug) =>
            signalAssetResponseSchema.parse(
              await api(`/v1/signals/inventory/${encodeURIComponent(slug)}/verify`, {
                method: "POST",
              }),
            ),
          launches: {
            listLaunches: async (scope) =>
              signalLaunchListResponseSchema.parse(
                await api(`/v1/signals/launches?scope=${encodeURIComponent(scope)}`),
              ),
            getLaunch: async (slug) =>
              signalLaunchDetailResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}`),
              ),
            createLaunch: async (input) =>
              signalLaunchMutationResponseSchema.parse(
                await api("/v1/signals/launches", {
                  method: "POST",
                  body: JSON.stringify(createSignalLaunchRequestSchema.parse(input)),
                }),
              ),
            updateLaunch: async (slug, input) =>
              signalLaunchMutationResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}`, {
                  method: "PATCH",
                  body: JSON.stringify(updateSignalLaunchRequestSchema.parse(input)),
                }),
              ),
            publishLaunch: async (slug, input) =>
              signalLaunchMutationResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}/publish`, {
                  method: "POST",
                  body: JSON.stringify(launchVersionActionRequestSchema.parse(input)),
                }),
              ),
            pauseLaunch: async (slug, input) =>
              signalLaunchMutationResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}/pause`, {
                  method: "POST",
                  body: JSON.stringify(launchVersionActionRequestSchema.parse(input)),
                }),
              ),
            dropLaunch: async (slug, input) =>
              signalLaunchMutationResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}/drop`, {
                  method: "POST",
                  body: JSON.stringify(dropSignalLaunchRequestSchema.parse(input)),
                }),
              ),
            restoreLaunch: async (slug, input) =>
              signalLaunchMutationResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}/restore`, {
                  method: "POST",
                  body: JSON.stringify(launchVersionActionRequestSchema.parse(input)),
                }),
              ),
            linkLaunchShip: async (slug, input) =>
              signalLaunchMutationResponseSchema.parse(
                await api(`/v1/signals/launches/${encodeURIComponent(slug)}/ship`, {
                  method: "POST",
                  body: JSON.stringify(linkSignalLaunchShipRequestSchema.parse(input)),
                }),
              ),
            syncLaunches: async (dryRun) =>
              launchSyncResponseSchema.parse(
                await api(`/v1/signals/launches/sync${dryRun ? "?dryRun=1" : ""}`, {
                  method: "POST",
                }),
              ),
            listLaunchSyncRuns: async (limit) =>
              launchSyncRunsListResponseSchema.parse(
                await api(`/v1/signals/launches/sync/runs?limit=${limit}`),
              ),
            getLaunchSettings: async () =>
              signalLaunchSettingsResponseSchema.parse(await api("/v1/signals/launches/settings")),
            updateLaunchSettings: async (input) =>
              signalLaunchSettingsMutationResponseSchema.parse(
                await api("/v1/signals/launches/settings", {
                  method: "PATCH",
                  body: JSON.stringify(updateSignalLaunchSettingsRequestSchema.parse(input)),
                }),
              ),
          },
          mail: mailApiDeps(api),
          treasury: treasuryApiDeps(api),
          attachments: attachmentsApiDeps(api, apiForm, apiRaw),
          updateMe: async (input) =>
            signalMeResponseSchema.parse(
              await api("/v1/signals/me", {
                method: "PATCH",
                body: JSON.stringify(updateSignalMeRequestSchema.parse(input)),
              }),
            ),
          openTui: async (tuiDeps) => {
            const { launchSignalsTui } = await import("./signals-tui")
            await launchSignalsTui(tuiDeps)
          },
          isTTY: isInteractiveTerminal(process.stdin.isTTY, process.stdout.isTTY),
        },
        { out: (text) => console.log(text), err: (text) => console.error(text) },
      )
    } catch (error) {
      console.error(errorText(error))
      const usage = error instanceof SignalsUsageError
      process.exitCode = usage ? 2 : 1
      if (!usage) await reportUnexpectedError(error)
    }
    return
  }
  if (command === "login") {
    await login()
    console.log("Logged in.")
    return
  }
  if (command === "logout") {
    await logout()
    console.log("Logged out.")
    return
  }
  if (command === "whoami") {
    const response = meResponseSchema.parse(await api("/v1/me"))
    print(response.member ? response : { ...response, onboardingUrl: webPath("/onboarding") })
    return
  }
  if (command === "onboard") {
    if (rest.length === 0) {
      const url = webPath("/onboarding")
      console.log(`Opening ${url}`)
      openBrowser(url)
      return
    }
    const [fileFlag, file, confirmFlag] = rest
    if (fileFlag !== "--file" || !file || confirmFlag !== "--confirm") {
      throw new Error(
        "Creating or updating a profile requires explicit confirmation: crafter onboard --file <json-file> --confirm",
      )
    }
    const input = upsertMemberRequestSchema.parse(JSON.parse(await readFile(file, "utf8")))
    const response = privateMemberResponseSchema.parse(
      await api("/v1/me", { method: "PUT", body: JSON.stringify(input) }),
    )
    print({ ...response, profileUrl: webPath(`/crafters/${response.member.handle}`) })
    return
  }
  if (command === "handle") {
    const [handle, ...extra] = rest
    if (!handle || extra.length > 0) throw new Error("Usage: crafter handle <handle>")
    print(
      handleAvailabilityResponseSchema.parse(
        await publicApi(`/v1/handles/${encodeURIComponent(handle)}`),
      ),
    )
    return
  }
  if (command === "ships") {
    print(listOwnedShipsResponseSchema.parse(await api("/v1/me/ships")))
    return
  }
  if (command === "ship") {
    const fileIndex = rest.indexOf("--file")
    if (
      (fileIndex === -1 && rest.length !== 0) ||
      (fileIndex !== -1 && (fileIndex !== 0 || rest.length !== 2))
    ) {
      throw new Error("Usage: crafter ship [--file <json-file>]")
    }
    const input =
      fileIndex >= 0
        ? shipDraftInputSchema.parse({
            ...JSON.parse(await readFile(rest[fileIndex + 1]!, "utf8")),
            source: "cli",
          })
        : await inferredDraft()
    const { source: _source, ...request } = input
    const response = shipResponseSchema.parse(
      await api("/v1/ship-drafts", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey(request) },
        body: JSON.stringify(request),
      }),
    )
    print({ ...response, previewUrl: webPath(`/ships/drafts/${response.ship.id}`) })
    return
  }
  if (command === "publish") {
    const [id, revisionFlag, expectedUpdatedAt, confirmFlag] = rest
    if (!id || revisionFlag !== "--revision" || !expectedUpdatedAt || confirmFlag !== "--confirm") {
      throw new Error(
        "Publishing requires the reviewed revision and explicit confirmation: crafter publish <id> --revision <updated-at> --confirm",
      )
    }
    const body = publishShipRequestSchema.parse({ confirm: true, expectedUpdatedAt })
    const response = shipResponseSchema.parse(
      await api(`/v1/ship-drafts/${encodeURIComponent(id)}/publish`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey({ id, ...body }) },
        body: JSON.stringify(body),
      }),
    )
    if (response.ship.status === "pending") {
      print({
        ...response,
        review:
          "Your first Ship waits for a Crafter Station admin. It goes public once approved, and your next Ships publish directly.",
      })
      return
    }
    print({ ...response, publishedUrl: webPath(`/ships/${response.ship.slug}`) })
    return
  }
  if (command === "update") {
    const [slug, fileFlag, file, confirmFlag] = rest
    if (!slug || fileFlag !== "--file" || !file || confirmFlag !== "--confirm") {
      throw new Error(
        "Publishing an update requires explicit confirmation: crafter update <ship-slug> --file <json-file> --confirm",
      )
    }
    const input = createShipUpdateRequestSchema.parse(JSON.parse(await readFile(file, "utf8")))
    const response = shipUpdateResponseSchema.parse(
      await api(`/v1/ships/${encodeURIComponent(slug)}/updates`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey({ slug, ...input }) },
        body: JSON.stringify(input),
      }),
    )
    print({ ...response, publishedUrl: webPath(`/ships/${slug}`) })
    return
  }
  if (command === "edit") {
    const [slug, fileFlag, file, revisionFlag, expectedUpdatedAt, confirmFlag] = rest
    if (
      !slug ||
      fileFlag !== "--file" ||
      !file ||
      revisionFlag !== "--revision" ||
      !expectedUpdatedAt ||
      confirmFlag !== "--confirm"
    ) {
      throw new Error(
        "Editing requires the current revision and explicit confirmation: crafter edit <ship-slug> --file <json-file> --revision <updated-at> --confirm",
      )
    }
    const input = updatePublishedShipRequestSchema.parse({
      ...JSON.parse(await readFile(file, "utf8")),
      expectedUpdatedAt,
    })
    const response = shipResponseSchema.parse(
      await api(`/v1/ships/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    )
    print({ ...response, publishedUrl: webPath(`/ships/${response.ship.slug}`) })
    return
  }
  throw new Error(`Unknown command: ${command}\n\n${help}`)
}

main(process.argv.slice(2)).catch(async (error: unknown) => {
  console.error(errorText(error))
  process.exitCode = 1
  await reportUnexpectedError(error)
})
