"use client"

import type { SignalMember } from "@crafter/contracts"
import {
  CircleCheck,
  HandHelping,
  Hourglass,
  Inbox,
  type LucideIcon,
  Moon,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sun,
} from "lucide-react"
import Link from "next/link"
import { useTheme } from "next-themes"

import { SignalsMark } from "@/components/signals/signals-screen"
import type { Locale } from "@/lib/i18n"
import { type SignalTab, type SignalsCopy, signalTabs } from "@/lib/signals-copy"
import { isNight, zoneName, zoneTime } from "@/lib/signals-time"

const tabIcons: Record<SignalTab, LucideIcon> = {
  teToca: Inbox,
  abiertos: HandHelping,
  esperando: Hourglass,
  cerradas: CircleCheck,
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
  locale,
  zones,
  now,
  unread,
  alertsOn,
  alertsLabel,
  refreshing,
  onRefresh,
  onSettings,
  onCompose,
}: {
  copy: SignalsCopy
  locale: Locale
  zones: readonly string[]
  now: Date
  unread: number
  alertsOn: boolean
  alertsLabel: string
  refreshing: boolean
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
            href={`/${locale}`}
            title={copy.account.home}
            aria-label={copy.account.home}
          >
            <SignalsMark size={22} />
          </Link>
          <h1 className="sig-brand">{copy.brand}</h1>
          {unread > 0 ? (
            <span className="sig-unread sig-num" aria-label={`${copy.tabLabels.teToca}: ${unread}`}>
              {unread}
            </span>
          ) : null}
          <nav className="sig-nav" aria-label={copy.core}>
            <Link href={`/${locale}/core/meetings`}>{copy.nav.meetings}</Link>
            <Link href={`/${locale}/core/inventory`}>{copy.nav.inventory}</Link>
          </nav>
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
          <ThemeToggle copy={copy} />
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

/** Queue health and the people you can ask, on one line that scrolls instead of wrapping. */
export function SignalsRail({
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
    <section className="sig-rail" aria-label={copy.pulse.label}>
      <div className="sig-rail-in">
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
      </div>
    </section>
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

/** Phone only: the four lists and compose, under the thumb. */
export function SignalsTabBar({
  copy,
  tab,
  counts,
  onTab,
  onCompose,
}: {
  copy: SignalsCopy
  tab: SignalTab
  counts: Record<SignalTab, number>
  onTab: (tab: SignalTab) => void
  onCompose: () => void
}) {
  const item = (key: SignalTab) => {
    const Icon = tabIcons[key]
    const count = key === "cerradas" ? 0 : counts[key]
    return (
      <button
        key={key}
        type="button"
        className="sig-tabbar-item"
        aria-current={tab === key ? "page" : undefined}
        aria-label={`${copy.tabLabels[key]}, ${copy.count(counts[key])}`}
        onClick={() => onTab(key)}
      >
        <span className="sig-tabbar-icon">
          <Icon size={23} strokeWidth={tab === key ? 2.1 : 1.7} aria-hidden="true" />
          {count > 0 ? (
            <span className="sig-tabbar-count sig-num" data-hot={key === "teToca" || undefined}>
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </span>
        <span className="sig-tabbar-label">{copy.tabLabels[key]}</span>
      </button>
    )
  }
  return (
    <nav className="sig-tabbar" aria-label={copy.common.tabsLabel}>
      <div className="sig-tabbar-in">
        {signalTabs.slice(0, 2).map(item)}
        <button
          type="button"
          className="sig-tabbar-compose"
          onClick={onCompose}
          aria-label={copy.newSignal}
        >
          <Plus size={24} strokeWidth={2.2} aria-hidden="true" />
        </button>
        {signalTabs.slice(2).map(item)}
      </div>
    </nav>
  )
}
