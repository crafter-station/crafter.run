"use client"

import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { useRef } from "react"

import type { PaletteIndex } from "@/lib/command-palette-copy"
import { type Locale, locales } from "@/lib/i18n"
import { useWebMcpTools } from "@/lib/use-webmcp"
import {
  filterCommandIndex,
  resolveSafeSitePath,
  SITE_SECTION_NAMES,
  type SiteSearchKind,
} from "@/lib/webmcp"

const SEARCH_KINDS = new Set<SiteSearchKind>([
  "all",
  "pages",
  "ships",
  "crafters",
  "docs",
  "events",
])

const THEMES = new Set(["light", "dark", "system"])
const CHANGELOG_AREAS = new Set(["research", "lab", "games", "station"])

export function WebMcpProvider({ locale }: { locale: Locale }) {
  const router = useRouter()
  const pathname = usePathname()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const cache = useRef<Partial<Record<Locale, PaletteIndex>>>({})
  const latest = useRef({
    locale,
    pathname,
    theme,
    resolvedTheme,
    router,
    setTheme,
  })
  latest.current = {
    locale,
    pathname,
    theme,
    resolvedTheme,
    router,
    setTheme,
  }

  useWebMcpTools(
    () => [
      {
        name: "get_page_context",
        description:
          "Return the active Crafter Station URL, pathname, locale, document title, theme, and navigable site sections.",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        execute() {
          const current = latest.current
          return {
            url: window.location.href,
            pathname: current.pathname,
            locale: current.locale,
            title: document.title,
            theme: current.theme ?? "system",
            resolvedTheme: current.resolvedTheme ?? null,
            sections: SITE_SECTION_NAMES,
          }
        },
      },
      {
        name: "search_site",
        description:
          "Search Crafter Station pages, community Ships, Crafters, documentation, and upcoming events.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search term, for example 'petdex', 'trx', or 'devday'.",
            },
            kind: {
              type: "string",
              enum: ["all", "pages", "ships", "crafters", "docs", "events"],
              description: "Limit results to one category. Defaults to 'all'.",
            },
            limit: {
              type: "integer",
              minimum: 1,
              maximum: 30,
              description: "Maximum number of results. Defaults to 15.",
            },
          },
          required: ["query"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        async execute(input) {
          const query = typeof input.query === "string" ? input.query.trim() : ""
          if (!query || query.length > 120) {
            return {
              ok: false,
              error: "query must be a non-empty string up to 120 characters.",
            }
          }
          const kindRaw = typeof input.kind === "string" ? input.kind : "all"
          const kind: SiteSearchKind = SEARCH_KINDS.has(kindRaw as SiteSearchKind)
            ? (kindRaw as SiteSearchKind)
            : "all"
          const limit =
            typeof input.limit === "number" && Number.isFinite(input.limit) ? input.limit : 15

          const lang = latest.current.locale
          let index = cache.current[lang]
          if (!index) {
            const res = await fetch(`/api/command-index?lang=${lang}`)
            if (!res.ok) {
              return {
                ok: false,
                error: `Failed to load search index (HTTP ${res.status}).`,
              }
            }
            index = (await res.json()) as PaletteIndex
            cache.current[lang] = index
          }

          const results = filterCommandIndex(index, lang, query, kind, limit)
          return {
            ok: true,
            query,
            kind,
            locale: lang,
            count: results.length,
            results,
          }
        },
      },
      {
        name: "navigate_site",
        description:
          "Navigate the current Crafter Station tab to a section (for example 'gallery', 'oss', 'ships', 'events') or site-relative path, optionally switching locale.",
        inputSchema: {
          type: "object",
          properties: {
            section: {
              type: "string",
              enum: SITE_SECTION_NAMES,
              description: "Named section on crafter.run.",
            },
            path: {
              type: "string",
              description:
                "Site-relative path starting with '/', for example '/events/gallery' or '/oss'.",
            },
            locale: {
              type: "string",
              enum: [...locales],
              description: "Target language. Defaults to the active locale.",
            },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute(input) {
          const current = latest.current
          const resolved = resolveSafeSitePath(input, current.locale)
          if (!resolved.ok) return resolved
          current.router.push(resolved.href)
          return {
            ok: true,
            href: resolved.href,
            locale: resolved.locale,
          }
        },
      },
      {
        name: "set_theme",
        description:
          "Switch the visual theme of Crafter Station between 'light', 'dark', and 'system'.",
        inputSchema: {
          type: "object",
          properties: {
            theme: {
              type: "string",
              enum: ["light", "dark", "system"],
              description: "Theme mode to apply.",
            },
          },
          required: ["theme"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute(input) {
          const next = typeof input.theme === "string" ? input.theme : ""
          if (!THEMES.has(next)) {
            return {
              ok: false,
              error: "theme must be 'light', 'dark', or 'system'.",
            }
          }
          const current = latest.current
          const previousTheme = current.theme ?? "system"
          current.setTheme(next)
          return {
            ok: true,
            theme: next,
            previousTheme,
          }
        },
      },
      {
        name: "whats_new",
        description:
          "List recent Crafter Station changelog releases from /mcp, optionally filtered by area, date (YYYY-MM-DD), locale, and limit.",
        inputSchema: {
          type: "object",
          properties: {
            area: {
              type: "string",
              enum: ["research", "lab", "games", "station"],
              description: "Optional changelog area filter.",
            },
            since: {
              type: "string",
              description: "Optional minimum date in YYYY-MM-DD format.",
            },
            locale: {
              type: "string",
              enum: ["en", "es"],
              description: "Changelog language ('en' or 'es').",
            },
            limit: {
              type: "integer",
              minimum: 1,
              maximum: 50,
              description: "Maximum entries to return. Defaults to 10.",
            },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        async execute(input) {
          const args: Record<string, unknown> = {}
          if (typeof input.area === "string") {
            if (!CHANGELOG_AREAS.has(input.area)) {
              return { ok: false, error: `Invalid area "${input.area}".` }
            }
            args.area = input.area
          }
          if (typeof input.since === "string") {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(input.since)) {
              return {
                ok: false,
                error: "since must use YYYY-MM-DD format.",
              }
            }
            args.since = input.since
          }
          if (input.locale === "en" || input.locale === "es") {
            args.locale = input.locale
          } else {
            args.locale = latest.current.locale === "es" ? "es" : "en"
          }
          args.limit =
            typeof input.limit === "number" && Number.isFinite(input.limit)
              ? Math.max(1, Math.min(50, Math.trunc(input.limit)))
              : 10

          const res = await fetch("/mcp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method: "tools/call",
              params: { name: "whats_new", arguments: args },
            }),
          })
          if (!res.ok) {
            return {
              ok: false,
              error: `Changelog request failed (HTTP ${res.status}).`,
            }
          }
          const payload = (await res.json()) as {
            result?: { structuredContent?: unknown; isError?: boolean }
            error?: { message?: string }
          }
          if (payload.error || payload.result?.isError) {
            return {
              ok: false,
              error: payload.error?.message ?? "Changelog query failed.",
            }
          }
          return {
            ok: true,
            ...(payload.result?.structuredContent as Record<string, unknown>),
          }
        },
      },
    ],
    [],
  )

  return null
}
