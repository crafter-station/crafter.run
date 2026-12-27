import { notFound } from "next/navigation"
import { AccessEventHeader } from "@/components/access-event-header"
import { getAdmin } from "@/lib/admin"
import { findAccessEvent } from "@/lib/access-events"
import { eventAccessCopy } from "@/lib/event-access-copy"
import { isLocale } from "@/lib/i18n"
import { JsonLd } from "@/components/json-ld"
import { absoluteUrl, buildMetadata, localizedUrl } from "@/lib/seo"
import { eventSchema } from "@/lib/structured-data"
import { DevdayEventBody, DevdayHero } from "@/components/devday-event"
import { EventBadgeTheme } from "@/components/event-badge-theme"
import { findEventBadge } from "@/lib/event-badge"
import "@/app/station-event-access.css"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; event: string }>
}) {
  const { lang, event: slug } = await params
  const event = findAccessEvent(slug)
  if (!isLocale(lang) || !event) return { robots: { index: false } }
  return buildMetadata({
    locale: lang,
    path: `/events/${event.slug}`,
    title: event.title,
    description: eventAccessCopy[lang].intro,
  })
}

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string; event: string }>
}) {
  const { lang, event: slug } = await params
  const event = findAccessEvent(slug)
  if (!isLocale(lang) || !event) notFound()
  const t = eventAccessCopy[lang]
  const schema = eventSchema({
    name: event.title,
    url: localizedUrl(`/events/${event.slug}`, lang),
    description: t.intro,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    image: absoluteUrl(event.cover),
    venue: event.venue,
    streetAddress: event.address,
    registerUrl: event.lumaUrl,
  })
  // Events with their own identity skip the station shell (site-shell.tsx) and bring their frame.
  if (findEventBadge(event.slug))
    return (
      <EventBadgeTheme locale={lang} event={event}>
        <JsonLd data={schema} />
        <DevdayHero event={event} locale={lang} admin={Boolean(await getAdmin())} />
        <DevdayEventBody event={event} locale={lang} />
      </EventBadgeTheme>
    )
  return (
    <main className="event-entry-page">
      <JsonLd data={schema} />
      <AccessEventHeader event={event} locale={lang} />
      <section className="entry-steps">
        <h2>{t.flowTitle}</h2>
        <ol>
          {t.steps.map((step, i) => (
            <li key={step}>
              <span className="entry-step-number">0{i + 1}</span>
              <div>
                <h3>{step}</h3>
                <p>{t.stepBodies[i]}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="entry-bring">
        <div>
          <p className="station-label">18:00–21:00 · Lima</p>
          <h2>{t.bring}</h2>
          <p>{t.bringBody}</p>
        </div>
        <div className="entry-location">
          <h3>{event.venue}</h3>
          <p>{event.address}</p>
          <p>{t.disclaimer}</p>
        </div>
      </section>
    </main>
  )
}
