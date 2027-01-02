"use client"

import type { MouseEvent, ReactNode } from "react"
import type { SignalMember } from "@crafter/contracts"
import {
  Boxes,
  CalendarDays,
  CircleCheck,
  HandHelping,
  Hourglass,
  Inbox,
  Landmark,
  type LucideIcon,
  Megaphone,
  Moon,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  SlidersHorizontal,
  Sun,
  Terminal,
} from "lucide-react"
import Link from "next/link"
import { useTheme } from "next-themes"

import { SignalsMark } from "@/components/signals/signals-screen"
import type { Locale } from "@/lib/i18n"
import { type SignalTab, type SignalsCopy, signalTabs } from "@/lib/signals-copy"
import { type HubSection, signalsHref } from "@/lib/signals-route"
import { isNight, zoneName, zoneTime } from "@/lib/signals-time"

const tabIcons: Record<SignalTab, LucideIcon> = {
  teToca: Inbox,
  updates: Megaphone,
  abiertos: HandHelping,
  esperando: Hourglass,
  cerradas: CircleCheck,
}

const sectionIcons: Record<HubSection, LucideIcon> = {
  signals: Inbox,
  launches: Rocket,
  meetings: CalendarDays,
  inventory: Boxes,
  treasury: Landmark,
}

/** Everything a section switch needs, wherever it is drawn. */
export type SectionNav = {
  section: HubSection
  /** Meetings only exist for the Core, so the list depends on who is looking. */
  sections: readonly HubSection[]
  locale: Locale
  /** What waits for an answer. It follows people into the other sections. */
  unread: number
  onSection: (section: HubSection) => void
}

const sectionLabel = (section: HubSection, copy: SignalsCopy) =>
  section === "signals" ? copy.brand : copy.nav[section]

/** A real link, so it opens in a new tab like one; a plain click only changes the section. */
function SectionLink({
  to,
  nav,
  className,
  children,
}: {
  to: HubSection
  nav: SectionNav
  className?: string
  children: ReactNode
}) {
  return (
    <a
      className={className}
      href={signalsHref(nav.locale, { section: to })}
      aria-current={nav.section === to ? "page" : undefined}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        nav.onSection(to)
      }}
    >
      {children}
    </a>
  )
}

function SectionLinks({
  nav,
  copy,
  className,
}: {
  nav: SectionNav
  copy: SignalsCopy
  className: string
}) {
  return (
    <nav className={className} aria-label={copy.hub.sections}>
      {nav.sections.map((key) => (
        <SectionLink key={key} to={key} nav={nav}>
          {sectionLabel(key, copy)}
          {key === "signals" && nav.section !== "signals" && nav.unread > 0 ? (
            <span className="sig-unread sig-num">
              {nav.unread}
              <span className="sr-only"> {copy.tabLabels.teToca}</span>
            </span>
          ) : null}
        </SectionLink>
      ))}
    </nav>
  )
}

