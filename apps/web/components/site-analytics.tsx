"use client"

import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { dropConfirmEvents } from "@/lib/launches-mail-client"
import { bareSignalsEvent } from "@/lib/signals-route"

function cleanEvent<T extends { url: string }>(event: T) {
  return dropConfirmEvents(bareSignalsEvent(event))
}

export function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={cleanEvent} />
      <SpeedInsights sampleRate={0.1} softNavs={false} beforeSend={cleanEvent} />
    </>
  )
}
