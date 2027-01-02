import { randomBytes } from "node:crypto"
import {
  TREASURY_IDEMPOTENCY_KEY_MAX,
  TREASURY_LEDGER_DEFAULT_LIMIT,
  type CreateTreasuryEntryRequest,
  type CreateTreasuryRequest,
  type DisburseTreasuryRequest,
  type SettleTreasuryEntryRequest,
  type TreasuryEntryCredit,
  type TreasuryEntrySummary,
  type TreasuryLedgerResponse,
  type TreasuryOverviewResponse,
  type TreasuryRequestMutationResponse,
  type TreasuryRequestSummary,
  type TreasuryStripeSnapshot,
  type TreasuryVoteSummary,
  type VoteTreasuryRequest,
} from "@crafter/contracts"
import {
  teamMemberships,
  treasuryEntries,
  treasuryEntryCredits,
  treasuryLedgerState,
  treasuryRequests,
  treasuryVotes,
} from "@crafter/db/schema"
import { desc, eq, inArray, sql } from "drizzle-orm"

import { createSignal, getDb, type SignalViewerRecord } from "./signals"
import { webBaseUrl } from "./signals-policy"
import {
  TREASURY_ENTITY_NAME,
  TREASURY_GOVERNANCE_NOTE,
  TreasuryError,
  canCancelRequest,
  canReadTreasury,
  computeTreasuryRollup,
  entryPayloadHash,
  evaluateRequestVotes,
  isTreasuryAdmin,
  normalizeEntryCredits,
  shareBps,
  treasuryDenied,
  validateCreateEntry,
} from "./treasury-policy"

const STRIPE_CACHE_MS = 60_000
const STRIPE_TIMEOUT_MS = 4_000

let stripeCache: { value: TreasuryStripeSnapshot | null; expiresAt: number } | null = null

function makeId(prefix: "tre" | "treq"): string {
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
  const bytes = randomBytes(12)
  let out = ""
  for (const b of bytes) out += alphabet[b % alphabet.length]
  return `${prefix}_${out}`
}

function iso(value: string | Date): string {
  return typeof value === "string" ? new Date(value).toISOString() : value.toISOString()
}

function isoOrNull(value: string | Date | null): string | null {
  return value ? iso(value) : null
}

function requireIdempotencyKey(raw: string | null | undefined): string {
  const trimmed = raw?.trim()
  if (!trimmed) {
    throw new TreasuryError(
      400,
      "idempotency_key_required",
      "An Idempotency-Key header is required when recording a treasury entry.",
    )
  }
  if (trimmed.length > TREASURY_IDEMPOTENCY_KEY_MAX || !/^\P{Cc}+$/u.test(trimmed)) {
    throw new TreasuryError(400, "validation_error", "Invalid Idempotency-Key header.")
  }
  return trimmed
}

export function requireTreasuryViewer(
  viewer: SignalViewerRecord,
  access: "read" | "write",
): SignalViewerRecord {
  if (!canReadTreasury(viewer)) throw treasuryDenied(access)
  return viewer
}

export function requireTreasuryAdmin(viewer: SignalViewerRecord): SignalViewerRecord {
  if (!isTreasuryAdmin(viewer)) throw treasuryDenied("write")
  return viewer
}

/**
 * Acquires an exclusive row lock on the singleton `treasury_ledger_state` row as statement #1
 * of a `db.batch([...])` transaction. Subsequent statements in the batch execute sequentially
 * inside the same PostgreSQL `READ COMMITTED` transaction and therefore receive a fresh
 * post-lock MVCC snapshot that observes all previously committed writes.
 */
function lockLedgerStmt(db: DbLike, now: string) {
  return db
    .update(treasuryLedgerState)
    .set({
      version: sql`${treasuryLedgerState.version} + 1`,
      updatedAt: now,
    })
    .where(eq(treasuryLedgerState.id, 1))
}

/**
 * Optional read-only live Stripe balance check using a balance:read-only key.
 * Never returns PII or identity fields; degrades softly to null when unconfigured or unreachable.
 */
