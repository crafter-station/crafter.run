import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"

import {
  type Block,
  inlineText,
  MAX_NOTE_CELLS,
  MAX_TABLE_CELLS,
  MAX_TABLE_COLS,
  MAX_TABLE_ROWS,
  meetingDocument,
  parseInline,
  parseMeetingMarkdown,
} from "../components/signals/meeting-markdown"
import { MeetingReader, SignalBody } from "../components/signals/meeting-reader"
import { signalsCopy } from "../lib/signals-copy"
import { hubCopy } from "../lib/signals-hub-copy"

const html = (source: string) =>
  renderToStaticMarkup(<MeetingReader source={source} callouts={hubCopy.es.meetings.callouts} />)

describe("meeting reader never trusts a note", () => {
  test("markup and MDX stay text", () => {
    const out = html(
      '<script>alert(1)</script> <img src=x onerror=alert(1)> {process.env.SECRET} <Danger prop={1} />\n\n<iframe src="https://evil.example"></iframe>',
    )
    expect(out).not.toMatch(/<(script|img|iframe|danger)/i)
    expect(out).toContain("&lt;script&gt;")
    expect(out).toContain("{process.env.SECRET}")
  })

  test("only http and https become links", () => {
    for (const href of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,<b>x</b>",
      "vbscript:x",
      "file:///etc/passwd",
      "//evil.example",
      "https://crafter.run@evil.example/",
    ])
      expect(html(`[ver](${href})`), href).not.toContain("<a ")
    expect(html("[ver](https://crafter.run/es)")).toContain(
      '<a href="https://crafter.run/es" title="https://crafter.run/es" target="_blank" rel="noopener noreferrer">ver</a>',
    )
    expect(html("mira https://crafter.run/es.")).toContain('href="https://crafter.run/es"')
  })

  test("a remote image is a link, so reading a note calls no one", () => {
    const out = html("![pixel](https://evil.example/p.gif)")
    expect(out).not.toContain("<img")
    expect(out).toContain('href="https://evil.example/p.gif"')
  })

  test("no component of the app injects HTML", () => {
    for (const file of ["meeting-reader.tsx", "signals-meetings.tsx", "signals-inventory.tsx"]) {
      const source = readFileSync(join(import.meta.dir, "../components/signals", file), "utf8")
      expect(source, file).not.toContain("dangerouslySetInnerHTML")
      expect(source, file).not.toMatch(/mdx/i)
    }
  })

  test("hostile input finishes fast", () => {
    const size = 200_000
    const cases = [
      "*".repeat(size),
      "**a ".repeat(size / 4),
      "[".repeat(size),
      "[a](".repeat(size / 4),
      "`".repeat(size),
      "> ".repeat(size / 2),
      `|${" ".repeat(size)}\n-${" ".repeat(size)}x`,
      `# ${" ".repeat(size)}x`,
      "- a\n".repeat(size / 4),
      `${"  ".repeat(19)}- a\n`.repeat(2000),
      `\`\`\`mermaid\ngraph TD\n${"a".repeat(size)}\n\`\`\``,
    ]
    for (const [index, source] of cases.entries()) {
      const started = performance.now()
      parseMeetingMarkdown(source)
      expect(performance.now() - started, `case ${index}`).toBeLessThan(1500)
    }
  })
})

