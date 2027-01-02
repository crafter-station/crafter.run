import { Fragment, memo, type ReactNode, useEffect, useMemo, useState } from "react"
import {
  Check,
  ClipboardList,
  Copy,
  Info,
  Lightbulb,
  ListTodo,
  type LucideIcon,
  MessageSquareQuote,
  TriangleAlert,
} from "lucide-react"

import {
  type Block,
  type Inline,
  parseMeetingMarkdown,
} from "@/components/signals/meeting-markdown"
import type { SignalsCopy } from "@/lib/signals-copy"

type CalloutKind = keyof SignalsCopy["hub"]["meetings"]["callouts"]

const calloutIcons: Record<CalloutKind, LucideIcon> = {
  abstract: ClipboardList,
  todo: ListTodo,
  note: MessageSquareQuote,
  info: Info,
  tip: Lightbulb,
  warning: TriangleAlert,
}

/** Obsidian has more names than looks. */
const calloutAliases: Record<string, CalloutKind> = {
  abstract: "abstract",
  summary: "abstract",
  tldr: "abstract",
  todo: "todo",
  info: "info",
  question: "info",
  tip: "tip",
  hint: "tip",
  success: "tip",
  check: "tip",
  done: "tip",
  warning: "warning",
  caution: "warning",
  attention: "warning",
  danger: "warning",
  error: "warning",
  failure: "warning",
  bug: "warning",
}

/**
 * Someone else's Markdown, drawn with plain React elements. There is no HTML string anywhere on
 * the way, so markup inside a note shows up as the text it is.
 */
export const MeetingReader = memo(function MeetingReader({
  source,
  callouts,
}: {
  source: string
  callouts: SignalsCopy["hub"]["meetings"]["callouts"]
}) {
  const blocks = useMemo(() => parseMeetingMarkdown(source), [source])
  return <div className="sig-prose">{renderBlocks(blocks, callouts)}</div>
})

/** A signal is typed like a chat message, so its line breaks count and its code can be copied. */
export const SignalBody = memo(function SignalBody({
  source,
  copy,
}: {
  source: string
  copy: SignalsCopy
}) {
  const blocks = useMemo(() => parseMeetingMarkdown(source, { chat: true }), [source])
  return (
    <div className="sig-prose">{renderBlocks(blocks, copy.hub.meetings.callouts, copy.code)}</div>
  )
})

function CopyableCode({ value, copy }: { value: string; copy: SignalsCopy["code"] }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")

  useEffect(() => {
    if (state === "idle") return
    const timer = window.setTimeout(() => setState("idle"), 2000)
    return () => window.clearTimeout(timer)
  }, [state])

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value)
      setState("copied")
    } catch {
      setState("failed")
    }
  }

  const longest = Object.values(copy).reduce((a, b) => (b.length > a.length ? b : a))

  return (
    <div className="sig-code">
      <pre tabIndex={0}>
        <code data-room={longest}>{value}</code>
      </pre>
      <button type="button" className="sig-code-copy" onClick={copyValue}>
        {state === "copied" ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
        <span aria-live="polite">{copy[state]}</span>
      </button>
    </div>
  )
}

/** One paragraph of plain text with its bold and its links, for a summary. */
export function InlineMarkdown({ nodes }: { nodes: Inline[] }) {
  return <>{renderInline(nodes)}</>
}

function renderInline(nodes: Inline[]): ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return <Fragment key={index}>{node.value}</Fragment>
      case "code":
        return <code key={index}>{node.value}</code>
      case "strong":
        return <strong key={index}>{renderInline(node.children)}</strong>
      case "em":
        return <em key={index}>{renderInline(node.children)}</em>
      case "del":
        return <del key={index}>{renderInline(node.children)}</del>
      case "mark":
        return <mark key={index}>{renderInline(node.children)}</mark>
      case "break":
        return <br key={index} />
      case "link":
        return (
          <a
            key={index}
            href={node.href}
            title={node.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {renderInline(node.children)}
          </a>
        )
    }
  })
}

function renderBlocks(
  blocks: Block[],
  callouts: SignalsCopy["hub"]["meetings"]["callouts"],
  codeCopy?: SignalsCopy["code"],
): ReactNode {
  return blocks.map((block, index) => {
    switch (block.type) {
      case "heading": {
        const Heading = (["h3", "h4", "h5"] as const)[block.level - 2]
        return (
          <Heading key={index}>
            {block.num ? (
              <span className="sig-prose-num sig-num">{block.num.padStart(2, "0")}</span>
            ) : null}
            <span>{renderInline(block.content)}</span>
          </Heading>
        )
      }
      case "paragraph":
        return <p key={index}>{renderInline(block.content)}</p>
      case "rule":
        return <hr key={index} />
      case "code":
        return codeCopy ? (
          <CopyableCode key={index} value={block.value} copy={codeCopy} />
        ) : (
          <pre key={index} tabIndex={0}>
            <code>{block.value}</code>
          </pre>
        )
      case "quote":
        return (
          <blockquote key={index}>{renderBlocks(block.children, callouts, codeCopy)}</blockquote>
        )
      case "list": {
        const items = block.items.map((item, position) => (
          <li key={position} data-task={item.checked === null ? undefined : ""}>
            {item.checked === null ? null : (
              <input type="checkbox" checked={item.checked} disabled readOnly />
            )}
            <div>
              {renderInline(item.content)}
              {renderBlocks(item.children, callouts, codeCopy)}
            </div>
          </li>
        ))
        return block.ordered ? (
          <ol key={index} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={index}>{items}</ul>
        )
      }
      case "table":
        return (
          <div key={index} className="sig-prose-table" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {block.head.map((cell, column) => (
                    <th key={column} scope="col">
                      {renderInline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, line) => (
                  <tr key={line}>
                    {row.map((cell, column) => (
                      <td key={column}>{renderInline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      case "tiers":
        return (
          <ol key={index} className="sig-tiers">
            {block.tiers.map((tier, position) => (
              <li key={position}>
                <span className="sig-tier-num sig-num" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{tier.title}</strong>
                  {tier.lines.map((line, row) => (
                    <span key={row}>{line}</span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )
      case "callout": {
        const kind = Object.hasOwn(calloutAliases, block.kind) ? calloutAliases[block.kind] : "note"
        const Icon = calloutIcons[kind]
        return (
          <aside key={index} className="sig-callout" data-callout={kind}>
            <p className="sig-callout-title">
              <Icon size={17} aria-hidden="true" />
              {block.title || callouts[kind]}
            </p>
            {renderBlocks(block.children, callouts, codeCopy)}
          </aside>
        )
      }
    }
  })
}
