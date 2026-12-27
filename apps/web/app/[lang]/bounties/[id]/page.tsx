import { auth } from "@clerk/nextjs/server"
import { bountySubmissions } from "@crafter/db/schema"
import { and, eq } from "drizzle-orm"
import { ArrowLeft, ArrowUpRight, CalendarDays, MapPin, Ticket } from "lucide-react"
import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { LinkedInShare } from "@/components/linkedin-share"

import { BountySubmissionForm } from "@/components/bounty-submission-form"
import { BountyPoster } from "@/components/bounty-artwork"
import { HomeHead } from "@/components/home-head"
import { JsonLd } from "@/components/json-ld"
import { bountyContent, bountyCopy, bountyDate } from "@/lib/bounty-copy"
import { breadcrumbList } from "@/lib/structured-data"
import { bountyQuestionsForumUrl, getBounty, isBountyOpen } from "@/lib/bounties"
import { getDb } from "@/lib/db"
import { isLocale, type Locale, withLocale } from "@/lib/i18n"
import { buildMetadata } from "@/lib/seo"
import { socials } from "@/lib/site"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>
}): Promise<Metadata> {
  const { lang, id } = await params
  if (!isLocale(lang)) return {}
  const bounty = getBounty(id)
  if (!bounty) return {}

  const content = bountyContent(bounty, lang)
  const title = `Bounty #${bounty.slug}: ${content.title}`
  return buildMetadata({
    locale: lang,
    path: `/bounties/${bounty.slug}`,
    title,
    description: content.summary,
  })
}