async function fetchStripeBalanceLive(): Promise<TreasuryStripeSnapshot | null> {
  const key = process.env.STRIPE_TREASURY_KEY?.trim()
  if (!key) return null
  const now = Date.now()
  if (stripeCache && stripeCache.expiresAt > now) return stripeCache.value
  try {
    const res = await fetch("https://api.stripe.com/v1/balance", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS),
    })
    if (!res.ok) {
      stripeCache = { value: null, expiresAt: now + 15_000 }
      return null
    }
    const body = (await res.json()) as {
      available?: Array<{ amount?: number; currency?: string }>
      pending?: Array<{ amount?: number; currency?: string }>
    }
    const sumUsd = (items?: Array<{ amount?: number; currency?: string }>) =>
      (items ?? [])
        .filter((item) => item.currency === "usd" && typeof item.amount === "number")
        .reduce((acc, item) => acc + Math.trunc(item.amount ?? 0), 0)
    const snapshot: TreasuryStripeSnapshot = {
      availableUsdCents: sumUsd(body.available),
      pendingUsdCents: sumUsd(body.pending),
      fetchedAt: new Date().toISOString(),
    }
    stripeCache = { value: snapshot, expiresAt: now + STRIPE_CACHE_MS }
    return snapshot
  } catch {
    stripeCache = { value: null, expiresAt: now + 15_000 }
    return null
  }
}

type DbLike = ReturnType<typeof getDb>

async function loadState(db: DbLike) {
  const [members, rawEntries, rawCredits, rawRequests, rawVotes] = await Promise.all([
    db
      .select({
        handle: teamMemberships.handle,
        displayName: teamMemberships.displayName,
        active: teamMemberships.active,
        role: teamMemberships.role,
        scopes: teamMemberships.scopes,
      })
      .from(teamMemberships),
    db
      .select()
      .from(treasuryEntries)
      .orderBy(desc(treasuryEntries.occurredAt), desc(treasuryEntries.createdAt)),
    db.select().from(treasuryEntryCredits),
    db.select().from(treasuryRequests).orderBy(desc(treasuryRequests.createdAt)),
    db.select().from(treasuryVotes).orderBy(desc(treasuryVotes.votedAt)),
  ])

  const displayByHandle = new Map(members.map((m) => [m.handle, m.displayName]))
  const creditsByEntry = new Map<string, TreasuryEntryCredit[]>()
  for (const row of rawCredits) {
    const list = creditsByEntry.get(row.entryId) ?? []
    list.push({
      memberHandle: row.memberHandle,
      displayName: displayByHandle.get(row.memberHandle) ?? row.memberHandle,
      amountUsdCents: row.amountUsdCents,
      initiativeNetUsdCents: row.initiativeNetUsdCents,
    })
    creditsByEntry.set(row.entryId, list)
  }

  const disbursementByRequest = new Map<string, string>()
  const entries: TreasuryEntrySummary[] = rawEntries.map((row) => {
    if (row.requestId) disbursementByRequest.set(row.requestId, row.id)
    return {
      id: row.id,
      kind: row.kind as TreasuryEntrySummary["kind"],
      status: row.status as TreasuryEntrySummary["status"],
      amountUsdCents: row.amountUsdCents,
      initiativeNetUsdCents: row.initiativeNetUsdCents,
      initiative: row.initiative,
      rule: row.rule as TreasuryEntrySummary["rule"],
      source: row.source as TreasuryEntrySummary["source"],
      note: row.note,
      evidenceRef: row.evidenceRef,
      requestId: row.requestId,
      credits: (creditsByEntry.get(row.id) ?? []).sort((a, b) =>
        a.memberHandle.localeCompare(b.memberHandle),
      ),
      recordedBy: row.recordedBy,
      occurredAt: iso(row.occurredAt),
      settledAt: isoOrNull(row.settledAt),
      createdAt: iso(row.createdAt),
    }
  })

  const votesByRequest = new Map<string, TreasuryVoteSummary[]>()
  for (const row of rawVotes) {
    const list = votesByRequest.get(row.requestId) ?? []
    list.push({
      memberHandle: row.memberHandle,
      displayName: displayByHandle.get(row.memberHandle) ?? row.memberHandle,
      vote: row.vote as TreasuryVoteSummary["vote"],
      weightUsdCents: row.weightUsdCents,
      note: row.note,
      votedAt: iso(row.votedAt),
    })
    votesByRequest.set(row.requestId, list)
  }

  const projectRequest = (
    row: (typeof rawRequests)[number],
    viewerHandle: string,
  ): TreasuryRequestSummary => {
    const votes = votesByRequest.get(row.id) ?? []
    const evalResult = evaluateRequestVotes(row.totalWeightSnapshotUsdCents, votes)
    const viewerVote = votes.find((v) => v.memberHandle === viewerHandle)?.vote ?? null
    return {
      id: row.id,
      requesterHandle: row.requesterHandle,
      requesterName: displayByHandle.get(row.requesterHandle) ?? row.requesterHandle,
      title: row.title,
      purpose: row.purpose,
      category: row.category as TreasuryRequestSummary["category"],
      amountUsdCents: row.amountUsdCents,
      evidenceUrl: row.evidenceUrl,
      status: row.status as TreasuryRequestSummary["status"],
      signalId: row.signalId,
      totalWeightSnapshotUsdCents: row.totalWeightSnapshotUsdCents,
      requiredWeightUsdCents: evalResult.requiredWeightUsdCents,
      approveWeightUsdCents: evalResult.approveWeightUsdCents,
      rejectWeightUsdCents: evalResult.rejectWeightUsdCents,
      approveShareBps: evalResult.approveShareBps,
      rejectShareBps: evalResult.rejectShareBps,
      votes,
      viewerVote,
      decidedAt: isoOrNull(row.decidedAt),
      disbursedAt: isoOrNull(row.disbursedAt),
      disbursementEntryId: disbursementByRequest.get(row.id) ?? null,
      createdAt: iso(row.createdAt),
    }
  }

  return { members, entries, rawEntries, rawRequests, projectRequest }
}

