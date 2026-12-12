import type { PressPalette } from "@/lib/badge-press"
import type { HotReloadEdition } from "@/lib/hot-reload"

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
  variants?: BadgeVariants
}

const badges: Record<number, HotReloadBadgeDesign> = {
  1: { design: "/events/hot-reload/badge/01.json", photo: [56, 840, 600, 420], protect: [[352, 690, 320, 320]] },
  2: {
    design: "/events/hot-reload/badge/02.json", photo: [48, 461, 574, 660], protect: [[621, 952, 350, 350]], stamp: [798, 975, 264],
    pressPalette: { accent: [255, 90, 31], highlight: [250, 225, 193] },
    variants: {
      a: {
        holder: "pvc", strap: "#1c1b17",
        lanyard: { print: "text", ink: "#ff5a1f", text: "HOT RELOAD · ED. 02", font: "sans", width: 20, ribbon: "polyester", clasp: "lobster" },
        card: { finish: "matte", punch: "round" }, surface: "satin", roughness: 0.85, iridescence: 0, speed: 0.12,
      },
      b: {
        holder: "pvc", strap: "#ff5a1f",
        lanyard: { print: "text", ink: "#1c1b17", text: "TRAE TU PROYECTO · LIMA", font: "sans", width: 25, ribbon: "woven", clasp: "trigger", end: "rivet", accent: "equalizer", accentInk: "#1c1b17" },
        card: { finish: "matte", punch: "slot" }, surface: "satin", roughness: 0.85, iridescence: 0, speed: 0.12,
      },
      c: {
        holder: "pvc", strap: "#f3eee2",
        lanyard: { print: "diagonal", ink: "#ff5a1f", width: 20, ribbon: "satin", clasp: "lobster" },
        card: { finish: "gloss", punch: "round" }, surface: "satin", roughness: 0.6, iridescence: 0, speed: 0.12,
      },
    },
  },
}

export function editionBadge(edition: HotReloadEdition) {
  return badges[edition.number] ?? null
}

/** Original Hot Reload lanyards, used unless the edition supplies its own. */
export const badgeVariants: BadgeVariants = {
  a: {
    holder: "pvc", strap: "#1c1b17",
    lanyard: { print: "text", ink: "#f9e28e", text: "HOT RELOAD", font: "sans", width: 20, ribbon: "polyester", clasp: "lobster" },
    card: { finish: "matte", punch: "round" }, surface: "satin", roughness: 0.85, iridescence: 0, speed: 0.12,
  },
  b: {
    holder: "pvc", strap: "#f9e28e",
    lanyard: { print: "text", ink: "#1c1b17", text: "HOT RELOAD · CRAFTER STATION", font: "sans", width: 25, ribbon: "woven", clasp: "trigger", end: "rivet", accent: "equalizer", accentInk: "#1c1b17" },
    card: { finish: "matte", punch: "slot" }, surface: "satin", roughness: 0.85, iridescence: 0, speed: 0.12,
  },
  c: {
    holder: "pvc", strap: "#f3eee2",
    lanyard: { print: "diagonal", ink: "#1c1b17", width: 20, ribbon: "satin", clasp: "lobster", opener: true },
    card: { finish: "gloss", punch: "round" }, surface: "satin", roughness: 0.6, iridescence: 0, speed: 0.12,
  },
}

export type BadgeVariant = "a" | "b" | "c"

export type BadgeError = "auth" | "approval" | "early" | "name" | "image" | "unavailable"

/** Makeables material per variant: holder, strap, lanyard and card finish. */
export type BadgeMaterial = {
  holder: string; strap: string; surface: string; roughness: number; iridescence: number; speed: number
  lanyard: { ink: string; text?: string } & Record<string, unknown>
  card: Record<string, unknown>
}
export type BadgeVariants = Record<BadgeVariant, BadgeMaterial>

export const isBadgeVariant = (value: unknown): value is BadgeVariant => value === "a" || value === "b" || value === "c"

/** Layers of the "ASISTÍ" stamp; the print leaves them out until attendance is confirmed. */
export const isStampLayer = (id: string) => id.startsWith("stamp-")
