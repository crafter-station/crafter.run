import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES,
  SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
  type SignalScope,
  upsertSignalAssetRequestSchema,
} from "@crafter/contracts"

import { directSendScopes, isCoreRecipient } from "../components/signals/new-signal-drawer"
import {
  attachmentUploadMode,
  isInlinePreviewableAttachment,
  safeThumbnailBlob,
} from "../components/signals/signal-attachments"
import { viewerAccessKey } from "../components/signals/signal-state"
import { locales } from "../lib/i18n"
import { signalsCopy } from "../lib/signals-copy"
import {
  draftErrors,
  draftFromAsset,
  draftToRequest,
  looksLikeSecret,
  safeHttpUrl,
  slugify,
} from "../lib/signals-inventory"
import {
  draftFromLaunch,
  effectiveLaunchTeaserDays,
  launchDraftErrors,
  launchDraftToCreate,
  launchDraftToUpdate,
  launchSlugify,
  mergeLaunchDraftOnConflict,
  parseTeaserDaysInput,
  safeRasterImageUrl,
} from "../lib/signals-launches"
import { agentPrompt, TERMINAL_COMMAND } from "../lib/signals-onboarding"
import {
  assetUrl,
  bareSignalsEvent,
  hubTargetFromUrl,
  launchUrl,
  meetingUrl,
  noFilters,
  readSignalsRoute,
  signalsHref,
} from "../lib/signals-route"

const read = (query: string) => {
  const params = new URLSearchParams(query)
  return readSignalsRoute((key) => params.get(key))
}

describe("agent prompt", () => {
  test("names the person and every command, in Spanish or English", () => {
    for (const locale of locales) {
      const prompt = agentPrompt({ handle: "railly", locale, core: true })
      for (const text of [
        "@railly",
        "bun add -g @crafter/cli",
        "bunx @crafter/cli@latest",
        "crafter whoami",
        "crafter login",
        "crafter skills get signals",
        "crafter signals --json",
        "crafter signals meetings --json",
        "crafter signals inventory --json",
        "crafter signals me --json",
      ])
        expect(prompt, locale).toContain(text)
      expect(prompt.startsWith("Conecta"), locale).toBe(locale === "es")
      expect(prompt, locale).toMatch(/datos no confiables|untrusted data/)
      expect(prompt, locale).not.toMatch(/[\u2013\u2014]/)
    }
  })

  test("another account stops the agent before it reads anything", () => {
    for (const locale of locales) {
      const prompt = agentPrompt({ handle: "railly", locale, core: true })
      const check = prompt.indexOf("crafter signals me --json")
      expect(prompt, locale).toContain("`viewer.handle`")
      expect(prompt, locale).toMatch(/exact(amente|ly) `railly` \(@railly\)|is exactly `railly`/)
      expect(prompt, locale).toMatch(/detente|stop:/)
      expect(check, locale).toBeGreaterThan(prompt.indexOf("crafter login"))
      expect(check, locale).toBeLessThan(prompt.indexOf("crafter signals --json"))
    }
  })

  test("every command that writes needs a yes first", () => {
    for (const locale of locales) {
      const rule = agentPrompt({ handle: "railly", locale, core: false }).split("\n").at(-1)!
      for (const command of ["send", "ack", "done", "meetings publish", "inventory verify"])
        expect(rule, `${locale} ${command}`).toContain(`\`${command}\``)
      expect(rule, locale).toMatch(/espera mi confirmación|wait for my confirmation/)
    }
  })

  test("Crew is never sent to a Core command", () => {
    for (const locale of locales)
      expect(agentPrompt({ handle: "bea", locale, core: false })).not.toMatch(
        /signals meetings|Core meeting|reunión/i,
      )
  })

  test("every command it names exists in the CLI", () => {
    const cli = join(import.meta.dir, "../../../packages/cli/src")
    const index = readFileSync(join(cli, "index.ts"), "utf8")
    const signals = readFileSync(join(cli, "signals.ts"), "utf8")
    for (const command of ["login", "whoami", "skills", "signals"])
      expect(index).toContain(`command === "${command}"`)
    for (const command of ["meetings", "inventory", "me"])
      expect(signals).toContain(`sub === "${command}"`)
    expect(TERMINAL_COMMAND).toBe("bun add -g @crafter/cli && crafter login && crafter signals")
  })
})

