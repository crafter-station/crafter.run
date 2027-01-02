import { describe, expect, test } from "bun:test"

import {
  MAX_EMAIL_LENGTH,
  isGithubNoreplyEmail,
  normalizeVerifiedEmail,
  pickEligibleEmail,
  pickLaunchesEmail,
  pickLaunchesEmailRest,
} from "@/lib/launches-email"

const verified = (emailAddress: string) => ({
  emailAddress,
  verification: { status: "verified" },
})
const unverified = (emailAddress: string) => ({
  emailAddress,
  verification: { status: "unverified" },
})

describe("pickEligibleEmail", () => {
  test("returns the first verified address, trimmed and lowercased", () => {
    expect(
      pickEligibleEmail([
        { email: "  Ada@Example.COM ", status: "verified" },
        { email: "grace@example.com", status: "verified" },
      ]),
    ).toBe("ada@example.com")
  })

  test("never falls back to an unverified address", () => {
    expect(pickEligibleEmail([{ email: "ada@example.com", status: "unverified" }])).toBeNull()
    expect(pickEligibleEmail([{ email: "ada@example.com", status: null }])).toBeNull()
    expect(pickEligibleEmail([{ email: "ada@example.com", status: undefined }])).toBeNull()
    expect(pickEligibleEmail([{ email: "ada@example.com" }])).toBeNull()
  })

  test("skips a malformed or oversized address and keeps looking", () => {
    expect(
      pickEligibleEmail([
        { email: "not-an-email", status: "verified" },
        { email: "no-dot@example", status: "verified" },
        { email: "two words@example.com", status: "verified" },
        { email: `${"a".repeat(MAX_EMAIL_LENGTH)}@example.com`, status: "verified" },
        { email: "ada@example.com", status: "verified" },
      ]),
    ).toBe("ada@example.com")
    expect(pickEligibleEmail([])).toBeNull()
  })

  test("rejects GitHub noreply addresses", () => {
    const noreply = "12345+railly@users.noreply.github.com"
    expect(isGithubNoreplyEmail(noreply.toUpperCase())).toBe(true)
    expect(normalizeVerifiedEmail({ email: noreply, status: "verified" })).toBeNull()
    expect(
      pickEligibleEmail([
        { email: noreply, status: "verified" },
        { email: "railly@crafter.run", status: "verified" },
      ]),
    ).toBe("railly@crafter.run")
  })
})

describe("pickLaunchesEmail", () => {
  test("prefers the primary address", () => {
    expect(
      pickLaunchesEmail({
        primaryEmailAddress: verified("primary@example.com"),
        emailAddresses: [verified("secondary@example.com")],
      }),
    ).toBe("primary@example.com")
  })

  test("an unverified primary gives way to a verified secondary", () => {
    expect(
      pickLaunchesEmail({
        primaryEmailAddress: unverified("primary@example.com"),
        emailAddresses: [unverified("primary@example.com"), verified("Secondary@Example.com")],
      }),
    ).toBe("secondary@example.com")
  })

  test("a missing verification block is ineligible", () => {
    expect(
      pickLaunchesEmail({
        primaryEmailAddress: { emailAddress: "primary@example.com" },
        emailAddresses: [{ emailAddress: "secondary@example.com", verification: null }],
      }),
    ).toBeNull()
  })

  test("a GitHub noreply only account has no address", () => {
    expect(
      pickLaunchesEmail({
        primaryEmailAddress: verified("999+railly@users.noreply.github.com"),
        emailAddresses: [verified("999+railly@users.noreply.github.com")],
      }),
    ).toBeNull()
  })

  test("handles signed-out and empty users", () => {
    expect(pickLaunchesEmail(null)).toBeNull()
    expect(pickLaunchesEmail(undefined)).toBeNull()
    expect(pickLaunchesEmail({})).toBeNull()
    expect(pickLaunchesEmail({ primaryEmailAddress: null, emailAddresses: [] })).toBeNull()
  })
})

describe("pickLaunchesEmailRest", () => {
  const address = (id: string, emailAddress: string, status: string) => ({
    id,
    email_address: emailAddress,
    verification: { status },
  })

  test("reads the snake_case Clerk REST shape and follows the primary id", () => {
    expect(
      pickLaunchesEmailRest({
        primary_email_address_id: "id_2",
        email_addresses: [
          address("id_1", "first@example.com", "verified"),
          address("id_2", " Primary@Example.com ", "verified"),
        ],
      }),
    ).toBe("primary@example.com")
  })

  test("an unverified primary falls through to a verified address", () => {
    expect(
      pickLaunchesEmailRest({
        primary_email_address_id: "id_1",
        email_addresses: [
          address("id_1", "primary@example.com", "unverified"),
          address("id_2", "secondary@example.com", "verified"),
        ],
      }),
    ).toBe("secondary@example.com")
  })

  test("rejects unverified, noreply and empty payloads", () => {
    expect(
      pickLaunchesEmailRest({
        primary_email_address_id: "id_1",
        email_addresses: [address("id_1", "primary@example.com", "unverified")],
      }),
    ).toBeNull()
    expect(
      pickLaunchesEmailRest({
        primary_email_address_id: "id_1",
        email_addresses: [address("id_1", "1+railly@users.noreply.github.com", "verified")],
      }),
    ).toBeNull()
    expect(pickLaunchesEmailRest({})).toBeNull()
    expect(pickLaunchesEmailRest(null)).toBeNull()
    expect(pickLaunchesEmailRest({ email_addresses: [] })).toBeNull()
  })
})
