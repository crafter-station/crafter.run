/**
 * Meeting Markdown to a plain tree. Notes come from other people, so this never produces HTML:
 * the reader turns each node into a React element and anything it does not know stays text.
 *
 * Every pattern is anchored and bounded, because a transcript can be 400,000 characters long.
 */
import { safeHttpUrl } from "@/lib/signals-inventory"

export type Inline =
  | { type: "text" | "code"; value: string }
  | { type: "strong" | "em" | "del" | "mark"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "break" }

export type ListItem = { checked: boolean | null; content: Inline[]; children: Block[] }

export type Block =
  | { type: "heading"; level: 2 | 3 | 4; num: string | null; content: Inline[] }
  | { type: "paragraph"; content: Inline[] }
  | { type: "list"; ordered: boolean; start: number; items: ListItem[] }
  | { type: "table"; head: Inline[][]; rows: Inline[][][] }
  | { type: "code"; lang: string; value: string }
  | { type: "tiers"; tiers: { title: string; lines: string[] }[] }
  | { type: "callout"; kind: string; title: string; children: Block[] }
  | { type: "quote"; children: Block[] }
  | { type: "rule" }

const MAX_DEPTH = 5

/**
 * Short rows are padded to the width of the header, so a few bytes can ask for many cells. A
 * table over any of these stays the text it was; the last one is for a note full of small ones.
 */
export const MAX_TABLE_COLS = 20
export const MAX_TABLE_ROWS = 200
export const MAX_TABLE_CELLS = 2000
export const MAX_NOTE_CELLS = 10_000

/** What is left to spend across one note, however deep its tables sit, and whether it is a chat. */
type Budget = { cells: number; chat: boolean }

/* ----------------------------------------------------------------- Inline */

