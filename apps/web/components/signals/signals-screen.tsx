import type { ReactNode } from "react"

import { BRAND_MARK_PATH } from "@/lib/brand"

export function SignalsMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 257 257" width={size} height={size} aria-hidden="true">
      <path d={BRAND_MARK_PATH} fill="currentColor" />
    </svg>
  )
}

/** Sign-in, restricted and unavailable: one quiet card, never a word about the team. */
export function SignalsScreen({
  title,
  body,
  live = false,
  children,
}: {
  title: string
  body: string
  live?: boolean
  children?: ReactNode
}) {
  return (
    <main className="sig-screen">
      <div className="sig-screen-card">
        <span className="sig-screen-mark">
          <SignalsMark size={40} />
        </span>
        <h1>{title}</h1>
        <p role={live ? "status" : undefined}>{body}</p>
        {children}
      </div>
    </main>
  )
}

/** The app's own shape while the first inbox travels, so nothing jumps when it lands. */
export function SignalsLoading({ brand, label }: { brand: string; label: string }) {
  return (
    <main className="sig-app" aria-busy="true">
      <header className="sig-topbar">
        <div className="sig-topbar-in">
          <div className="sig-topbar-left">
            <span className="sig-mark">
              <SignalsMark size={22} />
            </span>
            <span className="sig-brand">{brand}</span>
          </div>
        </div>
      </header>
      <p className="sr-only" role="status">
        {label}
      </p>
      <div className="sig-loading" aria-hidden="true">
        {[74, 58, 66, 49].map((width) => (
          <div key={width} className="sig-loading-row">
            <span style={{ width: "34%" }} />
            <span style={{ width: `${width}%` }} />
            <span style={{ width: `${width - 18}%` }} />
          </div>
        ))}
      </div>
    </main>
  )
}