async function ensureMembersExist(db: DbLike, handles: readonly string[]): Promise<void> {
  if (handles.length === 0) return
  const rows = await db
    .select({ handle: teamMemberships.handle })
    .from(teamMemberships)
    .where(inArray(teamMemberships.handle, [...handles]))
  const found = new Set(rows.map((r) => r.handle))
  for (const h of handles) {
    if (!found.has(h)) {
      throw new TreasuryError(400, "unknown_member", `Unknown team member handle: @${h}.`)
    }
  }
}

export async function getTreasuryOverview(
  viewer: SignalViewerRecord,
): Promise<TreasuryOverviewResponse> {
  requireTreasuryViewer(viewer, "read")
  const db = getDb()
  const [{ members, entries, rawRequests, projectRequest }, stripeLive] = await Promise.all([
    loadState(db),
    fetchStripeBalanceLive(),
  ])
  const requests = rawRequests.map((r) => projectRequest(r, viewer.handle))
  const rollup = computeTreasuryRollup({ members, entries, requests })
  const viewerWeight = rollup.weightByHandle.get(viewer.handle) ?? 0

  return {
    viewer: {
      handle: viewer.handle,
      canRecord: isTreasuryAdmin(viewer),
      weightUsdCents: viewerWeight,
      weightShareBps: shareBps(viewerWeight, rollup.totals.totalWeightUsdCents),
    },
    entity: {
      name: TREASURY_ENTITY_NAME,
      governanceNote: TREASURY_GOVERNANCE_NOTE,
    },
    totals: rollup.totals,
    stripeLive,
    contributors: rollup.contributors,
    requests: requests.slice(0, 50),
    entries: entries.slice(0, 100),
  }
}

export async function listTreasuryLedger(
  viewer: SignalViewerRecord,
  limit = TREASURY_LEDGER_DEFAULT_LIMIT,
): Promise<TreasuryLedgerResponse> {
  requireTreasuryViewer(viewer, "read")
  const db = getDb()
  const { entries } = await loadState(db)
  return { entries: entries.slice(0, limit) }
}

