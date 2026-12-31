import { describe, expect, spyOn, test } from "bun:test"

import type { NotifyMember, NotifyRuntime, PushPayload } from "../src/signals-notify"
import app from "../src/index"
import {
  DEADLINE_WINDOW_MS,
  DIRECT_RESCUE_MS,
  buildPushPayload,
  claimUpdateDigestBatch,
  getLocalClock,
  isAllowedPushEndpoint,
  isDigestDue,
  isQuietHours,
  memoryTracker,
  normalizeAllowedPushEndpoint,
  notifyOnSignalCreated,
  notifyOnSignalResponded,
  releaseUpdateDigestBatch,
  renderAlertEmail,
  renderDigestEmail,
  selectDigestUpdates,
  selectDigestUpdatesFromLoaded,
  sendResendEmail,
  signalsVisibleTo,
} from "../src/signals-notify"
import { CORE_SCOPES } from "../src/signals"
import {
  projectSignalSummary,
  type PolicyEvent,
  type PolicySignal,
  type PolicyViewer,
} from "../src/signals-policy"
import type { SignalEmailMode, SignalNotificationKind } from "@crafter/contracts"

const now = new Date("2026-12-30T15:00:00.000Z")
const at = (iso: string) => new Date(iso)
const inHours = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString()

// 2026-12-30T15:00Z is 10:00 in Lima (UTC-5) and 23:00 in Beijing (UTC+8).
const quiet = {
  timezone: "America/Lima",
  quietHoursEnabled: true,
  quietStartHour: 22,
  quietEndHour: 8,
}

describe("local clock and quiet hours", () => {
  test("reads the wall clock of the member's own zone", () => {
    expect(getLocalClock("America/Lima", now)).toEqual({
      hour: 10,
      minute: 0,
      dateKey: "2026-12-30",
    })
    expect(getLocalClock("Asia/Shanghai", now)).toEqual({
      hour: 23,
      minute: 0,
      dateKey: "2026-12-30",
    })
    // Lima is still the previous day at 03:00 UTC.
    expect(getLocalClock("America/Lima", at("2026-12-30T03:00:00.000Z"))).toEqual({
      hour: 22,
      minute: 0,
      dateKey: "2026-12-29",
    })
  })

  test("an unknown zone falls back to UTC instead of throwing", () => {
    expect(getLocalClock("Mars/Olympus_Mons", now)).toEqual(getLocalClock("UTC", now))
    expect(getLocalClock("not a zone", now)).toEqual({ hour: 15, minute: 0, dateKey: "2026-12-30" })
  })

  test("wraps around midnight for a 22 to 8 window", () => {
    expect(isQuietHours(quiet, at("2026-12-30T04:00:00.000Z"))).toBe(true) // 23:00 Lima
    expect(isQuietHours(quiet, at("2026-12-30T12:30:00.000Z"))).toBe(true) // 07:30 Lima
    expect(isQuietHours(quiet, at("2026-12-30T13:00:00.000Z"))).toBe(false) // 08:00 Lima
    expect(isQuietHours(quiet, now)).toBe(false) // 10:00 Lima
    expect(isQuietHours(quiet, at("2026-12-30T03:00:00.000Z"))).toBe(true) // 22:00 Lima
  })

  test("handles a daytime window, a disabled switch and an empty window", () => {
    const daytime = { ...quiet, quietStartHour: 9, quietEndHour: 17 }
    expect(isQuietHours(daytime, now)).toBe(true)
    expect(isQuietHours(daytime, at("2026-12-30T22:00:00.000Z"))).toBe(false)
    expect(
      isQuietHours({ ...quiet, quietHoursEnabled: false }, at("2026-12-30T04:00:00.000Z")),
    ).toBe(false)
    expect(
      isQuietHours(
        { ...quiet, quietStartHour: 8, quietEndHour: 8 },
        at("2026-12-30T13:00:00.000Z"),
      ),
    ).toBe(false)
  })

  test("an invalid zone is treated as UTC", () => {
    const broken = { ...quiet, timezone: "Mars/Olympus_Mons" }
    expect(isQuietHours(broken, at("2026-12-30T23:00:00.000Z"))).toBe(true)
    expect(isQuietHours(broken, at("2026-12-30T12:00:00.000Z"))).toBe(false)
  })
})

describe("digest scheduling", () => {
  const prefs = (
    overrides: Partial<{
      timezone: string
      emailMode: SignalEmailMode
      email: string | null
      lastDigestDate: string | null
    }> = {},
  ) => ({
    timezone: "America/Lima",
    emailMode: "digest" as SignalEmailMode,
    email: "tarmeno@crafterstation.com",
    lastDigestDate: null,
    ...overrides,
  })

  test("fires once at 09:00 in the member's zone", () => {
    expect(isDigestDue(prefs(), at("2026-12-30T14:00:00.000Z"))).toBe("2026-12-30")
    expect(isDigestDue(prefs(), at("2026-12-30T14:30:00.000Z"))).toBe("2026-12-30")
    expect(isDigestDue(prefs(), at("2026-12-30T15:00:00.000Z"))).toBeNull()
    expect(isDigestDue(prefs(), at("2026-12-30T13:59:00.000Z"))).toBeNull()
  })

  test("never repeats on the same local day", () => {
    expect(
      isDigestDue(prefs({ lastDigestDate: "2026-12-30" }), at("2026-12-30T14:00:00.000Z")),
    ).toBeNull()
    expect(
      isDigestDue(prefs({ lastDigestDate: "2026-12-29" }), at("2026-12-30T14:00:00.000Z")),
    ).toBe("2026-12-30")
  })

  test("stays silent when mail is off or there is no verified address", () => {
    expect(isDigestDue(prefs({ emailMode: "off" }), at("2026-12-30T14:00:00.000Z"))).toBeNull()
    expect(isDigestDue(prefs({ email: null }), at("2026-12-30T14:00:00.000Z"))).toBeNull()
  })
})

