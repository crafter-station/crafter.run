import { describe, expect, test } from "bun:test"

import {
  LAUNCHES_PARTNER_ORIGINS,
  extraPartnerOrigins,
  isExactOrigin,
  isVercelOrigin,
  launchesCorsHeaders,
  launchesOriginDecision,
} from "@/lib/launches-cors"

const request = "https://crafter.run"
const allow = (cors: string | null) => ({ allowed: true, cors })
const denied = { allowed: false }

describe("launchesOriginDecision", () => {
  test("only a missing Origin header is untouched", () => {
    expect(launchesOriginDecision(null, request)).toEqual(allow(null))
    expect(launchesOriginDecision(null, request, "https://partner.dev")).toEqual(allow(null))
  })

  test("an empty Origin is refused, not treated as absent", () => {
    expect(launchesOriginDecision("", request)).toEqual(denied)
    expect(launchesOriginDecision("", request, "https://partner.dev")).toEqual(denied)
    expect(launchesOriginDecision("   ", request)).toEqual(denied)
  })

  test("same-origin requests need no CORS header", () => {
    expect(launchesOriginDecision("https://crafter.run", request)).toEqual(allow(null))
    expect(launchesOriginDecision("https://www.crafter.run", "https://www.crafter.run")).toEqual(
      allow(null),
    )
    expect(launchesOriginDecision("https://crafter.run", "https://www.crafter.run")).toEqual(
      allow(null),
    )
    expect(launchesOriginDecision("https://www.crafter.run", "https://crafter.run")).toEqual(
      allow(null),
    )
    expect(launchesOriginDecision("http://localhost:3000", "http://localhost:3000")).toEqual(
      allow(null),
    )
  })

  test("partner origins are echoed back exactly", () => {
    expect(launchesOriginDecision("https://petdex.dev", request)).toEqual(
      allow("https://petdex.dev"),
    )
    expect(launchesOriginDecision("https://hack0.dev", request)).toEqual(allow("https://hack0.dev"))
    expect([...LAUNCHES_PARTNER_ORIGINS]).toEqual(["https://petdex.dev", "https://hack0.dev"])
  })

  test("extra origins come from an env list and must be clean", () => {
    const extra = " https://partner.dev , https://petdex.dev/x , not-an-origin, https://2.dev "
    expect(extraPartnerOrigins(extra)).toEqual(["https://partner.dev", "https://2.dev"])
    expect(launchesOriginDecision("https://partner.dev", request, extra)).toEqual(
      allow("https://partner.dev"),
    )
    expect(launchesOriginDecision("https://2.dev", request, extra)).toEqual(allow("https://2.dev"))
    expect(launchesOriginDecision("https://petdex.dev", request, extra)).toEqual(
      allow("https://petdex.dev"),
    )
    expect(extraPartnerOrigins(undefined)).toEqual([])
    expect(extraPartnerOrigins("")).toEqual([])
  })

  test("refuses the null origin, wildcards, paths, trailing slashes and plain http partners", () => {
    for (const origin of [
      "null",
      "*",
      "https://*.vercel.app",
      "https://crafter-run.vercel.app",
      "http://petdex.dev",
      "https://petdex.dev/",
      "https://petdex.dev/launches",
      "https://petdex.dev?ref=x",
      "//petdex.dev",
      "javascript:alert(1)",
      "HTTPS://PETDEX.DEV",
    ])
      expect(launchesOriginDecision(origin, request), origin).toEqual(denied)
  })

  test("refuses an unlisted https origin", () => {
    expect(launchesOriginDecision("https://evil.example", request)).toEqual(denied)
    expect(launchesOriginDecision("https://evil.example", request, "https://partner.dev")).toEqual(
      denied,
    )
  })

  test("refuses every Vercel caller origin, including trailing-dot hostnames, while keeping canonical hosts behind Vercel", () => {
    for (const origin of [
      "https://vercel.app",
      "https://foo.vercel.app",
      "https://a.b.vercel.app",
      "https://foo.vercel.app.",
      "https://vercel.app.",
    ])
      expect(launchesOriginDecision(origin, request), origin).toEqual(denied)

    // Same-origin must not launder a preview deployment into a trusted caller.
    expect(launchesOriginDecision("https://foo.vercel.app", "https://foo.vercel.app")).toEqual(
      denied,
    )
    // Canonical Crafter and partner origins remain allowed even if the internal Vercel request host is *.vercel.app.
    expect(launchesOriginDecision("https://crafter.run", "https://foo.vercel.app")).toEqual(
      allow(null),
    )
    expect(launchesOriginDecision("https://www.crafter.run", "https://foo.vercel.app")).toEqual(
      allow(null),
    )
    expect(launchesOriginDecision("https://petdex.dev", "https://foo.vercel.app")).toEqual(
      allow("https://petdex.dev"),
    )
    expect(
      launchesOriginDecision("https://foo.vercel.app", request, "https://foo.vercel.app"),
    ).toEqual(denied)
    expect(
      launchesOriginDecision("https://bar.vercel.app.", request, "https://bar.vercel.app."),
    ).toEqual(denied)

    expect(
      extraPartnerOrigins("https://foo.vercel.app, https://bar.vercel.app., https://partner.dev"),
    ).toEqual(["https://partner.dev"])
  })

  test("recognizes Vercel hosts without catching lookalikes", () => {
    expect(isVercelOrigin("https://vercel.app")).toBe(true)
    expect(isVercelOrigin("https://foo.vercel.app")).toBe(true)
    expect(isVercelOrigin("https://foo.vercel.app.")).toBe(true)
    expect(isVercelOrigin("https://petdex.dev")).toBe(false)
    expect(isVercelOrigin("https://notvercel.app")).toBe(false)
    expect(isVercelOrigin("https://crafter-run.vercel.app.evil.example")).toBe(false)
    expect(isVercelOrigin("not a url")).toBe(false)
  })

  test("accepts only exact origin strings", () => {
    expect(isExactOrigin("https://petdex.dev")).toBe(true)
    expect(isExactOrigin("https://petdex.dev:8443")).toBe(true)
    for (const value of [
      "",
      "null",
      "petdex.dev",
      "https://petdex.dev/",
      "https://petdex.dev/x",
      "https://*.petdex.dev",
      "ftp://petdex.dev",
    ])
      expect(isExactOrigin(value), value).toBe(false)
  })
})

describe("launchesCorsHeaders", () => {
  test("always varies on Origin and never caches", () => {
    expect(launchesCorsHeaders(null)).toEqual({ Vary: "Origin", "Cache-Control": "no-store" })
    expect(launchesCorsHeaders("https://petdex.dev")).toEqual({
      Vary: "Origin",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "https://petdex.dev",
    })
  })

  test("preflight headers only when an origin is echoed", () => {
    expect(launchesCorsHeaders("https://petdex.dev", { preflight: true })).toEqual({
      Vary: "Origin",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "https://petdex.dev",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
    })
    expect(launchesCorsHeaders(null, { preflight: true })).toEqual({
      Vary: "Origin",
      "Cache-Control": "no-store",
    })
  })

  test("never allows credentials or a wildcard", () => {
    for (const headers of [
      launchesCorsHeaders(null),
      launchesCorsHeaders("https://petdex.dev"),
      launchesCorsHeaders("https://petdex.dev", { preflight: true }),
    ]) {
      expect(Object.keys(headers)).not.toContain("Access-Control-Allow-Credentials")
      expect(Object.values(headers)).not.toContain("*")
    }
  })
})
