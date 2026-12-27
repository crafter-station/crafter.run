import { expect, test } from "bun:test"
import { adminEvents, adminEventsUrl, hotReloadAdminLinks } from "./admin-events"
import { locales } from "./i18n"

test("the local admin keeps DevDay and its guest source, not Hot Reload orders", () => {
  expect(adminEvents.find((event) => event.slug === "devday-lima")?.lumaCalendar).toBe("list")
  expect(adminEvents.some((event) => event.slug.startsWith("hot-reload-"))).toBe(false)
  expect(adminEventsUrl("es", "devday-lima")).toBe("/es/admin/events/devday-lima")
})

test("the Hot Reload admin, tour and past editions open on the satellite in the current locale", () => {
  for (const lang of locales) {
    const links = hotReloadAdminLinks(lang).map((link) => link.href)
    const root = `https://hotreload.crafter.run/${lang}/admin`
    for (const path of ["", "/tour", "/1", "/2"]) expect(links).toContain(root + path)
  }
})
