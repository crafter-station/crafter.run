import { describe, expect, test } from "bun:test"
import type { TreasuryEntrySummary } from "@crafter/contracts"

import {
  canCancelRequest,
  canReadTreasury,
  computeTreasuryRollup,
  evaluateRequestVotes,
  isTreasuryAdmin,
  normalizeEntryCredits,
  requiredMajorityWeight,
  shareBps,
  validateCreateEntry,
} from "../src/treasury-policy"

const coreRailly = {
  clerkUserId: "user_railly",
  handle: "railly",
  active: true,
  role: "core",
  scopes: ["core", "crew"],
}

const coreNacho = {
  clerkUserId: "user_nacho",
  handle: "nacho",
  active: true,
  role: "core",
  scopes: ["core", "crew"],
}

const crewMember = {
  clerkUserId: "user_crew",
  handle: "bea",
  active: true,
  role: "crew",
  scopes: ["crew"],
}

const botViewer = {
  clerkUserId: "bot:kekito",
  handle: "kekito",
  active: true,
  role: "core",
  scopes: ["core"],
}

describe("treasury access policy", () => {
  test("only active non-bot Core members can read Treasury", () => {
    expect(canReadTreasury(coreRailly)).toBe(true)
    expect(canReadTreasury(coreNacho)).toBe(true)
    expect(canReadTreasury(crewMember)).toBe(false)
    expect(canReadTreasury(botViewer)).toBe(false)
    expect(canReadTreasury({ ...coreRailly, active: false })).toBe(false)
  })

  test("treasury admin requires immutable TREASURY_ADMIN_IDS and never falls back to handles", () => {
    expect(isTreasuryAdmin(coreRailly, {})).toBe(false)
    expect(isTreasuryAdmin(coreRailly, { TREASURY_ADMIN_IDS: "user_railly" })).toBe(true)
    expect(isTreasuryAdmin(coreNacho, { TREASURY_ADMIN_IDS: "user_railly" })).toBe(false)
    expect(isTreasuryAdmin(coreNacho, { TREASURY_ADMINS: "railly, @nacho" })).toBe(false)
    expect(isTreasuryAdmin(crewMember, { TREASURY_ADMIN_IDS: "user_crew" })).toBe(false)
    expect(isTreasuryAdmin(botViewer, { TREASURY_ADMIN_IDS: "bot:kekito" })).toBe(false)
  })
})

describe("treasury entry credit validation", () => {
  test("single-contributor inflow inherits initiativeNetUsdCents when omitted on credit", () => {
    const credits = validateCreateEntry({
      kind: "inflow",
      status: "settled",
      amountUsdCents: 4700,
      initiativeNetUsdCents: 47_000,
      initiative: "agent-hacking-ed02",
      rule: "individual_90_10",
      source: "stripe",
      credits: [{ memberHandle: "Railly", amountUsdCents: 4700, initiativeNetUsdCents: 0 }],
    })
    expect(credits).toEqual([
      { memberHandle: "railly", amountUsdCents: 4700, initiativeNetUsdCents: 47_000 },
    ])
  })

  test("multi-contributor inflow requires exact cent totals and unique handles", () => {
    const credits = normalizeEntryCredits({
      kind: "inflow",
      rule: "individual_90_10",
      amountUsdCents: 6000,
      initiativeNetUsdCents: 60_000,
      credits: [
        { memberHandle: "cris", amountUsdCents: 3000, initiativeNetUsdCents: 30_000 },
        { memberHandle: "cristianolivera1", amountUsdCents: 3000, initiativeNetUsdCents: 30_000 },
      ],
    })
    expect(credits).toHaveLength(2)

    expect(() =>
      normalizeEntryCredits({
        kind: "inflow",
        rule: "individual_90_10",
        amountUsdCents: 6000,
        initiativeNetUsdCents: 60_000,
        credits: [{ memberHandle: "cris", amountUsdCents: 5000, initiativeNetUsdCents: 60_000 }],
      }),
    ).toThrow(/must equal entry amount/)

    expect(() =>
      normalizeEntryCredits({
        kind: "inflow",
        rule: "individual_90_10",
        amountUsdCents: 6000,
        initiativeNetUsdCents: 60_000,
        credits: [
          { memberHandle: "cris", amountUsdCents: 3000, initiativeNetUsdCents: 30_000 },
          { memberHandle: "cris", amountUsdCents: 3000, initiativeNetUsdCents: 30_000 },
        ],
      }),
    ).toThrow(/Duplicate contributor/)
  })

  test("outflows reject positive amounts, credits, pending status and inflow rules", () => {
    expect(() =>
      validateCreateEntry({
        kind: "outflow",
        status: "pending",
        amountUsdCents: -5000,
        initiativeNetUsdCents: 0,
        initiative: "apple-developer-2027",
        rule: "expense",
        source: "mercury",
      }),
    ).toThrow(/Only inflows can be recorded as pending/)

    expect(() =>
      normalizeEntryCredits({
        kind: "outflow",
        rule: "expense",
        amountUsdCents: 5000,
        initiativeNetUsdCents: 0,
      }),
    ).toThrow(/Outflow amount must be negative/)

    expect(() =>
      normalizeEntryCredits({
        kind: "outflow",
        rule: "expense",
        amountUsdCents: -5000,
        initiativeNetUsdCents: 0,
        credits: [{ memberHandle: "railly", amountUsdCents: 5000, initiativeNetUsdCents: 0 }],
      }),
    ).toThrow(/Outflows cannot carry contributor credits/)
  })
})

