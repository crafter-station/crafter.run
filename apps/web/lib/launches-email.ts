/**
 * The address that may receive the Crafter Launches email, read from a Clerk user.
 *
 * Client-safe: no Node imports, so `useUser().user` and the server's `currentUser()` share it.
 * Only an address Clerk verified counts. An unverified one is never a fallback.
 */

export const MAX_EMAIL_LENGTH = 254

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const GITHUB_NOREPLY = /@users\.noreply\.github\.com$/i

export type EmailCandidate = {
  email: string | null | undefined
  /** Clerk's `verification.status`. Anything but "verified", including a missing value, is ineligible. */
  status?: string | null
}

/** Clerk's mail domains are not people, so they never reach a mailing list. */
export function isGithubNoreplyEmail(email: string): boolean {
  return GITHUB_NOREPLY.test(email.trim().toLowerCase())
}

/** Trims, lowercases and validates one address. Null unless Clerk verified it. */
export function normalizeVerifiedEmail(candidate: EmailCandidate): string | null {
  if (candidate.status !== "verified") return null
  const email = candidate.email?.trim().toLowerCase() ?? ""
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH) return null
  if (!EMAIL_SHAPE.test(email)) return null
  if (isGithubNoreplyEmail(email)) return null
  return email
}

/** The first eligible address in the order given, or null. */
export function pickEligibleEmail(candidates: readonly EmailCandidate[]): string | null {
  for (const candidate of candidates) {
    const email = normalizeVerifiedEmail(candidate)
    if (email) return email
  }
  return null
}

type ClerkEmailResource = {
  emailAddress?: string | null
  verification?: { status?: string | null } | null
}

/** `useUser().user` and `currentUser()`: camelCase, with the primary address on its own prop. */
export type ClerkUserEmails = {
  primaryEmailAddress?: ClerkEmailResource | null
  emailAddresses?: readonly ClerkEmailResource[] | null
}

function candidatesFrom(resources: readonly ClerkEmailResource[]): EmailCandidate[] {
  return resources.map((resource) => ({
    email: resource.emailAddress,
    status: resource.verification?.status ?? null,
  }))
}

export function pickLaunchesEmail(user: ClerkUserEmails | null | undefined): string | null {
  if (!user) return null
  const primary = user.primaryEmailAddress ? [user.primaryEmailAddress] : []
  return pickEligibleEmail(candidatesFrom([...primary, ...(user.emailAddresses ?? [])]))
}

type ClerkRestEmailAddress = {
  id?: string | null
  email_address?: string | null
  verification?: { status?: string | null } | null
}

/** `GET /v1/users` from the Clerk REST API: snake_case, addresses keyed by id. */
export type ClerkRestUserEmails = {
  primary_email_address_id?: string | null
  email_addresses?: readonly ClerkRestEmailAddress[] | null
}

export function clerkEmailCandidatesRest(user: ClerkRestUserEmails | null | undefined) {
  if (!user) return []
  const primaryId = user.primary_email_address_id ?? null
  const addresses = [...(user.email_addresses ?? [])]
  const ordered = primaryId
    ? [
        ...addresses.filter((address) => address.id === primaryId),
        ...addresses.filter((address) => address.id !== primaryId),
      ]
    : addresses
  return ordered.map((address) => ({
    email: address.email_address,
    status: address.verification?.status ?? null,
  }))
}

export function pickLaunchesEmailRest(user: ClerkRestUserEmails | null | undefined): string | null {
  return pickEligibleEmail(clerkEmailCandidatesRest(user))
}