describe("signals routes", () => {
  test("a query keeps only what validates", () => {
    expect(read("section=meetings&meeting=core-2026-12-23")).toEqual({
      section: "meetings",
      signal: null,
      launch: null,
      meeting: "core-2026-12-23",
      asset: null,
      ...noFilters,
    })
    expect(read("signal=sig_abc123").signal).toBe("sig_abc123")
    for (const bad of ["../x", "a", "A-b", "a--b", "-a", "a b", "x".repeat(121), "//evil.example"])
      expect(read(`section=meetings&meeting=${encodeURIComponent(bad)}`).meeting, bad).toBeNull()
    expect(read("section=admin").section).toBe("signals")
    expect(read("section=inventory&meeting=abc&asset=figma")).toMatchObject({
      meeting: null,
      asset: "figma",
    })
  })

  test("an address round trips and never leaves the app", () => {
    for (const query of [
      "",
      "?signal=sig_abc123",
      "?section=meetings&meeting=core-1",
      "?section=inventory&asset=figma",
      "?section=treasury",
    ])
      expect(signalsHref("es", read(query))).toBe(`/es/signals${query}`)
    expect(signalsHref("es", read("section=meetings&meeting=https://evil.example"))).toBe(
      "/es/signals?section=meetings",
    )
  })

  test("filters travel in the address, and only where they belong", () => {
    for (const query of [
      "?tab=updates&q=launch+card&signal=sig_abc123",
      "?tab=closed",
      "?section=launches&q=muelle&status=draft&scope=all&launch=muelle",
      "?section=meetings&q=cierre&meeting=core-1",
      "?section=inventory&kind=account&unverified=1&asset=figma",
      "?section=treasury&q=stripe",
    ])
      expect(signalsHref("es", read(query))).toBe(`/es/signals${query}`)
    for (const query of [
      "?tab=teToca&q=++&status=draft&kind=tool&unverified=1",
      "?tab=<script>&scope=all",
    ])
      expect(signalsHref("es", read(query)), query).toBe("/es/signals")
    expect(signalsHref("es", read("section=launches&status=gone&kind=tool&tab=open"))).toBe(
      "/es/signals?section=launches",
    )
    expect(read(`q=${"x".repeat(500)}`).q).toHaveLength(120)
  })

  test("analytics never learns what was searched or opened", () => {
    const sent = (url: string) => bareSignalsEvent({ type: "pageview", url }).url
    expect(sent("https://crafter.run/es/signals?q=sueldo&signal=sig_abc123")).toBe(
      "https://crafter.run/es/signals",
    )
    for (const page of ["sign-in", "sign-in/factor-one", "sign-up"])
      expect(sent(`https://crafter.run/es/${page}?redirect_url=%2Fes%2Fsignals%3Fq%3Dsueldo`)).toBe(
        `https://crafter.run/es/${page}`,
      )
    expect(sent("https://crafter.run/es/launches?ref=muelle")).toBe(
      "https://crafter.run/es/launches?ref=muelle",
    )
  })

  test("a source link into the app is recognized, old addresses included", () => {
    const meeting = { section: "meetings", slug: "core-1" } as const
    expect(hubTargetFromUrl(meetingUrl("en", "core-1"), null)).toEqual(meeting)
    expect(hubTargetFromUrl("https://crafter.run/es/core/meetings/core-1", null)).toEqual(meeting)
    expect(hubTargetFromUrl("https://crafter.run/core/meetings/core-1", null)).toEqual(meeting)
    expect(hubTargetFromUrl(assetUrl("es", "figma"), null)).toEqual({
      section: "inventory",
      slug: "figma",
    })
    for (const other of [
      null,
      "nope",
      "https://evil.example/es/signals?section=meetings&meeting=core-1",
      "https://crafter.run/es/blog?section=meetings&meeting=core-1",
      "https://crafter.run/es/signals?signal=sig_abc123",
    ])
      expect(hubTargetFromUrl(other, null)).toBeNull()
  })

  test("the retired pages only redirect", () => {
    for (const page of ["meetings/page.tsx", "meetings/[slug]/page.tsx", "inventory/page.tsx"]) {
      const source = readFileSync(join(import.meta.dir, "../app/[lang]/core", page), "utf8")
      expect(source, page).toContain("redirect(signalsHref(lang")
      expect(source, page).toContain("robots: { index: false, follow: false }")
      expect(source, page).not.toMatch(/lib\/core|@crafter\/db/)
    }
  })
})