export async function recordTreasuryEntry(
  viewer: SignalViewerRecord,
  input: CreateTreasuryEntryRequest,
  rawIdempotencyKey: string | null | undefined,
): Promise<{ entry: TreasuryEntrySummary; replayed: boolean }> {
  requireTreasuryAdmin(viewer)
  const idempotencyKey = requireIdempotencyKey(rawIdempotencyKey)
  const credits = validateCreateEntry(input)
  const payloadHash = entryPayloadHash(input, credits)
  const db = getDb()

  await ensureMembersExist(
    db,
    credits.map((c) => c.memberHandle),
  )

  const id = makeId("tre")
  const now = new Date().toISOString()
  const occurredAt = input.occurredAt ? new Date(input.occurredAt).toISOString() : now
  const settledAt = input.status === "settled" ? now : null
  const creditsJson = JSON.stringify(credits)
  const enforceUncommittedBalance = input.status === "settled" && input.amountUsdCents < 0
  const hasNegativeCredits = credits.some((c) => c.amountUsdCents < 0)

  // Statement 1 acquires exclusive lock on treasury_ledger_state; Statement 2 runs with a fresh
  // post-lock READ COMMITTED snapshot inside the same atomic neon-http batch transaction.
  const [, mutationRes] = await db.batch([
    lockLedgerStmt(db, now),
    db.execute(sql`
      with existing_idem as (
        select id, request_hash
        from treasury_entries
        where idempotency_key = ${idempotencyKey}
        limit 1
      ),
      credit_bounds as (
        select
          bool_and(
            coalesce((
              select sum(ec.amount_usd_cents)
              from treasury_entry_credits ec
              join treasury_entries te on te.id = ec.entry_id and te.status = 'settled'
              where ec.member_handle = c."memberHandle"
            ), 0) + c."amountUsdCents" >= 0
          ) as ok
        from jsonb_to_recordset(${creditsJson}::jsonb) as c(
          "memberHandle" text,
          "amountUsdCents" integer,
          "initiativeNetUsdCents" integer
        )
        where c."amountUsdCents" < 0
      ),
      inserted as (
        insert into treasury_entries (
          id, kind, status, amount_usd_cents, initiative_net_usd_cents,
          initiative, rule, source, note, evidence_ref, idempotency_key, request_hash,
          request_id, recorded_by, occurred_at, settled_at
        )
        select
          ${id}, ${input.kind}, ${input.status}, ${input.amountUsdCents}, ${input.initiativeNetUsdCents},
          ${input.initiative}, ${input.rule}, ${input.source}, ${input.note ?? null}, ${input.evidenceRef ?? null},
          ${idempotencyKey}, ${payloadHash},
          null, ${viewer.handle}, ${occurredAt}::timestamptz, ${settledAt}::timestamptz
        where not exists (select 1 from existing_idem)
          and (
            not ${enforceUncommittedBalance}::boolean
            or (
              coalesce((select sum(amount_usd_cents) from treasury_entries where status = 'settled'), 0)
              - coalesce((select sum(amount_usd_cents) from treasury_requests where status = 'approved'), 0)
              + ${input.amountUsdCents}
            ) >= 0
          )
          and (
            not ${hasNegativeCredits}::boolean
            or coalesce((select ok from credit_bounds), false)
          )
        returning id
      ),
      inserted_credits as (
        insert into treasury_entry_credits (entry_id, member_handle, amount_usd_cents, initiative_net_usd_cents)
        select
          ins.id,
          c."memberHandle",
          c."amountUsdCents",
          c."initiativeNetUsdCents"
        from inserted ins
        cross join jsonb_to_recordset(${creditsJson}::jsonb) as c(
          "memberHandle" text,
          "amountUsdCents" integer,
          "initiativeNetUsdCents" integer
        )
        returning entry_id
      )
      select
        (select id from existing_idem limit 1) as existing_id,
        (select request_hash from existing_idem limit 1) as existing_hash,
        (select id from inserted limit 1) as inserted_id,
        coalesce((select ok from credit_bounds), true) as credit_bounds_ok
    `),
  ])

  const row = (mutationRes.rows?.[0] ?? {}) as {
    existing_id?: string | null
    existing_hash?: string | null
    inserted_id?: string | null
    credit_bounds_ok?: boolean
  }

  if (row.existing_id) {
    if (row.existing_hash && row.existing_hash !== payloadHash) {
      throw new TreasuryError(
        409,
        "idempotency_conflict",
        "Idempotency-Key was already used with a different treasury entry payload.",
      )
    }
    const state = await loadState(db)
    const found = state.entries.find((e) => e.id === row.existing_id)
    if (found) return { entry: found, replayed: true }
  }
  if (!row.inserted_id) {
    if (row.credit_bounds_ok === false) {
      throw new TreasuryError(
        409,
        "invalid_reversal",
        "Reversal adjustment exceeds the contributor's existing settled attribution.",
      )
    }
    throw new TreasuryError(
      409,
      "insufficient_balance",
      "Uncommitted Treasury balance cannot go below $0.00.",
    )
  }

  const state = await loadState(db)
  const created = state.entries.find((e) => e.id === row.inserted_id)
  if (!created) throw new TreasuryError(404, "not_found", "Treasury entry not found.")
  return { entry: created, replayed: false }
}

