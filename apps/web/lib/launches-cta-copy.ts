import type { Locale } from "@/lib/i18n"

export type LaunchesCtaCopy = {
  footerLink: string
  settings: {
    title: string
    body: string
    note: string
    subscribeAs: string
    submitting: string
    openPage: string
  }
}

/** Entry points to the weekly launches email. The form itself keeps its copy in `launches-mail-copy.ts`. */
export const launchesCtaCopy: Record<Locale, LaunchesCtaCopy> = {
  en: {
    footerLink: "Launches",
    settings: {
      title: "Launch emails",
      body: "One email a week about the Crafter launches coming up.",
      note: "If you're already subscribed, nothing changes. Unsubscribe from any email.",
      subscribeAs: "Subscribing as",
      submitting: "Subscribing...",
      openPage: "Open the launches page",
    },
  },
  es: {
    footerLink: "Lanzamientos",
    settings: {
      title: "Correos de lanzamientos",
      body: "Un correo a la semana con los próximos lanzamientos de Crafter.",
      note: "Si ya estás suscrito, nada cambia. Puedes darte de baja desde cualquier correo.",
      subscribeAs: "Te suscribes con",
      submitting: "Suscribiendo...",
      openPage: "Abrir la página de lanzamientos",
    },
  },
  pt: {
    footerLink: "Lançamentos",
    settings: {
      title: "E-mails de lançamentos",
      body: "Um e-mail por semana com os próximos lançamentos da Crafter.",
      note: "Se você já está inscrito, nada muda. Cancele a inscrição em qualquer e-mail.",
      subscribeAs: "Inscrição com",
      submitting: "Inscrevendo...",
      openPage: "Abrir a página de lançamentos",
    },
  },
  zh: {
    footerLink: "产品发布",
    settings: {
      title: "发布邮件",
      body: "每周一封邮件，介绍 Crafter 即将发布的内容。",
      note: "如果你已经订阅，什么都不会改变。可以在任何邮件中退订。",
      subscribeAs: "订阅邮箱",
      submitting: "订阅中...",
      openPage: "打开发布页面",
    },
  },
  ja: {
    footerLink: "リリース情報",
    settings: {
      title: "リリースメール",
      body: "Crafter の今後のローンチを週1通でお知らせします。",
      note: "すでに登録済みの場合、変更はありません。どのメールからでも配信停止できます。",
      subscribeAs: "登録するメールアドレス",
      submitting: "登録中...",
      openPage: "リリースページを開く",
    },
  },
}
