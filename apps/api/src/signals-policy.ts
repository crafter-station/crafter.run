import type {
  SignalAction,
  SignalAsk,
  SignalDeltaItem,
  SignalEffectiveStatus,
  SignalEventKind,
  SignalParticipantStatus,
  SignalRoutingMode,
  SignalScope,
  SignalStatus,
  SignalSummary,
  SignalToKind,
  SignalVia,
} from "@crafter/contracts"

/** Two work mornings for the furthest time zone, so nobody objects while asleep. */
export const MIN_OBJECT_WINDOW_MS = 48 * 60 * 60 * 1000
/** Slack for clock skew between the client and the database. */
export const OBJECT_WINDOW_TOLERANCE_MS = 30 * 60 * 1000
export const MIN_OBJECT_DUE_MS = MIN_OBJECT_WINDOW_MS - OBJECT_WINDOW_TOLERANCE_MS
export const MAX_INBOX_EVENTS = 30
export const MAX_CLOSED_SIGNALS = 50
export const MAX_UPDATE_SIGNALS = 50

const terminalStatuses = new Set<SignalEffectiveStatus>(["done", "declined", "cancelled", "fixed"])
const finalStatuses = new Set<SignalStatus>(["done", "declined", "cancelled"])
const responses = new Set<SignalEventKind>(["ack", "pass", "object"])

export type PolicySignal = {
  id: string
  authorId: string
  scope: SignalScope
  audienceIds: readonly string[]
  toKind: SignalToKind
  toTarget: string
  ask: SignalAsk
  title: string
  body: string | null
  sourceUrl: string | null
  dueAt: string | null
  ownerId: string | null
  leaseUntil: string | null
  status: SignalStatus
  resolutionNote: string | null
  version: number
  attachmentCount?: number
  createdAt: string
  updatedAt: string
}