describe("treasury weighted voting", () => {
  test("strict majority (>50%) approves and mathematical impossibility rejects", () => {
    expect(requiredMajorityWeight(10_000)).toBe(5001)
    expect(requiredMajorityWeight(10_001)).toBe(5001)
    expect(requiredMajorityWeight(0)).toBe(0)

    // 50% exact tie stays open (strict majority required)
    const tie = evaluateRequestVotes(10_000, [{ vote: "approve", weightUsdCents: 5000 }])
    expect(tie.outcome).toBe("open")
    expect(tie.approveShareBps).toBe(5000)

    // 50.01% approves immediately
    const approved = evaluateRequestVotes(10_000, [{ vote: "approve", weightUsdCents: 5001 }])
    expect(approved.outcome).toBe("approved")

    // 50% exact reject makes 5001 approve impossible -> rejects immediately
    const rejected = evaluateRequestVotes(10_000, [{ vote: "reject", weightUsdCents: 5000 }])
    expect(rejected.outcome).toBe("rejected")
    expect(rejected.rejectShareBps).toBe(5000)
  })

  test("cancel rules allow requester on open and admin on open or approved", () => {
    expect(
      canCancelRequest({
        status: "open",
        requesterHandle: "nacho",
        viewerHandle: "nacho",
        viewerIsAdmin: false,
      }),
    ).toBe(true)
    expect(
      canCancelRequest({
        status: "approved",
        requesterHandle: "nacho",
        viewerHandle: "nacho",
        viewerIsAdmin: false,
      }),
    ).toBe(false)
    expect(
      canCancelRequest({
        status: "approved",
        requesterHandle: "nacho",
        viewerHandle: "railly",
        viewerIsAdmin: true,
      }),
    ).toBe(true)
    expect(
      canCancelRequest({
        status: "disbursed",
        requesterHandle: "railly",
        viewerHandle: "railly",
        viewerIsAdmin: true,
      }),
    ).toBe(false)
  })
})

