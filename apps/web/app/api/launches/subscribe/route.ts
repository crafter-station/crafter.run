import { env } from "@/env"
import {
  clientIpFrom,
  launchesApiUrl,
  subscribeStatusCode,
  subscribeToLaunches,
} from "@/lib/launches-mail"

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const result = await subscribeToLaunches(
    body,
    {
      apiUrl: launchesApiUrl(env.API_URL),
      secret: env.CRON_SECRET,
      suppress: env.MAIL_SUPPRESS,
    },
    clientIpFrom(req.headers),
  )
  return Response.json(result, {
    status: subscribeStatusCode(result),
    headers: { "Cache-Control": "no-store" },
  })
}