export default async function BountyPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>
}) {
  const { lang, id } = await params
  if (!isLocale(lang)) redirect("/en")
  const bounty = getBounty(id)
  if (!bounty) notFound()

  const t = bountyCopy[lang]
  const content = bountyContent(bounty, lang)
  const path = `/${lang}/bounties/${bounty.slug}`
  const { userId } = await auth()
  const db = userId ? getDb() : null
  const [existing] = db
    ? await db
        .select({
          postUrl: bountySubmissions.postUrl,
          whatsappContact: bountySubmissions.whatsappContact,
          contactConsent: bountySubmissions.contactConsent,
        })
        .from(bountySubmissions)
        .where(
          and(
            eq(bountySubmissions.bountySlug, bounty.slug),
            eq(bountySubmissions.clerkUserId, userId!),
          ),
        )
        .limit(1)
    : []
  const open = isBountyOpen(bounty)
  const discordInviteUrl = socials.find((social) => social.label === "Discord")!.href

  return (
    <>
      <JsonLd
        data={breadcrumbList(lang, [
          { name: "Crafter Station", path: "/" },
          { name: "Bounties", path: "/bounties" },
          { name: content.title, path: `/bounties/${bounty.slug}` },
        ])}
      />
      <main className="bounties-page bounty-detail">
        <Link className="bounty-back home-secondary-link" href={withLocale("/bounties", lang)}>
          <ArrowLeft size={17} aria-hidden="true" />
          {t.all}
        </Link>
        <header className="bounty-detail-hero">
          <div className="bounty-meta">
            <p className="home-label">Bounty #{bounty.slug.padStart(2, "0")}</p>
            <span className="bounty-status" data-open={open}>
              {open ? t.open : t.closed}
            </span>
          </div>
          <h1>{content.title}</h1>
          <p className="bounties-lead">{content.summary}</p>
        </header>
        <div className="bounty-event-overview">
          {bounty.image && <BountyPoster src={bounty.image} priority />}
          <aside aria-label={t.reward}>
            <div className="bounty-reward-ticket">
              <p className="home-label">{t.reward}</p>
              <div className="bounty-ticket-prize">
                <strong>{bounty.rewardCount}</strong>
                <p>{t.tickets}</p>
              </div>
              <div className="bounty-ticket-event">
                <CalendarDays size={19} aria-hidden="true" />
                <time dateTime={bounty.eventStartsAt}>
                  {bountyDate(bounty.eventStartsAt, lang)} · Lima
                </time>
              </div>
              <div className="bounty-ticket-event">
                <MapPin size={19} aria-hidden="true" />
                <span>{t.location}</span>
              </div>
              <a href={bounty.eventUrl} target="_blank" rel="noopener noreferrer">
                {t.eventLink}
              </a>
              <div className="bounty-ticket-deadline">
                <span className="home-label-sm">{t.deadline}</span>
                <time dateTime={bounty.closesAt}>{bountyDate(bounty.closesAt, lang)} · Lima</time>
              </div>
            </div>
          </aside>
        </div>
        {!open && (
          <section className="bounty-closed">
            <h2>{t.closedTitle}</h2>
            <p>{t.closedBody}</p>
          </section>
        )}

        {bounty.winners?.length ? (
          <section
            className="bounty-winners bounty-editorial-section"
            aria-labelledby="bounty-winners-title"
          >
            <HomeHead
              id="bounty-winners-title"
              index={1}
              label={`Bounty #${bounty.slug.padStart(2, "0")}`}
              title={t.winnersTitle}
              lede={t.winnersIntro}
            />
            <ol className="bounty-winner-list">
              {bounty.winners.map((winner, index) => (
                <li key={winner.name}>
                  <span className="bounty-winner-place home-label" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3>
                      {winner.project}
                      <span> · {winner.name}</span>
                    </h3>
                    {content.winnerDetails?.[index] ? <p>{content.winnerDetails[index]}</p> : null}
                    <div className="bounty-winner-links">
                      {winner.links.map((link) => (
                        <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                          {link.label}
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <LinkedInShare
              id={`bounty-${bounty.slug}-winners`}
              locale={lang}
              text={`${winnersShare[lang].replace("{n}", bounty.slug.padStart(2, "0")).replace("{list}", bounty.winners.map((winner) => `${winner.project} (${winner.name})`).join(", "))}\n\nhttps://crafter.run/${lang}/bounties/${bounty.slug}`}
              article={{
                url: `https://crafter.run/${lang}/bounties/${bounty.slug}`,
                title: content.title,
                description: content.summary,
              }}
              className="home-secondary-link bounty-winners-share"
            />
            {bounty.invited?.length ? (
              <div className="bounty-invited">
                <h3>{t.invitedTitle}</h3>
                <p>{t.invitedBody}</p>
                <ul>
                  {bounty.invited.map((person) => (
                    <li key={person.url}>
                      <a href={person.url} target="_blank" rel="noopener noreferrer">
                        {person.name}
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}

        <section
          className="bounty-brief bounty-editorial-section"
          aria-labelledby="bounty-challenge"
        >
          <HomeHead id="bounty-challenge" index={2} label={t.challenge} title={t.challengeIntro} />
          <ol>
            {content.steps.map((step, index) => (
              <li key={step}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="bounty-rewards bounty-editorial-section"
          aria-labelledby="bounty-rewards-title"
        >
          <HomeHead id="bounty-rewards-title" index={3} label={t.reward} title={t.rewards} />
          <div>
            <ul>
              {content.rewards.map((reward) => (
                <li key={reward}>
                  <Ticket size={22} strokeWidth={1.5} aria-hidden="true" />
                  <span>{reward}</span>
                </li>
              ))}
            </ul>
            <p>{t.attendance}</p>
          </div>
        </section>

        <section className="bounty-speakers" aria-labelledby="bounty-speakers-title">
          <HomeHead
            id="bounty-speakers-title"
            index={4}
            label={t.event}
            title={t.speakers}
            lede={t.speakersIntro}
          />
          <ul>
            {bounty.speakers.map((speaker) => (
              <li key={speaker.name}>
                <a href={speaker.url} target="_blank" rel="noopener noreferrer">
                  <div className="bounty-speaker-photo">
                    <Image
                      src={speaker.image}
                      alt=""
                      width={400}
                      height={400}
                      sizes="(max-width: 600px) 50vw, 320px"
                    />
                  </div>
                  <div className="bounty-speaker-caption">
                    <strong>{speaker.name}</strong>
                    <span aria-hidden="true">↗</span>
                  </div>
                  <p>{speaker.detail}</p>
                </a>
              </li>
            ))}
          </ul>
          <p className="bounty-speakers-note">{content.speakersNote}</p>
        </section>
        {open && (
          <section className="bounty-entry" aria-labelledby="bounty-entry-title">
            <div>
              <p className="home-label">{t.entry}</p>
              <h2 id="bounty-entry-title">{content.title}</h2>
              <p>{t.closingNote}</p>
            </div>
            <div>
              {userId ? (
                <BountySubmissionForm slug={bounty.slug} existing={existing ?? null} />
              ) : (
                <>
                  <p>{t.signInBody}</p>
                  <Link
                    className="hero-cta"
                    href={`/${lang}/sign-in?redirect_url=${encodeURIComponent(path)}`}
                  >
                    {t.signIn}
                  </Link>
                </>
              )}
            </div>
          </section>
        )}
        <section className="bounty-community bounty-help">
          <div>
            <h2>{t.questions}</h2>
            <p>{t.questionsBody}</p>
          </div>
          <div className="bounty-actions">
            <a
              className="home-action-link"
              href={bountyQuestionsForumUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.forum}
            </a>
            <a
              className="home-action-link"
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.join}
            </a>
          </div>
        </section>
      </main>
    </>
  )
}

const winnersShare: Record<Locale, string> = {
  en: "Congrats to the winners of Crafter Station Bounty #{n}: {list}.",
  es: "Felicitaciones a los ganadores del Bounty #{n} de Crafter Station: {list}.",
  pt: "Parabéns aos vencedores do Bounty #{n} da Crafter Station: {list}.",
  zh: "恭喜 Crafter Station Bounty #{n} 的获胜者：{list}。",
  ja: "Crafter Station Bounty #{n}の受賞者の皆さん、おめでとうございます：{list}。",
}
