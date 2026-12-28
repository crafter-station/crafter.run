import { expect, test } from "bun:test"
import { compile, match } from "next/dist/compiled/path-to-regexp"
import { hotReloadRedirects } from "./hot-reload-redirects.mjs"

const target = "https://hotreload.crafter.run"
function destination(path) {
  for (const rule of hotReloadRedirects) {
    const hit = match(rule.source)(path)
    if (!hit) continue
    expect(rule.permanent).toBe(true)
    expect(rule.destination.startsWith(target)).toBe(true)
    return compile(rule.destination.slice(target.length))(hit.params)
  }
  return null
}

for (const locale of ["en", "es", "pt", "zh", "ja"]) {
  test(`migrated links keep ${locale} and every nested route`, () => {
    for (const suffix of [
      "",
      "/gallery",
      "/1",
      "/2/menu",
      "/2/gallery",
      "/1/badge",
      "/2/badge/14",
    ]) {
      expect(destination(`/${locale}/events/hot-reload${suffix}`)).toBe(`/${locale}${suffix}`)
      expect(destination(`/events/hot-reload${suffix}`)).toBe(suffix || "/")
    }
    expect(destination(`/${locale}/admin/events/hot-reload-1`)).toBe(`/${locale}/admin/1`)
    expect(destination(`/${locale}/admin/hot-reload/2/export`)).toBe(`/${locale}/admin/2/export`)
    expect(destination(`/${locale}/admin/hot-reload/tour`)).toBe(`/${locale}/admin/tour`)
    for (const slug of ["hot-reload-01-recap", "hot-reload-02-recap", "hot-reload-02-recap.md"]) {
      expect(destination(`/${locale}/blog/${slug}`)).toBe(`/${locale}/blog/${slug}`)
    }
  })
}

test("media links move, but shared event resources and Crafter pages stay", () => {
  for (const path of [
    "/api/hot-reload/badge/1/1/front",
    "/api/hot-reload/badge/2/7/og",
    "/events/hot-reload/01/recap/02.webp",
    "/events/hot-reload/02/recap/03.depth.png",
    "/events/hot-reload/espresso/index.html",
    "/blog/hot-reload-02-recap/recap.mp4",
    "/events/hot-reload/01.avif",
  ])
    expect(destination(path)).toBe(path)
  for (const path of [
    "/es/events",
    "/es/blog/other",
    "/es/events/gallery",
    "/events/hot-reload/wordmark.webp",
    "/events/hot-reload/badge/prism/facets.bin.gz",
    "/es/events/devday-lima/badge",
    "/es/admin/events/devday-lima",
  ])
    expect(destination(path)).toBeNull()
})
