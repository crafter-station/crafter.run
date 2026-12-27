import { beforeAll, describe, expect, mock, test } from "bun:test"

/**
 * `lib/source` is a fumadocs macro that only resolves inside the bundler, so
 * the docs corpus is stubbed here and the rest of the endpoint (dispatch,
 * schema generation, argument validation, error mapping) runs for real.
 */
const page = {
  slugs: ["trx"],
  url: "/en/docs/trx",
  data: {
    title: "trx: transcribe audio and video from the CLI",
    description: "Agent-first CLI for audio and video transcription.",
    getText: async () => "# trx\n\nAgent-first transcription.",
  },
}

mock.module("@/lib/source", () => ({
  source: {
    getPages: () => [page],
    getPage: (slugs: string[] = []) => (slugs.join("/") === "trx" ? page : undefined),
  },
}))

mock.module("@/lib/search", () => ({
  searchApi: {
    search: async () => [
      { id: "trx", url: "/en/docs/trx", type: "page", content: "<mark>trx</mark> CLI" },
    ],
  },
}))

let POST: (request: Request) => Promise<Response>
let GET: () => Response

beforeAll(async () => {
  const route = await import("./route")
  POST = route.POST
  GET = route.GET
})

const ENDPOINT = "https://crafter.run/mcp"