describe("push endpoint allow list", () => {
  test("accepts the known push services", () => {
    for (const endpoint of [
      "https://fcm.googleapis.com/fcm/send/abc123",
      "https://android.googleapis.com/gcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
      "https://mt1.push.services.mozilla.com/wpush/v2/gAAAA",
      "https://web.push.apple.com/QGVsdA",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
      "https://eu.push.samsungosp.com/v2/abc",
    ])
      expect(normalizeAllowedPushEndpoint(endpoint)).toBe(endpoint)
  })

  test("rejects plain http, loopback, link local and arbitrary hosts", () => {
    for (const endpoint of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://localhost/push",
      "https://127.0.0.1/push",
      "https://169.254.169.254/latest/meta-data",
      "https://10.0.0.1/push",
      "https://[::1]/push",
      "https://evil.example.com/push",
      "https://fcm.googleapis.com.evil.example/push",
      "https://user:pass@fcm.googleapis.com/push",
      "https://user@fcm.googleapis.com/push",
      "https://push.api.blackberry.com/wpush/v1/abc",
      "https://notify.windows.com/w/",
      "https://fcm.googleapis.com./fcm/send/abc",
      "not a url",
      "",
    ])
      expect(normalizeAllowedPushEndpoint(endpoint)).toBeNull()
  })

  test("rejects a non default port, backslashes and control characters", () => {
    for (const endpoint of [
      "https://fcm.googleapis.com:8443/fcm/send/abc",
      "https://fcm.googleapis.com\\@evil.example/fcm/send/abc",
      "https://fcm.googleapis.com/fcm/send/abc\n",
      "https://fcm.googleapis.com/fcm/send/a bc",
      " https://fcm.googleapis.com/fcm/send/abc",
    ])
      expect(normalizeAllowedPushEndpoint(endpoint)).toBeNull()
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true)
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com:8443/fcm/send/abc")).toBe(false)
  })

  test("returns the canonical url, not the raw input", () => {
    expect(normalizeAllowedPushEndpoint("HTTPS://WEB.push.apple.com:443/QGVsdA")).toBe(
      "https://web.push.apple.com/QGVsdA",
    )
    expect(
      normalizeAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/GAAAA?x=1"),
    ).toBe("https://updates.push.services.mozilla.com/wpush/v2/GAAAA?x=1")
  })
})

describe("push payload", () => {
  test("redacts the preview when the member hides it", () => {
    const payload = buildPushPayload({
      signalId: "sig_hack0001",
      title: "Pay the invoice",
      body: "Card ending 4242",
      tag: "signals-direct_created-sig_hack0001",
      hidePreview: true,
    })
    expect(payload).toEqual({
      title: "Crafter Signals",
      body: "Tienes una señal pendiente.",
      url: "/es/signals?signal=sig_hack0001",
      tag: "signals-direct_created-sig_hack0001",
    })
  })

  test("keeps the copy when previews are allowed", () => {
    expect(
      buildPushPayload({
        signalId: "",
        title: "Crafter Signals",
        body: "Los avisos Push están activos en este dispositivo.",
        tag: "signals-test",
        hidePreview: false,
      }),
    ).toEqual({
      title: "Crafter Signals",
      body: "Los avisos Push están activos en este dispositivo.",
      url: "/es/signals",
      tag: "signals-test",
    })
  })
})

const viewer: PolicyViewer = {
  clerkUserId: "u_tarmeno",
  active: true,
  scopes: [...CORE_SCOPES],
  lastCursorSeq: 0,
}

function signalFixture(overrides: Partial<PolicySignal> = {}): PolicySignal {
  return {
    id: "sig_hack0001",
    authorId: "u_railly",
    scope: "crew:hack0",
    audienceIds: ["u_tarmeno"],
    toKind: "user",
    toTarget: "tarmeno",
    ask: "do",
    title: "Ship the recap <b>now</b>",
    body: "Publish the recap today.",
    sourceUrl: null,
    dueAt: inHours(6),
    ownerId: "u_tarmeno",
    leaseUntil: null,
    status: "open",
    resolutionNote: null,
    version: 1,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...overrides,
  }
}

function eventFixture(overrides: Partial<PolicyEvent> = {}): PolicyEvent {
  return {
    id: "3f1c3d4e-0000-4000-8000-000000000000",
    seq: 2,
    signalId: "sig_hack0001",
    actorId: "u_tarmeno",
    kind: "pass",
    via: "web",
    note: null,
    metadata: null,
    createdAt: now.toISOString(),
    ...overrides,
  }
}