export type PolicyEvent = {
  id?: string
  seq: number
  signalId: string
  actorId: string
  kind: SignalEventKind
  via: SignalVia
  note: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

export type PolicyMember = {
  handle: string
  displayName: string
  phoneE164?: string | null
  active?: boolean
  scopes?: readonly string[]
}

export type PolicyCounts = SignalSummary["counts"]

export type PolicyViewer = {
  clerkUserId: string
  active: boolean
  scopes: readonly string[]
  lastCursorSeq: number
}

export type SignalWithEvents = { signal: PolicySignal; events: readonly PolicyEvent[] }

export type InboxProjection = {
  teToca: SignalSummary[]
  updates: SignalSummary[]
  abiertos: SignalSummary[]
  esperando: SignalSummary[]
  cerradas: SignalSummary[]
  deltaSinceCursor: SignalDeltaItem[]
  cursorSeq: number
}

export function isTerminalStatus(status: SignalEffectiveStatus): boolean {
  return terminalStatuses.has(status)
}

/** `core` covers `core` and every `crew:*` area; a crew area only covers itself. */
export function hasScope(viewerScopes: readonly string[], scope: SignalScope | string): boolean {
  if (viewerScopes.includes(scope)) return true
  return scope.startsWith("crew:") && viewerScopes.includes("core")
}

export function computeRoutingMode(toKind: SignalToKind, ask: SignalAsk): SignalRoutingMode {
  if (toKind === "user") return "unicast"
  return ask === "do" ? "anycast" : "multicast"
}

export const SIGNALS_BOT_ID = "bot:kekito"
export const SIGNALS_BOT_HANDLE = "kekito"
export const SIGNALS_BOT_NAME = "Kekito"

export function isSignalsBot(id: string | null | undefined): boolean {
  return id === SIGNALS_BOT_ID
}

/** Default visibility is the participants: author, owner, and audience. Scope is only a ceiling. */
export function canSeeSignal(
  viewer: Pick<PolicyViewer, "clerkUserId" | "active" | "scopes">,
  signal: Pick<PolicySignal, "authorId" | "ownerId" | "audienceIds" | "scope"> & {
    toKind?: string
    toTarget?: string
  },
): boolean {
  if (!viewer.active) return false
  if (!hasScope(viewer.scopes, signal.scope)) return false
  const id = viewer.clerkUserId
  if (isSignalsBot(id))
    return (
      signal.scope === "core" &&
      (signal.authorId === id || (signal.toKind === "group" && signal.toTarget === "core"))
    )
  return id === signal.authorId || id === signal.ownerId || signal.audienceIds.includes(id)
}

export function canTargetMember(
  scope: SignalScope,
  target: { active: boolean; scopes: readonly string[] },
): boolean {
  return target.active && hasScope(target.scopes, scope)
}

function time(value: string): number {
  return new Date(value).getTime()
}

export function computeEffectiveStatus(
  signal: Pick<PolicySignal, "status" | "ask" | "dueAt" | "leaseUntil">,
  events: readonly Pick<PolicyEvent, "kind">[],
  now: Date,
): SignalEffectiveStatus {
  if (finalStatuses.has(signal.status)) return signal.status
  if (signal.ask === "update" || signal.dueAt === null) return signal.status
  const at = now.getTime()
  if (
    signal.ask === "object" &&
    at > time(signal.dueAt) &&
    !events.some((e) => e.kind === "object")
  )
    return "fixed"
  if (signal.status === "accepted" && signal.leaseUntil !== null && at > time(signal.leaseUntil))
    return "expired"
  if (signal.status === "open" && at > time(signal.dueAt)) return "expired"
  return signal.status
}

export function buildWaUrl(
  phoneE164: string | null | undefined,
  title: string,
  signalUrl: string,
): string | null {
  const digits = (phoneE164 ?? "").replace(/\D/g, "")
  if (!digits) return null
  return `https://wa.me/${digits}?text=${encodeURIComponent(`${title}\n${signalUrl}`)}`
}

export function signalWebUrl(webBaseUrl: string, id: string): string {
  return `${webBaseUrl.replace(/\/+$/, "")}/signals?signal=${encodeURIComponent(id)}`
}

/** Hosts whose `/core/meetings` links are trusted, in addition to whatever `WEB_URL` points at. */
const CORE_MEETING_HOSTS = ["crafter.run", "www.crafter.run"] as const

/** The public web origin. One definition, so links and their checks can never drift apart. */
export function webBaseUrl(): string {
  return process.env.WEB_URL ?? "https://crafter.run"
}

function parseSourceUrl(sourceUrl: string | null): URL | null {
  if (sourceUrl === null) return null
  let url: URL
  try {
    url = new URL(sourceUrl)
  } catch {
    return null
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null
  return url
}

function isOwnWebHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  const configured = parseSourceUrl(webBaseUrl())?.hostname.toLowerCase()
  if (configured !== undefined && host === configured) return true
  return (CORE_MEETING_HOSTS as readonly string[]).includes(host)
}

/**
 * A meeting link only counts when it lives on our own site. A foreign URL carrying `?meeting=` or a
 * `/core/meetings/` path is someone else's page and proves nothing about our meetings.
 */
export function isCoreMeetingSourceUrl(sourceUrl: string | null): boolean {
  const url = parseSourceUrl(sourceUrl)
  if (url === null || !isOwnWebHost(url.hostname)) return false
  const meeting = url.searchParams.get("meeting")
  if (meeting !== null && meeting.trim().length > 0) return true
  return url.pathname.includes("/core/meetings/")
}

/**
 * Both link shapes point at one meeting: the native `?section=meetings&meeting=<slug>` and the
 * legacy `/core/meetings/<slug>` path.
 */
export function matchesMeetingSourceUrl(sourceUrl: string | null, slug: string): boolean {
  const url = parseSourceUrl(sourceUrl)
  if (url === null || !isOwnWebHost(url.hostname)) return false
  if (url.searchParams.get("meeting") === slug) return true
  const pathname = url.pathname.replace(/\/+$/, "")
  return pathname === `/core/meetings/${slug}` || pathname.endsWith(`/core/meetings/${slug}`)
}

export function participantStatus(
  actorId: string,
  events: readonly Pick<PolicyEvent, "actorId" | "kind">[],
): SignalParticipantStatus {
  const response = events.find((event) => event.actorId === actorId && responses.has(event.kind))
  if (!response) return "pending"
  return response.kind === "ack" ? "confirmed" : response.kind === "pass" ? "passed" : "objected"
}

export function responseCounts(
  signal: Pick<PolicySignal, "audienceIds">,
  events: readonly Pick<PolicyEvent, "actorId" | "kind">[],
): PolicyCounts {
  const audience = new Set(signal.audienceIds)
  const responded = new Map<string, SignalEventKind>()
  const seen = new Set<string>()
  for (const event of events) {
    if (!audience.has(event.actorId)) continue
    if (event.kind === "seen") seen.add(event.actorId)
    if (responses.has(event.kind) && !responded.has(event.actorId))
      responded.set(event.actorId, event.kind)
  }
  const count = (kind: SignalEventKind) =>
    [...responded.values()].filter((value) => value === kind).length
  return {
    total: audience.size,
    confirmed: count("ack"),
    passed: count("pass"),
    objected: count("object"),
    seen: seen.size,
    pending: audience.size - responded.size,
  }
}

function isParticipant(viewer: PolicyViewer, signal: PolicySignal): boolean {
  if (isSignalsBot(viewer.clerkUserId)) return canSeeSignal(viewer, signal)
  return (
    viewer.clerkUserId === signal.authorId ||
    viewer.clerkUserId === signal.ownerId ||
    signal.audienceIds.includes(viewer.clerkUserId)
  )
}

function needsViewerAction(
  viewer: PolicyViewer,
  signal: PolicySignal,
  events: readonly PolicyEvent[],
  effectiveStatus: SignalEffectiveStatus,
): boolean {
  const id = viewer.clerkUserId
  const isAuthor = id === signal.authorId
  const inAudience = signal.audienceIds.includes(id)
  if (signal.ask === "update") return false
  if (isTerminalStatus(effectiveStatus)) return false
  if (signal.ask === "do") {
    if (signal.toKind === "user") return !isAuthor && signal.ownerId === id
    // A lapsed lease is expired and falls back to the group list, so it is not personal debt.
    if (effectiveStatus === "expired") return false
    return signal.ownerId === id && signal.status === "accepted"
  }
  if (!inAudience) return false
  if (signal.ask === "confirm") return participantStatus(id, events) === "pending"
  return !isAuthor && effectiveStatus === "open"
}

/** A number is only worth surfacing when that member can still see the signal today. */
export function waPhone(member: PolicyMember | undefined, scope: SignalScope): string | null {
  if (!member || member.active !== true || !member.scopes) return null
  if (!hasScope(member.scopes, scope)) return null
  return member.phoneE164 ?? null
}

export function viewerLastSeenSeq(
  viewer: Pick<PolicyViewer, "clerkUserId">,
  events: readonly PolicyEvent[],
): number {
  let seq = 0
  for (const event of events)
    if (event.kind === "seen" && event.actorId === viewer.clerkUserId)
      seq = Math.max(seq, event.seq)
  return seq
}

const SYSTEM_SIGNAL_MEMBERS: Readonly<Record<string, PolicyMember>> = {
  "system:launches": {
    handle: "lanzamientos",
    displayName: "Lanzamientos",
    phoneE164: null,
    active: false,
    scopes: ["core"],
  },
  [SIGNALS_BOT_ID]: {
    handle: SIGNALS_BOT_HANDLE,
    displayName: SIGNALS_BOT_NAME,
    phoneE164: null,
    active: false,
    scopes: ["core"],
  },
}

export function resolvePolicyMember(
  membersByClerkId: Readonly<Record<string, PolicyMember>>,
  clerkUserId: string | null,
): PolicyMember | undefined {
  if (clerkUserId === null) return undefined
  return membersByClerkId[clerkUserId] ?? SYSTEM_SIGNAL_MEMBERS[clerkUserId]
}

export function projectSignalSummary(
  viewer: PolicyViewer,
  signal: PolicySignal,
  events: readonly PolicyEvent[],
  membersByClerkId: Readonly<Record<string, PolicyMember>>,
  webBaseUrl: string,
  now: Date,
): SignalSummary {
  const author = resolvePolicyMember(membersByClerkId, signal.authorId)
  const owner = resolvePolicyMember(membersByClerkId, signal.ownerId)
  const directRecipient =
    signal.toKind === "user" && signal.audienceIds.length === 1
      ? resolvePolicyMember(membersByClerkId, signal.audienceIds[0] ?? null)
      : undefined
  const effectiveStatus = computeEffectiveStatus(signal, events, now)
  const id = viewer.clerkUserId
  return {
    id: signal.id,
    authorHandle: author?.handle ?? "unknown",
    authorName: author?.displayName ?? "Unknown member",
    scope: signal.scope,
    toKind: signal.toKind,
    toTarget: signal.toTarget,
    routingMode: computeRoutingMode(signal.toKind, signal.ask),
    ask: signal.ask,
    title: signal.title,
    body: signal.body,
    sourceUrl: isSignalsBot(id) ? null : signal.sourceUrl,
    dueAt: signal.dueAt === null ? null : new Date(signal.dueAt).toISOString(),
    ownerHandle: signal.ownerId === null ? null : (owner?.handle ?? null),
    ownerName: signal.ownerId === null ? null : (owner?.displayName ?? null),
    leaseUntil: signal.leaseUntil === null ? null : new Date(signal.leaseUntil).toISOString(),
    status: signal.status,
    effectiveStatus,
    resolutionNote: signal.resolutionNote,
    version: signal.version,
    counts: responseCounts(signal, events),
    attachmentCount: isSignalsBot(id) ? 0 : (signal.attachmentCount ?? 0),
    viewerState: {
      seen: events.some((event) => event.actorId === id && event.kind === "seen"),
      myResponse:
        signal.ask === "update" || !signal.audienceIds.includes(id)
          ? null
          : participantStatus(id, events),
      isAuthor: id === signal.authorId,
      isOwner: id === signal.ownerId,
      isInAudience: signal.audienceIds.includes(id),
      needsAction: needsViewerAction(viewer, signal, events, effectiveStatus),
    },
    waUrl: isSignalsBot(id)
      ? null
      : buildWaUrl(
          waPhone(owner, signal.scope) ??
            waPhone(directRecipient, signal.scope) ??
            waPhone(author, signal.scope),
          signal.title,
          signalWebUrl(webBaseUrl, signal.id),
        ),
    createdAt: new Date(signal.createdAt).toISOString(),
    updatedAt: new Date(signal.updatedAt).toISOString(),
  }
}

/**
 * `teToca` are the signals that need this viewer now, `updates` are zero-action announcements,
 * `abiertos` are anycast work anyone could take, `esperando` are the viewer's own signals still
 * moving, `cerradas` are finished.
 */
export function projectInbox(
  viewer: PolicyViewer,
  signalsWithEvents: readonly SignalWithEvents[],
  membersByClerkId: Readonly<Record<string, PolicyMember>>,
  webBaseUrl: string,
  now: Date = new Date(),
): InboxProjection {
  const teToca: SignalSummary[] = []
  const updates: SignalSummary[] = []
  const abiertos: SignalSummary[] = []
  const esperando: SignalSummary[] = []
  const cerradas: SignalSummary[] = []
  const empty: InboxProjection = {
    teToca,
    updates,
    abiertos,
    esperando,
    cerradas,
    deltaSinceCursor: [],
    cursorSeq: viewer.lastCursorSeq,
  }
  if (!viewer.active) return empty

  for (const { signal, events } of signalsWithEvents) {
    const summary = projectSignalSummary(viewer, signal, events, membersByClerkId, webBaseUrl, now)
    const effectiveStatus = summary.effectiveStatus
    const id = viewer.clerkUserId
    if (!isParticipant(viewer, signal)) continue
    if (signal.ask === "update") {
      if (!isTerminalStatus(effectiveStatus)) updates.push(summary)
      continue
    }
    if (isTerminalStatus(effectiveStatus)) {
      cerradas.push(summary)
      continue
    }
    if (isSignalsBot(id)) {
      if (signal.authorId === id) esperando.push(summary)
      else abiertos.push(summary)
      continue
    }
    const openAnycast =
      signal.ask === "do" &&
      signal.toKind === "group" &&
      signal.audienceIds.includes(id) &&
      signal.authorId !== id &&
      (signal.status === "open" || effectiveStatus === "expired")
    if (openAnycast) abiertos.push(summary)
    else if (summary.viewerState.needsAction) teToca.push(summary)
    if (signal.authorId === id) esperando.push(summary)
  }

  const byDue = (a: SignalSummary, b: SignalSummary) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")
  const byCreated = (a: SignalSummary, b: SignalSummary) => b.createdAt.localeCompare(a.createdAt)
  const byUpdated = (a: SignalSummary, b: SignalSummary) => b.updatedAt.localeCompare(a.updatedAt)

  const deltaSinceCursor: SignalDeltaItem[] = []
  for (const { signal, events } of signalsWithEvents) {
    if (isSignalsBot(viewer.clerkUserId) && !canSeeSignal(viewer, signal)) continue
    const floor = Math.max(viewer.lastCursorSeq, viewerLastSeenSeq(viewer, events))
    for (const event of events) {
      if (event.kind === "seen") continue
      if (event.actorId === viewer.clerkUserId) continue
      if (event.seq <= floor) continue
      const actor = isSignalsBot(event.actorId)
        ? resolvePolicyMember(membersByClerkId, event.actorId)
        : membersByClerkId[event.actorId]
      deltaSinceCursor.push({
        seq: event.seq,
        signalId: signal.id,
        signalTitle: signal.title,
        kind: event.kind,
        actorHandle: actor?.handle ?? "unknown",
        actorName: actor?.displayName ?? "Unknown member",
        note: event.note,
        createdAt: new Date(event.createdAt).toISOString(),
      })
    }
  }
  deltaSinceCursor.sort((a, b) => b.seq - a.seq)

  let cursorSeq = viewer.lastCursorSeq
  for (const { signal, events } of signalsWithEvents) {
    if (isSignalsBot(viewer.clerkUserId) && !canSeeSignal(viewer, signal)) continue
    for (const event of events) cursorSeq = Math.max(cursorSeq, event.seq)
  }

  return {
    teToca: teToca.sort(byDue),
    updates: updates.sort(byCreated).slice(0, MAX_UPDATE_SIGNALS),
    abiertos: abiertos.sort(byUpdated),
    esperando: esperando.sort(byDue),
    cerradas: cerradas.sort(byUpdated).slice(0, MAX_CLOSED_SIGNALS),
    deltaSinceCursor: deltaSinceCursor.slice(0, MAX_INBOX_EVENTS),
    cursorSeq,
  }
}

export type SignalTransitionPatch = {
  status?: SignalStatus
  ownerId?: string | null
  leaseUntil?: string | null
  resolutionNote?: string | null
  audienceIds?: string[]
  toKind?: SignalToKind
  toTarget?: string
}

export type SignalTransitionEvent = {
  kind: SignalEventKind
  note: string | null
  metadata: Record<string, unknown> | null
}

export type SignalTransitionInput = {
  signal: PolicySignal
  events: readonly PolicyEvent[]
  actorId: string
  action: SignalAction
  expectedVersion: number
  now: Date
  note?: string | null
  leaseUntil?: string | null
  target?: {
    clerkUserId: string
    handle: string
    active: boolean
    scopes: readonly string[]
  } | null
}

export type SignalTransitionResult =
  | { ok: true; patch: SignalTransitionPatch; event: SignalTransitionEvent }
  | { ok: false; status: 400 | 403 | 409; code: string; message: string }

function fail(status: 400 | 403 | 409, code: string, message: string): SignalTransitionResult {
  return { ok: false, status, code, message }
}

function cleanNote(note: string | null | undefined): string | null {
  const trimmed = (note ?? "").trim()
  return trimmed ? trimmed : null
}

/**
 * Every mutation goes through here before touching the database: version, terminal state, then
 * who may do the action. `pass` never reassigns; only the author assigns.
 */
export function validateSignalTransition(input: SignalTransitionInput): SignalTransitionResult {
  const { signal, events, actorId, action, expectedVersion, now } = input
  if (expectedVersion !== signal.version)
    return fail(
      409,
      "version_conflict",
      "This signal changed after it was loaded. Refresh it and try again.",
    )
  const effectiveStatus = computeEffectiveStatus(signal, events, now)
  const authorReassigningDeclined =
    action === "assign" &&
    signal.ask === "do" &&
    signal.status === "declined" &&
    actorId === signal.authorId
  if (isTerminalStatus(effectiveStatus) && !authorReassigningDeclined)
    return fail(400, "invalid_transition", "This signal is already closed.")

  const isAuthor = actorId === signal.authorId
  const inAudience = signal.audienceIds.includes(actorId)
  const note = cleanNote(input.note)

  switch (action) {
    case "cancel": {
      if (!isAuthor && !(isSignalsBot(signal.authorId) && inAudience))
        return fail(403, "forbidden", "Only the author can cancel a signal.")
      return { ok: true, patch: { status: "cancelled" }, event: event("cancel", note) }
    }
    case "assign": {
      if (!isAuthor) return fail(403, "forbidden", "Only the author can assign a signal.")
      if (signal.ask !== "do")
        return fail(400, "invalid_transition", "Only a do signal can be assigned.")
      if (!input.target)
        return fail(400, "invalid_transition", "Provide the handle to assign this signal to.")
      if (!canTargetMember(signal.scope, input.target))
        return fail(403, "forbidden", "That member cannot receive a signal in this scope.")
      const audienceIds = signal.audienceIds.includes(input.target.clerkUserId)
        ? [...signal.audienceIds]
        : [...signal.audienceIds, input.target.clerkUserId]
      return {
        ok: true,
        patch: {
          status: "open",
          ownerId: input.target.clerkUserId,
          leaseUntil: null,
          resolutionNote: null,
          audienceIds,
          toKind: "user",
          toTarget: input.target.handle,
        },
        event: {
          kind: "assign",
          note,
          metadata: { assignTo: input.target.handle, clerkUserId: input.target.clerkUserId },
        },
      }
    }
    case "ack": {
      if (signal.ask !== "confirm")
        return fail(400, "invalid_transition", "Only a confirm signal can be acknowledged.")
      if (!inAudience)
        return fail(403, "forbidden", "Only the audience can acknowledge this signal.")
      const responded = new Set(
        events
          .filter(
            (event) => responses.has(event.kind) && signal.audienceIds.includes(event.actorId),
          )
          .map((event) => event.actorId),
      )
      responded.add(actorId)
      const complete = signal.audienceIds.every((member) => responded.has(member))
      return {
        ok: true,
        patch: complete ? { status: "done" } : {},
        event: event("ack", note),
      }
    }
    case "pass": {
      if (signal.ask === "confirm") {
        if (!inAudience) return fail(403, "forbidden", "Only the audience can pass on this signal.")
        const responded = new Set(
          events
            .filter(
              (event) => responses.has(event.kind) && signal.audienceIds.includes(event.actorId),
            )
            .map((event) => event.actorId),
        )
        responded.add(actorId)
        const complete = signal.audienceIds.every((member) => responded.has(member))
        return { ok: true, patch: complete ? { status: "done" } : {}, event: event("pass", note) }
      }
      if (signal.ask !== "do")
        return fail(
          400,
          "invalid_transition",
          signal.ask === "update"
            ? "An update signal does not take responses."
            : "An object signal cannot be passed.",
        )
      if (signal.toKind === "user") {
        if (signal.ownerId !== actorId)
          return fail(403, "forbidden", "Only the current assignee can pass on this signal.")
        if (!note) return fail(400, "note_required", "Explain why you cannot take this signal.")
        return {
          ok: true,
          patch: { status: "declined", resolutionNote: note },
          event: event("pass", note),
        }
      }
      if (signal.status !== "accepted" || signal.ownerId !== actorId)
        return fail(403, "forbidden", "Only the current owner can release this signal.")
      return {
        ok: true,
        patch: { status: "open", ownerId: null, leaseUntil: null },
        event: event("pass", note),
      }
    }
    case "take": {
      if (signal.ask !== "do")
        return fail(400, "invalid_transition", "Only a do signal can be taken.")
      if (signal.toKind === "user") {
        if (signal.ownerId !== actorId)
          return fail(403, "forbidden", "Only the current assignee can take this signal.")
        if (signal.status !== "open")
          return fail(400, "invalid_transition", "This signal was already taken.")
      } else {
        if (!inAudience) return fail(403, "forbidden", "Only the audience can take this signal.")
        const available = signal.status === "open" || effectiveStatus === "expired"
        if (!available)
          return fail(403, "forbidden", "Someone else is working on this signal right now.")
      }
      return {
        ok: true,
        patch: {
          status: "accepted",
          ownerId: actorId,
          leaseUntil: input.leaseUntil ?? signal.dueAt,
        },
        event: event("take", note),
      }
    }
    case "done": {
      if (signal.ask !== "do")
        return fail(400, "invalid_transition", "Only a do signal can be marked done.")
      if (signal.status === "open") {
        if (signal.ownerId !== actorId)
          return fail(403, "forbidden", "Only the current assignee can resolve this signal.")
      } else if (signal.status === "accepted") {
        if (signal.ownerId !== actorId && !isAuthor)
          return fail(403, "forbidden", "Only the owner or the author can resolve this signal.")
      }
      return {
        ok: true,
        patch: {
          status: "done",
          ownerId: signal.ownerId ?? actorId,
          resolutionNote: note,
        },
        event: event("done", note),
      }
    }
    case "object": {
      if (signal.ask !== "object")
        return fail(400, "invalid_transition", "Only an object signal accepts objections.")
      if (signal.dueAt === null || now.getTime() > time(signal.dueAt))
        return fail(400, "invalid_transition", "The objection window already closed.")
      if (!inAudience) return fail(403, "forbidden", "Only the audience can object.")
      if (!note) return fail(400, "note_required", "Explain why you object.")
      return {
        ok: true,
        patch: { status: "declined", resolutionNote: note },
        event: event("object", note),
      }
    }
    default:
      return fail(400, "invalid_transition", "Unsupported action.")
  }

  function event(kind: SignalEventKind, value: string | null): SignalTransitionEvent {
    return { kind, note: value, metadata: null }
  }
}
