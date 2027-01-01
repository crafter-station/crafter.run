import { Rss } from "lucide-react"
import Link from "next/link"
import type { BlogCopy } from "@/components/blog/copy"
import { blogFeedPath } from "@/lib/blog-paths"
import { COMMUNITY_CHAT_URL } from "@/lib/community"
import { type Locale, withLocale } from "@/lib/i18n"

export function BlogCta({
  locale,
  t,
  markdownHref,
}: {
  locale: Locale
  t: BlogCopy
  markdownHref?: string
}) {
  return (
    <aside className="journal-invitation home-frame">
      <p className="home-label">{t.cta.eyebrow}</p>
      <h2>{t.cta.title}</h2>
      <p>{t.cta.body}</p>
      <div className="journal-invitation-links">
        <a
          className="home-action-link"
          href={COMMUNITY_CHAT_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.cta.primary}
        </a>
        <Link className="home-secondary-link" href={withLocale("/universe", locale)}>
          {t.cta.secondary}
        </Link>
      </div>
      <div className="journal-invitation-feeds">
        <a className="home-secondary-link" href={blogFeedPath(locale)}>
          <Rss size={14} aria-hidden="true" />
          {t.subscribe}
        </a>
        {markdownHref && (
          <a className="home-secondary-link" href={markdownHref}>
            {t.readAsMarkdown}
          </a>
        )}
      </div>
    </aside>
  )
}