const memberRecord = {
  u_railly: {
    handle: "railly",
    displayName: "Railly Hugo",
    active: true,
    scopes: [...CORE_SCOPES],
  },
  u_tarmeno: { handle: "tarmeno", displayName: "Carlos Tarmeno", active: true, scopes: ["core"] },
}

function summaryOf(signal: PolicySignal, events: readonly PolicyEvent[] = []) {
  return projectSignalSummary(viewer, signal, events, memberRecord, "https://crafter.run", now)
}

function member(overrides: Partial<NotifyMember> = {}): NotifyMember {
  return {
    clerkUserId: "u_tarmeno",
    handle: "tarmeno",
    displayName: "Carlos Tarmeno",
    active: true,
    email: "tarmeno@crafterstation.com",
    emailMode: "digest",
    timezone: "America/Lima",
    quietHoursEnabled: true,
    quietStartHour: 22,
    quietEndHour: 8,
    hidePushPreview: false,
    lastDigestDate: null,
    scopes: ["core"],
    ...overrides,
  }
}

function fakeRuntime(options: { delivered?: number } = {}) {
  const pushes: Array<{ recipientId: string; payload: PushPayload }> = []
  const emails: Array<{ to: string; subject: string; html: string; text: string }> = []
  const runtime: NotifyRuntime = {
    tracker: memoryTracker(),
    async push(recipientId, payload) {
      pushes.push({ recipientId, payload })
      const delivered = options.delivered ?? 1
      return { delivered, removed: 0, reason: delivered === 0 ? "no_subscriptions" : null }
    },
    async email(message) {
      emails.push(message)
      return { sent: true, reason: "sent" }
    },
  }
  return { runtime, pushes, emails }
}

const members = (overrides: Record<string, Partial<NotifyMember>> = {}) => ({
  u_railly: member({
    clerkUserId: "u_railly",
    handle: "railly",
    displayName: "Railly Hugo",
    email: "railly@crafterstation.com",
    ...overrides.u_railly,
  }),
  u_tarmeno: member({ ...overrides.u_tarmeno }),
})

describe("signal created routing", () => {
  test("an anycast group ask sends nothing immediately", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const signal = signalFixture({
      audienceIds: ["u_tarmeno", "u_railly"],
      toKind: "group",
      toTarget: "hack0",
      ownerId: null,
    })
    const outcome = await notifyOnSignalCreated(null, {
      signal,
      summary: summaryOf(signal),
      membersById: members(),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 0, emailsSent: 0 })
    expect(pushes).toEqual([])
    expect(emails).toEqual([])
  })

  test("a direct do signal pushes only in digest mode", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const signal = signalFixture()
    const outcome = await notifyOnSignalCreated(null, {
      signal,
      summary: summaryOf(signal),
      membersById: members(),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 1, emailsSent: 0 })
    expect(pushes).toHaveLength(1)
    expect(pushes[0]?.recipientId).toBe("u_tarmeno")
    expect(pushes[0]?.payload.url).toBe("/es/signals?signal=sig_hack0001")
    expect(emails).toEqual([])
  })

  test("a direct do signal pushes and mails in immediate mode", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const signal = signalFixture()
    const outcome = await notifyOnSignalCreated(null, {
      signal,
      summary: summaryOf(signal),
      membersById: members({ u_tarmeno: { emailMode: "immediate" } }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 1, emailsSent: 1 })
    expect(pushes).toHaveLength(1)
    expect(emails).toHaveLength(1)
    expect(emails[0]?.to).toBe("tarmeno@crafterstation.com")
    expect(emails[0]?.html).toContain("https://crafter.run/es/signals?signal=sig_hack0001")
  })

  test("quiet hours hold the push but an immediate email still goes", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const signal = signalFixture()
    const night = at("2026-12-30T04:00:00.000Z")
    const outcome = await notifyOnSignalCreated(null, {
      signal,
      summary: summaryOf(signal),
      membersById: members({ u_tarmeno: { emailMode: "immediate" } }),
      runtime,
      now: night,
    })
    expect(outcome).toEqual({ pushDelivered: 0, emailsSent: 1 })
    expect(pushes).toEqual([])
    expect(emails).toHaveLength(1)
  })

  test("a multicast decision asks the whole audience, never the author", async () => {
    const { runtime, pushes } = fakeRuntime()
    const signal = signalFixture({
      audienceIds: ["u_tarmeno", "u_railly"],
      ask: "confirm",
      ownerId: null,
    })
    const outcome = await notifyOnSignalCreated(null, {
      signal,
      summary: summaryOf(signal),
      membersById: members({ u_tarmeno: { emailMode: "immediate" } }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 1, emailsSent: 1 })
    expect(pushes.map((push) => push.recipientId)).toEqual(["u_tarmeno"])
  })

  test("the same signal and channel never notifies twice", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const signal = signalFixture()
    const params = {
      signal,
      summary: summaryOf(signal),
      membersById: members({ u_tarmeno: { emailMode: "immediate" } }),
      runtime,
      now,
    }
    await notifyOnSignalCreated(null, params)
    const second = await notifyOnSignalCreated(null, params)
    expect(second).toEqual({ pushDelivered: 0, emailsSent: 0 })
    expect(pushes).toHaveLength(1)
    expect(emails).toHaveLength(1)
  })
})

