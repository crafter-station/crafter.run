// Turns an Obsidian meeting note into the payload `crafter signals meetings publish` sends.
// Pure: no file or network access, and no dependency on the site's team roster.

export interface CliMeetingNote {
  slug: string
  title: string
  heldAt: string
  durationMinutes: number | null
  summary: string
  attendees: string[]
  body: string
}

export class MeetingNoteError extends Error {}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Folds a person or note name into a lowercase dash token: `Ignacio Velásquez` -> `ignacio-velasquez`. */
export function slugToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** `[[target]]` and `[[target|label]]` become the label when it exists, the target otherwise. */
function unwikilink(text: string): string {
  return text.replace(/!?\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => label ?? target)
}

/** Attendees read as vault handles: the wikilink target wins over its label. */
function attendeeToken(raw: string): string {
  const wikilink = raw.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/)
  return slugToken(wikilink ? (wikilink[1] ?? "") : raw)
}

const unquote = (value: string) =>
  value
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/^'(.*)'$/, "$1")

function splitInlineList(value: string): string[] {
  const items: string[] = []
  let current = ""
  let depth = 0
  for (const char of value) {
    if (char === "[") depth++
    if (char === "]") depth--
    if (char === "," && depth === 0) {
      items.push(current)
      current = ""
      continue
    }
    current += char
  }
  items.push(current)
  return items.map(unquote).filter((item) => item.length > 0)
}

interface Frontmatter {
  fields: Record<string, string | string[]>
  rest: string
}

function splitFrontmatter(note: string): Frontmatter {
  const text = note.replace(/\r\n?/g, "\n")
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/)
  if (!match) return { fields: {}, rest: text }
  const fields: Record<string, string | string[]> = {}
  let list: string | null = null
  for (const line of match[1]!.split("\n")) {
    const item = line.match(/^\s+-\s+(.*)$/)
    if (item && list) {
      ;(fields[list] as string[]).push(unquote(item[1]!))
      continue
    }
    const pair = line.match(/^([\w-]+):\s*(.*)$/)
    if (!pair) continue
    const raw = (pair[2] ?? "").trim()
    const inline = raw.match(/^\[(.*)\]$/)
    if (inline) {
      fields[pair[1]!] = splitInlineList(inline[1]!)
      list = null
      continue
    }
    list = raw === "" ? pair[1]! : null
    fields[pair[1]!] = list ? [] : unquote(raw)
  }
  return { fields, rest: text.slice(match[0].length) }
}

/** Reads `45`, `45m`, `45 min`, `1h 30m` or `1.5` free text into whole minutes. */
export function parseDuration(raw: string): number | null {
  const value = raw.trim().toLowerCase()
  if (!value) return null
  const hours = value.match(/(\d{1,2})\s*(?:h|hr|hrs|hour|hours)\b/)
  const minutes = value.match(/(\d{1,4})\s*(?:m|min|mins|minute|minutes)\b/)
  if (hours || minutes) {
    const total = (hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0)
    return total > 0 ? total : null
  }
  const digits = value.match(/\d+/)
  return digits ? Number(digits[0]) : null
}

/** Removes the abstract callout and returns its text as the summary. */
function takeAbstract(body: string): { summary: string; body: string } {
  const match = body.match(/^> \[!abstract\][^\n]*\n((?:>[^\n]*\n?)+)/m)
  if (!match) return { summary: "", body }
  const summary = match[1]!
    .split("\n")
    .map((line) => line.replace(/^>\s?/, ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  return { summary, body: body.replace(match[0], "") }
}

/**
 * Parses an Obsidian meeting note: YAML frontmatter (`held_at` or `created`, `duration`,
 * `attendees`), a `# title`, an optional `> [!abstract]` summary and the meeting body.
 */
export function parseCliMeetingNote(note: string, slug: string): CliMeetingNote {
  if (!SLUG.test(slug)) {
    throw new MeetingNoteError(
      `Invalid meeting slug "${slug}": use lowercase letters, digits and dashes.`,
    )
  }
  const { fields, rest } = splitFrontmatter(note)
  const title = rest.match(/^# (.+)$/m)?.[1]?.trim()
  if (!title) throw new MeetingNoteError("The note needs a top-level # title.")

  const heldAt = String(fields.held_at ?? fields.created ?? "")
  if (Number.isNaN(Date.parse(heldAt))) {
    throw new MeetingNoteError("The note needs held_at or created in its frontmatter.")
  }

  const rawAttendees = Array.isArray(fields.attendees) ? fields.attendees : []
  const attendees: string[] = []
  for (const raw of rawAttendees) {
    const token = attendeeToken(raw)
    if (!token) {
      throw new MeetingNoteError(`No readable handle in the attendee "${raw}".`)
    }
    if (!attendees.includes(token)) attendees.push(token)
  }

  let body = rest.replace(/^# .+\n/m, "")
  body = body.replace(/^## Links\n[\s\S]*$/m, "")
  // Facts table ("| | |" header): the page renders those facts from the row's own columns.
  body = body.replace(/^\| \| \|\n\|---\|---\|\n(?:\|.*\|\n?)*/m, "")
  body = body.replace(/^---\s*$/gm, "")
  const abstract = takeAbstract(unwikilink(body))

  return {
    slug,
    title,
    heldAt: new Date(heldAt).toISOString(),
    durationMinutes: parseDuration(String(fields.duration ?? "")),
    summary: abstract.summary,
    attendees,
    body: abstract.body.replace(/\n{3,}/g, "\n\n").trim(),
  }
}

/** Splits joined transcript lines into paragraphs at the first sentence end past `size` characters. */
function paragraphs(text: string, size = 480): string {
  const out: string[] = []
  let current = ""
  for (const sentence of text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.?!])\s+/)) {
    current = current ? `${current} ${sentence}` : sentence
    if (current.length >= size) {
      out.push(current)
      current = ""
    }
  }
  if (current) out.push(current)
  return out.join("\n\n")
}

/** Keeps the `##` sections only: the frontmatter, the title and the vault notes above them are dropped. */
export function parseCliTranscriptNote(note: string): string {
  const { rest } = splitFrontmatter(note)
  const sections = unwikilink(rest)
    .split(/^(?=## )/m)
    .filter((part) => part.startsWith("## "))
  return sections
    .map((section) => {
      const [heading, ...lines] = section.split("\n")
      return `${heading}\n\n${paragraphs(lines.join(" "))}`
    })
    .join("\n\n")
}
