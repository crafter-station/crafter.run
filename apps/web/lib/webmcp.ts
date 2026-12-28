import type { PaletteIndex } from "@/lib/command-palette-copy"
import { isLocale, type Locale, withLocale } from "@/lib/i18n"

export type WebMcpJsonSchema = {
  type: "object"
  properties?: Record<string, unknown>
  required?: string[]
  additionalProperties?: boolean
}

export type WebMcpAnnotations = {
  readOnlyHint?: boolean
}

export type WebMcpToolDefinition = {
  name: string
  description: string
  inputSchema: WebMcpJsonSchema
  annotations?: WebMcpAnnotations
  execute: (input: Record<string, unknown>) => Promise<unknown> | unknown
}

export type DocumentModelContext = {
  registerTool: (
    tool: WebMcpToolDefinition,
    options?: { signal?: AbortSignal },
  ) => Promise<void> | void
}

type DocumentWithModelContext = Document & {
  modelContext?: DocumentModelContext
}

export const SITE_SECTIONS = {
  home: "/",
  universe: "/universe",
  ships: "/ships",
  oss: "/oss",
  events: "/events",
  gallery: "/events/gallery",
  crafters: "/crafters",
  team: "/team",
  blog: "/blog",
  changelog: "/changelog",
  docs: "/docs",
  workbench: "/workbench",
  services: "/services",
  jobs: "/jobs",
  brand: "/brand",
  contact: "/contact",
  bounties: "/bounties",
  products: "/products",
} as const

export type SiteSection = keyof typeof SITE_SECTIONS

export const SITE_SECTION_NAMES = Object.keys(SITE_SECTIONS) as SiteSection[]

export function getModelContext(
  doc: Document | undefined = typeof document === "undefined" ? undefined : document,
): DocumentModelContext | null {
  if (!doc) return null
  const mc = (doc as DocumentWithModelContext).modelContext
  if (!mc || typeof mc.registerTool !== "function") return null
  return mc
}

export function registerWebMcpTools(
  tools: WebMcpToolDefinition[],
  signal: AbortSignal,
  mc: DocumentModelContext | null = getModelContext(),
): number {
  if (!mc || signal.aborted) return 0
  let count = 0
  for (const tool of tools) {
    try {
      const result = mc.registerTool(tool, { signal })
      if (result && typeof (result as Promise<void>).catch === "function") {
        void (result as Promise<void>).catch(() => undefined)
      }
      count += 1
    } catch {
      // Ignore unsupported or duplicate tool registration failures.
    }
  }
  return count
}

export type SafePathResult =
  { ok: true; href: string; locale: Locale } | { ok: false; error: string }

export function resolveSafeSitePath(
  input: { section?: unknown; path?: unknown; locale?: unknown },
  fallbackLocale: Locale,
): SafePathResult {
  const locale =
    typeof input.locale === "string" && isLocale(input.locale) ? input.locale : fallbackLocale

  if (input.locale !== undefined && !isLocale(String(input.locale))) {
    return {
      ok: false,
      error: `Unsupported locale "${String(input.locale)}".`,
    }
  }

  if (typeof input.section === "string" && input.section.length > 0) {
    if (!(input.section in SITE_SECTIONS)) {
      return {
        ok: false,
        error: `Unknown section "${input.section}". Valid sections: ${SITE_SECTION_NAMES.join(", ")}.`,
      }
    }
    const target = SITE_SECTIONS[input.section as SiteSection]
    return { ok: true, href: withLocale(target, locale), locale }
  }

  if (typeof input.path === "string" && input.path.trim().length > 0) {
    const raw = input.path.trim()
    if (
      !raw.startsWith("/") ||
      raw.startsWith("//") ||
      raw.includes("://") ||
      raw.includes("\\") ||
      /[\u0000-\u001f]/.test(raw) ||
      raw.split("/").some((segment) => segment === "..")
    ) {
      return {
        ok: false,
        error: "Path must be a safe site-relative path starting with '/'.",
      }
    }

    const firstSegment = raw.split("/")[1]
    if (firstSegment && isLocale(firstSegment)) {
      return { ok: true, href: raw, locale: firstSegment }
    }
    return { ok: true, href: withLocale(raw, locale), locale }
  }

  return {
    ok: false,
    error: "Provide either 'section' or a site-relative 'path'.",
  }
}

export type SiteSearchKind = "all" | "pages" | "ships" | "crafters" | "docs" | "events"

export type SiteSearchHit = {
  kind: Exclude<SiteSearchKind, "all">
  title: string
  subtitle?: string
  href: string
}

export function filterCommandIndex(
  index: PaletteIndex,
  locale: Locale,
  query: string,
  kind: SiteSearchKind = "all",
  limit = 15,
): SiteSearchHit[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const cap = Math.max(1, Math.min(30, Math.trunc(limit)))
  const hits: SiteSearchHit[] = []

  const matches = (...fields: (string | undefined)[]) =>
    fields.some((value) => value?.toLowerCase().includes(needle))

  if (kind === "all" || kind === "pages") {
    for (const section of SITE_SECTION_NAMES) {
      const path = SITE_SECTIONS[section]
      if (matches(section, path)) {
        hits.push({
          kind: "pages",
          title: section,
          href: withLocale(path, locale),
        })
      }
    }
  }

  if (kind === "all" || kind === "ships") {
    for (const ship of index.ships) {
      if (matches(ship.name, ship.slug, ship.maker)) {
        hits.push({
          kind: "ships",
          title: ship.name,
          subtitle: ship.maker,
          href: withLocale(`/ships/${ship.slug}`, locale),
        })
      }
    }
  }

  if (kind === "all" || kind === "crafters") {
    for (const crafter of index.crafters) {
      if (matches(crafter.name, crafter.handle)) {
        hits.push({
          kind: "crafters",
          title: crafter.name,
          subtitle: `@${crafter.handle}`,
          href: withLocale(`/crafters/${crafter.handle}`, locale),
        })
      }
    }
  }

  if (kind === "all" || kind === "docs") {
    for (const doc of index.docs) {
      if (matches(doc.title, doc.path)) {
        hits.push({
          kind: "docs",
          title: doc.title,
          href: doc.path,
        })
      }
    }
  }

  if (kind === "all" || kind === "events") {
    for (const event of index.events) {
      if (matches(event.title, event.date)) {
        hits.push({
          kind: "events",
          title: event.title,
          subtitle: event.date,
          href: event.href,
        })
      }
    }
  }

  return hits.slice(0, cap)
}