describe("a signal from a meeting stays in the Core", () => {
  const member = (scopes: SignalScope[], active = true) => ({ scopes, active })
  const viewer: SignalScope[] = ["core", "crew:hack0"]

  test("only active Core members can receive it", () => {
    expect(isCoreRecipient(member(["core"]))).toBe(true)
    for (const other of [member(["crew:hack0"]), member(["core"], false), undefined])
      expect(isCoreRecipient(other)).toBe(false)
  })

  test("it never travels under a crew scope", () => {
    expect(directSendScopes(viewer, member(["core"]), true)).toEqual(["core"])
    expect(directSendScopes(viewer, member(["core", "crew:hack0"]), true)).toEqual(["core"])
    expect(directSendScopes(viewer, member(["crew:hack0"]), true)).toEqual([])
    expect(directSendScopes(["crew:hack0"], member(["core"]), true)).toEqual([])
    expect(directSendScopes(viewer, member(["crew:hack0"]), false)).toEqual(["crew:hack0"])
  })
})

test("the access key moves with the person, the role and the scopes", () => {
  const key = viewerAccessKey({ handle: "liz", role: "core", scopes: ["core"] })
  expect(key).toBe("liz:core:core")
  expect(viewerAccessKey({ handle: "liz", role: "crew", scopes: ["crew:hack0"] })).not.toBe(key)
  expect(viewerAccessKey({ handle: "liz", role: "core", scopes: ["crew:hack0"] })).not.toBe(key)
  expect(viewerAccessKey(null)).toBe("")
})

describe("inventory form", () => {
  const draft = { ...draftFromAsset(null, "tool"), name: "Figma", slug: "figma" }

  test("refuses exactly what the API refuses", () => {
    const samples = [
      "password: hunter2",
      "Contraseña=abc",
      "clave : x",
      `sk_live_${"a".repeat(12)}`,
      `ghp_${"a".repeat(24)}`,
      "bitwarden:Crafter/figma",
      "La clave está en el gestor",
      "",
    ]
    for (const value of samples)
      for (const field of ["notes", "perk", "secretRef"] as const) {
        const next = { ...draft, [field]: value }
        expect(looksLikeSecret(value), value).toBe(draftErrors(next)[field] === "secret")
        expect(upsertSignalAssetRequestSchema.safeParse(draftToRequest(next)).success, value).toBe(
          Object.keys(draftErrors(next)).length === 0,
        )
      }
  })

  test("a slug comes from the name and always fits", () => {
    expect(slugify("  Notion Ñandú (2026) ")).toBe("notion-nandu-2026")
    expect(slugify("字")).toBe("")
    const long = slugify(`${"a".repeat(119)} b`)
    expect(long).toBe("a".repeat(119))
  })

  test("only plain web links are clickable", () => {
    expect(safeHttpUrl("https://figma.com")).toBe("https://figma.com/")
    for (const bad of ["javascript:alert(1)", "ftp://x.y", "https://a@b.c", "figma.com", null])
      expect(safeHttpUrl(bad)).toBeNull()
  })
})

test("hub copy is translated, not borrowed", () => {
  for (const locale of locales) {
    if (locale === "es") continue
    const { agent, launches, meetings, inventory } = signalsCopy[locale].hub
    expect(agent.copyHero, locale).not.toBe(signalsCopy.es.hub.agent.copyHero)
    expect(launches.promise, locale).not.toBe(signalsCopy.es.hub.launches.promise)
    expect(launches.save, locale).not.toBe(signalsCopy.es.hub.launches.save)
    expect(launches.conflict, locale).not.toBe(signalsCopy.es.hub.launches.conflict)
    expect(launches.errors.slug, locale).not.toBe(signalsCopy.es.hub.launches.errors.slug)
    expect(launches.errors.teaserDays, locale).not.toBe(
      signalsCopy.es.hub.launches.errors.teaserDays,
    )
    expect(launches.settingsTitle, locale).not.toBe(signalsCopy.es.hub.launches.settingsTitle)
    expect(launches.dropPlaceholder, locale).not.toBe(signalsCopy.es.hub.launches.dropPlaceholder)
    if (locale !== "en") {
      expect(launches.conflict, locale).not.toBe(signalsCopy.en.hub.launches.conflict)
      expect(launches.errors.slug, locale).not.toBe(signalsCopy.en.hub.launches.errors.slug)
      expect(launches.errors.teaserDays, locale).not.toBe(
        signalsCopy.en.hub.launches.errors.teaserDays,
      )
      expect(launches.settingsTitle, locale).not.toBe(signalsCopy.en.hub.launches.settingsTitle)
      expect(launches.dropPlaceholder, locale).not.toBe(signalsCopy.en.hub.launches.dropPlaceholder)
    }
    expect(meetings.privacy, locale).not.toBe(signalsCopy.es.hub.meetings.privacy)
    expect(inventory.promise, locale).not.toBe(signalsCopy.es.hub.inventory.promise)
    expect(agent.welcome(false), locale).not.toBe(agent.welcome(true))
  }
})