describe("tables have a budget", () => {
  const table = (cols: number, rows: number, row = "| x |") =>
    [`|${" h |".repeat(cols)}`, `|${"---|".repeat(cols)}`, ...Array(rows).fill(row)].join("\n")
  const cellsIn = (blocks: Block[]): number =>
    blocks.reduce(
      (sum, block) =>
        sum +
        (block.type === "table"
          ? block.head.length + block.rows.reduce((all, row) => all + row.length, 0)
          : "children" in block
            ? cellsIn(block.children)
            : 0),
      0,
    )

  test("an oversized wide table stays the text it was", () => {
    const source = table(5000, 5000)
    const started = performance.now()
    const blocks = parseMeetingMarkdown(source)
    expect(performance.now() - started).toBeLessThan(1500)
    expect(blocks).toEqual([{ type: "code", lang: "", value: source }])
    const out = html(source)
    expect(out).not.toContain("<td")
    expect(out.length).toBeLessThan(source.length * 1.2)
  })

  test("each limit holds at its edge, and the note goes on after it", () => {
    const type = (cols: number, rows: number) => parseMeetingMarkdown(table(cols, rows))[0].type
    expect(type(MAX_TABLE_COLS, 10)).toBe("table")
    expect(type(MAX_TABLE_COLS + 1, 10)).toBe("code")
    expect(type(2, MAX_TABLE_ROWS)).toBe("table")
    expect(type(2, MAX_TABLE_ROWS + 1)).toBe("code")
    expect(type(MAX_TABLE_COLS, MAX_TABLE_CELLS / MAX_TABLE_COLS - 1)).toBe("table")
    expect(type(MAX_TABLE_COLS, MAX_TABLE_CELLS / MAX_TABLE_COLS)).toBe("code")
    expect(parseMeetingMarkdown(`${table(21, 1)}\n\n## Sigue`)[1]).toMatchObject({
      type: "heading",
    })
  })

  test("many small tables share one budget, nested ones included", () => {
    const small = table(20, 90, "|")
    const quoted = small.replace(/^/gm, "> ")
    const blocks = parseMeetingMarkdown(Array(200).fill(`${small}\n\n${quoted}`).join("\n\n"))
    expect(cellsIn(blocks)).toBeGreaterThan(0)
    expect(cellsIn(blocks)).toBeLessThanOrEqual(MAX_NOTE_CELLS)
  })

  test("a row wider than its header keeps only the columns it has", () => {
    const [block] = parseMeetingMarkdown(`| a | b |\n|---|---|\n|${" x |".repeat(100_000)}`)
    expect(cellsIn([block])).toBe(4)
  })
})

describe("meeting reader draws what Obsidian writes", () => {
  test("headings keep their number as a badge", () => {
    expect(parseMeetingMarkdown("## 1. Presupuesto\n\n### Detalle")).toMatchObject([
      { type: "heading", level: 2, num: "1", content: [{ value: "Presupuesto" }] },
      { type: "heading", level: 3, num: null },
    ])
    expect(html("## 1. Presupuesto")).toContain(">01</span>")
  })

  test("callouts take their title, their kind and blocks of their own", () => {
    const [callout] = parseMeetingMarkdown(
      "> [!todo]- Pendientes\n> - [x] **Liz:** listo\n> - [ ] Nacho",
    )
    expect(callout).toMatchObject({
      type: "callout",
      kind: "todo",
      title: "Pendientes",
      children: [{ type: "list", items: [{ checked: true }, { checked: false }] }],
    })
    expect(html("> [!warning]\n> Ojo")).toContain("Atención")
    // A kind that names something every object has must not reach it.
    expect(html("> [!constructor] x\n> y")).toContain('data-callout="note"')
    expect(html("> cita")).toContain("<blockquote><p>cita</p></blockquote>")
  })

  test("lists nest, continue and keep their first number", () => {
    const [list] = parseMeetingMarkdown("3. uno\n   sigue\n   - hijo\n4. dos")
    expect(list).toMatchObject({ type: "list", ordered: true, start: 3 })
    if (list.type !== "list") throw new Error("not a list")
    expect(inlineText(list.items[0].content)).toBe("uno sigue")
    expect(list.items[0].children).toMatchObject([{ type: "list", ordered: false }])
    expect(list.items).toHaveLength(2)
  })

  test("tables fill missing cells and scroll in their own box", () => {
    const out = html("| A | B |\n|---|:-:|\n| 1 \\| 2 | **x** |\n| 3 |")
    expect(out).toContain('class="sig-prose-table"')
    expect(out).toContain("<td>1 | 2</td><td><strong>x</strong></td>")
    expect(out).toContain("<td>3</td><td></td>")
  })

  test("a flowchart becomes tiers and any other mermaid stays code", () => {
    const [tiers] = parseMeetingMarkdown(
      '```mermaid\nflowchart TD\n  a["Research<br/>Papers"] --- b["Lab"]\n  b --- a\n```',
    )
    expect(tiers).toEqual({
      type: "tiers",
      tiers: [
        { title: "Research", lines: ["Papers"] },
        { title: "Lab", lines: [] },
      ],
    })
    expect(parseMeetingMarkdown("```mermaid\nsequenceDiagram\n```")[0]).toMatchObject({
      type: "code",
    })
  })

  test("inline marks survive names, wiki links and escapes", () => {
    expect(inlineText(parseInline("**Liz** y `snake_case_name` en [[nota|la nota]]"))).toBe(
      "Liz y snake_case_name en la nota",
    )
    expect(parseInline("snake_case_name")).toEqual([{ type: "text", value: "snake_case_name" }])
    expect(inlineText(parseInline("2 \\* 3 * 4"))).toBe("2 * 3 * 4")
  })

  test("an unclosed fence ends with the note", () => {
    expect(parseMeetingMarkdown("```\ncodigo")).toEqual([
      { type: "code", lang: "", value: "codigo" },
    ])
  })
})