async function rpc(body: unknown) {
  const response = await POST(
    new Request(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  )
  return { response, body: response.status === 202 ? null : await response.json() }
}

describe("MCP endpoint", () => {
  test("negotiates a protocol revision it supports and refuses to invent one", async () => {
    const supported = await rpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2024-11-05" },
    })
    expect(supported.body.result.protocolVersion).toBe("2024-11-05")

    const unknown = await rpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "1999-01-01" },
    })
    expect(unknown.body.result.protocolVersion).toBe("2025-06-18")
    expect(unknown.body.result.serverInfo.name).toBe("crafter-station")
  })

  test("accepts a notification without answering it", async () => {
    const { response, body } = await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })
    expect(response.status).toBe(202)
    expect(body).toBeNull()
  })

  test("advertises every tool as read-only with an input schema", async () => {
    const { body } = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" })
    const tools = body.result.tools as {
      name: string
      inputSchema: unknown
      annotations: { readOnlyHint: boolean }
    }[]

    expect(tools.length).toBeGreaterThan(0)
    for (const tool of tools) {
      expect(tool.inputSchema).toBeDefined()
      expect(tool.annotations.readOnlyHint).toBe(true)
    }
    expect(tools.map((tool) => tool.name)).toContain("search_docs")
    expect(tools.map((tool) => tool.name)).toContain("list_network")
    expect(tools.map((tool) => tool.name)).not.toContain("list_products")
  })

  test("exposes the four Crafter areas in place of the retired product catalog", async () => {
    const { body } = await rpc({
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "list_network", arguments: { locale: "es" } },
    })
    expect(body.result.isError).toBe(false)
    const data = body.result.structuredContent
    expect(data.areas.map((area: { name: string }) => area.name)).toEqual([
      "Research",
      "Lab",
      "Games",
      "Station",
    ])
    expect(data.areas.find((area: { id: string }) => area.id === "station").url).toBe(
      "https://crafter.run/es",
    )
    expect(data.areas[0].description).toContain("Preguntas abiertas")
    expect(JSON.stringify(data)).not.toMatch(/visagente|normal\.fast|cuevaio\/normal/i)
  })

  test("returns doc content through tools/call", async () => {
    const { body } = await rpc({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "get_doc", arguments: { slug: "trx" } },
    })
    expect(body.result.isError).toBe(false)
    expect(body.result.structuredContent.url).toBe("https://crafter.run/en/docs/trx")
    expect(body.result.content[0].text).toContain("Agent-first")
  })

  test("hands search results to the model without the browser's highlight markup", async () => {
    const { body } = await rpc({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "search_docs", arguments: { query: "trx" } },
    })
    expect(body.result.content[0].text).not.toContain("<mark>")
    expect(body.result.structuredContent.results[0].title).toBe("trx CLI")
  })

  test("lists current members without reintroducing former members", async () => {
    const { body } = await rpc({
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "list_team", arguments: { locale: "es" } },
    })
    const usernames = body.result.structuredContent.members.map(
      (member: { username: string }) => member.username,
    )
    expect(usernames).toContain("railly")
    expect(usernames).toContain("ignacio")
    expect(usernames).toContain("liz")
    expect(usernames).toContain("edward")
    for (const username of ["cuevaio", "emmy", "gabriel", "juan", "shiara"]) {
      expect(usernames).not.toContain(username)
    }
  })

  test("lists the Crew by area, apart from the Core", async () => {
    const { body } = await rpc({
      jsonrpc: "2.0",
      id: 12,
      method: "tools/call",
      params: { name: "list_crew", arguments: { locale: "es" } },
    })
    const { areas } = body.result.structuredContent
    expect(areas.map((group: { area: string }) => group.area)).toEqual(["hack0", "research"])
    const members = areas.flatMap(
      (group: { members: { name: string; projects: { name: string; url: string }[] }[] }) =>
        group.members,
    )
    const names = members.map((member: { name: string }) => member.name)
    expect(names).toContain("Bruno Díaz")
    expect(names).not.toContain("Railly Hugo")
    for (const name of ["Diego Jesus", "Antony Alvarez"]) {
      const entry = members.find((member: { name: string }) => member.name === name)
      expect(entry?.projects).toEqual([
        { name: "Visor Niño 360", url: "https://visornino360.irisanalytics.org" },
        { name: "Observatorio del Estado", url: "https://ode.irisanalytics.org" },
      ])
    }
  })

  test("reports what shipped, newest first, filtered by area, day and language", async () => {
    const call = async (args: Record<string, unknown>) =>
      (
        await rpc({
          jsonrpc: "2.0",
          id: 20,
          method: "tools/call",
          params: { name: "whats_new", arguments: args },
        })
      ).body.result

    const all = await call({ limit: 100 })
    expect(all.isError).toBe(false)
    const entries = all.structuredContent.entries as {
      title: string
      date: string
      area: string
      url: string
      crafters: { username: string }[]
    }[]
    expect(entries.length).toBeGreaterThan(0)
    const dates = entries.map((entry) => entry.date)
    expect(dates).toEqual([...dates].sort().reverse())
    expect(
      entries.find((entry) => entry.url === "https://crafter.run/en/changelog/pulse-2"),
    ).toMatchObject({
      date: "2026-11-15",
      area: "station",
      kind: "ship",
      crafters: [{ username: "railly", name: "Railly Hugo" }],
    })

    const since = await call({ since: "2026-10-08", limit: 100 })
    expect(
      since.structuredContent.entries.every(
        (entry: { date: string }) => entry.date >= "2026-10-08",
      ),
    ).toBe(true)
    const limited = await call({ limit: 2 })
    expect(limited.structuredContent.entries).toHaveLength(2)

    const games = await call({ area: "games", limit: 100 })
    expect(
      games.structuredContent.entries.every((entry: { area: string }) => entry.area === "games"),
    ).toBe(true)

    const es = await call({ locale: "es", limit: 100 })
    expect(
      es.structuredContent.entries.every((entry: { url: string }) =>
        entry.url.startsWith("https://crafter.run/es/changelog/"),
      ),
    ).toBe(true)

    const bad = (
      await rpc({
        jsonrpc: "2.0",
        id: 21,
        method: "tools/call",
        params: { name: "whats_new", arguments: { since: "yesterday" } },
      })
    ).body
    expect(bad.result?.isError ?? true).toBe(true)
  })

  /* A tool that fails reports through `isError` so the model can read the
     reason and retry; only a protocol-level mistake becomes a JSON-RPC error. */
  test("separates a tool failure from a protocol error", async () => {
    const badArguments = await rpc({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "get_doc", arguments: { slug: "does-not-exist" } },
    })
    expect(badArguments.body.error).toBeUndefined()
    expect(badArguments.body.result.isError).toBe(true)

    const unknownTool = await rpc({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "delete_everything", arguments: {} },
    })
    expect(unknownTool.body.error.code).toBe(-32602)

    const unknownMethod = await rpc({ jsonrpc: "2.0", id: 7, method: "does/not/exist" })
    expect(unknownMethod.body.error.code).toBe(-32601)
  })

  test("rejects a body that is not JSON", async () => {
    const { response, body } = await rpc("<html>")
    expect(response.status).toBe(400)
    expect(body.error.code).toBe(-32700)
  })

  test("answers GET with 405 and a pointer to the docs", async () => {
    const response = GET()
    expect(response.status).toBe(405)
    expect(response.headers.get("Allow")).toBe("POST, OPTIONS")
    expect(await response.json()).toMatchObject({ transport: "streamable-http" })
  })

  test("emits OpenTelemetry MCP spans for initialize, notifications, tool calls, and errors", async () => {
    const otelKey = Symbol.for("opentelemetry.js.api.1")
    const registry = globalThis as Record<symbol, unknown>
    const previous = registry[otelKey]
    const recorded: Array<{
      name: string
      options: { attributes?: Record<string, unknown>; kind?: number }
      status?: { code: number }
      ended: boolean
    }> = []

    registry[otelKey] = {
      trace: {
        getTracer: () => ({
          startSpan: (
            name: string,
            options: { attributes?: Record<string, unknown>; kind?: number },
          ) => {
            const entry: (typeof recorded)[number] = { name, options, ended: false }
            recorded.push(entry)
            return {
              setStatus(status: { code: number }) {
                entry.status = status
              },
              end() {
                entry.ended = true
              },
            }
          },
        }),
      },
      context: { active: () => ({}) },
    }

    const send = (body: unknown) =>
      POST(
        new Request(ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json", "user-agent": "claude-code/1.0.0" },
          body: JSON.stringify(body),
        }),
      )

    try {
      await send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18" },
      })
      await send({ jsonrpc: "2.0", method: "notifications/initialized" })
      await send({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "search_docs", arguments: { query: "trx" } },
      })
      await send({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "get_doc", arguments: { slug: "missing" } },
      })
      await send({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "unknown_tool", arguments: {} },
      })
    } finally {
      if (previous === undefined) {
        delete registry[otelKey]
      } else {
        registry[otelKey] = previous
      }
    }

    expect(recorded.map((span) => span.name)).toEqual([
      "initialize",
      "notifications/initialized",
      "tools/call search_docs",
      "tools/call get_doc",
      "tools/call",
    ])
    expect(recorded.every((span) => span.ended)).toBe(true)
    expect(recorded[0]!.options.attributes).toMatchObject({
      "mcp.method.name": "initialize",
      "mcp.protocol.version": "2025-06-18",
      "vercel.rpc.route": "mcp",
      "vercel.rpc.client.name": "claude-code",
      "vercel.rpc.auth.outcome": "anonymous",
      "vercel.rpc.outcome": "success",
    })
    expect(recorded[1]!.options.attributes).toMatchObject({
      "mcp.method.name": "notifications/initialized",
      "vercel.rpc.outcome": "success",
    })
    expect(recorded[2]!.options.attributes).toMatchObject({
      "mcp.method.name": "tools/call",
      "gen_ai.operation.name": "execute_tool",
      "gen_ai.tool.name": "search_docs",
      "vercel.rpc.outcome": "success",
    })
    expect(recorded[3]!.options.attributes).toMatchObject({
      "gen_ai.tool.name": "get_doc",
      "vercel.rpc.outcome": "tool_error",
      "error.type": "tool_error",
    })
    expect(recorded[3]!.status).toEqual({ code: 2 })
    expect(recorded[4]!.options.attributes).toMatchObject({
      "mcp.method.name": "tools/call",
      "vercel.rpc.outcome": "request_error",
      "error.type": "invalid_request",
      "rpc.response.status_code": "-32602",
    })
    expect(recorded[4]!.options.attributes?.["gen_ai.tool.name"]).toBeUndefined()
  })
})
