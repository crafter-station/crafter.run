import { describe, expect, test } from "bun:test"
import type { TreasuryOverviewResponse } from "@crafter/contracts"

import {
  parseUsdToCents,
  runTreasuryCommand,
  type TreasuryCliDeps,
  type TreasuryCliHelpers,
} from "../src/signals-treasury"

function makeHelpers() {
  const stdout: string[] = []
  const stderr: string[] = []
  const helpers: TreasuryCliHelpers = {
    out: (text) => stdout.push(text),
    err: (text) => stderr.push(text),
    sanitize: (v) => v.replaceAll(/[\r\n\t]/g, " "),
    usageError: (m) => new Error(m),
  }
  return { stdout, stderr, helpers }
}

const sampleOverview: TreasuryOverviewResponse = {
  viewer: { handle: "railly", canRecord: true, weightUsdCents: 6000, weightShareBps: 10_000 },
  entity: {
    name: "Crafter Commons, LLC",
    governanceNote:
      "Treasury Weight grants internal Core budget voting power only, never LLC equity or shares.",
  },
  totals: {
    ecosystemVolumeUsdCents: 60_000,
    pendingEcosystemVolumeUsdCents: 20_000,
    totalInflowUsdCents: 6000,
    totalOutflowUsdCents: 0,
    balanceUsdCents: 6000,
    committedUsdCents: 0,
    availableUsdCents: 6000,
    pendingInflowUsdCents: 2000,
    totalWeightUsdCents: 6000,
  },
  stripeLive: null,
  contributors: [
    {
      handle: "railly",
      displayName: "Railly Hugo",
      initiatives: ["agent-hacking-ed02"],
      ecosystemVolumeUsdCents: 60_000,
      pendingEcosystemVolumeUsdCents: 0,
      contributedUsdCents: 6000,
      pendingContributedUsdCents: 0,
      weightShareBps: 10_000,
    },
    {
      handle: "nacho",
      displayName: "Nacho",
      initiatives: [],
      ecosystemVolumeUsdCents: 0,
      pendingEcosystemVolumeUsdCents: 0,
      contributedUsdCents: 0,
      pendingContributedUsdCents: 0,
      weightShareBps: 0,
    },
  ],
  requests: [],
  entries: [],
}

function makeDeps(overrides: Partial<TreasuryCliDeps> = {}): TreasuryCliDeps {
  return {
    overview: async () => sampleOverview,
    ledger: async () => ({ entries: [] }),
    record: async () => {
      throw new Error("should not call record on dry-run")
    },
    settle: async () => {
      throw new Error("should not call settle on dry-run")
    },
    request: async () => {
      throw new Error("should not call request on dry-run")
    },
    vote: async () => {
      throw new Error("should not call vote on dry-run")
    },
    disburse: async () => {
      throw new Error("should not call disburse on dry-run")
    },
    cancel: async () => {
      throw new Error("should not call cancel on dry-run")
    },
    ...overrides,
  }
}

