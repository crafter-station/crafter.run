import sharp from "sharp"

import type { BadgeSide } from "@/lib/event-badge-store"

export const BADGE_OG_WIDTH = 1200
export const BADGE_OG_HEIGHT = 630

const CARD_W = 360
const CARD_H = 540
const CARD_RADIUS = 16
const CARD_GAP = 48

const IMMUTABLE_CACHE = "public, max-age=31536000, s-maxage=31536000, immutable"

/** Signed-distance coverage (0..255) for an anti-aliased rounded rectangle, without librsvg/XML. */
function roundedRectAlpha(x: number, y: number, w: number, h: number, r: number): number {
  const dx = Math.max(r - x - 0.5, x + 0.5 - (w - r), 0)
  const dy = Math.max(r - y - 0.5, y + 0.5 - (h - r), 0)
  const dist = Math.hypot(dx, dy) - r
  if (dist <= -0.5) return 255
  if (dist >= 0.5) return 0
  return Math.round((0.5 - dist) * 255)
}

let cachedCardMask: Buffer | null = null
function getCardMask(): Buffer {
  if (cachedCardMask) return cachedCardMask
  const buf = Buffer.allocUnsafe(CARD_W * CARD_H * 4)
  for (let y = 0; y < CARD_H; y++) {
    for (let x = 0; x < CARD_W; x++) {
      const i = (y * CARD_W + x) * 4
      buf[i] = 255
      buf[i + 1] = 255
      buf[i + 2] = 255
      buf[i + 3] = roundedRectAlpha(x, y, CARD_W, CARD_H, CARD_RADIUS)
    }
  }
  cachedCardMask = buf
  return buf
}

let cachedShadowPng: Promise<Buffer> | null = null
function getCardShadow(): Promise<Buffer> {
  if (cachedShadowPng) return cachedShadowPng
  const pad = 44
  const sw = CARD_W + pad * 2
  const sh = CARD_H + pad * 2
  const raw = Buffer.alloc(sw * sh * 4)
  for (let y = 0; y < CARD_H; y++) {
    for (let x = 0; x < CARD_W; x++) {
      const a = roundedRectAlpha(x, y, CARD_W, CARD_H, CARD_RADIUS)
      if (!a) continue
      const i = ((y + pad) * sw + (x + pad)) * 4
      raw[i] = 28
      raw[i + 1] = 27
      raw[i + 2] = 23
      raw[i + 3] = Math.round(a * 0.22)
    }
  }
  cachedShadowPng = sharp(raw, { raw: { width: sw, height: sh, channels: 4 } })
    .blur(14)
    .png()
    .toBuffer()
  return cachedShadowPng
}

let cachedBackdropRaw: Buffer | null = null
function getBackdropRaw(): Buffer {
  if (cachedBackdropRaw) return cachedBackdropRaw
  const buf = Buffer.allocUnsafe(BADGE_OG_WIDTH * BADGE_OG_HEIGHT * 4)
  const cx = BADGE_OG_WIDTH * 0.5
  const cy = BADGE_OG_HEIGHT * 0.46
  const rx = BADGE_OG_WIDTH * 0.65
  const ry = BADGE_OG_HEIGHT * 0.65
  for (let y = 0; y < BADGE_OG_HEIGHT; y++) {
    const rule = y === 24 || y === BADGE_OG_HEIGHT - 25
    for (let x = 0; x < BADGE_OG_WIDTH; x++) {
      const t = Math.min(1, Math.hypot((x - cx) / rx, (y - cy) / ry))
      let r = Math.round(237 + (222 - 237) * t)
      let g = Math.round(233 + (216 - 233) * t)
      let b = Math.round(223 + (202 - 223) * t)
      if (rule) {
        r = Math.round(r * 0.88 + 28 * 0.12)
        g = Math.round(g * 0.88 + 27 * 0.12)
        b = Math.round(b * 0.88 + 23 * 0.12)
      }
      const i = (y * BADGE_OG_WIDTH + x) * 4
      buf[i] = r
      buf[i + 1] = g
      buf[i + 2] = b
      buf[i + 3] = 255
    }
  }
  cachedBackdropRaw = buf
  return buf
}

