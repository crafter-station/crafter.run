/**
 * Browser-only Push plumbing for Signals. A browser without a service worker, a
 * Push manager or a Notification API reports `unsupported` and the interface
 * simply hides the control.
 */

export const SIGNALS_SW_PATH = "/signals-sw.js"

export type PushOutcome =
  | { ok: true; count: number }
  | { ok: false; reason: "denied" | "unsupported" | "unavailable" | "failed" }

export type PushTestOutcome =
  | { ok: true; delivered: number; removed: number }
  | { ok: false; reason: "denied" | "unsupported" | "unavailable" | "failed" }

export type PushPermission = NotificationPermission | "unsupported"

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  )
}

export function pushPermission(): PushPermission {
  if (!pushSupported()) return "unsupported"
  return Notification.permission
}

/** iOS refuses Push until the site runs from the home screen. */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** VAPID keys travel as base64url; `applicationServerKey` wants raw bytes. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4)
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(normalized)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  return bytes
}

export async function registerSignalsServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.register(SIGNALS_SW_PATH)
    await navigator.serviceWorker.ready
    return registration
  } catch {
    return null
  }
}

export type SignalPushKeys = {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/**
 * Registers the worker, asks for permission and returns the subscription the API
 * stores. `null` means the browser said no, so the caller keeps the button.
 */
export async function subscribeSignalsPush(vapidPublicKey: string): Promise<SignalPushKeys | null> {
  const registration = await registerSignalsServiceWorker()
  if (!registration) return null
  const permission = await Notification.requestPermission()
  if (permission !== "granted") return null
  try {
    const existing = await registration.pushManager.getSubscription()
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      }))
    return keysOf(subscription)
  } catch {
    return null
  }
}

/**
 * The endpoint this browser already holds, without touching it. Callers compare it
 * against the server before they drop anything.
 */
export async function getCurrentSignalsEndpoint(): Promise<string | null> {
  if (!pushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.getRegistration(SIGNALS_SW_PATH)
    const subscription = await registration?.pushManager.getSubscription()
    return subscription?.endpoint ?? null
  } catch {
    return null
  }
}

/**
 * Drops this device's subscription and hands back the endpoint. Only call it after
 * the API forgot that endpoint, so a failed request never leaves the device deaf.
 */
export async function dropSignalsSubscription(): Promise<string | null> {
  if (!pushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.getRegistration(SIGNALS_SW_PATH)
    const subscription = await registration?.pushManager.getSubscription()
    if (!subscription) return null
    const endpoint = subscription.endpoint
    await subscription.unsubscribe()
    return endpoint
  } catch {
    return null
  }
}

function keysOf(subscription: PushSubscription): SignalPushKeys | null {
  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!json.endpoint || !p256dh || !auth) return null
  return { endpoint: json.endpoint, keys: { p256dh, auth } }
}