export async function settleTreasuryEntry(
  viewer: SignalViewerRecord,
  entryId: string,
  input: SettleTreasuryEntryRequest,
): Promise<TreasuryEntrySummary> {
  requireTreasuryAdmin(viewer)
  const db = getDb()

  const [existing] = await db
    .select()
    .from(treasuryEntries)
    .where(eq(treasuryEntries.id, entryId))
    .limit(1)
  if (!existing) throw new TreasuryError(404, "not_found", "Treasury entry not found.")
  if (existing.status !== "pending") {
    throw new TreasuryError(409, "already_settled", "This treasury entry is already settled.")
  }

  const existingCredits = await db
    .select()
    .from(treasuryEntryCredits)
    .where(eq(treasuryEntryCredits.entryId, entryId))

  const nextAmount = input.amountUsdCents ?? existing.amountUsdCents
  const nextNet = input.initiativeNetUsdCents ?? existing.initiativeNetUsdCents
  let rawCredits = input.credits
  if (!rawCredits && existingCredits.length === 1) {
    rawCredits = [
      {
        memberHandle: existingCredits[0]!.memberHandle,
        amountUsdCents: nextAmount,
        initiativeNetUsdCents: nextNet,
      },
    ]
  } else if (!rawCredits && existingCredits.length > 1) {
    if (nextAmount !== existing.amountUsdCents || nextNet !== existing.initiativeNetUsdCents) {
      throw new TreasuryError(
        400,
        "validation_error",
        "Provide updated credits when changing amounts on a multi-contributor pending entry.",
      )
    }
    rawCredits = existingCredits.map((c) => ({
      memberHandle: c.memberHandle,
      amountUsdCents: c.amountUsdCents,
      initiativeNetUsdCents: c.initiativeNetUsdCents,
    }))
  }

  const normalizedCredits = normalizeEntryCredits({
    kind: existing.kind as TreasuryEntrySummary["kind"],
    rule: existing.rule as TreasuryEntrySummary["rule"],
    amountUsdCents: nextAmount,
    initiativeNetUsdCents: nextNet,
    credits: rawCredits,
  })

  await ensureMembersExist(
    db,
    normalizedCredits.map((c) => c.memberHandle),
  )

  const now = new Date().toISOString()
  const nextNote = input.note !== undefined ? input.note : existing.note
  const nextRef = input.evidenceRef !== undefined ? input.evidenceRef : existing.evidenceRef
  const creditsJson = JSON.stringify(normalizedCredits)

  // Ordered sequential statements inside one atomic neon-http batch transaction:
  // 1) lock singleton row
  // 2) transition pending -> settled (stamped with exact `now`)
  // 3) delete old credits ONLY if statement 2 stamped this exact transition
  // 4) insert replacement credits ONLY if statement 2 stamped this exact transition (no PK collision!)
  const [, settledRes] = await db.batch([
    lockLedgerStmt(db, now),
    db.execute(sql`
      update treasury_entries
      set
        status = 'settled',
        settled_at = ${now}::timestamptz,
        amount_usd_cents = ${nextAmount},
        initiative_net_usd_cents = ${nextNet},
        note = ${nextNote},
        evidence_ref = ${nextRef}
      where id = ${entryId}
        and status = 'pending'
      returning id
    `),
    db.execute(sql`
      delete from treasury_entry_credits
      where entry_id = ${entryId}
        and exists (
          select 1 from treasury_entries
          where id = ${entryId} and status = 'settled' and settled_at = ${now}::timestamptz
        )
    `),
    db.execute(sql`
      insert into treasury_entry_credits (entry_id, member_handle, amount_usd_cents, initiative_net_usd_cents)
      select
        e.id,
        c."memberHandle",
        c."amountUsdCents",
        c."initiativeNetUsdCents"
      from treasury_entries e
      cross join jsonb_to_recordset(${creditsJson}::jsonb) as c(
        "memberHandle" text,
        "amountUsdCents" integer,
        "initiativeNetUsdCents" integer
      )
      where e.id = ${entryId}
        and e.status = 'settled'
        and e.settled_at = ${now}::timestamptz
    `),
  ])

  if ((settledRes.rows?.length ?? 0) === 0) {
    throw new TreasuryError(409, "already_settled", "This treasury entry is already settled.")
  }

  const state = await loadState(db)
  const updated = state.entries.find((e) => e.id === entryId)
  if (!updated) throw new TreasuryError(404, "not_found", "Treasury entry not found.")
  return updated
}

