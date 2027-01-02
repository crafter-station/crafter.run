import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { createSignalRequestSchema, signalSummarySchema } from "@crafter/contracts"
import { createDatabase } from "@crafter/db"
import { PgDialect } from "drizzle-orm/pg-core"

import * as auth from "../src/auth"
import app from "../src/index"
import * as store from "../src/signals"
import {
  SIGNALS_BOT_DAILY_LIMIT,
  generateSignalsBotToken,
  hashSignalsBotToken,
  isSignalsBotAuthorized,
  presentsSignalsBotToken,
} from "../src/signals-bot"
import {
  SIGNALS_BOT_ID,
  canSeeSignal,
  projectInbox,
  projectSignalSummary,
  validateSignalTransition,
  type PolicyEvent,
  type PolicyMember,
  type PolicySignal,
} from "../src/signals-policy"

const now = new Date("2027-01-01T12:00:00.000Z")
const due = "2027-01-04T12:00:00.000Z"
const bot = { clerkUserId: SIGNALS_BOT_ID, active: true, scopes: ["core"], lastCursorSeq: 0 }
const members: Record<string, PolicyMember> = {
  u_ana: {
    handle: "ana",
    displayName: "Ana",
    phoneE164: "+51999999999",
    active: true,
    scopes: ["core"],
  },
  u_beto: {
    handle: "beto",
    displayName: "Beto",
    phoneE164: "+51988888888",
    active: true,
    scopes: ["core"],
  },
}

function fixture(overrides: Partial<PolicySignal> = {}): PolicySignal {
  return {
    id: "sig_group001",
    authorId: "u_ana",
    scope: "core",
    audienceIds: ["u_beto"],
    toKind: "group",
    toTarget: "core",
    ask: "confirm",
    title: "Team sync",
    body: null,
    sourceUrl: null,
    dueAt: due,
    ownerId: null,
    leaseUntil: null,
    status: "open",
    resolutionNote: null,
    version: 1,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...overrides,
  }
}

const direct = fixture({
  id: "sig_direct01",
  toKind: "user",
  toTarget: "beto",
  ask: "do",
  ownerId: "u_beto",
  title: "Private request",
})
const filed = fixture({
  id: "sig_filed001",
  authorId: SIGNALS_BOT_ID,
  toKind: "user",
  toTarget: "beto",
  ask: "do",
  ownerId: "u_beto",
})

function created(signal: PolicySignal, seq: number): PolicyEvent {
  return {
    seq,
    signalId: signal.id,
    actorId: signal.authorId,
    kind: "created",
    via: "web",
    note: null,
    metadata: null,
    createdAt: now.toISOString(),
  }
}

const bearer = (token: string) =>
  new Request("http://localhost/", { headers: { authorization: `Bearer ${token}` } })

describe("bot token", () => {
  const token = generateSignalsBotToken()
  const hash = hashSignalsBotToken(token)

  test("only the token behind a configured hash passes", () => {
    expect(isSignalsBotAuthorized(bearer(token), hash)).toBe(true)
    expect(isSignalsBotAuthorized(bearer(token), `${"0".repeat(64)}, ${hash}`)).toBe(true)
    expect(isSignalsBotAuthorized(bearer(generateSignalsBotToken()), hash)).toBe(false)
  })

  test("missing or malformed configuration fails closed", () => {
    expect(isSignalsBotAuthorized(bearer(token), "")).toBe(false)
    expect(isSignalsBotAuthorized(bearer(token), token)).toBe(false)
    expect(isSignalsBotAuthorized(bearer(token), hash.slice(0, 32))).toBe(false)
    expect(isSignalsBotAuthorized(bearer("csbot_short"), hashSignalsBotToken("csbot_short"))).toBe(
      false,
    )
  })

  test("clerk tokens are not treated as bot tokens", () => {
    expect(presentsSignalsBotToken(bearer("eyJhbGciOi.payload.sig"))).toBe(false)
    expect(presentsSignalsBotToken(new Request("http://localhost/"))).toBe(false)
  })
})

