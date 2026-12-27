import { describe, expect, test } from "bun:test"
import sharp from "sharp"

import robots from "@/app/robots"
import { BADGE_OG_HEIGHT, BADGE_OG_WIDTH, renderBadgeOg, serveBadgeMedia } from "@/lib/badge-og"

async function sampleFace(color: { r: number; g: number; b: number }) {
  return sharp({ create: { width: 1024, height: 1536, channels: 3, background: color } })
    .jpeg({ quality: 80 })
    .toBuffer()
}

describe("badge social Open Graph cards", () => {
  test("robots.txt explicitly allows public badge OG image routes under /api/", () => {
    const config = robots()
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules]
    const wildcard = rules.find((rule) => rule.userAgent === "*")
    expect(wildcard).toBeDefined()
    expect(wildcard?.disallow).toContain("/api/")
    expect(wildcard?.allow).toContain("/api/hot-reload/badge/")
    expect(wildcard?.allow).toContain("/api/events/badge/")
  })

  test("renderBadgeOg composes a lightweight 1200x630 JPEG for two-sided and front-only badges", async () => {
    const front = await sampleFace({ r: 243, g: 238, b: 226 })
    const back = await sampleFace({ r: 255, g: 90, b: 31 })

    for (const output of [await renderBadgeOg(front, back), await renderBadgeOg(front, null)]) {
      const meta = await sharp(output).metadata()
      expect(meta.format).toBe("jpeg")
      expect(meta.width).toBe(BADGE_OG_WIDTH)
      expect(meta.height).toBe(BADGE_OG_HEIGHT)
      expect(output.byteLength).toBeLessThan(300_000)
    }
  })

  test("serveBadgeMedia sets immutable CDN cache headers and Content-Length for faces and og", async () => {
    const front = await sampleFace({ r: 243, g: 238, b: 226 })
    const back = await sampleFace({ r: 28, g: 27, b: 23 })
    const fetchFace = async (face: "front" | "back") => {
      const bytes = face === "front" ? front : back
      return new Response(new Uint8Array(bytes), {
        headers: { "content-length": String(bytes.byteLength), etag: `"${face}-v1"` },
      })
    }

    const frontRes = await serveBadgeMedia("front", fetchFace)
    expect(frontRes.status).toBe(200)
    expect(frontRes.headers.get("content-type")).toBe("image/jpeg")
    expect(frontRes.headers.get("content-length")).toBe(String(front.byteLength))
    expect(frontRes.headers.get("etag")).toBe(`"front-v1"`)
    expect(frontRes.headers.get("cache-control")).toBe(
      "public, max-age=31536000, s-maxage=31536000, immutable",
    )

    const ogRes = await serveBadgeMedia("og", fetchFace)
    expect(ogRes.status).toBe(200)
    expect(ogRes.headers.get("content-type")).toBe("image/jpeg")
    expect(Number(ogRes.headers.get("content-length"))).toBeGreaterThan(1000)
    expect(ogRes.headers.get("cache-control")).toBe(
      "public, max-age=31536000, s-maxage=31536000, immutable",
    )
    const ogMeta = await sharp(Buffer.from(await ogRes.arrayBuffer())).metadata()
    expect([ogMeta.width, ogMeta.height]).toEqual([1200, 630])

    expect((await serveBadgeMedia("other", fetchFace)).status).toBe(404)
    expect((await serveBadgeMedia("og", async () => null)).status).toBe(404)
  })
})
