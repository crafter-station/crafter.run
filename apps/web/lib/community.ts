export const COMMUNITY_CHAT_HOST = "chat.crafter.run"
export const COMMUNITY_CHAT_URL = `https://${COMMUNITY_CHAT_HOST}`

const COMMUNITY_CHAT_PATH = /^\/(?:(?:en|es|pt|zh|ja)\/)?chat\/?$/

function normalizeHost(rawHost: string | null | undefined): string {
  if (!rawHost) return ""
  const first = rawHost.split(",")[0]?.trim().toLowerCase() ?? ""
  return first.replace(/:\d+$/, "")
}

export function isCommunityChatRequest(input: { host?: string | null; pathname: string }): boolean {
  if (normalizeHost(input.host) === COMMUNITY_CHAT_HOST) return true
  return COMMUNITY_CHAT_PATH.test(input.pathname)
}

export function parseCommunityWhatsappTarget(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "https:") return null
    const host = parsed.hostname.toLowerCase()
    if (host === COMMUNITY_CHAT_HOST) return null
    if (
      (host === "crafter.run" || host === "www.crafter.run") &&
      COMMUNITY_CHAT_PATH.test(parsed.pathname)
    ) {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function resolveCommunityChatRedirect(input: {
  host?: string | null
  pathname: string
  target?: string | null
}): string | null {
  if (!isCommunityChatRequest(input)) return null
  return parseCommunityWhatsappTarget(input.target)
}