export async function createTreasuryRequest(
  viewer: SignalViewerRecord,
  input: CreateTreasuryRequest,
  via: "web" | "cli" | "tui" | "mcp" = "web",
): Promise<TreasuryRequestMutationResponse> {
  requireTreasuryViewer(viewer, "write")
  const db = getDb()

  const requestId = makeId("treq")
  const now = new Date().toISOString()

  // Ordered batch: 1) lock singleton row -> 2) fresh snapshot of eligible Core electorate (matching isCoreSignalViewer: active + role='core' + scopes ? 'core').
  await db.batch([
    lockLedgerStmt(db, now),
    db.execute(sql`
      with electorate as (
        select
          tm.handle as member_handle,
          sum(c.amount_usd_cents)::int as weight_usd_cents
        from treasury_entry_credits c
        join treasury_entries e on e.id = c.entry_id and e.status = 'settled'
        join team_memberships tm
          on tm.handle = c.member_handle
          and tm.active = true
          and tm.role = 'core'
          and tm.scopes ? 'core'
        group by tm.handle
        having sum(c.amount_usd_cents) > 0
      ),
      inserted_req as (
        insert into treasury_requests (
          id, requester_handle, title, purpose, category, amount_usd_cents,
          evidence_url, status, signal_id, total_weight_snapshot_usd_cents,
          created_at, updated_at
        )
        select
          ${requestId}, ${viewer.handle}, ${input.title}, ${input.purpose}, ${input.category}, ${input.amountUsdCents},
          ${input.evidenceUrl ?? null}, 'open', null,
          coalesce((select sum(weight_usd_cents)::int from electorate), 0),
          ${now}::timestamptz, ${now}::timestamptz
        returning id
      )
      insert into treasury_request_electorate (request_id, member_handle, weight_usd_cents)
      select r.id, el.member_handle, el.weight_usd_cents
      from inserted_req r
      cross join electorate el
    `),
  ])

  if (input.notifyCore) {
    try {
      // Generic heads-up update so bot:kekito never receives amounts or purposes.
      const sourceUrl = `${webBaseUrl()}/es/signals?section=treasury`
      const signalRes = await createSignal(
        viewer,
        {
          toKind: "group",
          toTarget: "core",
          scope: "core",
          ask: "update",
          title: "Nueva solicitud en Crafter Commons Treasury",
          body: "Hay una solicitud de recursos lista para revisar y votar en Signals > Tesorería.",
          sourceUrl,
          via,
        },
        null,
      )
      await db
        .update(treasuryRequests)
        .set({ signalId: signalRes.signal.id, updatedAt: new Date().toISOString() })
        .where(eq(treasuryRequests.id, requestId))
    } catch {
      // A notification hiccup must never fail the treasury request itself.
    }
  }

  const nextState = await loadState(db)
  const created = nextState.rawRequests.find((r) => r.id === requestId)
  if (!created) throw new TreasuryError(404, "not_found", "Treasury request not found.")
  return { request: nextState.projectRequest(created, viewer.handle) }
}

