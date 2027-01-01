import { describe, expect, test } from "bun:test"

import {
  COMMUNITY_CHAT_HOST,
  COMMUNITY_CHAT_URL,
  isCommunityChatRequest,
  parseCommunityWhatsappTarget,
  resolveCommunityChatRedirect,
} from "../lib/community"

const INVITE = "https://chat.whatsapp.com/ExampleInviteCode123456"

describe("community chat redirect", () => {
  test("canonical url points at chat.crafter.run", () => {
    expect(COMMUNITY_CHAT_HOST).toBe("chat.crafter.run")
    expect(COMMUNITY_CHAT_URL).toBe("https://chat.crafter.run")
  })

  test("matches chat.crafter.run on any path, case, port, or forwarded host list", () => {
    expect(isCommunityChatRequest({ host: "chat.crafter.run", pathname: "/" })).toBe(true)
    expect(isCommunityChatRequest({ host: "CHAT.CRAFTER.RUN:443", pathname: "/join" })).toBe(true)
    expect(
      isCommunityChatRequest({
        host: "chat.crafter.run, crafter-run.vercel.app",
        pathname: "/en",
      }),
    ).toBe(true)
  })

  test("matches /chat and localized /:lang/chat on crafter.run", () => {
    for (const pathname of [
      "/chat",
      "/chat/",
      "/en/chat",
      "/es/chat",
      "/pt/chat/",
      "/zh/chat",
      "/ja/chat",
    ]) {
      expect(isCommunityChatRequest({ host: "crafter.run", pathname })).toBe(true)
    }
  })

  test("ignores unrelated hosts and paths", () => {
    for (const pathname of ["/", "/en", "/chats", "/en/chats", "/en/chat/extra", "/changelog"]) {
      expect(isCommunityChatRequest({ host: "crafter.run", pathname })).toBe(false)
    }
  })

  test("validates target url and blocks self-redirect loops", () => {
    expect(parseCommunityWhatsappTarget(INVITE)).toBe(INVITE)
    expect(parseCommunityWhatsappTarget(`  ${INVITE}  `)).toBe(INVITE)
    expect(parseCommunityWhatsappTarget("")).toBeNull()
    expect(parseCommunityWhatsappTarget(undefined)).toBeNull()
    expect(parseCommunityWhatsappTarget("http://chat.whatsapp.com/abc")).toBeNull()
    expect(parseCommunityWhatsappTarget("javascript:alert(1)")).toBeNull()
    expect(parseCommunityWhatsappTarget("https://chat.crafter.run")).toBeNull()
    expect(parseCommunityWhatsappTarget("https://chat.crafter.run/join")).toBeNull()
    expect(parseCommunityWhatsappTarget("https://crafter.run/chat")).toBeNull()
    expect(parseCommunityWhatsappTarget("https://www.crafter.run/es/chat")).toBeNull()
  })

  test("resolves redirect target for both host and path entrypoints", () => {
    expect(
      resolveCommunityChatRedirect({
        host: "chat.crafter.run",
        pathname: "/",
        target: INVITE,
      }),
    ).toBe(INVITE)
    expect(
      resolveCommunityChatRedirect({
        host: "crafter.run",
        pathname: "/chat",
        target: INVITE,
      }),
    ).toBe(INVITE)
    expect(
      resolveCommunityChatRedirect({
        host: "crafter.run",
        pathname: "/es/chat",
        target: INVITE,
      }),
    ).toBe(INVITE)
    expect(
      resolveCommunityChatRedirect({
        host: "crafter.run",
        pathname: "/chat",
        target: undefined,
      }),
    ).toBeNull()
  })
})
