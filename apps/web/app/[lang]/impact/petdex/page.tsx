import Link from "next/link"
import { notFound } from "next/navigation"
import { StatTiles } from "@/components/stat-tiles"
import { isLocale, withLocale } from "@/lib/i18n"
import { buildMetadata } from "@/lib/seo"

export const dynamicParams = false

const copy = {
  en: {
    eyebrow: "Impact · Petdex · Q2 2026",
    metaTitle: "Petdex Impact Report, Q2 2026",
    title: "The project behind 96.72% of Crafter Station's Q2 star growth.",
    description:
      "Petdex generated 28,875 npm downloads and 3,218 net new stars during OSSCAR's published Q2 measurement window.",
    githubEyebrow: "GitHub attribution",
    githubTitle: "Nearly all of the organization's star growth came from Petdex.",
    githubBody:
      "Petdex grew from 70 to 3,288 stars while Crafter Station grew from 870 to 4,197. The calculation is (3,288 - 70) / (4,197 - 870) = 96.72%.",
    packageEyebrow: "Package signal",
    packageTitle: "From 380 to 28,875 downloads in ten weekly buckets.",
    packageBody:
      "The public npm API matches OSSCAR's cumulative series. The actual ratio is 75.99x. OSSCAR displays 28.9x because its methodology pads a new project's baseline to 1,000 downloads.",
    sources: "Primary sources",
    profile: "Founder profile",
    sourceLabels: [
      "OSSCAR organization profile",
      "OSSCAR methodology",
      "Petdex npm range API",
      "Petdex contributors API",
      "Hermes Petdex integration",
      "Decrypt coverage",
    ],
    metrics: [
      ["28,875", "npm downloads"],
      ["3,218", "net new stars"],
      ["612", "founder contributions"],
      ["#86", "OSSCAR Emerging"],
    ],
  },
  es: {
    eyebrow: "Impacto · Petdex · Q2 2026",
    metaTitle: "Reporte de impacto de Petdex, Q2 2026",
    title: "El proyecto detrás del 96.72% del crecimiento de estrellas de Crafter Station en Q2.",
    description:
      "Petdex generó 28,875 descargas npm y 3,218 nuevas estrellas netas durante la ventana Q2 publicada por OSSCAR.",
    githubEyebrow: "Atribución en GitHub",
    githubTitle: "Casi todo el crecimiento de estrellas de la organización vino de Petdex.",
    githubBody:
      "Petdex creció de 70 a 3,288 estrellas mientras Crafter Station pasó de 870 a 4,197. El cálculo es (3,288 - 70) / (4,197 - 870) = 96.72%.",
    packageEyebrow: "Señal del paquete",
    packageTitle: "De 380 a 28,875 descargas en diez períodos semanales.",
    packageBody:
      "La API pública de npm coincide con la serie acumulada de OSSCAR. El crecimiento real es 75.99x. OSSCAR muestra 28.9x porque normaliza el baseline de proyectos nuevos a 1,000 descargas.",
    sources: "Fuentes primarias",
    profile: "Perfil del fundador",
    sourceLabels: [
      "Perfil de la organización en OSSCAR",
      "Metodología de OSSCAR",
      "API de rangos npm de Petdex",
      "API de contribuidores de Petdex",
      "Integración de Petdex en Hermes",
      "Cobertura de Decrypt",
    ],
    metrics: [
      ["28,875", "descargas npm"],
      ["3,218", "nuevas estrellas netas"],
      ["612", "contribuciones del fundador"],
      ["#86", "OSSCAR Emerging"],
    ],
  },
  pt: {
    eyebrow: "Impacto · Petdex · Q2 2026",
    metaTitle: "Relatório de impacto do Petdex, Q2 2026",
    title: "O projeto por trás de 96.72% do crescimento de estrelas da Crafter Station no Q2.",
    description:
      "O Petdex gerou 28,875 downloads npm e 3,218 novas estrelas líquidas durante a janela Q2 publicada pela OSSCAR.",
    githubEyebrow: "Atribuição no GitHub",
    githubTitle: "Quase todo o crescimento de estrelas da organização veio do Petdex.",
    githubBody:
      "O Petdex cresceu de 70 para 3,288 estrelas enquanto a Crafter Station passou de 870 para 4,197. O cálculo é (3,288 - 70) / (4,197 - 870) = 96.72%.",
    packageEyebrow: "Sinal do pacote",
    packageTitle: "De 380 para 28,875 downloads em dez períodos semanais.",
    packageBody:
      "A API pública do npm corresponde à série acumulada da OSSCAR. O crescimento real é 75.99x. A OSSCAR mostra 28.9x porque normaliza o baseline de novos projetos para 1,000 downloads.",
    sources: "Fontes primárias",
    profile: "Perfil do fundador",
    sourceLabels: [
      "Perfil da organização no OSSCAR",
      "Metodologia da OSSCAR",
      "API de intervalos npm do Petdex",
      "API de contribuidores do Petdex",
      "Integração do Petdex no Hermes",
      "Cobertura da Decrypt",
    ],
    metrics: [
      ["28,875", "downloads npm"],
      ["3,218", "novas estrelas líquidas"],
      ["612", "contribuições do fundador"],
      ["#86", "OSSCAR Emerging"],
    ],
  },
  zh: {
    eyebrow: "影响力 · Petdex · 2026 年 Q2",
    metaTitle: "Petdex 影响力报告，2026 年 Q2",
    title: "贡献了 Crafter Station Q2 star 增长 96.72% 的项目。",
    description:
      "在 OSSCAR 公布的 Q2 统计窗口内，Petdex 带来了 28,875 次 npm 下载和 3,218 颗净新增 star。",
    githubEyebrow: "GitHub 归因",
    githubTitle: "组织几乎所有的 star 增长都来自 Petdex。",
    githubBody:
      "Petdex 从 70 颗 star 增长到 3,288 颗，而 Crafter Station 从 870 颗增长到 4,197 颗。计算方式为 (3,288 - 70) / (4,197 - 870) = 96.72%。",
    packageEyebrow: "包信号",
    packageTitle: "十个每周区间内，从 380 次下载增长到 28,875 次。",
    packageBody:
      "npm 公开 API 与 OSSCAR 的累计序列一致。实际增长为 75.99 倍。OSSCAR 显示 28.9 倍，是因为其方法论会把新项目的基线填充到 1,000 次下载。",
    sources: "原始来源",
    profile: "创始人档案",
    sourceLabels: [
      "OSSCAR 组织档案",
      "OSSCAR 方法论",
      "Petdex npm 区间 API",
      "Petdex 贡献者 API",
      "Hermes 的 Petdex 集成",
      "Decrypt 报道",
    ],
    metrics: [
      ["28,875", "npm 下载量"],
      ["3,218", "净新增 star"],
      ["612", "创始人贡献"],
      ["#86", "OSSCAR Emerging"],
    ],
  },
  ja: {
    eyebrow: "インパクト · Petdex · 2026年Q2",
    metaTitle: "Petdex インパクトレポート、2026年Q2",
    title: "Crafter Station の Q2 スター成長の96.72%を生んだプロジェクト。",
    description:
      "OSSCAR が公表した Q2 の計測期間中、Petdex は28,875件の npm ダウンロードと3,218の純増スターを生み出しました。",
    githubEyebrow: "GitHub での寄与",
    githubTitle: "オーガニゼーションのスター成長のほぼすべては Petdex によるものでした。",
    githubBody:
      "Petdex は70から3,288スターに成長し、Crafter Station は870から4,197に成長しました。計算は (3,288 - 70) / (4,197 - 870) = 96.72% です。",
    packageEyebrow: "パッケージのシグナル",
    packageTitle: "週次の10バケットで、380から28,875ダウンロードへ。",
    packageBody:
      "npm の公開 API は OSSCAR の累積系列と一致しています。実際の倍率は75.99倍です。OSSCAR は、新しいプロジェクトのベースラインを1,000ダウンロードに補正する方法論のため、28.9倍と表示しています。",
    sources: "一次情報",
    profile: "ファウンダープロフィール",
    sourceLabels: [
      "OSSCAR のオーガニゼーションプロフィール",
      "OSSCAR の方法論",
      "Petdex の npm 範囲 API",
      "Petdex のコントリビューター API",
      "Hermes の Petdex 連携",
      "Decrypt の報道",
    ],
    metrics: [
      ["28,875", "npm ダウンロード"],
      ["3,218", "純増スター"],
      ["612", "ファウンダーのコントリビューション"],
      ["#86", "OSSCAR Emerging"],
    ],
  },
} as const