const patterns = {
  escape: /\\([\\`*_{}[\]()#+\-.!|~=<>])/y,
  code: /(`{1,3})(?!`)([^]{1,2000}?)(?<!`)\1(?!`)/y,
  br: /<br\s{0,3}\/?>/iy,
  wiki: /!?\[\[([^\][|\n]{1,300})(?:\|([^\][\n]{1,300}))?\]\]/y,
  link: /!?\[([^\][\n]{0,600})\]\(\s{0,3}<?([^\s()<>]{1,2048}(?:\([^\s()<>]{0,200}\)[^\s()<>]{0,500})?)>?(?:\s{1,3}"[^"\n]{0,300}")?\s{0,3}\)/y,
  auto: /<(https?:\/\/[^\s<>]{1,2048})>/iy,
  url: /https?:\/\/[^\s<>()[\]"'`|]{1,2048}/iy,
  strong: /(\*\*|__)(?!\s)([^]{1,1000}?)(?<!\s)\1/y,
  del: /~~(?!\s)([^]{1,1000}?)(?<!\s)~~/y,
  mark: /==(?!\s)([^]{1,1000}?)(?<!\s)==/y,
  star: /\*(?![\s*])([^*]{1,1000})(?<!\s)\*(?!\*)/y,
  under: /_(?![\s_])([^_]{1,1000})(?<!\s)_(?![\p{L}\p{N}_])/uy,
}

function match(pattern: RegExp, text: string, at: number) {
  pattern.lastIndex = at
  return pattern.exec(text)
}

const SPECIAL = /[\n\\`<![*_~=]|https?:\/\//gi

/**
 * A chat message is often typed by someone who is not thinking in Markdown, so whatever would
 * lose characters (`__init__`, a relative link) stays as it was written.
 */
export function parseInline(text: string, depth = 0, chat = false): Inline[] {
  const out: Inline[] = []
  let plain = ""
  let at = 0
  const push = (node: Inline) => {
    if (plain) out.push({ type: "text", value: plain })
    plain = ""
    out.push(node)
  }

  while (at < text.length) {
    SPECIAL.lastIndex = at
    const next = depth > MAX_DEPTH ? null : SPECIAL.exec(text)
    if (!next) {
      plain += text.slice(at)
      break
    }
    plain += text.slice(at, next.index)
    at = next.index
    const found = readInline(text, at, depth, chat)
    if (!found) {
      plain += text[at]
      at += 1
      continue
    }
    if (typeof found.node === "string") plain += found.node
    else push(found.node)
    at += found.length
  }
  if (plain) out.push({ type: "text", value: plain })
  return out
}

function readInline(
  text: string,
  at: number,
  depth: number,
  chat: boolean,
): { node: Inline | string; length: number } | null {
  const nested = (value: string) => parseInline(value, depth + 1, chat)
  let hit: RegExpExecArray | null
  switch (text[at]) {
    case "\n":
      return { node: { type: "break" }, length: 1 }
    case "\\":
      hit = match(patterns.escape, text, at)
      return hit && { node: hit[1], length: 2 }
    case "`":
      hit = match(patterns.code, text, at)
      return (
        hit && {
          node: { type: "code", value: hit[2].replace(/\n/g, " ").trim() || hit[2] },
          length: hit[0].length,
        }
      )
    case "<": {
      hit = match(patterns.br, text, at)
      if (hit) return { node: { type: "break" }, length: hit[0].length }
      hit = match(patterns.auto, text, at)
      const href = hit && safeHttpUrl(hit[1])
      return hit && href
        ? {
            node: { type: "link", href, children: [{ type: "text", value: hit[1] }] },
            length: hit[0].length,
          }
        : null
    }
    case "!":
      if (text[at + 1] !== "[") return null
      return readBracket(text, at, nested, chat)
    case "[":
      return readBracket(text, at, nested, chat)
    case "*":
    case "_": {
      // "snake_case_name" is a word, not emphasis.
      if (text[at] === "_" && at > 0 && /[\p{L}\p{N}_]/u.test(text[at - 1])) return null
      hit = match(patterns.strong, text, at)
      if (hit && chat && hit[1] === "__" && /^\w+$/.test(hit[2]))
        return { node: hit[0], length: hit[0].length }
      if (hit) return { node: { type: "strong", children: nested(hit[2]) }, length: hit[0].length }
      hit = match(text[at] === "*" ? patterns.star : patterns.under, text, at)
      return hit && { node: { type: "em", children: nested(hit[1]) }, length: hit[0].length }
    }
    case "~":
      hit = match(patterns.del, text, at)
      return hit && { node: { type: "del", children: nested(hit[1]) }, length: hit[0].length }
    case "=":
      // "a==b==c" is a comparison, not a highlight.
      if (at > 0 && /[\p{L}\p{N}_=]/u.test(text[at - 1])) return null
      hit = match(patterns.mark, text, at)
      return hit && { node: { type: "mark", children: nested(hit[1]) }, length: hit[0].length }
    default: {
      hit = match(patterns.url, text, at)
      if (!hit) return null
      const shown = hit[0].replace(/[.,;:!?*_~=]+$/, "")
      const href = safeHttpUrl(shown)
      return href
        ? {
            node: { type: "link", href, children: [{ type: "text", value: shown }] },
            length: shown.length,
          }
        : null
    }
  }
}

/** Links keep only http and https. Images become links: loading one would tell its host who reads. */
function readBracket(text: string, at: number, nested: (value: string) => Inline[], chat: boolean) {
  const wiki = match(patterns.wiki, text, at)
  if (wiki) return { node: (wiki[2] ?? wiki[1]).trim(), length: wiki[0].length }
  const hit = match(patterns.link, text, at)
  if (!hit) return null
  const href = safeHttpUrl(hit[2])
  const label = hit[1].trim()
  if (!href) return { node: chat ? hit[0] : label, length: hit[0].length }
  return {
    node: {
      type: "link" as const,
      href,
      children: label ? withoutLinks(nested(label)) : [{ type: "text" as const, value: hit[2] }],
    },
    length: hit[0].length,
  }
}

