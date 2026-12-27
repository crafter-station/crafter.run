import { serveBadgeMedia } from "@/lib/badge-og"
import { findEventBadge } from "@/lib/event-badge"
import { eventBadgeImageKey } from "@/lib/event-badge-store"
import { r2Get } from "@/lib/r2"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ event: string; number: string; side: string }> },
) {
  const { event, number, side } = await params
  if (!findEventBadge(event) || !/^\d+$/.test(number)) return new Response(null, { status: 404 })
  return serveBadgeMedia(side, (face) => r2Get(eventBadgeImageKey(event, Number(number), face)))
}
