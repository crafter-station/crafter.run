export const bountyQuestionsForumUrl =
  "https://discord.com/channels/1205672636642758687/1555765348291186790"

export type Bounty = {
  slug: string
  title: string
  prize: string
  rewardCount: number
  eventStartsAt: string
  image?: string
  speakers: Array<{ name: string; detail: string; image: string; url: string }>
  speakersNote: string
  steps: string[]
  rewards: string[]
  eventUrl: string
  closesAt: string
  /** Ordered by place. Project descriptions are localized in bounty-copy. */
  winners?: Array<{ name: string; project: string; links: Array<{ label: string; url: string }> }>
  /** Leftover tickets given outside the challenge. */
  invited?: Array<{ name: string; url: string }>
}

export const bounties: Bounty[] = [
  {
    slug: "1",
    title: "5 entradas gratis para AI Frontier Conf '26",
    prize: "Sábado 17 de octubre, 9am, UTEC Barranco",
    rewardCount: 5,
    eventStartsAt: "2026-10-17T14:00:00Z",
    image: "/bounties/bounty-1-frontier-og-v1.jpg",
    speakers: [
      {
        name: "Jorge Escobedo",
        image: "/bounties/speakers/jorge-escobedo.webp",
        detail: "Head of AI, Yape",
        url: "https://www.linkedin.com/in/jescob/",
      },
      {
        name: "Luis Huayaney",
        image: "/bounties/speakers/luis-huayaney.webp",
        detail: "Head of AI, Mibanco",
        url: "https://www.linkedin.com/in/luishuayaney/",
      },
      {
        name: "Adolfo Valdivieso",
        image: "/bounties/speakers/adolfo-valdivieso.webp",
        detail: "Turbo AI, Stanford",
        url: "https://www.linkedin.com/in/adolfovaldivieso/",
      },
      {
        name: "Arturo Deza",
        image: "/bounties/speakers/arturo-deza.webp",
        detail: "Artificio, MIT & Harvard",
        url: "https://x.com/ArtDeza",
      },
      {
        name: "Ignacio Velásquez",
        image: "/bounties/speakers/ignacio-velasquez.webp",
        detail: "Crafter Station",
        url: "https://www.linkedin.com/in/ignacio-vel%C3%A1squez-franco-3a5765204/",
      },
    ],
    speakersNote: "Ignacio monta agentes autónomos en vivo en el Builder Track.",
    steps: [
      "Este finde construye algo con IA.",
      "Hazle un video con Opus 5.5.",
      "Postéalo en X, LinkedIn o IG etiquetando a @RaillyHugo y @crafterstation, con el link del evento.",
      "Manda el link de tu post aquí antes del lunes 5 a las 4pm (hora Perú).",
    ],
    rewards: [
      "3 entradas para los mejores posts.",
      "2 entradas sorteadas entre todos los que participen.",
      "Ganadores el lunes 5, solo si puedes ir presencial.",
    ],
    eventUrl: "https://eventos.utec.edu.pe/ai-frontier-conf-26",
    closesAt: "2026-10-05T21:00:00Z",
    winners: [
      {
        name: "Jorge Nureña",
        project: "PixelForge",
        links: [
          {
            label: "Post",
            url: "https://www.linkedin.com/feed/update/urn:li:activity:7512522927188254720/",
          },
          { label: "GitHub", url: "https://github.com/GeorgeTech20/pixelforge" },
        ],
      },
      {
        name: "Joseph Chuquipiondo",
        project: "Luca",
        links: [
          {
            label: "Post",
            url: "https://www.linkedin.com/feed/update/urn:li:activity:7512962092753383425/",
          },
          { label: "lucaa.lat", url: "https://lucaa.lat" },
          { label: "GitHub", url: "https://github.com/JosephRobles23/luca" },
        ],
      },
      {
        name: "Ronal Arela",
        project: "Fact-checker",
        links: [
          {
            label: "Post",
            url: "https://www.linkedin.com/feed/update/urn:li:activity:7512719697662943232/",
          },
        ],
      },
    ],
    invited: [
      { name: "Fernando Juárez", url: "https://www.linkedin.com/in/fernandevjuarez/" },
      { name: "Cristian Olivera", url: "https://www.linkedin.com/in/cristian-olivera-chavez/" },
    ],
  },
]

export function getBounty(slug: string) {
  return bounties.find((bounty) => bounty.slug === slug) ?? null
}

export function isBountyOpen(bounty: Bounty, now = new Date()) {
  return now < new Date(bounty.closesAt)
}

/**
 * Normalizes a WhatsApp phone number to E.164 or a WhatsApp username to `@name`.
 * Bare 9-digit numbers starting with 9 are Peruvian mobiles.
 */
export function normalizeWhatsappContact(input: string) {
  const value = input.trim()
  const digits = value.replace(/[\s().-]/g, "")
  if (/^9\d{8}$/.test(digits)) return `+51${digits}`
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return digits
  const username = value.replace(/^@/, "")
  if (/^[a-zA-Z0-9._]{3,35}$/.test(username) && /[a-zA-Z]/.test(username)) return `@${username}`
  return null
}
