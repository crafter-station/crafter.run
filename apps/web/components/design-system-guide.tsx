import { ArrowUpRight } from "lucide-react"
import { HomeHead } from "@/components/home-head"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ThemeSwitcher } from "@/components/theme-switcher"
import type { Locale } from "@/lib/i18n"
import { stationCopy } from "@/lib/station-copy"
import fontVersions from "@/lib/font-versions.json"
import { brandPalette } from "@/lib/brand"

export function DesignSystemGuide({ locale }: { locale: Locale }) {
  const t = stationCopy[locale]
  const palettes = [
    { id: "light", name: t.light, colors: brandPalette.light },
    { id: "dark", name: t.dark, colors: brandPalette.dark },
  ]
  return (
    <section
      className="station-section station-brand-guide"
      id="system"
      aria-labelledby="system-title"
    >
      <HomeHead
        id="system-title"
        index={2}
        label="Crafter / Design system"
        title={t.guide}
        lede={t.guideIntro}
      >
        <ThemeSwitcher
          locale={locale}
          label={`${t.light} / ${t.dark} / ${t.system}`}
          className="min-h-11 border border-line px-4"
        />
      </HomeHead>
      <h3 className="home-label brand-step">01 / {t.palette}</h3>
      <div className="brand-palettes">
        {palettes.map((palette) => (
          <div
            key={palette.name}
            className="brand-palette"
            data-theme-preview={palette.id}
            style={{ background: palette.colors.paper, color: palette.colors.ink }}
          >
            <p>{palette.name}</p>
            <ul>
              {Object.entries(palette.colors).map(([token, value]) => (
                <li key={token}>
                  <span style={{ background: value }} />
                  <span>{token}</span>
                  <span>{value}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="brand-signal">
        <span />
        Signal {brandPalette.signal}
      </p>
      <h3 id="typography" className="home-label brand-step">
        02 / {t.typography}
      </h3>
      <div className="station-guide-specimen">
        <p className="font-display text-4xl tracking-tight md:text-6xl">Craft. Ship. Repeat.</p>
        <p className="home-label-sm">
          Crafter Sans / Bucle Medium 500 / Preview {fontVersions.display}
        </p>
        <p className="font-heading text-3xl">{t.note}</p>
        <p className="text-lg">Crafter Sans Text / Aa Bb Cc — 0123456789</p>
        <p className="home-label-sm">
          Regular 400 · Medium 500 · Semibold 600 · Bold 700 / Preview {fontVersions.text}
        </p>
        <div className="mt-5 grid gap-3 text-lg">
          <p className="font-normal">400 / Café, código y comunidad.</p>
          <p className="font-medium">500 / Café, código y comunidad.</p>
          <p className="font-semibold">600 / Café, código y comunidad.</p>
          <p className="font-bold">700 / Café, código y comunidad.</p>
        </div>
      </div>
      <h3 className="home-label brand-step">03 / {t.components}</h3>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button render={<a href="#assets" />}>
          {t.primary}
          <ArrowUpRight aria-hidden="true" />
        </Button>
        <Button variant="outline" render={<a href="#typography" />}>
          {t.secondary}
        </Button>
        <Button disabled>{t.disabled}</Button>
        <Badge variant="secondary">Open source</Badge>
        <Badge variant="outline">Station</Badge>
      </div>
      <div className="mt-8 max-w-md">
        <label htmlFor="system-example" className="mb-2 block text-sm">
          {t.field}
        </label>
        <Input id="system-example" placeholder="craft → ship → repeat" />
      </div>
    </section>
  )
}
