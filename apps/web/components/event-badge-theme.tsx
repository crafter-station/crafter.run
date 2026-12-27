import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"

import { HotReloadThemeToggle } from "@/components/hot-reload-theme-toggle"
import { DevdayWordmark } from "@/components/devday-wordmark"
import { SiteWordmark } from "@/components/site-wordmark"
import type { AccessEvent } from "@/lib/access-events"
import { hotReloadIdentity } from "@/lib/hot-reload-copy"
import { type Locale, withLocale } from "@/lib/i18n"

/** OpenAI blossom, from public/collaborations/openai.svg. */
const openaiMark =
  "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"

const support: Record<Locale, string> = {
  en: "Organized by",
  es: "Organizado por",
  pt: "Organizado por",
  zh: "主办方",
  ja: "主催",
}

/** Emoticon circles from the Exchange poster, outlined behind the badge pages and kept away from the stamp button. */
const faces: { c: string; face: string; size: string; style: CSSProperties }[] = [
  { c: "blue", face: "> <", size: "clamp(96px,12vw,190px)", style: { left: "3%", top: "16%" } },
  { c: "grey", face: "* *", size: "clamp(56px,6vw,96px)", style: { right: "4%", top: "13%" } },
  { c: "black", face: "^ ^", size: "clamp(54px,6vw,90px)", style: { left: "7%", top: "62%" } },
  {
    c: "purple",
    face: "o o",
    size: "clamp(90px,11vw,170px)",
    style: { right: "16%", bottom: "9%" },
  },
  { c: "green", face: "‾ +", size: "clamp(40px,4vw,60px)", style: { left: "15%", top: "50%" } },
  { c: "orange", face: "¬ ¬", size: "clamp(70px,8vw,130px)", style: { left: "3%", bottom: "9%" } },
]

/* DevDay Exchange identity for its event, access and badge pages, after devday.openai.com. */
export function EventBadgeTheme({
  locale,
  event,
  fit,
  children,
}: {
  locale: Locale
  event: AccessEvent
  fit?: boolean
  children: ReactNode
}) {
  const t = hotReloadIdentity[locale]
  return (
    <main
      data-fit={fit ? "" : undefined}
      className="hot-reload-theme event-badge-theme theme-scope"
    >
      {fit ? (
        <div className="dd-faces" aria-hidden="true">
          {faces.map(({ c, face, size, style }) => (
            <span
              key={`${c}${face}`}
              className="dd-face"
              data-c={c}
              style={{ ...style, width: size, height: size, fontSize: `calc(${size} * 0.26)` }}
            >
              {face}
            </span>
          ))}
        </div>
      ) : null}
      <div className="hot-reload-column">
        <header className="dd-top">
          {/* Community event: Crafter Station leads, OpenAI and the venue follow. */}
          <div className="dd-lockup">
            <Link
              href={withLocale("/", locale)}
              className="dd-crafter"
              aria-label="Crafter Station"
            >
              <SiteWordmark />
            </Link>
            <span className="dd-x" aria-hidden="true">
              ×
            </span>
            <Link className="dd-brand" href={withLocale(`/events/${event.slug}`, locale)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d={openaiMark} />
              </svg>
              OpenAI
            </Link>
            <span className="dd-x" aria-hidden="true">
              ×
            </span>
            <img
              className="dd-unmsm dd-logo-light"
              src="/events/devday-lima/logos/unmsm-logo-black.svg"
              alt="UNMSM"
            />
            <img
              className="dd-unmsm dd-logo-dark"
              src="/events/devday-lima/logos/unmsm-logo-white.svg"
              alt=""
            />
          </div>
          <a
            className="dd-pill dd-pill-ghost"
            href={event.lumaUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Luma ↗
          </a>
        </header>
        {children}
        <footer className="dd-foot">
          <span className="dd-support">{support[locale]} Crafter Station · crafter.run</span>
          <HotReloadThemeToggle
            label={t.theme}
            names={{ system: t.system, light: t.light, dark: t.dark }}
          />
        </footer>
        {fit ? null : <DevdayWordmark className="dd-wordmark" />}
      </div>
    </main>
  )
}
