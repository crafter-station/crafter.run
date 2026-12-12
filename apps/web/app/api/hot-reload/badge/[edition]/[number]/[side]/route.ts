import { serveBadgeMedia } from "@/lib/badge-og"
import { badgeImageKey } from "@/lib/hot-reload-badge-store"
import { r2Get } from "@/lib/r2"

export async function GET(_request: Request, { params }: { params: Promise<{ edition: string; number: string; side: string }> }) {
  const { edition, number, side } = await params
  if (!/^\d+$/.test(edition) || !/^\d+$/.test(number)) return new Response(null, { status: 404 })
  return serveBadgeMedia(side, (face) => r2Get(badgeImageKey(Number(edition), Number(number), face)))
}
