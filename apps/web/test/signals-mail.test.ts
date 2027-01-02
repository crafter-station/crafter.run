import { describe, expect, test } from "bun:test"
import type { MailCampaign, MailStatusResponse } from "@crafter/contracts"

import { locales } from "../lib/i18n"
import { signalsCopy } from "../lib/signals-copy"
import {
  canCancelMail,
  canSendMail,
  mailErrorCode,
  mailFields,
  mailPatch,
  mailPreviewDocument,
  upsertMailCampaign,
} from "../lib/signals-mail"

const campaign: MailCampaign = {
  id: "cmp_0123456789abcdef",
  list: "launches",
  status: "draft",
  version: 2,
  subject: "Hola",
  preheader: "",
  body: "Texto",
  locale: "es",
  refs: [],
  createdBy: "ana",
  createdAt: "2027-01-04T15:00:00.000Z",
  updatedAt: "2027-01-04T15:00:00.000Z",
  testedVersion: null,
  testedAt: null,
  sentBy: null,
  startedAt: null,
  finishedAt: null,
  pauseReason: null,
  stats: {
    recipients: 0,
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    unsubscribed: 0,
    failed: 0,
    skipped: 0,
  },
}

const status: MailStatusResponse = {
  list: "launches",
  sending: { enabled: true, reason: null, review: null },
  subscribers: { active: 5, pending: 0, deferred: 0, unsubscribed: 0, bounced: 0, complained: 0 },
  campaigns: [campaign],
}

describe("signals mail panel", () => {
  test("sending needs a test of the current version", () => {
    expect(canSendMail(campaign, status)).toBe(false)
    expect(canSendMail({ ...campaign, testedVersion: 1 }, status)).toBe(false)
    const tested = { ...campaign, testedVersion: 2 }
    expect(canSendMail(tested, status)).toBe(true)
    expect(canSendMail({ ...tested, status: "sent" }, status)).toBe(false)
    expect(
      canSendMail(tested, { ...status, subscribers: { ...status.subscribers, active: 0 } }),
    ).toBe(false)
    expect(canCancelMail(campaign)).toBe(true)
    expect(canCancelMail({ ...campaign, status: "sent" })).toBe(false)
  })

  test("edits send only what changed", () => {
    const fields = mailFields(campaign, "en")
    expect(mailPatch(campaign, { ...fields, body: "Texto\n" })).toBeNull()
    expect(mailPatch(campaign, { ...fields, subject: " Nuevo " })).toEqual({
      version: 2,
      subject: "Nuevo",
    })
  })

  test("the list keeps one entry per campaign", () => {
    expect(upsertMailCampaign(status, { ...campaign, version: 3 }).campaigns).toHaveLength(1)
    expect(
      upsertMailCampaign(status, { ...campaign, id: "cmp_ffffffffffffffff" }).campaigns[0].id,
    ).toBe("cmp_ffffffffffffffff")
  })

  test("the preview blocks scripts before any content", () => {
    const doc = mailPreviewDocument("<!doctype html><html><script>1</script></html>")
    expect(doc.startsWith('<!doctype html><meta http-equiv="Content-Security-Policy"')).toBe(true)
    expect(mailPreviewDocument("<p>x</p>")).toContain("default-src 'none'")
  })

  test("every locale names the recipient count", () => {
    expect(mailErrorCode("cooldown")).toBe("cooldown")
    expect(mailErrorCode("other")).toBeNull()
    for (const locale of locales) {
      expect(signalsCopy[locale].hub.mail.confirmSend(37)).toContain("37")
      expect(signalsCopy[locale].hub.mail.confirmSendAction(37)).toContain("37")
    }
    expect(signalsCopy.es.hub.mail.title).toBe("Correo semanal")
  })
})