describe("signal responded routing", () => {
  test("a pass falls back to email when the author has no push subscription", async () => {
    const { runtime, pushes, emails } = fakeRuntime({ delivered: 0 })
    const signal = signalFixture({ audienceIds: ["u_tarmeno", "u_railly"], ask: "object" })
    const event = eventFixture({ kind: "pass" })
    const outcome = await notifyOnSignalResponded(null, {
      signal,
      summary: summaryOf(signal, [event]),
      event,
      actor: { clerkUserId: "u_tarmeno", handle: "tarmeno" },
      membersById: members({ u_railly: { emailMode: "digest" } }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 0, emailsSent: 1 })
    expect(pushes.map((push) => push.recipientId)).toEqual(["u_railly"])
    expect(emails[0]?.to).toBe("railly@crafterstation.com")
    expect(emails[0]?.subject).toContain("Respondieron tu señal")
  })

  test("an objection with a delivered push keeps digest mode quiet", async () => {
    const { runtime, emails } = fakeRuntime()
    const signal = signalFixture({ audienceIds: ["u_tarmeno", "u_railly"], ask: "object" })
    const event = eventFixture({ kind: "object", note: "Ese alcance no va." })
    const outcome = await notifyOnSignalResponded(null, {
      signal,
      summary: summaryOf(signal, [event]),
      event,
      actor: { clerkUserId: "u_tarmeno", handle: "tarmeno" },
      membersById: members(),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 1, emailsSent: 0 })
    expect(emails).toEqual([])
  })

  test("an immediate author gets the email even when the push landed", async () => {
    const { runtime, emails } = fakeRuntime()
    const signal = signalFixture({ audienceIds: ["u_tarmeno", "u_railly"], ask: "object" })
    const event = eventFixture({ kind: "pass" })
    const outcome = await notifyOnSignalResponded(null, {
      signal,
      summary: summaryOf(signal, [event]),
      event,
      actor: { clerkUserId: "u_tarmeno", handle: "tarmeno" },
      membersById: members({ u_railly: { emailMode: "immediate" } }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 1, emailsSent: 1 })
    expect(emails).toHaveLength(1)
  })

  test("an author who turned mail off only gets the push", async () => {
    const { runtime, emails } = fakeRuntime({ delivered: 0 })
    const signal = signalFixture({ audienceIds: ["u_tarmeno", "u_railly"], ask: "object" })
    const event = eventFixture({ kind: "pass" })
    const outcome = await notifyOnSignalResponded(null, {
      signal,
      summary: summaryOf(signal, [event]),
      event,
      actor: { clerkUserId: "u_tarmeno", handle: "tarmeno" },
      membersById: members({ u_railly: { emailMode: "off" } }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 0, emailsSent: 0 })
    expect(emails).toEqual([])
  })

  test("an assignment notifies the new owner, not the author", async () => {
    const { runtime, pushes } = fakeRuntime()
    const signal = signalFixture({ ownerId: "u_tarmeno" })
    const event = eventFixture({ kind: "assign", actorId: "u_railly", note: "Te toca" })
    const outcome = await notifyOnSignalResponded(null, {
      signal,
      summary: summaryOf(signal, [event]),
      event,
      actor: { clerkUserId: "u_railly", handle: "railly" },
      membersById: members(),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 1, emailsSent: 0 })
    expect(pushes.map((push) => push.recipientId)).toEqual(["u_tarmeno"])
  })

  test("seen and ack events notify nobody", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const signal = signalFixture({ audienceIds: ["u_tarmeno", "u_railly"] })
    for (const kind of ["seen", "ack"] as const) {
      const event = eventFixture({ kind })
      await notifyOnSignalResponded(null, {
        signal,
        summary: summaryOf(signal, [event]),
        event,
        actor: { clerkUserId: "u_tarmeno", handle: "tarmeno" },
        membersById: members(),
        runtime,
        now,
      })
    }
    expect(pushes).toEqual([])
    expect(emails).toEqual([])
  })
})

describe("email rendering", () => {
  const hostile = signalFixture({
    title: `<script>alert("x")</script>`,
    body: `<img src=x onerror="alert(1)">`,
  })
  const summary = summaryOf(hostile)

  test("the digest escapes every user string", () => {
    const email = renderDigestEmail({
      displayName: `<b>Railly</b>`,
      timezone: "America/Lima",
      teToca: [summary],
      overdueWaiting: [summary],
      webOrigin: "https://crafter.run",
    })
    for (const html of [email.html, email.subject]) expect(html).not.toContain("<script>")
    expect(email.html).toContain("&lt;script&gt;")
    expect(email.html).toContain("&lt;b&gt;Railly&lt;/b&gt;")
    expect(email.html).not.toContain("<img")
    expect(email.html).toContain("https://crafter.run/es/signals?signal=sig_hack0001")
    expect(email.html).toContain("max-width:560px")
    expect(email.subject).toBe("Hoy tienes 2 señales pendientes")
  })

  test("the alert escapes its copy and links the signal", () => {
    const email = renderAlertEmail({
      displayName: "Railly Hugo",
      kind: "author_alert",
      signal: summary,
      actorHandle: "tarmeno",
      note: `<script>alert(1)</script>`,
      webOrigin: "https://crafter.run",
    })
    expect(email.html).not.toContain("<script>")
    expect(email.html).toContain("&lt;script&gt;")
    expect(email.html).toContain("https://crafter.run/es/signals?signal=sig_hack0001")
    expect(email.subject).toContain("Respondieron tu señal")
    expect(email.text).toContain("https://crafter.run/es/signals?signal=sig_hack0001")
  })

  test("both emails stay free of em dashes", () => {
    const digest = renderDigestEmail({
      displayName: "Railly Hugo",
      timezone: "America/Lima",
      teToca: [summary],
      overdueWaiting: [],
      webOrigin: "https://crafter.run",
    })
    const kinds: SignalNotificationKind[] = [
      "direct_created",
      "multicast_created",
      "update_created",
      "update_digest",
      "rescue_24h",
      "deadline_6h",
      "author_alert",
    ]
    const alerts = kinds.map((kind) =>
      renderAlertEmail({
        displayName: "Railly Hugo",
        kind,
        signal: summary,
        actorHandle: kind === "author_alert" ? undefined : "tarmeno",
        webOrigin: "https://crafter.run",
      }),
    )
    for (const email of [digest, ...alerts]) {
      expect(email.html).not.toContain("\u2014")
      expect(email.text).not.toContain("\u2014")
      expect(email.subject).not.toContain("\u2014")
    }
  })
})

describe("notification windows", () => {
  test("the rescue and deadline windows are the documented lengths", () => {
    expect(DIRECT_RESCUE_MS).toBe(24 * 60 * 60 * 1000)
    expect(DEADLINE_WINDOW_MS).toBe(6 * 60 * 60 * 1000)
  })
})

describe("scope enforcement", () => {
  const coreSignal = signalFixture({
    scope: "core",
    audienceIds: ["u_tarmeno", "u_railly"],
    ask: "object",
    ownerId: null,
  })

  test("a member who lost the signal scope receives nothing", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const outcome = await notifyOnSignalCreated(null, {
      signal: coreSignal,
      summary: summaryOf(coreSignal),
      membersById: members({
        u_tarmeno: { emailMode: "immediate", scopes: ["crew:hack0"] },
      }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 0, emailsSent: 0 })
    expect(pushes).toEqual([])
    expect(emails).toEqual([])
  })

  test("an author outside the scope hears nothing about a response", async () => {
    const { runtime, pushes, emails } = fakeRuntime()
    const event = eventFixture({ kind: "pass" })
    const outcome = await notifyOnSignalResponded(null, {
      signal: coreSignal,
      summary: summaryOf(coreSignal, [event]),
      event,
      actor: { clerkUserId: "u_tarmeno", handle: "tarmeno" },
      membersById: members({
        u_railly: { emailMode: "immediate", scopes: ["crew:research"] },
      }),
      runtime,
      now,
    })
    expect(outcome).toEqual({ pushDelivered: 0, emailsSent: 0 })
    expect(pushes).toEqual([])
    expect(emails).toEqual([])
  })

  test("the digest list drops signals the member may not see", () => {
    const loaded = [
      { signal: coreSignal, events: [] },
      { signal: signalFixture({ id: "sig_hack0002", scope: "crew:hack0" }), events: [] },
    ]
    expect(
      signalsVisibleTo(member({ scopes: ["crew:hack0"] }), loaded).map((entry) => entry.signal.id),
    ).toEqual(["sig_hack0002"])
    expect(
      signalsVisibleTo(member({ scopes: ["core"] }), loaded).map((entry) => entry.signal.id),
    ).toEqual(["sig_hack0001", "sig_hack0002"])
    expect(signalsVisibleTo(member({ scopes: [] }), loaded)).toEqual([])
  })
})

describe("signals notification http surface", () => {
  const pushRoutes: Array<[string, string, unknown]> = [
    ["GET", "/v1/signals/push/config", undefined],
    [
      "POST",
      "/v1/signals/push/subscribe",
      {
        endpoint: "https://fcm.googleapis.com/fcm/send/abc",
        keys: { p256dh: "BOrnAtEgnfS4d1W0u2nQ7uZt1aB", auth: "Q2xhdWRpYQ" },
      },
    ],
    [
      "DELETE",
      "/v1/signals/push/subscribe",
      { endpoint: "https://fcm.googleapis.com/fcm/send/abc" },
    ],
    ["POST", "/v1/signals/push/test", undefined],
  ]

  function request(path: string, init?: RequestInit) {
    return app.fetch(new Request(`http://localhost${path}`, init))
  }

  function withoutClerk() {
    const restore: Array<[string, string | undefined]> = []
    for (const key of [
      "CLERK_SECRET_KEY",
      "CLERK_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    ]) {
      restore.push([key, process.env[key]])
      delete process.env[key]
    }
    return () => {
      for (const [key, value] of restore) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
  }

  test("every push route asks for a token first", async () => {
    const restore = withoutClerk()
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    try {
      for (const [method, path, body] of pushRoutes) {
        const response = await request(path, {
          method,
          headers: { "content-type": "application/json", authorization: "Bearer nope" },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
        expect(response.status).toBe(401)
        const challenge = response.headers.get("www-authenticate") ?? ""
        expect(challenge).toContain('realm="Crafter API"')
        expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } })
      }
    } finally {
      consoleError.mockRestore()
      restore()
    }
  })

  test("cron dispatch answers 503 until CRON_SECRET is configured", async () => {
    const previous = process.env.CRON_SECRET
    delete process.env.CRON_SECRET
    try {
      const response = await request("/v1/signals/cron/dispatch", {
        method: "POST",
        headers: { authorization: "Bearer anything" },
      })
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({
        error: { code: "service_unavailable" },
      })
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET
      else process.env.CRON_SECRET = previous
    }
  })

  test("cron dispatch rejects a wrong or missing secret", async () => {
    const previous = process.env.CRON_SECRET
    process.env.CRON_SECRET = "cron-secret-for-tests"
    try {
      for (const headers of [
        {} as Record<string, string>,
        { authorization: "Bearer nope" },
        { authorization: "Basic x" },
      ]) {
        const response = await request("/v1/signals/cron/dispatch", {
          method: "POST",
          headers,
        })
        expect(response.status).toBe(401)
        expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } })
      }
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET
      else process.env.CRON_SECRET = previous
    }
  })

  test("cron dispatch fails closed without a database", async () => {
    const previousSecret = process.env.CRON_SECRET
    const previousUrl = process.env.DATABASE_URL
    process.env.CRON_SECRET = "cron-secret-for-tests"
    delete process.env.DATABASE_URL
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    try {
      const response = await request("/v1/signals/cron/dispatch?dryRun=1", {
        method: "POST",
        headers: { authorization: "Bearer cron-secret-for-tests" },
      })
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({
        error: { code: "service_unavailable" },
      })
    } finally {
      consoleError.mockRestore()
      if (previousSecret === undefined) delete process.env.CRON_SECRET
      else process.env.CRON_SECRET = previousSecret
      if (previousUrl !== undefined) process.env.DATABASE_URL = previousUrl
    }
  })

  test("a browser preflight can ask for DELETE on the push subscription", async () => {
    const response = await request("/v1/signals/push/subscribe", {
      method: "OPTIONS",
      headers: {
        origin: "https://crafter.run",
        "access-control-request-method": "DELETE",
        "access-control-request-headers": "authorization,content-type",
      },
    })
    expect(response.status).toBeLessThan(400)
    expect(response.headers.get("access-control-allow-origin")).toBe("https://crafter.run")
    expect(response.headers.get("access-control-allow-methods") ?? "").toContain("DELETE")
  })

  test("cron dispatch rejects an ambiguous dryRun", async () => {
    const previous = process.env.CRON_SECRET
    process.env.CRON_SECRET = "cron-secret-for-tests"
    try {
      for (const path of [
        "/v1/signals/cron/dispatch?dryRun=maybe",
        "/v1/signals/cron/dispatch?dryRun=1&dryRun=0",
        "/v1/signals/cron/dispatch?dryRun=yes",
      ]) {
        const response = await request(path, {
          method: "POST",
          headers: { authorization: "Bearer cron-secret-for-tests" },
        })
        expect(response.status).toBe(400)
        expect(await response.json()).toMatchObject({ error: { code: "validation_error" } })
      }
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET
      else process.env.CRON_SECRET = previous
    }
  })
})