export async function voteTreasuryRequest(
  viewer: SignalViewerRecord,
  requestId: string,
  input: VoteTreasuryRequest,
): Promise<TreasuryRequestMutationResponse> {
  requireTreasuryViewer(viewer, "write")
  const db = getDb()
  const now = new Date().toISOString()

  // Ordered statements inside one atomic neon-http batch transaction:
  // 1) lock singleton row -> fresh post-lock snapshot for all subsequent statements
  // 2) verify request is open, voter is in frozen electorate, and approval won't overcommit cash -> upsert ballot
  // 3) tally ALL ballots (including newly upserted ballot!) and transition status if quorum reached
  const [, voteRes] = await db.batch([
    lockLedgerStmt(db, now),
    db.execute(sql`
      with req as (
        select id, amount_usd_cents, total_weight_snapshot_usd_cents
        from treasury_requests
        where id = ${requestId} and status = 'open'
      ),
      eligible as (
        select e.weight_usd_cents
        from treasury_request_electorate e
        join req on req.id = e.request_id
        where e.member_handle = ${viewer.handle}
          and e.weight_usd_cents > 0
      ),
      pre_tally as (
        select
          req.id,
          req.amount_usd_cents,
          req.total_weight_snapshot_usd_cents as total_w,
          (floor(req.total_weight_snapshot_usd_cents / 2) + 1)::int as req_w,
          coalesce((
            select sum(weight_usd_cents)::int from treasury_votes
            where request_id = req.id and member_handle <> ${viewer.handle} and vote = 'approve'
          ), 0) + case when ${input.vote} = 'approve' then eligible.weight_usd_cents else 0 end as app_w,
          (
            coalesce((select sum(amount_usd_cents)::int from treasury_entries where status = 'settled'), 0)
            - coalesce((select sum(amount_usd_cents)::int from treasury_requests where status = 'approved'), 0)
          ) as available_cents,
          eligible.weight_usd_cents as voter_weight
        from req
        join eligible on true
      ),
      check_funding as (
        select
          *,
          (total_w > 0 and app_w >= req_w and available_cents < amount_usd_cents) as unfunded
        from pre_tally
      ),
      upserted as (
        insert into treasury_votes (request_id, member_handle, vote, weight_usd_cents, note, voted_at)
        select f.id, ${viewer.handle}, ${input.vote}, f.voter_weight, ${input.note ?? null}, ${now}::timestamptz
        from check_funding f
        where not f.unfunded
        on conflict (request_id, member_handle) do update
          set
            vote = excluded.vote,
            weight_usd_cents = excluded.weight_usd_cents,
            note = excluded.note,
            voted_at = excluded.voted_at
        returning request_id
      )
      select
        (select count(*)::int from req) as req_open,
        (select total_weight_snapshot_usd_cents from req limit 1) as total_w,
        (select count(*)::int from eligible) as is_eligible,
        (select unfunded from check_funding limit 1) as unfunded,
        (select count(*)::int from upserted) as voted
    `),
    db.execute(sql`
      with tally as (
        select
          tr.id,
          tr.total_weight_snapshot_usd_cents as total_w,
          (floor(tr.total_weight_snapshot_usd_cents / 2) + 1)::int as req_w,
          coalesce((select sum(weight_usd_cents)::int from treasury_votes where request_id = tr.id and vote = 'approve'), 0) as app_w,
          coalesce((select sum(weight_usd_cents)::int from treasury_votes where request_id = tr.id and vote = 'reject'), 0) as rej_w
        from treasury_requests tr
        where tr.id = ${requestId}
          and tr.status = 'open'
          and tr.total_weight_snapshot_usd_cents > 0
      )
      update treasury_requests tr
      set
        status = case
          when tally.app_w >= tally.req_w then 'approved'
          when tally.rej_w > 0 and (tally.total_w - tally.rej_w) < tally.req_w then 'rejected'
          else tr.status
        end,
        decided_at = case
          when tally.app_w >= tally.req_w or (tally.rej_w > 0 and (tally.total_w - tally.rej_w) < tally.req_w)
          then ${now}::timestamptz
          else tr.decided_at
        end,
        updated_at = ${now}::timestamptz
      from tally
      where tr.id = tally.id
        and (
          tally.app_w >= tally.req_w
          or (tally.rej_w > 0 and (tally.total_w - tally.rej_w) < tally.req_w)
        )
    `),
  ])

  const out = (voteRes.rows?.[0] ?? {}) as {
    req_open?: number
    total_w?: number | null
    is_eligible?: number
    unfunded?: boolean | null
    voted?: number
  }

  if (!out.req_open) {
    const [existing] = await db
      .select({ status: treasuryRequests.status })
      .from(treasuryRequests)
      .where(eq(treasuryRequests.id, requestId))
      .limit(1)
    if (!existing) throw new TreasuryError(404, "not_found", "Treasury request not found.")
    throw new TreasuryError(
      409,
      "request_closed",
      `This request is already ${existing.status} and cannot receive votes.`,
    )
  }
  if ((out.total_w ?? 0) <= 0) {
    throw new TreasuryError(
      409,
      "no_settled_treasury",
      "This request was opened with $0 settled Treasury weight. Open a new request after settling funds.",
    )
  }
  if (!out.is_eligible) {
    throw new TreasuryError(
      403,
      "no_treasury_weight",
      "Budget voting requires settled contributions recorded before this request opened.",
    )
  }
  if (out.unfunded) {
    throw new TreasuryError(
      409,
      "insufficient_balance",
      "Approving this request would exceed available uncommitted Treasury balance.",
    )
  }

  const nextState = await loadState(db)
  const updated = nextState.rawRequests.find((r) => r.id === requestId)
  if (!updated) throw new TreasuryError(404, "not_found", "Treasury request not found.")
  return { request: nextState.projectRequest(updated, viewer.handle) }
}