const sourceLinks = [
  "https://osscar.dev/org/crafter-station",
  "https://osscar.dev/methodology",
  "https://api.npmjs.org/downloads/range/2026-04-26:2026-07-04/petdex",
  "https://api.github.com/repos/crafter-station/petdex/contributors?per_page=100",
  "https://github.com/NousResearch/hermes-agent/blob/main/agent/pet/manifest.py",
  "https://decrypt.co/es/372082/tu-agente-hermes-ahora-tiene-una-mascota-que-no-hace-absolutamente-nada-y-ese-es-el-punto",
] as const

export function generateStaticParams() {
  return ["en", "es", "pt", "zh", "ja"].map((lang) => ({ lang }))
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) return {}
  const t = copy[lang]
  return buildMetadata({
    locale: lang,
    path: "/impact/petdex",
    title: t.metaTitle,
    description: t.description,
  })
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  const t = copy[lang]

  return (
    <main className="station-home petdex-impact flex-1">
      <section className="inner-hero" aria-labelledby="petdex-title">
        <p className="home-label">{t.eyebrow}</p>
        <div className="inner-hero-grid">
          <h1 id="petdex-title">{t.title}</h1>
          <div className="inner-hero-side">
            <p>{t.description}</p>
          </div>
        </div>
        <StatTiles items={t.metrics} />
      </section>
      <section aria-label={t.githubEyebrow}>
        <div className="petdex-pair tile-grid home-frame">
          <div>
            <p className="home-label">{t.githubEyebrow}</p>
            <h2 className="tile-title">{t.githubTitle}</h2>
            <p>{t.githubBody}</p>
          </div>
          <div>
            <p className="home-label">{t.packageEyebrow}</p>
            <h2 className="tile-title">{t.packageTitle}</h2>
            <p>{t.packageBody}</p>
          </div>
        </div>
      </section>
      <section aria-label={t.sources}>
        <div className="petdex-sources tile-grid home-frame">
          <div>
            <p className="home-label">{t.sources}</p>
            <Link
              href={withLocale("/team/railly", lang)}
              className="home-action-link tile-grid-link"
            >
              {t.profile}
            </Link>
          </div>
          <ul className="petdex-source-list">
            {sourceLinks.map((href, index) => (
              <li key={href}>
                <Link href={href} target="_blank" rel="noopener noreferrer">
                  <span>{t.sourceLabels[index]}</span>
                  <span aria-hidden>↗</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  )
}