describe("resend request shape", () => {
  test("subject stays one bounded line and carries an idempotency key", async () => {
    const previousKey = process.env.RESEND_API_KEY
    const previousSuppress = process.env.MAIL_SUPPRESS
    process.env.RESEND_API_KEY = "re_test_key"
    delete process.env.MAIL_SUPPRESS
    const calls: Array<{ url: string; init: RequestInit }> = []
    const fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      calls.push({ url: String(input), init: init ?? {} })
      return new Response("{}", { status: 200 })
    }) as typeof fetch)
    try {
      const outcome = await sendResendEmail({
        to: "railly@crafterstation.com",
        subject: `Aviso\r\nimportante ${"x".repeat(300)}`,
        html: "<p>hola</p>",
        text: "hola",
        idempotencyKey: "signals-digest-u_railly-2026-12-30",
      })
      expect(outcome).toEqual({ sent: true, reason: "sent" })
      expect(calls).toHaveLength(1)
      expect(calls[0]?.url).toBe("https://api.resend.com/emails")
      const body = JSON.parse(String(calls[0]?.init.body)) as { subject: string }
      expect(body.subject).not.toContain("\r")
      expect(body.subject).not.toContain("\n")
      expect(body.subject.length).toBeLessThanOrEqual(200)
      const headers = calls[0]?.init.headers as Record<string, string>
      expect(headers["Idempotency-Key"]).toBe("signals-digest-u_railly-2026-12-30")
      expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal)
    } finally {
      fetchSpy.mockRestore()
      if (previousKey === undefined) delete process.env.RESEND_API_KEY
      else process.env.RESEND_API_KEY = previousKey
      if (previousSuppress === undefined) delete process.env.MAIL_SUPPRESS
      else process.env.MAIL_SUPPRESS = previousSuppress
    }
  })

  test("suppression and a missing key never reach the network", async () => {
    const previousKey = process.env.RESEND_API_KEY
    const previousSuppress = process.env.MAIL_SUPPRESS
    const fetchSpy = spyOn(globalThis, "fetch").mockImplementation((() =>
      Promise.reject(new Error("should not fetch"))) as unknown as typeof fetch)
    const message = { to: "a@b.c", subject: "x", html: "<p>x</p>", text: "x" }
    try {
      process.env.MAIL_SUPPRESS = "1"
      process.env.RESEND_API_KEY = "re_test_key"
      expect(await sendResendEmail(message)).toEqual({ sent: false, reason: "suppressed" })
      delete process.env.MAIL_SUPPRESS
      delete process.env.RESEND_API_KEY
      expect(await sendResendEmail(message)).toEqual({ sent: false, reason: "unconfigured" })
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      fetchSpy.mockRestore()
      if (previousKey === undefined) delete process.env.RESEND_API_KEY
      else process.env.RESEND_API_KEY = previousKey
      if (previousSuppress === undefined) delete process.env.MAIL_SUPPRESS
      else process.env.MAIL_SUPPRESS = previousSuppress
    }
  })
})

