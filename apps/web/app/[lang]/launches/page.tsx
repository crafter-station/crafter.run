import Link from "next/link"
import { notFound } from "next/navigation"
import { Container, SectionGap } from "@/components/grid-container"
import { LaunchesForm } from "@/components/launches-form"
import { StationPageHero } from "@/components/station-page-hero"
import { env } from "@/env"
import { isLocale, locales, withLocale } from "@/lib/i18n"
import { formatVisibleLaunchDate, getVisibleLaunches, launchesApiUrl } from "@/lib/launches-mail"
import { launchesMailCopy } from "@/lib/launches-mail-copy"
import { buildMetadata } from "@/lib/seo"

export const dynamicParams = false
export const revalidate = 300

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }))
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) return {}
  const t = launchesMailCopy[lang]
  return buildMetadata({
    locale: lang,
    path: "/launches",
    title: t.title,
    description: t.description,
  })
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const t = launchesMailCopy[lang]
  const launches = await getVisibleLaunches(launchesApiUrl(env.API_URL), lang)

  return (
    <main className="flex-1 launches-page">
      <StationPageHero
        eyebrow={t.eyebrow}
        title={t.title}
        description={t.description}
        art="ships"
      />
      <SectionGap />
      <Container>
        <div className="newsletter-layout">
          <div className="launches-column">
            {launches.length > 0 ? (
              <section aria-labelledby="launches-upcoming">
                <h2 id="launches-upcoming" className="newsletter-heading">
                  {t.upcomingTitle}
                </h2>
                <ul className="newsletter-gets home-frame">
                  {launches.map((launch) => (
                    <li key={launch.slug}>
                      <p className="launches-when">
                        {launch.live ? <strong>{t.live}</strong> : null}
                        <time dateTime={launch.at}>{formatVisibleLaunchDate(launch, lang)}</time>
                      </p>
                      <h3>{launch.name}</h3>
                      <p>{launch.tagline}</p>
                      {launch.eventUrl || launch.productUrl ? (
                        <p className="launches-links">
                          {launch.eventUrl ? (
                            <a href={launch.eventUrl} target="_blank" rel="noopener noreferrer">
                              {t.event}
                            </a>
                          ) : null}
                          {launch.productUrl ? (
                            <a href={launch.productUrl} target="_blank" rel="noopener noreferrer">
                              {launch.onProductHunt ? "Product Hunt" : t.website}
                            </a>
                          ) : null}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section aria-labelledby="launches-how">
              <h2 id="launches-how" className="newsletter-heading">
                {t.howTitle}
              </h2>
              <ol className="newsletter-gets home-frame">
                {t.how.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
          <section className="newsletter-card home-frame" aria-labelledby="launches-join">
            <h2 id="launches-join" className="newsletter-heading">
              {t.formTitle}
            </h2>
            <LaunchesForm locale={lang} copy={t.form} />
            <p className="newsletter-status launches-links">
              <Link href={withLocale("/privacy", lang)}>{t.privacy}</Link>
            </p>
          </section>
        </div>
      </Container>
      <SectionGap />
    </main>
  )
}
