"use client"

import { type ReactNode, type Ref, useImperativeHandle, useRef, useState } from "react"
import { Search, X } from "lucide-react"

import type { SignalsCopy } from "@/lib/signals-copy"

export type SectionSearchHandle = { focus: () => void; close: () => void }

/**
 * The search every section has: a field in the toolbar on a wide screen and, on a phone, one
 * that takes the place of the title while someone is typing in it.
 */
export function SectionToolbar({
  ref,
  title,
  count,
  label,
  copy,
  query,
  onQuery,
  searchable,
  tabs,
  children,
}: {
  ref: Ref<SectionSearchHandle>
  title: string
  count: number | null
  label: string
  copy: SignalsCopy
  query: string
  onQuery: (query: string) => void
  searchable: boolean
  tabs?: ReactNode
  children?: ReactNode
}) {
  const [searching, setSearching] = useState(Boolean(query))
  const field = useRef<HTMLInputElement>(null)

  function focus() {
    setSearching(true)
    window.requestAnimationFrame(() => field.current?.focus())
  }
  function close() {
    onQuery("")
    setSearching(false)
    field.current?.blur()
  }
  useImperativeHandle(ref, () => ({ focus, close }))

  return (
    <div className="sig-toolbar" data-searching={(searchable && searching) || undefined}>
      <h2 className="sig-list-title">
        {title}
        {count === null ? null : <span className="sig-num">{count}</span>}
      </h2>
      {tabs}
      {searchable ? (
        <div className="sig-search" role="search">
          <Search size={16} aria-hidden="true" />
          <input
            ref={field}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return
              event.preventDefault()
              close()
            }}
            placeholder={label}
            aria-label={label}
            aria-keyshortcuts="/"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                onQuery("")
                field.current?.focus()
              }}
              aria-label={copy.search.clear}
              title={copy.search.clear}
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </div>
      ) : null}
      {children}
      {searchable ? (
        <button
          type="button"
          className="sig-icon-button sig-search-toggle"
          onClick={() => (searching ? close() : focus())}
          aria-label={searching ? copy.search.close : label}
          aria-expanded={searching}
        >
          {searching ? <X size={19} aria-hidden="true" /> : <Search size={19} aria-hidden="true" />}
        </button>
      ) : null}
    </div>
  )
}

export function SectionSkeleton({ label }: { label: string }) {
  return (
    <div className="sig-loading" role="status">
      <span className="sr-only">{label}</span>
      {[74, 58, 66, 49, 62].map((width) => (
        <div key={width} className="sig-loading-row" aria-hidden="true">
          <span style={{ width: "28%" }} />
          <span style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  )
}

/** Nothing here, or nothing came back. One sentence, and the way out when there is one. */
export function SectionMessage({
  title,
  body,
  alert = false,
  action,
  onAction,
}: {
  title: string
  body?: string
  alert?: boolean
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="sig-section-message" role={alert ? "alert" : "status"}>
      <p>{title}</p>
      {body ? <span>{body}</span> : null}
      {action && onAction ? (
        <button type="button" className="sig-button" data-tone="primary" onClick={onAction}>
          {action}
        </button>
      ) : null}
    </div>
  )
}