describe("bot visibility", () => {
  test("sees Core group signals and its own, nothing else", () => {
    expect(canSeeSignal(bot, fixture())).toBe(true)
    expect(canSeeSignal(bot, filed)).toBe(true)
    expect(canSeeSignal(bot, direct)).toBe(false)
    expect(canSeeSignal(bot, { ...direct, audienceIds: [SIGNALS_BOT_ID] })).toBe(false)
    expect(canSeeSignal(bot, fixture({ scope: "crew:hack0", toTarget: "hack0" }))).toBe(false)
    expect(canSeeSignal(bot, { ...filed, scope: "crew:hack0" })).toBe(false)
    expect(canSeeSignal({ ...bot, active: false }, fixture())).toBe(false)
    const { toKind: _kind, toTarget: _target, ...partial } = fixture()
    expect(canSeeSignal(bot, partial)).toBe(false)
  })

  test("people keep participant-only visibility", () => {
    const outsider = { ...bot, clerkUserId: "u_other" }
    expect(canSeeSignal(outsider, fixture())).toBe(false)
    expect(canSeeSignal(outsider, filed)).toBe(false)
  })

  test("the inbox query filters in SQL before the limit", () => {
    const db = createDatabase("postgres://user:pass@localhost:5432/signals_test")
    const query = store.viewerSignalsQuery(db, bot, ["open"], 200, "action").toSQL()
    expect(query.sql).toContain(`"signals"."to_kind" = 'group'`)
    expect(query.sql).toContain(`"signals"."to_target" = 'core'`)
    expect(query.sql).not.toContain("@>")
    expect(query.params).toContain("core")
    expect(query.params).toContain(SIGNALS_BOT_ID)
    expect(query.params).not.toContain("crew:hack0")
  })

  test("the inbox lists group work and drops private signals and phone links", () => {
    const group = fixture({ sourceUrl: "https://wa.me/51999999999" })
    const update = fixture({ id: "sig_update01", ask: "update", dueAt: null })
    const closed = fixture({ id: "sig_closed01", status: "done" })
    const inbox = projectInbox(
      bot,
      [group, update, closed, filed, direct].map((signal, index) => ({
        signal,
        events: [created(signal, index + 1)],
      })),
      members,
      "https://crafter.run",
      now,
    )
    expect(inbox.teToca).toEqual([])
    expect(inbox.abiertos.map((s) => s.id)).toEqual([group.id])
    expect(inbox.esperando.map((s) => s.id)).toEqual([filed.id])
    expect(inbox.updates.map((s) => s.id)).toEqual([update.id])
    expect(inbox.cerradas.map((s) => s.id)).toEqual([closed.id])
    expect(inbox.cursorSeq).toBe(4)
    const wire = JSON.stringify(inbox)
    expect(wire).not.toContain(direct.id)
    expect(wire).not.toContain("wa.me")
  })

  test("recipients see the bot as the author", () => {
    const viewer = { ...bot, clerkUserId: "u_beto" }
    const summary = projectSignalSummary(viewer, filed, [], members, "https://crafter.run", now)
    expect(signalSummarySchema.parse(summary).authorHandle).toBe("kekito")
    expect(summary.viewerState.needsAction).toBe(true)
    const inbox = projectInbox(
      viewer,
      [{ signal: filed, events: [created(filed, 1)] }],
      members,
      "https://crafter.run",
      now,
    )
    expect(inbox.deltaSinceCursor[0]?.actorHandle).toBe("kekito")
  })
})

describe("bot writes", () => {
  const input = createSignalRequestSchema.parse({
    toKind: "group",
    toTarget: "core",
    scope: "core",
    ask: "do",
    title: "Review the deck",
    body: "Pedido por @ana desde WhatsApp.",
    sourceUrl: null,
    dueAt: due,
    via: "mcp",
  })

  test("creation needs a key and stays inside Core", () => {
    expect(store.signalsBotCreateKey(input, "meeting-pub-sync")).toBe("bot:meeting-pub-sync")
    expect(() => store.signalsBotCreateKey(input, null)).toThrow("Idempotency-Key")
    expect(() =>
      store.signalsBotCreateKey({ ...input, scope: "crew:hack0" }, "whatsapp:1"),
    ).toThrow("core")
    expect(() =>
      store.signalsBotCreateKey(
        { ...input, sourceUrl: "https://crafter.run/signals?section=meetings&meeting=sync" },
        "whatsapp:1",
      ),
    ).toThrow("meeting")
  })

  test("the daily cap is checked in the database and answers 429", () => {
    const query = new PgDialect().sqlToQuery(store.signalsBotQuotaGuard(SIGNALS_BOT_ID, now))
    expect(query.sql).toContain('"author_id" =')
    expect(query.params).toEqual([
      SIGNALS_BOT_DAILY_LIMIT,
      SIGNALS_BOT_ID,
      "2026-12-31T12:00:00.000Z",
    ])
    expect(store.signalsBotQuotaError().status).toBe(429)
  })

  test("the store refuses every other mutation", async () => {
    const viewer = store.signalsBotViewer
    const refused = { status: 403 }
    await expect(
      store.respondToSignal(viewer, filed.id, { action: "cancel", expectedVersion: 1, via: "mcp" }),
    ).rejects.toMatchObject(refused)
    await expect(store.markSignalSeen(viewer, filed.id, "mcp")).rejects.toMatchObject(refused)
    await expect(
      store.updateSignalViewer(viewer, { timezone: "America/Lima" }),
    ).rejects.toMatchObject(refused)
  })

  test("the audience can cancel what the bot filed, and only that", () => {
    const cancel = (signal: PolicySignal, actorId: string) =>
      validateSignalTransition({
        signal,
        events: [],
        actorId,
        action: "cancel",
        expectedVersion: 1,
        now,
      })
    expect(cancel(filed, "u_beto").ok).toBe(true)
    expect(cancel(filed, "u_ana").ok).toBe(false)
    expect(cancel(direct, "u_beto").ok).toBe(false)
  })

  test("a person cannot enroll with the bot handle", () => {
    const profile = store.profileFromClerkUser({
      id: "user_abc123",
      username: "kekito",
      publicMetadata: { role: "core" },
    })
    expect(profile?.handle).toBe("member-user_abc123")
  })
})

