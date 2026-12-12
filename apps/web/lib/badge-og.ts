import sharp from "sharp"

import type { BadgeSide } from "@/lib/hot-reload-badge-store"

export const BADGE_OG_WIDTH = 1200
export const BADGE_OG_HEIGHT = 630

const CARD_W = 360
const CARD_H = 540
const CARD_RADIUS = 16
const CARD_GAP = 48

const IMMUTABLE_CACHE = "public, max-age=31536000, s-maxage=31536000, immutable"

const cardMask = Buffer.from(
  `<svg width="${CARD_W}" height="${CARD_H}" xmlns="http://www.w3.org/2000/svg"><rect width="${CARD_W}" height="${CARD_H}" rx="${CARD_RADIUS}" ry="${CARD_RADIUS}" fill="#fff"/></svg>`,
)

async function roundedCard(input: Buffer) {
  return sharp(input, { limitInputPixels: 24_000_000 })
    .resize(CARD_W, CARD_H, { fit: "cover" })
    .composite([{ input: cardMask, blend: "dest-in" }])
    .png()
    .toBuffer()
}

function stageBackdrop(positions: readonly number[], y: number) {
  const shadows = positions
    .map(
      (x) =>
        `<rect x="${x + 8}" y="${y + 14}" width="${CARD_W}" height="${CARD_H}" rx="${CARD_RADIUS}" fill="#1c1b17" fill-opacity="0.22" filter="url(#sh)"/>`,
    )
    .join("")
  return Buffer.from(
    `<svg width="${BADGE_OG_WIDTH}" height="${BADGE_OG_HEIGHT}" viewBox="0 0 ${BADGE_OG_WIDTH} ${BADGE_OG_HEIGHT}" xmlns="http://www.w3.org/2000/svg">` +
      `<defs>` +
      `<radialGradient id="glow" cx="50%" cy="46%" r="65%"><stop offset="0%" stop-color="#ede9df"/><stop offset="100%" stop-color="#ded8ca"/></radialGradient>` +
      `<filter id="sh" x="-15%" y="-15%" width="140%" height="140%"><feGaussianBlur stdDeviation="16"/></filter>` +
      `</defs>` +
      `<rect width="${BADGE_OG_WIDTH}" height="${BADGE_OG_HEIGHT}" fill="url(#glow)"/>` +
      `<line x1="0" y1="24" x2="${BADGE_OG_WIDTH}" y2="24" stroke="#1c1b17" stroke-opacity="0.12" stroke-width="1"/>` +
      `<line x1="0" y1="${BADGE_OG_HEIGHT - 24}" x2="${BADGE_OG_WIDTH}" y2="${BADGE_OG_HEIGHT - 24}" stroke="#1c1b17" stroke-opacity="0.12" stroke-width="1"/>` +
      shadows +
      `</svg>`,
  )
}

/** Composes a 1200x630 social preview JPEG showing both badge faces uncropped side-by-side. */
export async function renderBadgeOg(front: Buffer, back?: Buffer | null): Promise<Buffer> {
  const y = Math.round((BADGE_OG_HEIGHT - CARD_H) / 2)
  if (back) {
    const x1 = Math.round((BADGE_OG_WIDTH - (CARD_W * 2 + CARD_GAP)) / 2)
    const x2 = x1 + CARD_W + CARD_GAP
    const [frontCard, backCard] = await Promise.all([roundedCard(front), roundedCard(back)])
    return sharp(stageBackdrop([x1, x2], y))
      .composite([
        { input: frontCard, left: x1, top: y },
        { input: backCard, left: x2, top: y },
      ])
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer()
  }
  const x = Math.round((BADGE_OG_WIDTH - CARD_W) / 2)
  const frontCard = await roundedCard(front)
  return sharp(stageBackdrop([x], y))
    .composite([{ input: frontCard, left: x, top: y }])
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
    const jpeg = await renderBadgeOg(frontBuf, backBuf)
    return badgeImageResponse(new Uint8Array(jpeg), { contentLength: jpeg.byteLength })
  }
  return new Response(null, { status: 404 })
}