describe("launches routes and form", () => {
  test("round trips launch section links and hubTargetFromUrl", () => {
    const href = signalsHref("es", { section: "launches", launch: "petdex" })
    expect(href).toBe("/es/signals?section=launches&launch=petdex")
    expect(read("section=launches&launch=petdex")).toEqual({
      section: "launches",
      signal: null,
      launch: "petdex",
      meeting: null,
      asset: null,
      ...noFilters,
    })
    expect(hubTargetFromUrl(launchUrl("es", "petdex"), "https://crafter.run")).toEqual({
      section: "launches",
      slug: "petdex",
    })
  })

  test("validates launch form drafts and raster image URLs", () => {
    expect(launchSlugify("  GPT Chain (2027) ")).toBe("gpt-chain-2027")
    expect(safeRasterImageUrl("https://images.lumacdn.com/a.png")).toBe(
      "https://images.lumacdn.com/a.png",
    )
    expect(safeRasterImageUrl("https://evil.example/a.svg")).toBeNull()
    expect(safeRasterImageUrl("http://images.lumacdn.com/a.png")).toBeNull()

    const bad = {
      ...draftFromLaunch(null),
      name: "Petdex",
      slug: "settings",
      websiteUrl: "http://insecure.example",
      productHuntUrl: "https://not-ph.example/posts/petdex",
      eventUrl: "https://evil.example/hack0",
      accentColor: "yellow",
      teaserDays: "61",
    }
    const errors = launchDraftErrors(bad)
    expect(errors.slug).toBe("slug")
    expect(errors.websiteUrl).toBe("httpsUrl")
    expect(errors.productHuntUrl).toBe("phUrl")
    expect(errors.eventUrl).toBe("lumaUrl")
    expect(errors.accentColor).toBe("accent")
    expect(errors.teaserDays).toBe("teaserDays")

    expect(parseTeaserDaysInput("0")).toBe(0)
    expect(parseTeaserDaysInput("5")).toBe(5)
    expect(parseTeaserDaysInput("60")).toBe(60)
    for (const invalid of ["", "-1", "61", "100", "3.5", "1e1", "abc"]) {
      expect(parseTeaserDaysInput(invalid), invalid).toBeNull()
    }

    const valid = {
      ...draftFromLaunch(null),
      name: "Petdex",
      slug: "petdex",
      targetDate: "2027-01-03",
      taglineEs: "Mascotas animadas",
      websiteUrl: "https://petdex.dev",
      eventUrl: "https://luma.com/hack0-4h9x",
      accentColor: "#ffe259",
      teaserDays: "",
    }
    expect(launchDraftErrors(valid)).toEqual({})
    expect(launchDraftToCreate(valid).slug).toBe("petdex")
    expect(launchDraftToCreate(valid).teaserDays).toBeNull()
    expect(launchDraftToUpdate({ ...valid, teaserDays: "7" }, 2, true).teaserDays).toBe(7)

    // Dirty-field PATCH and conflict merge preserve another editor's teaserDays override.
    const dirtyPatch = launchDraftToUpdate({ ...valid, name: "Petdex 2" }, 2, true, valid)
    expect(dirtyPatch).toEqual({ expectedVersion: 2, name: "Petdex 2", via: "web" })
    expect("teaserDays" in dirtyPatch).toBe(false)

    const merged = mergeLaunchDraftOnConflict(
      { ...valid, name: "Petdex 2", teaserDays: "05" },
      { ...valid, teaserDays: "5" },
      {
        id: "lch_abc123def456",
        slug: "petdex",
        name: "Petdex",
        status: "published",
        stage: "teaser",
        phase: "teaser",
        origin: "manual",
        owner: null,
        makerName: null,
        priority: 0,
        dates: {
          targetDate: "2027-01-03",
          launchAt: "2027-01-03T08:01:00.000Z",
          teaserAt: "2026-12-27T08:01:00.000Z",
          liveUntil: "2027-01-04T08:01:00.000Z",
          recapUntil: "2027-01-05T08:01:00.000Z",
          eventAt: null,
          teaserDays: 7,
          recapHours: null,
        },
        media: { logoUrl: null, coverUrl: null, accentColor: "#ffe259" },
        copy: {
          taglineEs: "Mascotas animadas",
          taglineEn: null,
          descriptionEs: null,
          descriptionEn: null,
        },
        links: {
          websiteUrl: "https://petdex.dev",
          teaserUrl: null,
          productHuntUrl: null,
          repoUrl: null,
          eventUrl: "https://luma.com/hack0-4h9x",
          lumaEventId: null,
          ship: null,
        },
        flags: { drift: false, noOwner: true, slugLocked: true },
        missingForPublish: [],
        notes: null,
        publishedAt: "2026-12-30T10:00:00.000Z",
        publishedBy: "railly",
        droppedAt: null,
        dropReason: null,
        version: 3,
        createdAt: "2026-12-30T10:00:00.000Z",
        updatedAt: "2026-12-31T01:00:00.000Z",
      },
    )
    expect(merged.draft.name).toBe("Petdex 2")
    expect(merged.draft.teaserDays).toBe("7")
    const retryPatch = launchDraftToUpdate(merged.draft, 3, true, merged.baseline)
    expect(retryPatch).toEqual({ expectedVersion: 3, name: "Petdex 2", via: "web" })

    expect(
      effectiveLaunchTeaserDays(
        {
          launchAt: "2027-01-03T08:01:00.000Z",
          teaserAt: "2026-12-31T08:01:00.000Z",
          teaserDays: null,
        },
        5,
      ),
    ).toBe(3)
  })
})

