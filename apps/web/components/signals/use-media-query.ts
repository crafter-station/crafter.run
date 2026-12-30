"use client"

import { useCallback, useSyncExternalStore } from "react"

/** The split view and the bottom sheets change behavior, not only styles, at these widths. */
export const SPLIT_QUERY = "(min-width: 1080px)"
export const SIDE_SHEET_QUERY = "(min-width: 768px)"

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
