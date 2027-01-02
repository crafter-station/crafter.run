"use client"

import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { dropConfirmEvents } from "@/lib/launches-mail-client"

export function SiteAnalytics() {
  return (
    <>
      <Analytics beforeSend={dropConfirmEvents} />
      <SpeedInsights sampleRate={0.1} softNavs={false} beforeSend={dropConfirmEvents} />
    </>
  )
}