async function roundedCard(input: Buffer) {
  return sharp(input, { limitInputPixels: 24_000_000 })
    .resize(CARD_W, CARD_H, { fit: "cover" })
    .ensureAlpha()
    .composite([
      {
        input: getCardMask(),
        raw: { width: CARD_W, height: CARD_H, channels: 4 },
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer()
}

/** Composes a 1200x630 social preview JPEG showing both badge faces uncropped side-by-side. */
export async function renderBadgeOg(front: Buffer, back?: Buffer | null): Promise<Buffer> {
  const y = Math.round((BADGE_OG_HEIGHT - CARD_H) / 2)
  const shadowPad = 44
  const shadow = await getCardShadow()
  const base = sharp(getBackdropRaw(), {
    raw: { width: BADGE_OG_WIDTH, height: BADGE_OG_HEIGHT, channels: 4 },
  })

  if (back) {
    const x1 = Math.round((BADGE_OG_WIDTH - (CARD_W * 2 + CARD_GAP)) / 2)
    const x2 = x1 + CARD_W + CARD_GAP
    const [frontCard, backCard] = await Promise.all([roundedCard(front), roundedCard(back)])
    return base
      .composite([
        { input: shadow, left: x1 + 8 - shadowPad, top: y + 14 - shadowPad },
        { input: shadow, left: x2 + 8 - shadowPad, top: y + 14 - shadowPad },
        { input: frontCard, left: x1, top: y },
        { input: backCard, left: x2, top: y },
      ])
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer()
  }

  const x = Math.round((BADGE_OG_WIDTH - CARD_W) / 2)
  const frontCard = await roundedCard(front)
  return base
    .composite([
      { input: shadow, left: x + 8 - shadowPad, top: y + 14 - shadowPad },
      { input: frontCard, left: x, top: y },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer()
}

export function badgeImageResponse(
  body: BodyInit,
  meta?: { contentLength?: string | number | null; etag?: string | null },
) {
  const headers: Record<string, string> = {
    "Content-Type": "image/jpeg",
    "Cache-Control": IMMUTABLE_CACHE,
    "X-Content-Type-Options": "nosniff",
  }
  if (meta?.contentLength != null) headers["Content-Length"] = String(meta.contentLength)
  if (meta?.etag) headers.ETag = meta.etag
  return new Response(body, { headers })
}

export async function serveBadgeMedia(
  side: string,
  fetchFace: (face: BadgeSide) => Promise<Response | null>,
): Promise<Response> {
  if (side === "front" || side === "back") {
    const object = await fetchFace(side)
    if (!object?.body) return new Response(null, { status: 404 })
    return badgeImageResponse(object.body, {
      contentLength: object.headers.get("content-length"),
      etag: object.headers.get("etag"),
    })
  }
  if (side === "og") {
    const [frontRes, backRes] = await Promise.all([fetchFace("front"), fetchFace("back")])
    if (!frontRes) return new Response(null, { status: 404 })
    const [frontBuf, backBuf] = await Promise.all([
      frontRes.arrayBuffer().then((ab) => Buffer.from(ab)),
      backRes ? backRes.arrayBuffer().then((ab) => Buffer.from(ab)) : Promise.resolve(null),
    ])
    try {
      const jpeg = await renderBadgeOg(frontBuf, backBuf)
      return badgeImageResponse(new Uint8Array(jpeg), { contentLength: jpeg.byteLength })
    } catch (error) {
      console.error("[badge og] composite failed, serving front face", error)
      return badgeImageResponse(new Uint8Array(frontBuf), { contentLength: frontBuf.byteLength })
    }
  }
  return new Response(null, { status: 404 })
}
