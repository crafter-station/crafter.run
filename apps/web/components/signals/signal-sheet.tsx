"use client"

import type { ReactNode } from "react"
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer"
import { X } from "lucide-react"

import { SIDE_SHEET_QUERY, useMediaQuery } from "@/components/signals/use-media-query"

/**
 * One surface for every Signals panel: a sheet that rises from the thumb on a phone
 * and a side panel on a wider screen. It stays the same tree at both sizes, so turning
 * the phone never clears a half-written signal.
 */
export function SignalSheet({
  open,
  onOpenChange,
  title,
  description,
  hideHeading = false,
  closeLabel,
  initialFocus = "content",
  tall = false,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  /** The signal detail opens with its own title, so the bar keeps only a quiet label. */
  hideHeading?: boolean
  closeLabel: string
  initialFocus?: string
  tall?: boolean
  children: ReactNode
}) {
  const wide = useMediaQuery(SIDE_SHEET_QUERY)
  return (
    <Drawer side={wide ? "right" : "bottom"} open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="sig-backdrop" />
      <DrawerContent
        className="sig-sheet"
        data-tall={tall || undefined}
        initialFocus={initialFocus}
      >
        <span className="sig-grip" aria-hidden="true" />
        <header className="sig-sheet-head">
          <div className="sig-sheet-heading">
            <DrawerTitle className={hideHeading ? "sig-sheet-label" : "sig-sheet-title"}>
              {title}
            </DrawerTitle>
            {description ? (
              <DrawerDescription className="sig-sheet-description">{description}</DrawerDescription>
            ) : null}
          </div>
          <DrawerClose className="sig-icon-button" aria-label={closeLabel}>
            <X size={18} aria-hidden="true" />
          </DrawerClose>
        </header>
        {children}
      </DrawerContent>
    </Drawer>
  )
}