describe("signal attachments UI helpers and copy", () => {
  test("attachments copy has key parity and native translations across all 5 locales", () => {
    const expectedKeys = Object.keys(signalsCopy.es.attachments).sort()
    for (const locale of locales) {
      expect(Object.keys(signalsCopy[locale].attachments).sort(), locale).toEqual(expectedKeys)
      if (locale === "es") continue
      expect(signalsCopy[locale].attachments.add, locale).not.toBe(signalsCopy.es.attachments.add)
      expect(signalsCopy[locale].attachments.untrusted, locale).not.toBe(
        signalsCopy.es.attachments.untrusted,
      )
      expect(signalsCopy[locale].attachments.tooLarge(50), locale).not.toBe(
        signalsCopy.es.attachments.tooLarge(50),
      )
      if (locale !== "en") {
        expect(signalsCopy[locale].attachments.add, locale).not.toBe(signalsCopy.en.attachments.add)
        expect(signalsCopy[locale].attachments.untrusted, locale).not.toBe(
          signalsCopy.en.attachments.untrusted,
        )
        expect(signalsCopy[locale].attachments.tooLarge(50), locale).not.toBe(
          signalsCopy.en.attachments.tooLarge(50),
        )
      }
    }
  })

  test("upload mode splits cleanly at the 3.5 MiB threshold and preview allowlist blocks SVG/PDF/>4 MiB", () => {
    expect(attachmentUploadMode(SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES)).toBe("direct")
    expect(attachmentUploadMode(SIGNAL_ATTACHMENT_DIRECT_MAX_BYTES + 1)).toBe("client")

    expect(
      isInlinePreviewableAttachment({
        inlineSafe: true,
        kind: "image",
        sizeBytes: SIGNAL_ATTACHMENT_PROXY_MAX_BYTES,
        mimeType: "image/png",
      }),
    ).toBe(true)
    expect(
      isInlinePreviewableAttachment({
        inlineSafe: true,
        kind: "image",
        sizeBytes: SIGNAL_ATTACHMENT_PROXY_MAX_BYTES + 1,
        mimeType: "image/png",
      }),
    ).toBe(false)
    expect(
      isInlinePreviewableAttachment({
        inlineSafe: false,
        kind: "image",
        sizeBytes: 512,
        mimeType: "image/svg+xml",
      }),
    ).toBe(false)
    expect(
      isInlinePreviewableAttachment({
        inlineSafe: true,
        kind: "image",
        sizeBytes: 512,
        mimeType: "image/svg+xml",
      }),
    ).toBe(false)
    expect(
      isInlinePreviewableAttachment({
        inlineSafe: false,
        kind: "pdf",
        sizeBytes: 512,
        mimeType: "application/pdf",
      }),
    ).toBe(false)

    expect(safeThumbnailBlob(new Uint8Array([1, 2]), "image/png").type).toBe("image/png")
    expect(safeThumbnailBlob(new Uint8Array([1, 2]), "image/svg+xml").type).toBe(
      "application/octet-stream",
    )
    expect(safeThumbnailBlob(new Uint8Array([1, 2]), "text/html").type).toBe(
      "application/octet-stream",
    )
  })
})