function TeamClocks({
  zones,
  now,
  copy,
  className,
}: {
  zones: readonly string[]
  now: Date
  copy: SignalsCopy
  className: string
}) {
  if (!zones.length) return null
  return (
    <ul className={`sig-clocks ${className}`} aria-label={copy.team.clocks}>
      {zones.map((zone) => {
        const night = isNight(now, zone)
        return (
          <li key={zone} data-night={night || undefined}>
            <span>{zoneName(zone, copy.cities)}</span>
            <time className="sig-num">{zoneTime(now, zone)}</time>
            {night ? <Moon size={13} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
            <span className="sr-only">{night ? copy.team.night : copy.team.day}</span>
          </li>
        )
      })}
    </ul>
  )
}

function ThemeToggle({ copy }: { copy: SignalsCopy }) {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme !== "light"
  const label = dark ? copy.theme.toLight : copy.theme.toDark
  return (
    <button
      type="button"
      className="sig-icon-button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  )
}

export function SignalsTopbar({
  copy,
  nav,
  zones,
  now,
  alertsOn,
  alertsLabel,
  refreshing,
  onConnect,
  onRefresh,
  onSettings,
  onCompose,
}: {
  copy: SignalsCopy
  nav: SectionNav
  zones: readonly string[]
  now: Date
  alertsOn: boolean
  alertsLabel: string
  refreshing: boolean
  onConnect: () => void
  onRefresh: () => void
  onSettings: () => void
  onCompose: () => void
}) {
  return (
    <header className="sig-topbar">
      <div className="sig-topbar-in">
        <div className="sig-topbar-left">
          <Link
            className="sig-mark"
            href={`/${nav.locale}`}
            title={copy.account.home}
            aria-label={copy.account.home}
          >
            <SignalsMark size={22} />
          </Link>
          <h1 className="sig-brand">
            Crafter<span> Signals</span>
          </h1>
          <SectionLinks nav={nav} copy={copy} className="sig-nav" />
        </div>
        <div className="sig-topbar-right">
          <TeamClocks zones={zones} now={now} copy={copy} className="sig-clocks-bar" />
          <button
            type="button"
            className="sig-alerts"
            data-on={alertsOn || undefined}
            onClick={onSettings}
            aria-label={`${copy.notifications.label}: ${alertsLabel}`}
            title={copy.settings}
          >
            <span className="sig-dot" aria-hidden="true" />
            <span className="sig-num">{alertsLabel}</span>
          </button>
          <span className="sig-theme-bar">
            <ThemeToggle copy={copy} />
          </span>
          <button
            type="button"
            className="sig-icon-button"
            onClick={onRefresh}
            aria-label={copy.refresh}
            aria-busy={refreshing || undefined}
            title={`${copy.refresh} (R)`}
          >
            <RefreshCw size={17} aria-hidden="true" className="sig-spin" />
          </button>
          <button
            type="button"
            className="sig-icon-button"
            onClick={onSettings}
            aria-label={copy.settings}
            title={`${copy.settings} (S)`}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            <span
              className="sig-dot sig-settings-dot"
              data-on={alertsOn || undefined}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            className="sig-connect"
            onClick={onConnect}
            aria-label={copy.hub.agent.connect}
            aria-haspopup="dialog"
          >
            <Terminal size={16} strokeWidth={2.1} aria-hidden="true" />
            <span className="sig-wide">{copy.hub.agent.connect}</span>
            <span className="sig-narrow">{copy.hub.agent.short}</span>
          </button>
          <button
            type="button"
            className="sig-cta sig-compose-top"
            onClick={onCompose}
            aria-label={copy.newSignal}
            aria-keyshortcuts="n"
          >
            <Plus size={17} aria-hidden="true" />
            {copy.newShort}
            <kbd aria-hidden="true">N</kbd>
          </button>
        </div>
      </div>
    </header>
  )
}

/** The line under the header. On a phone it starts with the sections; the rest scrolls after. */
export function SectionRail({
  copy,
  nav,
  label,
  children,
}: {
  copy: SignalsCopy
  nav: SectionNav
  label: string
  children: ReactNode
}) {
  return (
    <section className="sig-rail" aria-label={label}>
      <div className="sig-rail-in">
        <SectionLinks nav={nav} copy={copy} className="sig-switcher" />
        {children}
      </div>
    </section>
  )
}

/** Queue health and the people you can ask. */
export function QueueFacts({
  copy,
  zones,
  now,
  overdue,
  dueToday,
  peers,
  onJump,
  onAsk,
}: {
  copy: SignalsCopy
  zones: readonly string[]
  now: Date
  overdue: number
  dueToday: number
  peers: readonly SignalMember[]
  onJump: () => void
  onAsk: (handle: string) => void
}) {
  const urgent = overdue > 0 || dueToday > 0
  return (
    <>
      {urgent ? (
        <button type="button" className="sig-pulse" onClick={onJump} title={copy.pulse.jump}>
          {overdue > 0 ? (
            <span className="sig-num" data-tone="late">
              <span className="sig-dot" aria-hidden="true" />
              {copy.pulse.overdue(overdue)}
            </span>
          ) : null}
          {dueToday > 0 ? (
            <span className="sig-num" data-tone="soon">
              <span className="sig-dot" aria-hidden="true" />
              {copy.pulse.dueToday(dueToday)}
            </span>
          ) : null}
        </button>
      ) : (
        <span className="sig-pulse">
          <span>
            <CircleCheck size={16} aria-hidden="true" />
            {copy.pulse.clear}
          </span>
        </span>
      )}
      <TeamClocks zones={zones} now={now} copy={copy} className="sig-clocks-rail" />
      {peers.length ? (
        <div className="sig-ask-row">
          <span className="sig-ask-label" aria-hidden="true">
            {copy.team.quickAsk}
          </span>
          <PeerChips peers={peers} now={now} copy={copy} onAsk={onAsk} />
        </div>
      ) : null}
    </>
  )
}

/** One tap opens a prefilled ask. The dot says whether it is day or night where they are. */
export function PeerChips({
  peers,
  now,
  copy,
  onAsk,
}: {
  peers: readonly SignalMember[]
  now: Date
  copy: SignalsCopy
  onAsk: (handle: string) => void
}) {
  return (
    <>
      {peers.map((member) => {
        const night = isNight(now, member.timezone)
        const clock = copy.team.localTime(
          zoneTime(now, member.timezone),
          zoneName(member.timezone, copy.cities),
        )
        const label = `${copy.team.ask(member.displayName)}. ${clock}, ${night ? copy.team.night : copy.team.day}`
        return (
          <button
            key={member.handle}
            type="button"
            className="sig-chip"
            aria-label={label}
            title={label}
            onClick={() => onAsk(member.handle)}
          >
            <span className="sig-daylight" data-night={night || undefined} aria-hidden="true" />@
            {member.handle}
          </button>
        )
      })}
    </>
  )
}

/** Phone only: the five lists in the bottom bar and a floating compose action under the thumb. */
export function SignalsTabBar({
  copy,
  tab,
  counts,
  badgeCounts,
  hideFab = false,
  onTab,
  onCompose,
}: {
  copy: SignalsCopy
  tab: SignalTab
  counts: Record<SignalTab, number>
  badgeCounts: Record<SignalTab, number>
  hideFab?: boolean
  onTab: (tab: SignalTab) => void
  onCompose: () => void
}) {
  const item = (key: SignalTab) => {
    const Icon = tabIcons[key]
    const count = key === "cerradas" ? 0 : badgeCounts[key]
    const ariaLabel =
      key === "updates" && badgeCounts.updates > 0
        ? `${copy.tabLabels[key]}, ${copy.updatesStrip.heading(badgeCounts.updates)}`
        : `${copy.tabLabels[key]}, ${copy.count(counts[key])}`
    return (
      <button
        key={key}
        type="button"
        className="sig-tabbar-item"
        aria-current={tab === key ? "page" : undefined}
        aria-label={ariaLabel}
        onClick={() => onTab(key)}
      >
        <span className="sig-tabbar-icon">
          <Icon size={22} strokeWidth={tab === key ? 2.1 : 1.7} aria-hidden="true" />
          {count > 0 ? (
            <span
              className="sig-tabbar-count sig-num"
              data-hot={key === "teToca" || undefined}
              data-update={key === "updates" || undefined}
            >
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </span>
        <span className="sig-tabbar-label">{copy.tabLabels[key]}</span>
      </button>
    )
  }
  return (
    <>
      <button
        type="button"
        className="sig-fab"
        data-hidden={hideFab || undefined}
        aria-hidden={hideFab || undefined}
        tabIndex={hideFab ? -1 : 0}
        onClick={onCompose}
        aria-label={copy.newSignal}
      >
        <Plus size={24} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <nav className="sig-tabbar" aria-label={copy.common.tabsLabel}>
        <div className="sig-tabbar-in" data-tabs={signalTabs.length}>
          {signalTabs.map(item)}
        </div>
      </nav>
    </>
  )
}

/**
 * Phone only, away from the inbox: the same bar now moves between sections, with what waits
 * for an answer still counted on the way back.
 */
export function SectionTabBar({
  copy,
  nav,
  onSearch,
  onCompose,
}: {
  copy: SignalsCopy
  nav: SectionNav
  onSearch: () => void
  onCompose: () => void
}) {
  const item = (key: HubSection) => {
    const Icon = sectionIcons[key]
    const current = nav.section === key
    return (
      <SectionLink key={key} to={key} nav={nav} className="sig-tabbar-item">
        <span className="sig-tabbar-icon">
          <Icon size={23} strokeWidth={current ? 2.1 : 1.7} aria-hidden="true" />
          {key === "signals" && nav.unread > 0 ? (
            <span className="sig-tabbar-count sig-num" data-hot="">
              {nav.unread > 99 ? "99+" : nav.unread}
            </span>
          ) : null}
        </span>
        <span className="sig-tabbar-label">{sectionLabel(key, copy)}</span>
      </SectionLink>
    )
  }
  const half = Math.floor((nav.sections.length + 1) / 2)
  return (
    <nav className="sig-tabbar" aria-label={copy.hub.sections}>
      <div className="sig-tabbar-in" data-sections={nav.sections.length}>
        {nav.sections.slice(0, half).map(item)}
        <button
          type="button"
          className="sig-tabbar-compose"
          onClick={onCompose}
          aria-label={copy.newSignal}
        >
          <Plus size={24} strokeWidth={2.2} aria-hidden="true" />
        </button>
        {nav.sections.slice(half).map(item)}
        {nav.sections.length > 2 ? (
          <button type="button" className="sig-tabbar-item" onClick={onSearch}>
            <span className="sig-tabbar-icon">
              <Search size={23} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <span className="sig-tabbar-label">{copy.hub.search}</span>
          </button>
        ) : null}
      </div>
    </nav>
  )
}
