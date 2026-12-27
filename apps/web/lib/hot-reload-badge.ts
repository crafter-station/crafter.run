import type { PressPalette } from "@/lib/badge-press"

type Rect = [x: number, y: number, w: number, h: number]

export type HotReloadBadgeDesign = {
  /** Makeables design JSON served from `public/`. */
  design: string
  /** Front portrait box where the press applies the portrait inks. */
  photo: Rect
  /** Back regions left untouched by the press pass (the QR must stay scannable). */
  protect: Rect[]
  /** Stamp ring (centre x, centre y, diameter) where the rubber stamp lands; Hot Reload's is the CSS default. */
  stamp?: readonly [cx: number, cy: number, d: number]
  /** False prints the flat render as-is, for flat-color designs the letterpress would dither. */
  press?: boolean
  pressPalette?: PressPalette
}

export type BadgeVariant = "a" | "b" | "c"

export type BadgeError = "auth" | "approval" | "early" | "name" | "image" | "unavailable"

/** Makeables material per variant: holder, strap, lanyard and card finish. */
export type BadgeMaterial = {
  holder: string
  strap: string
  surface: string
  roughness: number
  iridescence: number
  speed: number
  lanyard: { ink: string; text?: string } & Record<string, unknown>
  card: Record<string, unknown>
}
export type BadgeVariants = Record<BadgeVariant, BadgeMaterial>

export const isBadgeVariant = (value: unknown): value is BadgeVariant =>
  value === "a" || value === "b" || value === "c"

/** Layers of the "ASISTÍ" stamp; the print leaves them out until attendance is confirmed. */
export const isStampLayer = (id: string) => id.startsWith("stamp-")
