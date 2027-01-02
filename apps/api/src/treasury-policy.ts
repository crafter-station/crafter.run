import { createHash } from "node:crypto"
import {
  type CreateTreasuryEntryRequest,
  type TreasuryContributor,
  type TreasuryEntryCreditInput,
  type TreasuryEntryKind,
  type TreasuryEntryRule,
  type TreasuryEntrySummary,
  type TreasuryRequestStatus,
  type TreasuryRequestSummary,
  type TreasuryTotals,
  type TreasuryVoteSummary,
} from "@crafter/contracts"

import { type CoreSignalViewer, isCoreSignalViewer } from "./signals-core"
import { hasScope, isSignalsBot } from "./signals-policy"

export const TREASURY_ENTITY_NAME = "Crafter Commons, LLC"
export const TREASURY_GOVERNANCE_NOTE =
  "Treasury Weight grants internal Core budget voting power only, never LLC equity or shares."

export class TreasuryError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = "TreasuryError"
  }
}

export function treasuryDenied(access: "read" | "write"): TreasuryError {
  return access === "read"
    ? new TreasuryError(404, "not_found", "Not found.")
    : new TreasuryError(403, "forbidden", "This account cannot perform this treasury action.")
}

function parseList(raw: string | undefined, stripAt = false): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((item) => {
        const trimmed = item.trim()
        return stripAt ? trimmed.replace(/^@/, "").toLowerCase() : trimmed
      })
      .filter(Boolean),
  )
}

export function canReadTreasury(viewer: CoreSignalViewer & { clerkUserId: string }): boolean {
  return !isSignalsBot(viewer.clerkUserId) && isCoreSignalViewer(viewer)
}

/**
 * Treasury admins must be explicitly configured by immutable Clerk user ID (`TREASURY_ADMIN_IDS`).
 * Fails closed when unset; never falls back to mutable handles.
 */
export function isTreasuryAdmin(
  viewer: CoreSignalViewer & { clerkUserId: string; handle: string },
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (!canReadTreasury(viewer)) return false
  const adminIds = parseList(env.TREASURY_ADMIN_IDS, false)
  if (adminIds.size === 0) return false
  return adminIds.has(viewer.clerkUserId)
}

export function entryPayloadHash(
  input: CreateTreasuryEntryRequest,
  credits: readonly TreasuryEntryCreditInput[],
): string {
  const canonical = JSON.stringify({
    kind: input.kind,
    status: input.status,
    amountUsdCents: input.amountUsdCents,
    initiativeNetUsdCents: input.initiativeNetUsdCents,
    initiative: input.initiative,
    rule: input.rule,
    source: input.source,
    note: input.note ?? null,
    evidenceRef: input.evidenceRef ?? null,
    occurredAt: input.occurredAt ?? null,
    credits: [...credits].sort((a, b) => a.memberHandle.localeCompare(b.memberHandle)),
  })
  return createHash("sha256").update(canonical).digest("hex")
}

export function shareBps(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0
  return Math.min(10_000, Math.round((part / total) * 10_000))
}

export function requiredMajorityWeight(totalWeightUsdCents: number): number {
  if (totalWeightUsdCents <= 0) return 0
  return Math.floor(totalWeightUsdCents / 2) + 1
}

