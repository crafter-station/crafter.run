import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { AlbumCards } from "@/components/event-albums"
import { albumPhotos, eventAlbums, mixedBento } from "./event-albums"
import type { Hack0Event } from "./hack0-calendar-data"
import { hotReloadUrl, linkHotReloadEvent } from "./hot-reload-links"
import { locales } from "./i18n"

const asset = (src: string) => new URL(`../public${src}`, import.meta.url)

test("Hot Reload links keep the locale and open the satellite, not local photo routes", () => {
  for (const locale of locales) {
    const base = `https://hotreload.crafter.run/${locale}`
    expect(hotReloadUrl(locale)).toBe(base)
    expect(hotReloadUrl(locale, "#tour")).toBe(`${base}#tour`)
    const cards = renderToStaticMarkup(createElement(AlbumCards, { albums: eventAlbums(), locale }))
    for (const path of ["/gallery", "/1/gallery", "/2/gallery"]) {
      expect(cards).toContain(`href="${base}${path}"`)
    }
    expect(cards).toContain(`href="/${locale}/events/devday-lima/gallery"`)
    expect(cards).not.toContain(`href="/${locale}/events/hot-reload`)
    for (const [, src] of cards.matchAll(/src="(\/events\/[^" ]+)"/g)) {
      expect(existsSync(asset(src))).toBe(true)
    }
  }
})

test("only known Luma entries link to the matching Hot Reload edition", () => {
  const event: Hack0Event = {
    id: "example",
    title: "Hot Reload",
    url: "https://luma.com/unrelated",
    href: "https://hack0.dev/eventos/unrelated",
    allDay: false,
    startAt: "",
    endAt: "",
    host: "",
    location: "",
  }
  expect(linkHotReloadEvent(event, "es")).toBe(event)
  for (const locale of locales) {
    for (const [number, url] of [
      [1, "https://lu.ma/7o3puw27/"],
      [2, "https://luma.com/hack0-5u0o?ref=calendar"],
    ] as const) {
      expect(linkHotReloadEvent({ ...event, url }, locale)).toEqual({
        ...event,
        url,
        href: `https://hotreload.crafter.run/${locale}/${number}`,
      })
    }
  }
})

test("the local gallery and homepage bento keep working DevDay photos and share links", () => {
  expect(eventAlbums().some((album) => album.id === "devday-lima")).toBe(true)
  for (const locale of locales) {
    const photos = albumPhotos(locale)
    expect(photos.some((photo) => photo.album.startsWith("hot-reload"))).toBe(false)
    const byKey = new Set(photos.map((photo) => photo.key))
    const bento = mixedBento(locale)
    expect(bento).toHaveLength(5)
    for (const tile of bento) expect(byKey.has(tile.key)).toBe(true)
    for (const item of photos.filter((photo) => photo.album === "devday-lima")) {
      expect(item.share).toContain(`https://crafter.run/${locale}/events/devday-lima/gallery#`)
      if (locale !== "es") continue
      for (const src of [item.src, item.thumb, item.depth]) {
        expect(src && existsSync(asset(src))).toBe(true)
      }
    }
  }
})