/** A link cannot hold another one, so an address used as a label is only its words. */
function withoutLinks(nodes: Inline[]): Inline[] {
  return nodes.flatMap((node) => {
    if (!("children" in node)) return [node]
    const children = withoutLinks(node.children)
    return node.type === "link" ? children : [{ ...node, children }]
  })
}

/** The words of a run without its marks, for labels and tests. */
export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((node) =>
      node.type === "break" ? " " : "value" in node ? node.value : inlineText(node.children),
    )
    .join("")
}

/* ----------------------------------------------------------------- Blocks */

// `.` stops at U+2028, which a line can hold, and then `(.*)$` backtracks: hence the `s` flag.
const FENCE = /^ {0,3}(`{3,}|~{3,})/
const HEADING = /^ {0,3}(#{1,6})\s+(.*)$/s
const RULE = /^ {0,3}(?:(?:-\s{0,3}){3,}|(?:\*\s{0,3}){3,}|(?:_\s{0,3}){3,})$/
const QUOTE = /^ {0,3}>/
const ITEM = /^(\s{0,40})([-*+]|\d{1,9}[.)])\s+(.*)$/s
const CALLOUT = /^\[!([\w-]{1,30})\][+-]?[ \t]*(.*)$/s

/**
 * Three backticks that close on their own line are inline code, not the start of a block. In a
 * chat that line can be code already, so there only a run as long as the fence closes it.
 */
function openFence(line: string, chat: boolean) {
  const hit = FENCE.exec(line)
  if (!hit) return null
  const rest = line.slice(hit[0].length)
  if (hit[1][0] === "`" && rest.includes(chat ? hit[1] : "`")) return null
  const info = rest.trim()
  return { mark: hit[1], info, lang: /^[\w+-]{0,40}/.exec(info)![0] }
}

const indentOf = (space: string) => space.replace(/\t/g, "    ").length

export function parseMeetingMarkdown(
  source: string,
  { chat = false }: { chat?: boolean } = {},
): Block[] {
  return parseBlocks(source.replace(/\r\n?/g, "\n").split("\n"), 0, {
    cells: MAX_NOTE_CELLS,
    chat,
  })
}

function parseBlocks(lines: string[], depth: number, budget: Budget): Block[] {
  const blocks: Block[] = []
  let at = 0
  while (at < lines.length) {
    const line = lines[at]
    if (!line.trim()) {
      at += 1
      continue
    }

    const fence = openFence(line, budget.chat)
    if (fence) {
      // In a chat, more than a language after the fence is already the first line of the text.
      const inlined = budget.chat && fence.info !== fence.lang
      const body = inlined ? [fence.info] : []
      const lang = inlined ? "" : fence.lang
      at += 1
      while (at < lines.length && !lines[at].trim().startsWith(fence.mark)) body.push(lines[at++])
      at += 1
      const value = body.join("\n")
      const tiers =
        !budget.chat && lang.toLowerCase() === "mermaid" ? tiersFromMermaid(value) : null
      blocks.push(tiers ? { type: "tiers", tiers } : { type: "code", lang, value })
      continue
    }

    const heading = HEADING.exec(line)
    if (heading) {
      const text = heading[2].trim().replace(/\s#+$/, "").trim()
      const numbered = /^(\d{1,3})\.\s+(.*)$/.exec(text)
      const level = Math.min(4, Math.max(2, heading[1].length)) as 2 | 3 | 4
      blocks.push({
        type: "heading",
        level,
        num: numbered ? numbered[1] : null,
        content: parseInline(numbered ? numbered[2] : text, 0, budget.chat),
      })
      at += 1
      continue
    }

    if (RULE.test(line)) {
      blocks.push({ type: "rule" })
      at += 1
      continue
    }

    if (QUOTE.test(line)) {
      const inner: string[] = []
      while (at < lines.length && QUOTE.test(lines[at]))
        inner.push(lines[at++].replace(/^ {0,3}> ?/, ""))
      blocks.push(parseQuote(inner, depth, budget))
      continue
    }

    if (ITEM.test(line)) {
      const list = parseList(lines, at, depth, budget)
      blocks.push(list.block)
      at = list.next
      continue
    }

    if (isTable(lines, at)) {
      let end = at + 2
      while (end < lines.length && lines[end].trim() && lines[end].includes("|")) end += 1
      blocks.push(parseTable(lines, at, end, budget))
      at = end
      continue
    }

    const paragraph = [line]
    at += 1
    while (at < lines.length && lines[at].trim() && !startsBlock(lines, at, budget.chat))
      paragraph.push(lines[at++])
    blocks.push({
      type: "paragraph",
      content: parseInline(joinLines(paragraph, budget.chat), 0, budget.chat),
    })
  }
  return blocks
}

/** A line break is a space, unless it is a chat or the line ends in two spaces or a backslash. */
function joinLines(lines: string[], chat: boolean) {
  if (chat) return lines.map((line) => line.trim()).join("\n")
  return lines
    .map((line, index) => {
      if (index === lines.length - 1) return line.trim()
      return /(?: {2}|\\)$/.test(line) ? `${line.trim().replace(/\\$/, "")}<br>` : `${line.trim()} `
    })
    .join("")
}

function startsBlock(lines: string[], at: number, chat: boolean) {
  const line = lines[at]
  return (
    openFence(line, chat) !== null ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    ITEM.test(line) ||
    isTable(lines, at)
  )
}

function isTable(lines: string[], at: number) {
  const rule = lines[at + 1]
  return (
    lines[at].includes("|") &&
    rule !== undefined &&
    rule.includes("-") &&
    /^[\s|:-]+$/.test(rule) &&
    cells(rule).every((cell) => /^:?-+:?$/.test(cell))
  )
}

/** Measures first and allocates after: past the budget the source stays as it was written. */
function parseTable(lines: string[], at: number, end: number, budget: Budget): Block {
  const head = cells(lines[at])
  const rows = end - at - 2
  const total = head.length * (rows + 1)
  if (
    head.length > MAX_TABLE_COLS ||
    rows > MAX_TABLE_ROWS ||
    total > MAX_TABLE_CELLS ||
    total > budget.cells
  )
    return { type: "code", lang: "", value: lines.slice(at, end).join("\n") }
  budget.cells -= total
  return {
    type: "table",
    head: head.map((cell) => parseInline(cell, 0, budget.chat)),
    rows: lines.slice(at + 2, end).map((line) => {
      const row = cells(line)
      return head.map((_, column) => parseInline(row[column] ?? "", 0, budget.chat))
    }),
  }
}

/** Splits on pipes, keeping the ones someone escaped, and stops one past the widest table. */
function cells(line: string) {
  return line
    .trim()
    .replace(/^\||(?<!\\)\|$/g, "")
    .split(/(?<!\\)\|/, MAX_TABLE_COLS + 1)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"))
}

function parseQuote(inner: string[], depth: number, budget: Budget): Block {
  const body = (lines: string[]): Block[] =>
    depth >= MAX_DEPTH
      ? [{ type: "paragraph", content: parseInline(lines.join(" "), 0, budget.chat) }]
      : parseBlocks(lines, depth + 1, budget)
  const callout = CALLOUT.exec(inner[0] ?? "")
  if (!callout) return { type: "quote", children: body(inner) }
  return {
    type: "callout",
    kind: callout[1].toLowerCase(),
    title: inlineText(parseInline(callout[2].trim(), 0, budget.chat)),
    children: body(inner.slice(1)),
  }
}

/** One list and everything indented under its items. */
function parseList(
  lines: string[],
  from: number,
  depth: number,
  budget: Budget,
): { block: Block; next: number } {
  const first = ITEM.exec(lines[from])!
  const base = indentOf(first[1])
  const ordered = /\d/.test(first[2])
  const items: ListItem[] = []
  let at = from

  while (at < lines.length) {
    const item = ITEM.exec(lines[at])
    if (!item || indentOf(item[1]) > base + 1 || indentOf(item[1]) < base) break
    if (/\d/.test(item[2]) !== ordered || RULE.test(lines[at])) break
    const task = /^\[([ xX])\]\s+(.*)$/.exec(item[3])
    const text = [task ? task[2] : item[3]]
    const nested: string[] = []
    at += 1

    while (at < lines.length) {
      const line = lines[at]
      const indent = indentOf(/^\s*/.exec(line)![0])
      if (!line.trim()) {
        // A blank line only belongs to the item when what follows is still indented under it.
        const after = lines[at + 1]
        if (!after?.trim() || indentOf(/^\s*/.exec(after)![0]) <= base + 1) break
        nested.push("")
      } else if (indent > base + 1) nested.push(line)
      else if (!nested.length && !startsBlock(lines, at, budget.chat)) text.push(line)
      else break
      at += 1
    }

    // Plain indented lines right under an item are the rest of its sentence.
    let own = 0
    while (own < nested.length && nested[own].trim() && !startsBlock(nested, own, budget.chat))
      text.push(nested[own++])
    const under = nested.slice(own)
    const pad = under.reduce(
      (least, line) => (line.trim() ? Math.min(least, /^\s*/.exec(line)![0].length) : least),
      40,
    )
    const inner = under.map((line) => line.slice(pad))
    items.push({
      checked: task ? task[1] !== " " : null,
      content: parseInline(joinLines(text, budget.chat), 0, budget.chat),
      children: !inner.length
        ? []
        : depth >= MAX_DEPTH
          ? [{ type: "paragraph", content: parseInline(inner.join(" "), 0, budget.chat) }]
          : parseBlocks(inner, depth + 1, budget),
    })
    if (at < lines.length && !lines[at].trim() && ITEM.test(lines[at + 1] ?? "")) at += 1
  }

  return {
    block: { type: "list", ordered, start: ordered ? Number.parseInt(first[2], 10) : 1, items },
    next: at,
  }
}

/** `a["Title<br/>line"] --- b[...]` becomes one tier per box, in the order they first appear. */
function tiersFromMermaid(source: string) {
  if (!/^\s*(?:graph|flowchart)\b/i.test(source)) return null
  const boxes = new Map<string, string>()
  const quoted = /\b(\w{1,60})\s?[[({]{1,2}"([^"\n]{1,600})"/g
  const bare = /\b(\w{1,60})[[({]{1,2}([^"[\](){}|\n]{1,600})[\])}]/g
  for (const pattern of [quoted, bare])
    for (const hit of source.matchAll(pattern)) if (!boxes.has(hit[1])) boxes.set(hit[1], hit[2])
  if (!boxes.size) return null
  return [...boxes.values()].map((label) => {
    const [title, ...lines] = label.split(/<br\s*\/?>/i).map((line) => line.trim())
    return { title, lines: lines.filter(Boolean) }
  })
}

/* --------------------------------------------------------------- Document */

/** The meeting as one Markdown file, the way someone would paste it into a note or a chat. */
export function meetingDocument(
  meeting: { title: string; summary: string; body: string; transcript: string | null },
  view: "summary" | "transcript",
  facts: string[],
  transcriptLabel: string,
) {
  const parts = [
    `# ${meeting.title}${view === "transcript" ? ` · ${transcriptLabel}` : ""}`,
    facts.filter(Boolean).join(" · "),
    ...(view === "transcript"
      ? [meeting.transcript ?? ""]
      : [meeting.summary ? `> ${meeting.summary.replace(/\n+/g, "\n> ")}` : "", meeting.body]),
  ]
  return `${parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n")}\n`
}
