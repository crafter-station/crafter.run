/*
  Crafter Signals service worker: Push only.
  It never caches HTML, API responses or anything behind Clerk, because a stale
  document or a cached private payload is worse than no offline support.
*/

const FALLBACK_URL = "/es/signals"
const SIGNALS_PATH = /^\/[a-z]{2}\/signals(\/|$)/
const SIGNAL_ID = /^sig_[a-z0-9]{6,24}$/

self.addEventListener("install", () => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("push", (event) => {
  const payload = readPayload(event)

  const title =
    typeof payload.title === "string" && payload.title ? payload.title : "Crafter Signals"
  const body =
    typeof payload.body === "string" && payload.body ? payload.body : "Tienes una señal nueva."
  const url = safeSignalsPath(payload.url)
  const tag = typeof payload.tag === "string" && payload.tag ? payload.tag : "crafter-signals"

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag,
      data: { url },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const target = new URL(safeSignalsPath(data.url), self.location.origin).href

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
      for (const client of windows) {
        if (!new URL(client.url).pathname.includes("/signals")) continue
        await client.focus()
        if (typeof client.navigate === "function" && client.url !== target) {
          await client.navigate(target)
        }
        return
      }
      await self.clients.openWindow(target)
    })(),
  )
})

/**
 * Only same-origin localized Signals pages, with at most a well-formed signal id.
 * Anything else (another host, a crafted path, a broken url) goes to the fallback.
 */
function safeSignalsPath(value) {
  if (typeof value !== "string" || !value) return FALLBACK_URL
  try {
    const target = new URL(value, self.location.origin)
    if (target.origin !== self.location.origin) return FALLBACK_URL
    if (!SIGNALS_PATH.test(target.pathname)) return FALLBACK_URL
    const signal = target.searchParams.get("signal")
    if (signal !== null && !SIGNAL_ID.test(signal)) return FALLBACK_URL
    return signal ? `${target.pathname}?signal=${signal}` : target.pathname
  } catch {
    return FALLBACK_URL
  }
}

function readPayload(event) {
  if (!event.data) return {}
  try {
    const parsed = event.data.json()
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}