export function normalizeEntryCredits(input: {
  kind: TreasuryEntryKind
  rule: TreasuryEntryRule
  amountUsdCents: number
  initiativeNetUsdCents: number
  credits?: readonly TreasuryEntryCreditInput[]
}): TreasuryEntryCreditInput[] {
  const { kind, rule, amountUsdCents, initiativeNetUsdCents } = input
  const rawCredits = input.credits ?? []

  if (kind === "inflow") {
    if (amountUsdCents <= 0) {
      throw new TreasuryError(400, "validation_error", "Inflow amount must be positive.")
    }
    if (rule === "approved_request" || rule === "expense") {
      throw new TreasuryError(400, "validation_error", `Rule ${rule} cannot be used for inflows.`)
    }
  } else if (kind === "outflow") {
    if (amountUsdCents >= 0) {
      throw new TreasuryError(400, "validation_error", "Outflow amount must be negative.")
    }
    if (initiativeNetUsdCents !== 0) {
      throw new TreasuryError(
        400,
        "validation_error",
        "Outflows cannot carry positive initiative volume.",
      )
    }
    if (rawCredits.length > 0) {
      throw new TreasuryError(400, "validation_error", "Outflows cannot carry contributor credits.")
    }
    if (rule !== "approved_request" && rule !== "expense" && rule !== "correction") {
      throw new TreasuryError(400, "validation_error", `Rule ${rule} cannot be used for outflows.`)
    }
    return []
  } else if (kind === "adjustment") {
    if (amountUsdCents === 0) {
      throw new TreasuryError(400, "validation_error", "Adjustment amount cannot be zero.")
    }
  }

  if (rawCredits.length === 0) return []

  const negativeAdjustment = kind === "adjustment" && amountUsdCents < 0
  const seen = new Set<string>()
  let sumAmount = 0
  let sumNet = 0
  const normalized: TreasuryEntryCreditInput[] = []
  for (const credit of rawCredits) {
    const handle = credit.memberHandle.trim().toLowerCase()
    if (seen.has(handle)) {
      throw new TreasuryError(
        400,
        "validation_error",
        `Duplicate contributor credit for @${handle}.`,
      )
    }
    seen.add(handle)
    if (negativeAdjustment) {
      if (credit.amountUsdCents > 0 || credit.initiativeNetUsdCents > 0) {
        throw new TreasuryError(
          400,
          "validation_error",
          "Negative correction credits cannot be positive.",
        )
      }
    } else if (credit.amountUsdCents < 0 || credit.initiativeNetUsdCents < 0) {
      throw new TreasuryError(400, "validation_error", "Contributor credits cannot be negative.")
    }
    sumAmount += credit.amountUsdCents
    sumNet += credit.initiativeNetUsdCents
    normalized.push({
      memberHandle: handle,
      amountUsdCents: credit.amountUsdCents,
      initiativeNetUsdCents: credit.initiativeNetUsdCents,
    })
  }

  if (sumAmount !== amountUsdCents) {
    throw new TreasuryError(
      400,
      "validation_error",
      `Contributor credit amounts (${sumAmount}) must equal entry amount (${amountUsdCents}).`,
    )
  }
  if (!negativeAdjustment) {
    if (initiativeNetUsdCents > 0 && sumNet > 0 && sumNet !== initiativeNetUsdCents) {
      throw new TreasuryError(
        400,
        "validation_error",
        `Contributor initiative volumes (${sumNet}) must equal initiativeNetUsdCents (${initiativeNetUsdCents}).`,
      )
    }
    if (initiativeNetUsdCents > 0 && sumNet === 0 && normalized.length === 1) {
      normalized[0] = {
        ...normalized[0]!,
        initiativeNetUsdCents,
      }
    } else if (initiativeNetUsdCents > 0 && sumNet === 0 && normalized.length > 1) {
      throw new TreasuryError(
        400,
        "validation_error",
        "Multi-contributor inflows with initiative volume must split initiativeNetUsdCents per contributor.",
      )
    }
  }
  return normalized
}

export function validateCreateEntry(input: CreateTreasuryEntryRequest): TreasuryEntryCreditInput[] {
  if (input.status === "pending" && input.kind !== "inflow") {
    throw new TreasuryError(400, "validation_error", "Only inflows can be recorded as pending.")
  }
  return normalizeEntryCredits(input)
}

export type VoteEvaluation = {
  requiredWeightUsdCents: number
  approveWeightUsdCents: number
  rejectWeightUsdCents: number
  approveShareBps: number
  rejectShareBps: number
  outcome: "open" | "approved" | "rejected"
}