describe("update notifications and digest", () => {
  test("an update sends immediate push (respecting quiet hours) and immediate email only to immediate mode", async () => {
    const pushes: Array<{ recipientId: string; payload: PushPayload }> = []
    const emails: Array<{ to: string; subject: string }> = []
    const runtime: NotifyRuntime = {
      tracker: memoryTracker(),
      async push(recipientId, payload) {
        pushes.push({ recipientId, payload })
        return { delivered: 1, removed: 0, reason: null }
      },
      async email(message) {
        emails.push({ to: message.to, subject: message.subject })
        return { sent: true, reason: "sent" }
      },
    }
    const update = signalFixture({
      id: "sig_updnotify",
      ask: "update",
      toKind: "group",
      toTarget: "core",
      scope: "core",
      ownerId: null,
      dueAt: null,
      audienceIds: ["u_tarmeno", "u_nacho", "u_henry"],
      title: "New production domain is active",
      body: "Traffic cutover happens Monday.",
    })
    const membersById: Record<string, NotifyMember> = {
      u_railly: {
        clerkUserId: "u_railly",
        handle: "railly",
        displayName: "Railly Hugo",
        active: true,
        email: "railly@crafter.test",
        emailMode: "immediate",
        ...quiet,
        hidePushPreview: false,
        lastDigestDate: null,
        scopes: [...CORE_SCOPES],
      },
      u_tarmeno: {
        clerkUserId: "u_tarmeno",
        handle: "tarmeno",
        displayName: "Carlos Tarmeno",
        active: true,
        email: "tarmeno@crafter.test",
        emailMode: "digest",
        ...quiet,
        hidePushPreview: false,
        lastDigestDate: null,
        scopes: [...CORE_SCOPES],
      },
      u_nacho: {
        clerkUserId: "u_nacho",
        handle: "nacho",
        displayName: "Ignacio Velasquez",
        active: true,
        email: "nacho@crafter.test",
        emailMode: "immediate",
        ...quiet,
        hidePushPreview: true,
        lastDigestDate: null,
        scopes: [...CORE_SCOPES],
      },
      u_henry: {
        clerkUserId: "u_henry",
        handle: "henryjing",
        displayName: "Henry Jing",
        active: true,
        email: "henry@crafter.test",
        emailMode: "digest",
        ...quiet,
        timezone: "Asia/Shanghai", // 23:00 at 15:00Z -> quiet hours
        hidePushPreview: false,
        lastDigestDate: null,
        scopes: [...CORE_SCOPES],
      },
    }
    const summary = summaryOf(update)
    const outcome = await notifyOnSignalCreated(null, {
      signal: update,
      summary,
      membersById,
      now,
      runtime,
    })
    expect(outcome).toEqual({ pushDelivered: 2, emailsSent: 1 })
    expect(pushes.map((entry) => entry.recipientId)).toEqual(["u_tarmeno", "u_nacho"])
    expect(pushes[0]?.payload.tag).toBe("signals-update_created-sig_updnotify")
    expect(pushes[1]?.payload.body).toBe("Tienes un nuevo update del equipo.")
    expect(emails).toEqual([
      { to: "nacho@crafter.test", subject: "Update: New production domain is active" },
    ])
  })

  test("digest email renders Updates section cleanly and escapes HTML", () => {
    const update = summaryOf(
      signalFixture({
        id: "sig_upddigest",
        ask: "update",
        dueAt: null,
        title: "<b>Domain active</b>",
        body: "Live since today <script>x</script>",
      }),
    )
    const onlyUpdates = renderDigestEmail({
      displayName: "Carlos",
      timezone: "America/Lima",
      teToca: [],
      overdueWaiting: [],
      updates: [update],
      webOrigin: "https://crafter.run",
    })
    expect(onlyUpdates.subject).toBe("Hoy tienes 1 update del equipo")
    expect(onlyUpdates.html).toContain("Updates")
    expect(onlyUpdates.html).toContain("&lt;b&gt;Domain active&lt;/b&gt;")
    expect(onlyUpdates.html).not.toContain("<script>")
    expect(onlyUpdates.html).not.toContain("\u2014")
    expect(onlyUpdates.text).toContain("Updates:")
    expect(onlyUpdates.text).not.toContain("\u2014")

    const mixed = renderDigestEmail({
      displayName: "Carlos",
      timezone: "America/Lima",
      teToca: [summaryOf(signalFixture())],
      overdueWaiting: [],
      updates: [update],
      webOrigin: "https://crafter.run",
    })
    expect(mixed.subject).toBe("Hoy: 1 señal pendiente y 1 update")
  })

  test("selectDigestUpdates excludes authored, seen, already-emailed and stale updates", () => {
    const fresh = summaryOf(
      signalFixture({ id: "sig_fresh01", ask: "update", dueAt: null, createdAt: inHours(-6) }),
    )
    const seen = {
      ...summaryOf(
        signalFixture({ id: "sig_seen001", ask: "update", dueAt: null, createdAt: inHours(-4) }),
      ),
      viewerState: {
        seen: true,
        myResponse: null,
        isAuthor: false,
        isOwner: false,
        isInAudience: true,
        needsAction: false,
      },
    }
    const authored = {
      ...summaryOf(
        signalFixture({ id: "sig_mine001", ask: "update", dueAt: null, createdAt: inHours(-2) }),
      ),
      viewerState: {
        seen: false,
        myResponse: null,
        isAuthor: true,
        isOwner: false,
        isInAudience: false,
        needsAction: false,
      },
    }
    const emailed = summaryOf(
      signalFixture({ id: "sig_sent001", ask: "update", dueAt: null, createdAt: inHours(-3) }),
    )
    const stale = summaryOf(
      signalFixture({
        id: "sig_stale01",
        ask: "update",
        dueAt: null,
        createdAt: inHours(-(8 * 24)),
      }),
    )
    const selected = selectDigestUpdates(
      [fresh, seen, authored, emailed, stale],
      "u_tarmeno",
      new Set(["sig_sent001|u_tarmeno"]),
      now,
    )
    expect(selected.map((entry) => entry.id)).toEqual(["sig_fresh01"])
  })

  test("selectDigestUpdatesFromLoaded finds the 51st unread update behind 50 newer read updates", () => {
    const viewer: PolicyViewer = {
      clerkUserId: "u_tarmeno",
      active: true,
      scopes: [...CORE_SCOPES],
      lastCursorSeq: 0,
    }
    const memberMap = {
      u_railly: { handle: "railly", displayName: "Railly Hugo", active: true, scopes: CORE_SCOPES },
      u_tarmeno: {
        handle: "tarmeno",
        displayName: "Carlos Tarmeno",
        active: true,
        scopes: CORE_SCOPES,
      },
    }
    const readFifty = Array.from({ length: 50 }, (_, index) => {
      const id = `sig_read${String(index).padStart(4, "0")}`
      const signal = signalFixture({
        id,
        ask: "update",
        dueAt: null,
        createdAt: inHours(-(index + 1) * 0.5),
      })
      const events: PolicyEvent[] = [
        {
          seq: index + 1,
          signalId: id,
          actorId: "u_tarmeno",
          kind: "seen",
          via: "web",
          note: null,
          metadata: null,
          createdAt: inHours(-0.1),
        },
      ]
      return { signal, events }
    })
    const fiftyFirst = {
      signal: signalFixture({
        id: "sig_unread51",
        ask: "update",
        dueAt: null,
        createdAt: inHours(-36),
      }),
      events: [] as PolicyEvent[],
    }
    const selected = selectDigestUpdatesFromLoaded(
      viewer,
      [...readFifty, fiftyFirst],
      memberMap,
      "https://crafter.run",
      new Set(),
      now,
    )
    expect(selected.map((entry) => entry.id)).toEqual(["sig_unread51"])
  })

  test("claimUpdateDigestBatch rolls back prior claims on mid-batch error and releaseUpdateDigestBatch ignores single failures", async () => {
    const first = summaryOf(signalFixture({ id: "sig_batch01", ask: "update", dueAt: null }))
    const second = summaryOf(signalFixture({ id: "sig_batch02", ask: "update", dueAt: null }))
    const claimed = new Set<string>()
    let calls = 0
    const partialTracker = {
      async claim(key: { signalId: string }) {
        calls += 1
        if (calls === 2) throw new Error("db timeout")
        claimed.add(key.signalId)
        return true
      },
      async release(key: { signalId: string }) {
        claimed.delete(key.signalId)
      },
    }
    const result = await claimUpdateDigestBatch(partialTracker, "u_tarmeno", [first, second])
    expect(result).toEqual({ ok: false })
    expect([...claimed]).toEqual([])

    const released: string[] = []
    const flakyReleaseTracker = {
      async claim() {
        return true
      },
      async release(key: { signalId: string }) {
        if (key.signalId === "sig_batch01") throw new Error("transient failure")
        released.push(key.signalId)
      },
    }
    await releaseUpdateDigestBatch(flakyReleaseTracker, "u_tarmeno", [first, second])
    expect(released).toEqual(["sig_batch02"])
  })
})
