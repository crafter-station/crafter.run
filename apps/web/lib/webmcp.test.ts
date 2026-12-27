import { describe, expect, test } from "bun:test"

import {
  type DocumentModelContext,
  filterCommandIndex,
  registerWebMcpTools,
  resolveSafeSitePath,
  type WebMcpToolDefinition,
} from "./webmcp"

describe("resolveSafeSitePath", () => {
  test("resolves named sections in the active or requested locale", () => {
    expect(resolveSafeSitePath({ section: "gallery" }, "en")).toEqual({
      ok: true,
      href: "/en/events/gallery",
      locale: "en",
    })
    expect(resolveSafeSitePath({ section: "oss", locale: "es" }, "en")).toEqual({
      ok: true,
      href: "/es/oss",
      locale: "es",
    })
  })

  test("normalizes site-relative paths and preserves explicit locale prefixes", () => {
    expect(resolveSafeSitePath({ path: "/ships/petdex" }, "es")).toEqual({
      ok: true,
      href: "/es/ships/petdex",
      locale: "es",
    })
    expect(resolveSafeSitePath({ path: "/ja/events/gallery" }, "en")).toEqual({
      ok: true,
      href: "/ja/events/gallery",
      locale: "ja",
    })
  })

  test("rejects external URLs, protocol-relative paths, traversal, and unknown sections", () => {
    expect(resolveSafeSitePath({ path: "https://evil.example/phish" }, "en").ok).toBe(false)
    expect(resolveSafeSitePath({ path: "//evil.example" }, "en").ok).toBe(false)
    expect(resolveSafeSitePath({ path: "javascript:alert(1)" }, "en").ok).toBe(false)
    expect(resolveSafeSitePath({ path: "/en/../../etc/passwd" }, "en").ok).toBe(false)
    expect(resolveSafeSitePath({ section: "nonexistent" }, "en").ok).toBe(false)
    expect(resolveSafeSitePath({ section: "oss", locale: "fr" }, "en").ok).toBe(false)
  })
})

describe("filterCommandIndex", () => {
  const index = {
    ships: [
      { slug: "petdex", name: "Petdex", maker: "Railly Hugo" },
      { slug: "ojito", name: "Ojito", maker: "Cristian" },
    ],
    crafters: [{ handle: "railly", name: "Railly Hugo" }],
    docs: [{ path: "/en/docs/trx", title: "trx CLI" }],
    events: [
      {
        title: "DevDay Exchange Lima",
        href: "https://luma.com/devday",
        date: "2026-10-21",
      },
    ],
  }

  test("matches across kinds case-insensitively and respects kind and limit", () => {
    const all = filterCommandIndex(index, "en", "railly")
    expect(all.map((hit) => hit.kind)).toEqual(["ships", "crafters"])

    const onlyEvents = filterCommandIndex(index, "es", "devday", "events", 5)
    expect(onlyEvents).toEqual([
      {
        kind: "events",
        title: "DevDay Exchange Lima",
        subtitle: "2026-10-21",
        href: "https://luma.com/devday",
      },
    ])

    expect(filterCommandIndex(index, "en", "   ")).toEqual([])
  })
})

describe("registerWebMcpTools", () => {
  const sampleTool: WebMcpToolDefinition = {
    name: "ping",
    description: "Ping",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: () => ({ ok: true }),
  }

  test("registers tools with an AbortSignal and skips cleanly when modelContext is absent", () => {
    const controller = new AbortController()
    expect(registerWebMcpTools([sampleTool], controller.signal, null)).toBe(0)

    const seen: Array<{ name: string; signal?: AbortSignal }> = []
    const mockMc: DocumentModelContext = {
      registerTool(tool, options) {
        seen.push({ name: tool.name, signal: options?.signal })
        return Promise.resolve()
      },
    }

    expect(registerWebMcpTools([sampleTool], controller.signal, mockMc)).toBe(1)
    expect(seen).toEqual([{ name: "ping", signal: controller.signal }])
  })

  test("does not register when signal is already aborted and tolerates rejected promises", () => {
    const aborted = new AbortController()
    aborted.abort()
    const rejectingMc: DocumentModelContext = {
      registerTool() {
        return Promise.reject(new Error("InvalidStateError"))
      },
    }
    expect(registerWebMcpTools([sampleTool], aborted.signal, rejectingMc)).toBe(0)

    const live = new AbortController()
    expect(registerWebMcpTools([sampleTool], live.signal, rejectingMc)).toBe(1)
  })
})