export function evaluateRequestVotes(
  totalWeightSnapshotUsdCents: number,
  votes: readonly Pick<TreasuryVoteSummary, "vote" | "weightUsdCents">[],
): VoteEvaluation {
  let approveWeightUsdCents = 0
  let rejectWeightUsdCents = 0
  for (const v of votes) {
    if (v.vote === "approve") approveWeightUsdCents += v.weightUsdCents
    else if (v.vote === "reject") rejectWeightUsdCents += v.weightUsdCents
  }
  const requiredWeightUsdCents = requiredMajorityWeight(totalWeightSnapshotUsdCents)
  let outcome: "open" | "approved" | "rejected" = "open"
  if (totalWeightSnapshotUsdCents > 0) {
    if (approveWeightUsdCents >= requiredWeightUsdCents) {
      outcome = "approved"
    } else if (
      rejectWeightUsdCents > 0 &&
      totalWeightSnapshotUsdCents - rejectWeightUsdCents < requiredWeightUsdCents
    ) {
      outcome = "rejected"
    }
  }
  return {
    requiredWeightUsdCents,
    approveWeightUsdCents,
    rejectWeightUsdCents,
    approveShareBps: shareBps(approveWeightUsdCents, totalWeightSnapshotUsdCents),
    rejectShareBps: shareBps(rejectWeightUsdCents, totalWeightSnapshotUsdCents),
    outcome,
  }
}

export type CoreRosterMember = {
  handle: string
  displayName: string
  active: boolean
  role: string
  scopes: readonly string[]
}