describe("bot http surface", () => {
  const token = generateSignalsBotToken()
  let spies: Array<{ mockRestore: () => void }> = []

  beforeEach(() => {
    process.env.SIGNALS_BOT_TOKEN_SHA256 = hashSignalsBotToken(token)
    spies = [
      spyOn(auth, "authenticateUser").mockResolvedValue(null),
      spyOn(console, "error").mockImplementation(() => {}),
    ]
  })
  afterEach(() => {
    delete process.env.SIGNALS_BOT_TOKEN_SHA256
    for (const spy of spies) spy.mockRestore()
  })

  const call = (method: string, path: string, body?: unknown, secret = token) =>
    app.fetch(
      new Request(`http://localhost${path}`, {
        method,
        headers: {
          authorization: `Bearer ${secret}`,
          "content-type": "application/json",
          "idempotency-key": "whatsapp:ABC123",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )

  test("the four allowed routes act as the bot", async () => {
    const summary = projectSignalSummary(bot, filed, [], members, "https://crafter.run", now)
    const list = spyOn(store, "listSignalMembers").mockResolvedValue([])
    const inbox = spyOn(store, "buildInbox").mockResolvedValue({
      viewer: store.toSignalViewer(store.signalsBotViewer),
      ...projectInbox(bot, [], members, "https://crafter.run", now),
      untrustedContent: true,
    })
    const detail = spyOn(store, "getSignalDetail").mockResolvedValue({
      signal: summary,
      events: [],
      participants: [],
      attachments: [],
      untrustedContent: true,
    })
    const create = spyOn(store, "createSignal").mockResolvedValue({ signal: summary, waUrl: null })
    spies.push(list, inbox, detail, create)

    expect((await call("GET", "/v1/signals/members")).status).toBe(200)
    expect((await call("GET", "/v1/signals/inbox")).status).toBe(200)
    expect((await call("GET", `/v1/signals/${filed.id}`)).status).toBe(200)
    const response = await call("POST", "/v1/signals", {
      toKind: "user",
      toTarget: "beto",
      ask: "do",
      title: "Team sync",
      dueAt: due,
    })
    expect(response.status).toBe(201)
    for (const spy of [list, inbox, detail, create])
      expect(spy.mock.calls[0]?.[0].clerkUserId).toBe(SIGNALS_BOT_ID)
    expect(create.mock.calls[0]?.[2]).toBe("whatsapp:ABC123")

    create.mockImplementation(async () => {
      throw store.signalsBotQuotaError()
    })
    const capped = await call("POST", "/v1/signals", {
      toKind: "user",
      toTarget: "beto",
      ask: "do",
      title: "Team sync",
      dueAt: due,
    })
    expect(capped.status).toBe(429)
  })

  test("a wrong or revoked token is refused", async () => {
    expect(
      (await call("GET", "/v1/signals/inbox", undefined, generateSignalsBotToken())).status,
    ).toBe(401)
    delete process.env.SIGNALS_BOT_TOKEN_SHA256
    expect((await call("GET", "/v1/signals/inbox")).status).toBe(401)
  })

  test("every other private route refuses a valid bot token", async () => {
    const routes: Array<[string, string, unknown?]> = [
      ["POST", `/v1/signals/${filed.id}/respond`, { action: "cancel", expectedVersion: 1 }],
      ["POST", `/v1/signals/${filed.id}/seen`, {}],
      ["GET", "/v1/signals/me"],
      ["PATCH", "/v1/signals/me", { timezone: "America/Lima" }],
      ["GET", "/v1/signals/meetings"],
      ["GET", "/v1/signals/meetings/team-sync"],
      ["GET", "/v1/signals/inventory"],
      ["POST", "/v1/signals/inventory/some-tool/verify", {}],
      ["GET", "/v1/signals/push/config"],
      ["POST", "/v1/signals/push/test", {}],
      ["GET", "/v1/signals/launches"],
      ["GET", "/v1/signals/launches/settings"],
      ["GET", "/v1/signals/launches/sync/runs"],
      ["GET", "/v1/me"],
    ]
    for (const [method, path, body] of routes) {
      const response = await call(method, path, body)
      expect(response.status, `${method} ${path}`).toBe(401)
    }
  })
})