describe("crafter signals treasury CLI", () => {
  test("parses USD decimals into exact integer cents", () => {
    const err = (m: string) => new Error(m)
    expect(parseUsdToCents("47", "--amount", err)).toBe(4700)
    expect(parseUsdToCents("$47.5", "--amount", err)).toBe(4750)
    expect(parseUsdToCents("-12.99", "--amount", err)).toBe(-1299)
    expect(() => parseUsdToCents("12.999", "--amount", err)).toThrow()
    expect(() => parseUsdToCents("abc", "--amount", err)).toThrow()
  })

  test("summary prints contributors including $0 rows and --json wraps untrustedContent", async () => {
    const { stdout, helpers } = makeHelpers()
    expect(await runTreasuryCommand([], makeDeps(), helpers)).toBe(0)
    expect(stdout[0]).toContain("Crafter Commons, LLC")
    expect(stdout[0]).toContain("@railly")
    expect(stdout[0]).toContain("@nacho")
    expect(stdout[0]).toContain("$0.00")

    const jsonOut = makeHelpers()
    expect(await runTreasuryCommand(["--json"], makeDeps(), jsonOut.helpers)).toBe(0)
    const parsed = JSON.parse(jsonOut.stdout[0]!)
    expect(parsed.untrustedContent).toBe(true)
    expect(parsed.totals.balanceUsdCents).toBe(6000)
  })

  test("writes dry-run by default without --confirm", async () => {
    const { stdout, helpers } = makeHelpers()
    const code = await runTreasuryCommand(
      [
        "record",
        "--kind",
        "inflow",
        "--amount",
        "47.00",
        "--net",
        "470.00",
        "--initiative",
        "agent-hacking-ed02",
        "--rule",
        "individual_90_10",
        "--by",
        "railly",
        "--json",
      ],
      makeDeps(),
      helpers,
    )
    expect(code).toBe(0)
    const parsed = JSON.parse(stdout[0]!)
    expect(parsed.dryRun).toBe(true)
    expect(parsed.entry.amountUsdCents).toBe(4700)
    expect(parsed.entry.initiativeNetUsdCents).toBe(47_000)
    expect(parsed.entry.credits).toEqual([
      { memberHandle: "railly", amountUsdCents: 4700, initiativeNetUsdCents: 47_000 },
    ])
  })

  test("rejects missing option value before --dry-run without triggering confirmed write", async () => {
    let called = false
    const { helpers } = makeHelpers()
    await expect(
      runTreasuryCommand(
        [
          "record",
          "--kind",
          "inflow",
          "--amount",
          "47.00",
          "--initiative",
          "agent-hacking-ed02",
          "--rule",
          "individual_90_10",
          "--note",
          "--dry-run",
          "--confirm",
        ],
        makeDeps({
          record: async () => {
            called = true
            throw new Error("should not execute")
          },
        }),
        helpers,
      ),
    ).rejects.toThrow(/Missing value for --note/)
    expect(called).toBe(false)
  })

  test("executes confirmed writes with mocked dependencies", async () => {
    const calls: string[] = []
    const dummyReq = {
      id: "treq_000001",
      requesterHandle: "railly",
      requesterName: "Railly",
      title: "AI credits",
      purpose: "Shared eval runs for Q1 launches",
      category: "ai_credits" as const,
      amountUsdCents: 3000,
      evidenceUrl: null,
      status: "open" as const,
      signalId: null,
      totalWeightSnapshotUsdCents: 6000,
      requiredWeightUsdCents: 3001,
      approveWeightUsdCents: 6000,
      rejectWeightUsdCents: 0,
      approveShareBps: 10_000,
      rejectShareBps: 0,
      votes: [],
      viewerVote: "approve" as const,
      decidedAt: null,
      disbursedAt: null,
      disbursementEntryId: null,
      createdAt: "2027-01-02T00:00:00.000Z",
    }
    const deps = makeDeps({
      request: async () => {
        calls.push("request")
        return { request: dummyReq }
      },
      vote: async () => {
        calls.push("vote")
        return { request: { ...dummyReq, status: "approved" } }
      },
      disburse: async () => {
        calls.push("disburse")
        return { request: { ...dummyReq, status: "disbursed" } }
      },
      cancel: async () => {
        calls.push("cancel")
        return { request: { ...dummyReq, status: "cancelled" } }
      },
    })
    const { helpers } = makeHelpers()
    expect(
      await runTreasuryCommand(
        [
          "request",
          "--amount",
          "30.00",
          "--title",
          "AI credits",
          "--purpose",
          "Shared eval runs for Q1 launches",
          "--confirm",
        ],
        deps,
        helpers,
      ),
    ).toBe(0)
    expect(
      await runTreasuryCommand(["vote", "treq_000001", "--approve", "--confirm"], deps, helpers),
    ).toBe(0)
    expect(await runTreasuryCommand(["disburse", "treq_000001", "--confirm"], deps, helpers)).toBe(
      0,
    )
    expect(await runTreasuryCommand(["cancel", "treq_000001", "--confirm"], deps, helpers)).toBe(0)
    expect(calls).toEqual(["request", "vote", "disburse", "cancel"])
  })
})