export async function disburseTreasuryRequest(
  viewer: SignalViewerRecord,
  requestId: string,
  input: DisburseTreasuryRequest,
): Promise<TreasuryRequestMutationResponse> {
  requireTreasuryAdmin(viewer)
  const db = getDb()

  const [reqRow] = await db
    .select()
    .from(treasuryRequests)
    .where(eq(treasuryRequests.id, requestId))
    .limit(1)
  if (!reqRow) throw new TreasuryError(404, "not_found", "Treasury request not found.")
  if (reqRow.status !== "approved") {
    throw new TreasuryError(
      409,
      "request_not_approved",
      `Only approved requests can be disbursed (current status: ${reqRow.status}).`,
    )
  }

  const entryId = makeId("tre")
  const now = new Date().toISOString()
  const slug = `req-${reqRow.id.slice(5)}`.toLowerCase()
  const note = input.note ?? `${reqRow.title} (requested by @${reqRow.requesterHandle})`
  const evidenceRef = (input.evidenceRef ?? reqRow.evidenceUrl ?? null)?.slice(0, 500) ?? null

  // Ordered batch: 1) lock singleton row -> 2) fresh post-lock snapshot checks approved status +
  // settled balance, transitions to disbursed, and records the linked outflow entry atomically.
  const [, result] = await db.batch([
    lockLedgerStmt(db, now),
    db.execute(sql`
      with locked as (
        update treasury_requests
        set status = 'disbursed', disbursed_at = ${now}::timestamptz, updated_at = ${now}::timestamptz
        where id = ${requestId}
          and status = 'approved'
          and (
            select coalesce(sum(amount_usd_cents), 0)
            from treasury_entries
            where status = 'settled'
          ) >= amount_usd_cents
        returning id, amount_usd_cents
      )
      insert into treasury_entries (
        id, kind, status, amount_usd_cents, initiative_net_usd_cents,
        initiative, rule, source, note, evidence_ref, idempotency_key, request_hash, request_id,
        recorded_by, occurred_at, settled_at
      )
      select
        ${entryId}, 'outflow', 'settled', -locked.amount_usd_cents, 0,
        ${slug}, 'approved_request', ${input.source}, ${note}, ${evidenceRef}, null, null, locked.id,
        ${viewer.handle}, ${now}::timestamptz, ${now}::timestamptz
      from locked
      returning id
    `),
  ])

  if ((result.rows?.length ?? 0) === 0) {
    const [latest] = await db
      .select({ status: treasuryRequests.status })
      .from(treasuryRequests)
      .where(eq(treasuryRequests.id, requestId))
      .limit(1)
    if (!latest) throw new TreasuryError(404, "not_found", "Treasury request not found.")
    if (latest.status !== "approved") {
      throw new TreasuryError(
        409,
        "request_not_approved",
        `Only approved requests can be disbursed (current status: ${latest.status}).`,
      )
    }
    throw new TreasuryError(
      409,
      "insufficient_balance",
      "Settled Treasury balance is lower than the requested disbursement amount.",
    )
  }

  const nextState = await loadState(db)
  const updated = nextState.rawRequests.find((r) => r.id === requestId)
  const entry = nextState.entries.find((e) => e.id === entryId)
  if (!updated || !entry) throw new TreasuryError(404, "not_found", "Treasury request not found.")
  return {
    request: nextState.projectRequest(updated, viewer.handle),
    entry,
  }
}

export async function cancelTreasuryRequest(
  viewer: SignalViewerRecord,
  requestId: string,
): Promise<TreasuryRequestMutationResponse> {
  requireTreasuryViewer(viewer, "write")
  const db = getDb()

  const [reqRow] = await db
    .select()
    .from(treasuryRequests)
    .where(eq(treasuryRequests.id, requestId))
    .limit(1)
  if (!reqRow) throw new TreasuryError(404, "not_found", "Treasury request not found.")

  const admin = isTreasuryAdmin(viewer)
  if (
    !canCancelRequest({
      status: reqRow.status as TreasuryRequestSummary["status"],
      requesterHandle: reqRow.requesterHandle,
      viewerHandle: viewer.handle,
      viewerIsAdmin: admin,
    })
  ) {
    throw new TreasuryError(
      403,
      "forbidden",
      "Only the requester (while open) or a treasury admin can cancel this request.",
    )
  }

  const now = new Date().toISOString()
  const [, res] = await db.batch([
    lockLedgerStmt(db, now),
    db.execute(sql`
      update treasury_requests
      set
        status = 'cancelled',
        decided_at = coalesce(decided_at, ${now}::timestamptz),
        updated_at = ${now}::timestamptz
      where id = ${requestId}
        and (
          status = 'open'
          or (${admin}::boolean and status = 'approved')
        )
      returning id
    `),
  ])

  if ((res.rows?.length ?? 0) === 0) {
    throw new TreasuryError(
      409,
      "request_closed",
      "This request changed state and could not be cancelled.",
    )
  }

  const nextState = await loadState(db)
  const updated = nextState.rawRequests.find((r) => r.id === requestId)
  if (!updated) throw new TreasuryError(404, "not_found", "Treasury request not found.")
  return { request: nextState.projectRequest(updated, viewer.handle) }
}
