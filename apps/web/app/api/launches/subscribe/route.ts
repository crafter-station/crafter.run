import { env } from "@/env"
import { launchesCorsHeaders, launchesOriginDecision } from "@/lib/launches-cors"
import {
  clientIpFrom,
  launchesApiUrl,
  subscribeStatusCode,
  subscribeToLaunches,
} from "@/lib/launches-mail"

function decide(req: Request) {
  return launchesOriginDecision(
    req.headers.get("origin"),
    new URL(req.url).origin,
    env.LAUNCHES_CORS_ORIGINS,
  )
}

export function OPTIONS(req: Request) {
  const decision = decide(req)
  if (!decision.allowed)
    return new Response(null, { status: 403, headers: launchesCorsHeaders(null) })
  return new Response(null, {
    status: 204,
    headers: launchesCorsHeaders(decision.cors, { preflight: true }),
  })
}

export async function POST(req: Request) {
  const decision = decide(req)
  if (!decision.allowed)
    return Response.json(
      { status: "forbidden" },
      { status: 403, headers: launchesCorsHeaders(null) },
    )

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
    headers: launchesCorsHeaders(decision.cors),
  })
}