test("the copied Markdown carries the title, the facts and the chosen view", () => {
  const meeting = { title: "Cierre", summary: "Una\nDos", body: "## Plan", transcript: "Hola" }
  expect(meetingDocument(meeting, "summary", ["23 dic", "", "Liz"], "Transcripción")).toBe(
    "# Cierre\n\n23 dic · Liz\n\n> Una\n> Dos\n\n## Plan\n",
  )
  expect(meetingDocument(meeting, "transcript", ["23 dic"], "Transcripción")).toBe(
    "# Cierre · Transcripción\n\n23 dic\n\nHola\n",
  )
})

describe("signal bodies", () => {
  const body = (source: string) =>
    renderToStaticMarkup(<SignalBody source={source} copy={signalsCopy.es} />)

  test("plain messages keep the line breaks they were typed with", () => {
    expect(body("uno\ndos\n\ntres")).toContain("<p>uno<br/>dos</p><p>tres</p>")
    expect(html("uno\ndos")).toContain("<p>uno dos</p>")
  })

  test("a fenced prompt stays literal and can be copied", () => {
    const out = body("Copia:\n```text\nLee **esto**:\n\nhttps://crafter.run\n```\nListo")
    expect(out).toContain(">Lee **esto**:\n\nhttps://crafter.run</code></pre>")
    expect(out).toContain("Copiar</span></button>")
    expect(out).toContain("<p>Listo</p>")
    expect(html("```\nx\n```")).not.toContain("<button")
  })

  test("markup in a message stays text", () => {
    const out = body("<img src=x onerror=alert(1)>\n[ver](javascript:alert(1))")
    expect(out).not.toMatch(/<(img|a) /)
  })

  test("text next to the opening fence is kept", () => {
    const out = body("Corre ```npm install```\n```npm run dev```\nListo")
    expect(out).toContain("<code>npm install</code><br/><code>npm run dev</code><br/>Listo")
    expect(out).not.toContain("<pre")
    expect(body("```Lee esto\ny sigue\n```\nListo")).toContain(
      ">Lee esto\ny sigue</code></pre><button",
    )
    expect(body("```https://crafter.run\n```")).toContain(">https://crafter.run</code></pre>")
    expect(
      parseMeetingMarkdown("Mira:\n```const x = `a`\n```\nListo", { chat: true }),
    ).toMatchObject([
      { type: "paragraph" },
      { type: "code", value: "const x = `a`" },
      { type: "paragraph" },
    ])
    expect(parseMeetingMarkdown("```js title=x\n1\n```")).toEqual([
      { type: "code", lang: "js", value: "1" },
    ])
  })

  test("a line separator never makes a long line slow", () => {
    const start = performance.now()
    for (const run of ["`".repeat(100_000), `# ${" ".repeat(100_000)}`, `- ${" ".repeat(100_000)}`])
      parseMeetingMarkdown(`${run}x\u2028y`, { chat: true })
    expect(performance.now() - start).toBeLessThan(1500)
  })

  test("characters that are not Markdown survive", () => {
    for (const source of [
      "__init__",
      "x.__init__()",
      "a==b==c",
      "[guía](/es/docs)",
      "[x](nota.md)",
    ])
      expect(body(source), source).toBe(`<div class="sig-prose"><p>${source}</p></div>`)
    expect(body("C:\\repo\\\nsigue")).toContain("<p>C:\\repo\\<br/>sigue</p>")
    expect(body("**uno\ndos** y __muy importante__")).toContain(
      "<strong>uno<br/>dos</strong> y <strong>muy importante</strong>",
    )
    expect(body("esto ==importa==")).toContain("<mark>importa</mark>")
  })

  test("a link never holds another link", () => {
    const out = body("[**https://a.com**](https://b.com)")
    expect(out.match(/<a /g)).toHaveLength(1)
    expect(out).toContain('href="https://b.com/"')
    expect(out).toContain("<strong>https://a.com</strong></a>")
  })

  test("a flowchart in a message stays copyable code", () => {
    const out = body('```mermaid\nflowchart TD\n  a["Uno"] --- b["Dos"]\n```')
    expect(out).toContain("flowchart TD")
    expect(out).toContain("sig-code-copy")
  })
})