export function computeTreasuryRollup(input: {
  members: readonly CoreRosterMember[]
  entries: readonly TreasuryEntrySummary[]
  requests: readonly Pick<TreasuryRequestSummary, "status" | "amountUsdCents">[]
}): {
  totals: TreasuryTotals
  contributors: TreasuryContributor[]
  weightByHandle: Map<string, number>
} {
  let ecosystemVolumeUsdCents = 0
  let pendingEcosystemVolumeUsdCents = 0
  let totalInflowUsdCents = 0
  let totalOutflowUsdCents = 0
  let balanceUsdCents = 0
  let pendingInflowUsdCents = 0

  type Acc = {
    handle: string
    displayName: string
    isActiveCore: boolean
    initiatives: Set<string>
    ecosystemVolumeUsdCents: number
    pendingEcosystemVolumeUsdCents: number
    contributedUsdCents: number
    pendingContributedUsdCents: number
  }
  const byHandle = new Map<string, Acc>()

  for (const m of input.members) {
    if (m.active && m.role === "core" && hasScope(m.scopes, "core")) {
      byHandle.set(m.handle, {
        handle: m.handle,
        displayName: m.displayName,
        isActiveCore: true,
        initiatives: new Set(),
        ecosystemVolumeUsdCents: 0,
        pendingEcosystemVolumeUsdCents: 0,
        contributedUsdCents: 0,
        pendingContributedUsdCents: 0,
      })
    }
  }

  for (const entry of input.entries) {
    if (entry.status === "pending") {
      if (entry.amountUsdCents > 0) pendingInflowUsdCents += entry.amountUsdCents
      pendingEcosystemVolumeUsdCents += entry.initiativeNetUsdCents
      for (const credit of entry.credits) {
        const acc = byHandle.get(credit.memberHandle)
        if (!acc) continue
        acc.pendingContributedUsdCents += Math.max(0, credit.amountUsdCents)
        acc.pendingEcosystemVolumeUsdCents += Math.max(0, credit.initiativeNetUsdCents)
        acc.initiatives.add(entry.initiative)
      }
      continue
    }

    balanceUsdCents += entry.amountUsdCents
    if (entry.amountUsdCents > 0) {
      totalInflowUsdCents += entry.amountUsdCents
      ecosystemVolumeUsdCents += entry.initiativeNetUsdCents
    } else if (entry.amountUsdCents < 0) {
      totalOutflowUsdCents += Math.abs(entry.amountUsdCents)
      if (entry.kind === "adjustment") {
        // Negative reversal adjustments can also reduce member volume via signed credits below.
      }
    }

    for (const credit of entry.credits) {
      let acc = byHandle.get(credit.memberHandle)
      if (!acc) {
        acc = {
          handle: credit.memberHandle,
          displayName: credit.displayName,
          isActiveCore: false,
          initiatives: new Set(),
          ecosystemVolumeUsdCents: 0,
          pendingEcosystemVolumeUsdCents: 0,
          contributedUsdCents: 0,
          pendingContributedUsdCents: 0,
        }
        byHandle.set(credit.memberHandle, acc)
      }
      acc.contributedUsdCents += credit.amountUsdCents
      acc.ecosystemVolumeUsdCents += credit.initiativeNetUsdCents
      if (credit.amountUsdCents > 0) acc.initiatives.add(entry.initiative)
    }
  }

  // Reconcile ecosystem volume downward if negative correction credits were recorded.
  let negativeVolumeAdj = 0
  for (const entry of input.entries) {
    if (entry.status === "settled" && entry.kind === "adjustment" && entry.amountUsdCents < 0) {
      for (const c of entry.credits) {
        if (c.initiativeNetUsdCents < 0) negativeVolumeAdj += c.initiativeNetUsdCents
      }
    }
  }
  ecosystemVolumeUsdCents = Math.max(0, ecosystemVolumeUsdCents + negativeVolumeAdj)

  let committedUsdCents = 0
  for (const req of input.requests) {
    if (req.status === "approved") committedUsdCents += req.amountUsdCents
  }

  // Only active Core members hold voting weight (inactive/Crew credits stay visible historically but hold 0 quorum).
  let totalWeightUsdCents = 0
  const weightByHandle = new Map<string, number>()
  for (const acc of byHandle.values()) {
    const netContrib = Math.max(0, acc.contributedUsdCents)
    if (acc.isActiveCore && netContrib > 0) {
      totalWeightUsdCents += netContrib
      weightByHandle.set(acc.handle, netContrib)
    } else {
      weightByHandle.set(acc.handle, 0)
    }
  }

  const contributors: TreasuryContributor[] = [...byHandle.values()]
    .map((acc) => {
      const contributed = Math.max(0, acc.contributedUsdCents)
      const weight = acc.isActiveCore ? contributed : 0
      return {
        handle: acc.handle,
        displayName: acc.displayName,
        initiatives: [...acc.initiatives].sort(),
        ecosystemVolumeUsdCents: Math.max(0, acc.ecosystemVolumeUsdCents),
        pendingEcosystemVolumeUsdCents: Math.max(0, acc.pendingEcosystemVolumeUsdCents),
        contributedUsdCents: contributed,
        pendingContributedUsdCents: Math.max(0, acc.pendingContributedUsdCents),
        weightShareBps: shareBps(weight, totalWeightUsdCents),
      }
    })
    .sort((a, b) => {
      if (b.contributedUsdCents !== a.contributedUsdCents)
        return b.contributedUsdCents - a.contributedUsdCents
      if (b.pendingContributedUsdCents !== a.pendingContributedUsdCents)
        return b.pendingContributedUsdCents - a.pendingContributedUsdCents
      if (b.ecosystemVolumeUsdCents !== a.ecosystemVolumeUsdCents)
        return b.ecosystemVolumeUsdCents - a.ecosystemVolumeUsdCents
      return a.handle.localeCompare(b.handle)
    })

  return {
    totals: {
      ecosystemVolumeUsdCents,
      pendingEcosystemVolumeUsdCents,
      totalInflowUsdCents,
      totalOutflowUsdCents,
      balanceUsdCents,
      committedUsdCents,
      availableUsdCents: balanceUsdCents - committedUsdCents,
      pendingInflowUsdCents,
      totalWeightUsdCents,
    },
    contributors,
    weightByHandle,
  }
}

export function canCancelRequest(input: {
  status: TreasuryRequestStatus
  requesterHandle: string
  viewerHandle: string
  viewerIsAdmin: boolean
}): boolean {
  if (input.status === "open") {
    return input.viewerIsAdmin || input.requesterHandle === input.viewerHandle
  }
  if (input.status === "approved") {
    return input.viewerIsAdmin
  }
  return false
}
