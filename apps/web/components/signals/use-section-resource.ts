"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"

/** `call` from the client: it carries the session, so an answer for someone who left rejects. */
export type SignalsCall = <T>(path: string, init?: RequestInit) => Promise<T>

const STALE_AFTER_MS = 60_000

/**
 * One list a section shows. It loads the first time the section opens and again when it comes
 * back old. Only the newest request may write, so a slow answer never undoes a fresh one.
 */
export function useSectionResource<T>({
  path,
  active,
  call,
}: {
  path: string
  active: boolean
  call: SignalsCall
}) {
  const [data, setData] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)
  const flight = useRef<AbortController | null>(null)
  const loadedAt = useRef(0)

  const reload = useCallback(async (): Promise<boolean> => {
    flight.current?.abort()
    const controller = new AbortController()
    flight.current = controller
    const { signal } = controller
    try {
      const next = await call<T>(path, { signal })
      if (signal.aborted) return true
      loadedAt.current = Date.now()
      setData(next)
      setFailed(false)
      return true
    } catch (cause) {
      if (signal.aborted || cause instanceof SignalsSessionError) return true
      // Access taken away mid-visit also takes what was already on screen.
      const status = cause instanceof SignalsApiError ? cause.status : 0
      if (status === 403 || status === 404) setData(null)
      setFailed(true)
      return false
    } finally {
      if (flight.current === controller) flight.current = null
    }
  }, [call, path])

  /** After a change of ours: whatever was on its way may predate it. */
  const mutate = useCallback((change: (current: T) => T) => {
    flight.current?.abort()
    flight.current = null
    setData((current) => (current === null ? current : change(current)))
  }, [])

  const latest = useRef(reload)
  useEffect(() => {
    latest.current = reload
  }, [reload])

  useEffect(() => {
    if (!active) return
    const refreshIfOld = () => {
      if (document.visibilityState !== "visible" || flight.current) return
      if (Date.now() - loadedAt.current > STALE_AFTER_MS) void latest.current()
    }
    refreshIfOld()
    document.addEventListener("visibilitychange", refreshIfOld)
    return () => document.removeEventListener("visibilitychange", refreshIfOld)
  }, [active])

  useEffect(
    () => () => {
      flight.current?.abort()
      flight.current = null
    },
    [],
  )

  const retry = useCallback(() => {
    setFailed(false)
    void latest.current()
  }, [])

  return { data, failed, reload, retry, mutate }
}

/** What the app shell asks of whichever section is on screen: its keys and its refresh. */
export type SectionHandle = {
  move: (step: 1 | -1) => boolean
  focusSearch: () => void
  /** True when a sheet of the section is open and owns the keyboard. */
  busy: () => boolean
  escape: () => void
  refresh: () => Promise<boolean>
}
