import { env } from "@/env"
import { confirmLaunchesSubscription, confirmStatusCode, launchesApiUrl } from "@/lib/launches-mail"

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const result = await confirmLaunchesSubscription(body, {
    apiUrl: launchesApiUrl(env.API_URL),
    secret: env.CRON_SECRET,
  })
  return Response.json(result, {
    status: confirmStatusCode(result),
    headers: { "Cache-Control": "no-store" },
  })
}
