import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { findEdition } from "./hot-reload"
import { editionBadge, isStampLayer } from "./hot-reload-badge"

type Layer = { id: string; kind: string; x: number; y: number; w: number; h: number; rotation?: number; font?: string; fontAsset?: string }
const badge = editionBadge(findEdition("2")!)!
const design = JSON.parse(readFileSync(new URL(`../public${badge.design}`, import.meta.url), "utf8")) as {
  front: { layers: Layer[] }; back: { layers: Layer[] }; material: unknown
}
const box = ({ x, y, w, h }: Layer): [number, number, number, number] => [x, y, w, h]

test("the second print's portrait, QR mask and rubber stamp match the artwork", () => {
  const portrait = design.front.layers.find(l => l.kind === "portrait")!
  const qr = design.back.layers.find(l => l.kind === "qr")!
  const ring = design.front.layers.find(l => l.id === "stamp-outer")!
  expect(badge.photo).toEqual(box(portrait))
  expect(badge.protect).toContainEqual(box(qr))
  expect(qr.w).toBe(qr.h)
  expect(qr.w).toBeGreaterThanOrEqual(280)
  expect(qr.rotation ?? 0).toBe(0)
  expect(ring.w).toBe(ring.h)
  expect(badge.stamp).toEqual([ring.x + ring.w / 2, ring.y + ring.h / 2, ring.w])
  expect(design.front.layers.filter(l => isStampLayer(l.id)).map(l => l.id)).toContain("stamp-word")
  for (const layer of [...design.front.layers, ...design.back.layers]) {
    expect(layer.y).toBeGreaterThanOrEqual(90)
    if (layer.font === "display") expect(layer.fontAsset).toBe("anton")
  }
})

test("only edition 02 opts into the vermilion press and materials", () => {
  expect(editionBadge(findEdition("1")!)).toEqual({ design: "/events/hot-reload/badge/01.json", photo: [56, 840, 600, 420], protect: [[352, 690, 320, 320]] })
  expect(badge.pressPalette?.accent).toEqual([255, 90, 31])
  expect(design.material).toEqual(badge.variants?.a)
  expect(badge.variants?.b.lanyard).toMatchObject({ ribbon: "woven", clasp: "trigger", end: "rivet", accent: "equalizer" })
  expect(badge.variants?.c.card.finish).toBe("gloss")
})