describe("treasury rollup and $0 contributor transparency", () => {
  test("includes all active Core members with $0 rows and separates pending from settled", () => {
    const members = [
      {
        handle: "railly",
        displayName: "Railly Hugo",
        active: true,
        role: "core",
        scopes: ["core"],
      },
      { handle: "nacho", displayName: "Nacho", active: true, role: "core", scopes: ["core"] },
      { handle: "cris", displayName: "Cris", active: true, role: "core", scopes: ["core"] },
      { handle: "bea", displayName: "Bea", active: true, role: "crew", scopes: ["crew"] },
    ]
    const entries: TreasuryEntrySummary[] = [
      {
        id: "tre_000001",
        kind: "inflow",
        status: "settled",
        amountUsdCents: 6000,
        initiativeNetUsdCents: 60_000,
        initiative: "agent-hacking-ed02",
        rule: "individual_90_10",
        source: "stripe",
        note: null,
        evidenceRef: "sig_a5625cb2343f",
        requestId: null,
        credits: [
          {
            memberHandle: "railly",
            displayName: "Railly Hugo",
            amountUsdCents: 6000,
            initiativeNetUsdCents: 60_000,
          },
        ],
        recordedBy: "railly",
        occurredAt: "2027-01-16T20:00:00.000Z",
        settledAt: "2027-01-16T20:00:00.000Z",
        createdAt: "2027-01-16T20:00:00.000Z",
      },
      {
        id: "tre_000002",
        kind: "inflow",
        status: "pending",
        amountUsdCents: 4000,
        initiativeNetUsdCents: 40_000,
        initiative: "launch-hacking-01",
        rule: "individual_90_10",
        source: "stripe",
        note: "Pending close",
        evidenceRef: null,
        requestId: null,
        credits: [
          {
            memberHandle: "nacho",
            displayName: "Nacho",
            amountUsdCents: 4000,
            initiativeNetUsdCents: 40_000,
          },
        ],
        recordedBy: "railly",
        occurredAt: "2027-01-25T20:00:00.000Z",
        settledAt: null,
        createdAt: "2027-01-25T20:00:00.000Z",
      },
      {
        id: "tre_000003",
        kind: "outflow",
        status: "settled",
        amountUsdCents: -1200,
        initiativeNetUsdCents: 0,
        initiative: "domain-hack0",
        rule: "expense",
        source: "mercury",
        note: "Renewal",
        evidenceRef: null,
        requestId: null,
        credits: [],
        recordedBy: "railly",
        occurredAt: "2027-01-26T10:00:00.000Z",
        settledAt: "2027-01-26T10:00:00.000Z",
        createdAt: "2027-01-26T10:00:00.000Z",
      },
    ]

    const rollup = computeTreasuryRollup({
      members,
      entries,
      requests: [
        { status: "approved", amountUsdCents: 2000 },
        { status: "open", amountUsdCents: 1500 },
      ],
    })

    expect(rollup.totals).toEqual({
      ecosystemVolumeUsdCents: 60_000,
      pendingEcosystemVolumeUsdCents: 40_000,
      totalInflowUsdCents: 6000,
      totalOutflowUsdCents: 1200,
      balanceUsdCents: 4800,
      committedUsdCents: 2000,
      availableUsdCents: 2800,
      pendingInflowUsdCents: 4000,
      totalWeightUsdCents: 6000,
    })

    // All 3 active Core members appear (Crew excluded); pending doesn't grant voting weight yet
    expect(rollup.contributors.map((c) => c.handle)).toEqual(["railly", "nacho", "cris"])
    expect(rollup.contributors[0]).toMatchObject({
      handle: "railly",
      contributedUsdCents: 6000,
      ecosystemVolumeUsdCents: 60_000,
      weightShareBps: 10_000,
    })
    expect(rollup.contributors[1]).toMatchObject({
      handle: "nacho",
      contributedUsdCents: 0,
      pendingContributedUsdCents: 4000,
      weightShareBps: 0,
    })
    expect(rollup.contributors[2]).toMatchObject({
      handle: "cris",
      contributedUsdCents: 0,
      ecosystemVolumeUsdCents: 0,
      weightShareBps: 0,
    })
    expect(shareBps(1, 3)).toBe(3333)
  })

  test("excludes inactive/Crew historical credits from active voting quorum and applies reversal adjustments", () => {
    const members = [
      { handle: "railly", displayName: "Railly", active: true, role: "core", scopes: ["core"] },
      { handle: "former", displayName: "Former", active: false, role: "core", scopes: ["core"] },
      { handle: "noscope", displayName: "NoScope", active: true, role: "core", scopes: ["crew"] },
    ]
    const entries: TreasuryEntrySummary[] = [
      {
        id: "tre_000010",
        kind: "inflow",
        status: "settled",
        amountUsdCents: 10_000,
        initiativeNetUsdCents: 100_000,
        initiative: "agent-hacking-ed02",
        rule: "individual_90_10",
        source: "stripe",
        note: null,
        evidenceRef: null,
        requestId: null,
        credits: [
          {
            memberHandle: "railly",
            displayName: "Railly",
            amountUsdCents: 6000,
            initiativeNetUsdCents: 60_000,
          },
          {
            memberHandle: "former",
            displayName: "Former",
            amountUsdCents: 4000,
            initiativeNetUsdCents: 40_000,
          },
        ],
        recordedBy: "railly",
        occurredAt: "2027-01-16T20:00:00.000Z",
        settledAt: "2027-01-16T20:00:00.000Z",
        createdAt: "2027-01-16T20:00:00.000Z",
      },
      {
        id: "tre_000011",
        kind: "adjustment",
        status: "settled",
        amountUsdCents: -1000,
        initiativeNetUsdCents: 0,
        initiative: "agent-hacking-ed02",
        rule: "correction",
        source: "manual",
        note: "Refund reversal",
        evidenceRef: null,
        requestId: null,
        credits: [
          {
            memberHandle: "railly",
            displayName: "Railly",
            amountUsdCents: -1000,
            initiativeNetUsdCents: -10_000,
          },
        ],
        recordedBy: "railly",
        occurredAt: "2027-01-17T10:00:00.000Z",
        settledAt: "2027-01-17T10:00:00.000Z",
        createdAt: "2027-01-17T10:00:00.000Z",
      },
    ]

    const rollup = computeTreasuryRollup({ members, entries, requests: [] })
    expect(rollup.totals.balanceUsdCents).toBe(9000)
    expect(rollup.totals.ecosystemVolumeUsdCents).toBe(90_000)
    // Former inactive member holds 0 voting weight; Railly holds 100% of active Core quorum (5000 cents).
    expect(rollup.totals.totalWeightUsdCents).toBe(5000)
    expect(rollup.contributors.find((c) => c.handle === "railly")?.weightShareBps).toBe(10_000)
    expect(rollup.contributors.find((c) => c.handle === "former")?.weightShareBps).toBe(0)
  })
})
