import { describe, expect, test } from "bun:test"
import { albumPhotos } from "./event-albums"
import { buildGalleryHref, parseGalleryView, serializeGalleryView } from "./gallery-view"

const PHOTOS = albumPhotos("es")
const ITEMS = PHOTOS.map((p) => ({
  id: p.key,
  group: p.series,
  liveSrc: p.live,
  depthSrc: p.depth,
}))
const VALID_FILTERS = Array.from(new Set(PHOTOS.map((p) => p.series)))

describe("crafter.run gallery-view URL contract", () => {
  test("defaults to reel mode on the first frame", () => {
    const state = parseGalleryView({}, ITEMS, VALID_FILTERS)
    expect(state.view).toBe("reel")
    expect(state.photo).toBe(ITEMS[0]?.id ?? null)
    expect(serializeGalleryView(state, ITEMS[0]?.id ?? null)).toBe("")
  })

  test("accepts legacy ?event=, view=archivo, and #hash", () => {
    const firstSeries = VALID_FILTERS[0]
    const state = parseGalleryView(
      { view: "archivo", event: firstSeries },
      ITEMS,
      VALID_FILTERS,
      `#${ITEMS[0]?.id ?? ""}`,
    )
    expect(state.view).toBe("archive")
    expect(state.filter).toBe(firstSeries ?? null)
    expect(state.photo).toBe(ITEMS[0]?.id ?? null)
  })

  test("roundtrips archive + filter + photo + depth layer", () => {
    const target = ITEMS.find((i) => Boolean(i.depthSrc)) ?? ITEMS[0]
    if (!target) return
    const state = parseGalleryView(
      {
        view: "archive",
        filtro: target.group,
        foto: target.id,
        capa: "depth",
      },
      ITEMS,
      VALID_FILTERS,
    )
    const href = buildGalleryHref("/es/events/gallery", state, ITEMS[0]?.id ?? null)
    const reparsed = parseGalleryView(new URLSearchParams(href.split("?")[1]), ITEMS, VALID_FILTERS)
    expect(reparsed).toEqual(state)
  })
})
