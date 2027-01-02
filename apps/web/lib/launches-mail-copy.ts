import type { Locale } from "@/lib/i18n"

type Item = { title: string; body: string }

export type LaunchesFormCopy = {
  emailLabel: string
  emailPlaceholder: string
  submit: string
  submitting: string
  consent: string
  queued: string
  deferred: string
  invalid: string
  rateLimited: string
  unavailable: string
}

export type LaunchesConfirmCopy = {
  eyebrow: string
  ready: Item
  submit: string
  submitting: string
  retry: string
  confirmed: Item
  expired: Item
  invalid: Item
  unavailable: Item
  again: string
  home: string
}

export type LaunchesMailCopy = {
  eyebrow: string
  title: string
  description: string
  howTitle: string
  how: Item[]
  formTitle: string
  privacy: string
  form: LaunchesFormCopy
  upcomingTitle: string
  live: string
  limaTime: string
  event: string
  website: string
  confirm: LaunchesConfirmCopy
}

export const launchesMailCopy: Record<Locale, LaunchesMailCopy> = {
  en: {
    eyebrow: "Crafter Launches",
    title: "Launches, once a week.",
    description:
      "One email a week about upcoming Crafter launches. Confirm by email and unsubscribe anytime.",
    howTitle: "How it works",
    how: [
      {
        title: "One email a week",
        body: "The Crafter launches coming up, with dates and links.",
      },
      {
        title: "Confirm by email",
        body: "We send you a link. You only join the list after you confirm.",
      },
      { title: "Leave anytime", body: "Every email has a link to unsubscribe." },
    ],
    formTitle: "Get the weekly email",
    privacy: "Privacy policy",
    form: {
      emailLabel: "Email",
      emailPlaceholder: "you@example.com",
      submit: "Subscribe",
      submitting: "Subscribing...",
      consent:
        "By subscribing, you agree to receive one email a week from Crafter Station about upcoming launches. You can unsubscribe anytime.",
      queued: "Check your inbox and confirm your subscription.",
      deferred: "We saved your email. The confirmation email arrives in the next few days.",
      invalid: "Enter a valid email address.",
      rateLimited: "Too many attempts. Try again later.",
      unavailable: "Signup is unavailable right now. Try again later.",
    },
    upcomingTitle: "Coming up",
    live: "Live now",
    limaTime: "Lima time",
    event: "Join on Luma",
    website: "Website",
    confirm: {
      eyebrow: "Crafter Launches",
      ready: {
        title: "Confirm your subscription.",
        body: "One more step to get one email a week about upcoming Crafter launches.",
      },
      submit: "Confirm subscription",
      submitting: "Confirming...",
      retry: "Try again",
      confirmed: {
        title: "You are on the list.",
        body: "You will get one email a week about upcoming Crafter launches. Unsubscribe anytime from any email.",
      },
      expired: {
        title: "This link expired.",
        body: "Sign up again and we will send you a new one.",
      },
      invalid: {
        title: "This link is not valid.",
        body: "Check that you opened the full link, or sign up again.",
      },
      unavailable: {
        title: "We could not confirm it.",
        body: "Something went wrong on our side. Try again in a moment.",
      },
      again: "Sign up again",
      home: "Back to Crafter Station",
    },
  },
  es: {
    eyebrow: "Lanzamientos Crafter",
    title: "Lanzamientos, una vez por semana.",
    description:
      "Un correo por semana sobre los próximos lanzamientos de Crafter. Confirma por correo y date de baja cuando quieras.",
    howTitle: "Cómo funciona",
    how: [
      {
        title: "Un correo por semana",
        body: "Los próximos lanzamientos de Crafter, con fechas y enlaces.",
      },
      {
        title: "Confirma por correo",
        body: "Te enviamos un enlace. Solo entras a la lista después de confirmar.",
      },
      { title: "Sal cuando quieras", body: "Cada correo trae un enlace para darte de baja." },
    ],
    formTitle: "Recibe el correo semanal",
    privacy: "Política de privacidad",
    form: {
      emailLabel: "Correo",
      emailPlaceholder: "tu@ejemplo.com",
      submit: "Suscribirme",
      submitting: "Suscribiendo...",
      consent:
        "Al suscribirte, aceptas recibir un correo por semana de Crafter Station sobre próximos lanzamientos. Puedes darte de baja cuando quieras.",
      queued: "Revisa tu bandeja de entrada y confirma tu suscripción.",
      deferred: "Guardamos tu correo. El correo de confirmación llega en los próximos días.",
      invalid: "Ingresa un correo válido.",
      rateLimited: "Demasiados intentos. Intenta de nuevo más tarde.",
      unavailable: "La suscripción no está disponible ahora. Intenta de nuevo más tarde.",
    },
    upcomingTitle: "Lo que viene",
    live: "En vivo",
    limaTime: "hora de Lima",
    event: "Inscríbete en Luma",
    website: "Sitio web",
    confirm: {
      eyebrow: "Lanzamientos Crafter",
      ready: {
        title: "Confirma tu suscripción.",
        body: "Un paso más para recibir un correo por semana sobre los próximos lanzamientos de Crafter.",
      },
      submit: "Confirmar suscripción",
      submitting: "Confirmando...",
      retry: "Intentar de nuevo",
      confirmed: {
        title: "Ya estás en la lista.",
        body: "Recibirás un correo por semana sobre los próximos lanzamientos de Crafter. Puedes darte de baja cuando quieras desde cualquier correo.",
      },
      expired: {
        title: "Este enlace venció.",
        body: "Suscríbete otra vez y te enviamos uno nuevo.",
      },
      invalid: {
        title: "Este enlace no es válido.",
        body: "Revisa que abriste el enlace completo o suscríbete otra vez.",
      },
      unavailable: {
        title: "No pudimos confirmarla.",
        body: "Algo falló de nuestro lado. Intenta de nuevo en un momento.",
      },
      again: "Suscribirme otra vez",
      home: "Volver a Crafter Station",
    },
  },
  pt: {
    eyebrow: "Lançamentos Crafter",
    title: "Lançamentos, uma vez por semana.",
    description:
      "Um e-mail por semana sobre os próximos lançamentos da Crafter. Confirme por e-mail e cancele quando quiser.",
    howTitle: "Como funciona",
    how: [
      {
        title: "Um e-mail por semana",
        body: "Os próximos lançamentos da Crafter, com datas e links.",
      },
      {
        title: "Confirme por e-mail",
        body: "Enviamos um link. Você só entra na lista depois de confirmar.",
      },
      { title: "Saia quando quiser", body: "Todo e-mail traz um link para cancelar a inscrição." },
    ],
    formTitle: "Receba o e-mail semanal",
    privacy: "Política de privacidade",
    form: {
      emailLabel: "E-mail",
      emailPlaceholder: "voce@exemplo.com",
      submit: "Inscrever-me",
      submitting: "Inscrevendo...",
      consent:
        "Ao se inscrever, você aceita receber um e-mail por semana, em espanhol, da Crafter Station sobre os próximos lançamentos. Você pode cancelar quando quiser.",
      queued: "Confira sua caixa de entrada e confirme sua inscrição.",
      deferred: "Salvamos seu e-mail. O e-mail de confirmação chega nos próximos dias.",
      invalid: "Informe um e-mail válido.",
      rateLimited: "Muitas tentativas. Tente novamente mais tarde.",
      unavailable: "A inscrição está indisponível agora. Tente novamente mais tarde.",
    },
    upcomingTitle: "Em breve",
    live: "Ao vivo",
    limaTime: "horário de Lima",
    event: "Inscreva-se no Luma",
    website: "Site",
    confirm: {
      eyebrow: "Lançamentos Crafter",
      ready: {
        title: "Confirme sua inscrição.",
        body: "Falta um passo para receber um e-mail por semana sobre os próximos lançamentos da Crafter.",
      },
      submit: "Confirmar inscrição",
      submitting: "Confirmando...",
      retry: "Tentar novamente",
      confirmed: {
        title: "Você está na lista.",
        body: "Você vai receber um e-mail por semana sobre os próximos lançamentos da Crafter. Cancele quando quiser em qualquer e-mail.",
      },
      expired: {
        title: "Este link expirou.",
        body: "Inscreva-se de novo e enviaremos um novo link.",
      },
      invalid: {
        title: "Este link não é válido.",
        body: "Confira se você abriu o link completo ou inscreva-se de novo.",
      },
      unavailable: {
        title: "Não conseguimos confirmar.",
        body: "Algo deu errado do nosso lado. Tente novamente em instantes.",
      },
      again: "Inscrever-me de novo",
      home: "Voltar para a Crafter Station",
    },
  },
  zh: {
    eyebrow: "Crafter 发布",
    title: "每周一次，了解新发布。",
    description: "每周一封邮件，介绍 Crafter 即将推出的发布。通过邮件确认，随时可以退订。",
    howTitle: "如何运作",
    how: [
      { title: "每周一封邮件", body: "Crafter 即将推出的发布，附带日期和链接。" },
      { title: "通过邮件确认", body: "我们会发送一个链接。确认之后你才会加入名单。" },
      { title: "随时退出", body: "每封邮件都附有退订链接。" },
    ],
    formTitle: "订阅每周邮件",
    privacy: "隐私政策",
    form: {
      emailLabel: "邮箱",
      emailPlaceholder: "you@example.com",
      submit: "订阅",
      submitting: "订阅中...",
      consent:
        "订阅即表示你同意每周接收一封来自 Crafter Station 的英文邮件，内容为即将推出的发布。你可以随时退订。",
      queued: "请查看收件箱并确认订阅。",
      deferred: "我们已保存你的邮箱。确认邮件将在未来几天内送达。",
      invalid: "请输入有效的邮箱地址。",
      rateLimited: "尝试次数过多，请稍后再试。",
      unavailable: "订阅暂时不可用，请稍后再试。",
    },
    upcomingTitle: "即将发布",
    live: "正在发布",
    limaTime: "利马时间",
    event: "在 Luma 报名",
    website: "网站",
    confirm: {
      eyebrow: "Crafter 发布",
      ready: {
        title: "确认你的订阅。",
        body: "还差一步，即可每周收到一封介绍 Crafter 新发布的邮件。",
      },
      submit: "确认订阅",
      submitting: "确认中...",
      retry: "重试",
      confirmed: {
        title: "你已加入名单。",
        body: "你将每周收到一封介绍 Crafter 新发布的邮件。可在任意一封邮件中随时退订。",
      },
      expired: { title: "此链接已过期。", body: "重新订阅，我们会发送新的链接。" },
      invalid: { title: "此链接无效。", body: "请检查是否打开了完整链接，或重新订阅。" },
      unavailable: { title: "暂时无法确认。", body: "我们这边出了点问题，请稍后再试。" },
      again: "重新订阅",
      home: "返回 Crafter Station",
    },
  },
  ja: {
    eyebrow: "Crafter ローンチ",
    title: "ローンチ情報を週に一度。",
    description:
      "Crafter の今後のローンチを週1通のメールでお届けします。メールで登録を確認し、いつでも配信停止できます。",
    howTitle: "しくみ",
    how: [
      {
        title: "週に1通",
        body: "Crafter の今後のローンチを、日付とリンク付きでお知らせします。",
      },
      {
        title: "メールで確認",
        body: "確認リンクをお送りします。確認が済むまでリストには登録されません。",
      },
      { title: "いつでも停止", body: "すべてのメールに配信停止リンクがあります。" },
    ],
    formTitle: "週刊メールを受け取る",
    privacy: "プライバシーポリシー",
    form: {
      emailLabel: "メールアドレス",
      emailPlaceholder: "you@example.com",
      submit: "登録する",
      submitting: "登録中...",
      consent:
        "登録すると、今後のローンチに関する Crafter Station からの英語のメールを週1通受け取ることに同意したことになります。配信はいつでも停止できます。",
      queued: "受信トレイを確認して、登録を完了してください。",
      deferred: "メールアドレスを保存しました。確認メールは数日以内に届きます。",
      invalid: "有効なメールアドレスを入力してください。",
      rateLimited: "試行回数が多すぎます。しばらくしてからもう一度お試しください。",
      unavailable: "現在、登録を受け付けていません。しばらくしてからもう一度お試しください。",
    },
    upcomingTitle: "近日公開",
    live: "公開中",
    limaTime: "リマ時間",
    event: "Luma で申し込む",
    website: "ウェブサイト",
    confirm: {
      eyebrow: "Crafter ローンチ",
      ready: {
        title: "登録を確認してください。",
        body: "あと一歩で、Crafter の今後のローンチを週1通のメールで受け取れます。",
      },
      submit: "登録を確認する",
      submitting: "確認中...",
      retry: "もう一度試す",
      confirmed: {
        title: "登録が完了しました。",
        body: "Crafter の今後のローンチを週1通お届けします。どのメールからでもいつでも配信停止できます。",
      },
      expired: {
        title: "このリンクは期限切れです。",
        body: "もう一度登録すると、新しいリンクをお送りします。",
      },
      invalid: {
        title: "このリンクは無効です。",
        body: "リンク全体を開いたか確認するか、もう一度登録してください。",
      },
      unavailable: {
        title: "確認できませんでした。",
        body: "こちら側で問題が発生しました。少し待ってからもう一度お試しください。",
      },
      again: "もう一度登録する",
      home: "Crafter Station に戻る",
    },
  },
}
