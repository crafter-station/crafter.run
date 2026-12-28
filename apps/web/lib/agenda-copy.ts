import type { Locale } from "@/lib/i18n"

export type AgendaCopy = {
  title: [string, string]
  description: string
  name: string
  eyebrow: string
  explore: string
  follow: string
  next: string
  happening: string
  details: string
  upcoming: string
  past: string
  all: string
  source: string
  search: string
  searchLabel: string
  timezone: string
  localTime: string
  allDay: string
  locationPending: string
  by: string
  results: string
  result: string
  empty: string
  noUpcoming: string
  unavailable: string
  reset: string
  more: string
  subscribe: string
  subscribeBody: string
  ical: string
  archive: string
  invite: string
  inviteBody: string
  propose: string
  collaborate: string
  ecosystem: string
  ecosystemLabel: string
  passport: string
  passportTitle: string
  passportBody: string
  stamps: string
  subscribeLabel: string
  crafterLabel: string
  submitLabel: string
  citiesLabel: string
  calendarLabel: string
  dateLabel: string
  timeLabel: string
  cityLabel: string
  organizerLabel: string
}

export const agendaCopy: Record<Locale, AgendaCopy> = {
  es: {
    name: "Eventos hack0",
    eyebrow: "HACK0 / BY CRAFTER STATION",
    title: ["Nos vemos", "en hack0."],
    description:
      "Meetups, hackathons y buenas conversaciones. La agenda que compartimos para que el próximo encuentro esté un poco más cerca.",
    explore: "Explorar la agenda",
    follow: "Ver todo en hack0.dev",
    next: "Próximo en la agenda",
    happening: "Está pasando",
    details: "Ver evento",
    upcoming: "Próximos",
    past: "Archivo",
    all: "Todos",
    source: "Del calendario público de hack0",
    search: "Evento, lugar u organizador…",
    searchLabel: "Buscar eventos",
    timezone: "Zona horaria",
    localTime: "Mi zona",
    allDay: "Todo el día",
    locationPending: "Ubicación por confirmar",
    by: "Por",
    results: "{count} eventos",
    result: "{count} evento",
    empty: "No encontramos eventos con esa búsqueda.",
    noUpcoming: "Por ahora no hay nuevos encuentros. El archivo sigue abierto.",
    unavailable:
      "No pudimos cargar la agenda. Puedes consultar todos los eventos directamente en hack0.dev.",
    reset: "Limpiar búsqueda",
    more: "Mostrar más eventos",
    archive: "Explorar el archivo",
    subscribe: "Que el próximo encuentro llegue a tu calendario.",
    subscribeBody:
      "Suscríbete al calendario de hack0 para recibir las nuevas fechas y sus cambios.",
    ical: "Feed iCal",
    invite: "¿Tienes algo en mente?",
    inviteBody: "El calendario también reúne eventos de la comunidad. Propón el tuyo desde hack0.",
    ecosystemLabel: "Ecosistema",
    ecosystem: "Startups, fondos y coworkings de Perú",
    propose: "Proponer un evento en Luma",
    collaborate: "Colabora con Crafter",
    passport: "PASAPORTE HACK0",
    passportTitle: "Ciudades donde ya nos vimos.",
    passportBody:
      "Cada sello es una ciudad del calendario, contada desde hack0. La próxima puede ser la tuya.",
    stamps: "{count} ciudades",
    subscribeLabel: "Suscribirse",
    crafterLabel: "Encuentros de Crafter",
    submitLabel: "¿Organizas algo?",
    citiesLabel: "Ciudades",
    calendarLabel: "Calendario",
    dateLabel: "Fecha",
    timeLabel: "Hora",
    cityLabel: "Ciudad",
    organizerLabel: "Organiza",
  },
  en: {
    name: "hack0 Events",
    eyebrow: "HACK0 / BY CRAFTER STATION",
    title: ["See you", "at hack0."],
    description:
      "Meetups, hackathons, and good conversations. Our shared calendar brings the next gathering a little closer.",
    explore: "Explore the calendar",
    follow: "See everything on hack0.dev",
    next: "Next on the calendar",
    happening: "Happening now",
    details: "View event",
    upcoming: "Upcoming",
    past: "Archive",
    all: "All",
    source: "From the public hack0 calendar",
    search: "Event, place, or organizer…",
    searchLabel: "Search events",
    timezone: "Time zone",
    localTime: "My time zone",
    allDay: "All day",
    locationPending: "Location to be announced",
    by: "By",
    results: "{count} events",
    result: "{count} event",
    empty: "No events match your search.",
    noUpcoming: "No new gatherings for now. The archive is still open.",
    unavailable: "We couldn't load the calendar. You can find all events directly on hack0.dev.",
    reset: "Clear search",
    more: "Show more events",
    archive: "Explore the archive",
    subscribe: "Let the next gathering find your calendar.",
    subscribeBody: "Subscribe to the hack0 calendar for new dates and updates.",
    ical: "iCal feed",
    invite: "Have something in mind?",
    inviteBody: "The calendar also brings together community events. Submit yours through hack0.",
    ecosystemLabel: "Ecosystem",
    ecosystem: "Startups, funds and coworkings in Peru",
    propose: "Submit an event on Luma",
    collaborate: "Collaborate with Crafter",
    passport: "HACK0 PASSPORT",
    passportTitle: "Cities where we have already met.",
    passportBody:
      "Each stamp is a city on the calendar, counted from hack0. The next one could be yours.",
    stamps: "{count} cities",
    subscribeLabel: "Subscribe",
    crafterLabel: "Crafter gatherings",
    submitLabel: "Hosting something?",
    citiesLabel: "Cities",
    calendarLabel: "Calendar",
    dateLabel: "Date",
    timeLabel: "Time",
    cityLabel: "City",
    organizerLabel: "Organizers",
  },
  pt: {
    name: "Eventos hack0",
    eyebrow: "HACK0 / BY CRAFTER STATION",
    title: ["Nos vemos", "no hack0."],
    description:
      "Meetups, hackathons e boas conversas. Uma agenda compartilhada para deixar o próximo encontro um pouco mais perto.",
    explore: "Explorar a agenda",
    follow: "Ver tudo no hack0.dev",
    next: "Próximo na agenda",
    happening: "Acontecendo agora",
    details: "Ver evento",
    upcoming: "Próximos",
    past: "Arquivo",
    all: "Todos",
    source: "Do calendário público do hack0",
    search: "Evento, local ou organizador…",
    searchLabel: "Buscar eventos",
    timezone: "Fuso horário",
    localTime: "Meu fuso",
    allDay: "Dia inteiro",
    locationPending: "Local a confirmar",
    by: "Por",
    results: "{count} eventos",
    result: "{count} evento",
    empty: "Nenhum evento corresponde à busca.",
    noUpcoming: "Sem novos encontros por enquanto. O arquivo continua aberto.",
    unavailable:
      "Não foi possível carregar a agenda. Consulte todos os eventos diretamente no hack0.dev.",
    reset: "Limpar busca",
    more: "Mostrar mais eventos",
    archive: "Explorar o arquivo",
    subscribe: "Que o próximo encontro chegue ao seu calendário.",
    subscribeBody: "Assine o calendário do hack0 para receber novas datas e atualizações.",
    ical: "Feed iCal",
    invite: "Tem algo em mente?",
    inviteBody: "O calendário também reúne eventos da comunidade. Envie o seu pelo hack0.",
    ecosystemLabel: "Ecossistema",
    ecosystem: "Startups, fundos e coworkings do Peru",
    propose: "Propor um evento no Luma",
    collaborate: "Colabore com a Crafter",
    passport: "PASSAPORTE HACK0",
    passportTitle: "Cidades onde já nos encontramos.",
    passportBody:
      "Cada carimbo é uma cidade do calendário, contada a partir do hack0. A próxima pode ser a sua.",
    stamps: "{count} cidades",
    subscribeLabel: "Assinar",
    crafterLabel: "Encontros da Crafter",
    submitLabel: "Vai organizar algo?",
    citiesLabel: "Cidades",
    calendarLabel: "Calendário",
    dateLabel: "Data",
    timeLabel: "Hora",
    cityLabel: "Cidade",
    organizerLabel: "Organização",
  },
  zh: {
    name: "hack0 活动",
    eyebrow: "HACK0 / BY CRAFTER STATION",
    title: ["相聚", "在 hack0。"],
    description: "聚会、黑客松和有趣的交流。通过共享日历，让下一次相聚离我们更近。",
    explore: "探索日历",
    follow: "在 hack0.dev 查看全部",
    next: "下一场活动",
    happening: "正在进行",
    details: "查看活动",
    upcoming: "即将举行",
    past: "往期",
    all: "全部",
    source: "来自 hack0 公开日历",
    search: "活动、地点或主办方…",
    searchLabel: "搜索活动",
    timezone: "时区",
    localTime: "我的时区",
    allDay: "全天",
    locationPending: "地点待定",
    by: "主办方",
    results: "{count} 场活动",
    result: "{count} 场活动",
    empty: "没有符合搜索条件的活动。",
    noUpcoming: "暂时没有新的聚会，往期活动仍可查看。",
    unavailable: "无法加载日历，请在 hack0.dev 直接查看全部活动。",
    reset: "清除搜索",
    more: "显示更多活动",
    archive: "查看往期活动",
    subscribe: "让下一次相聚出现在你的日历里。",
    subscribeBody: "订阅 hack0 日历，获取新活动日期及更新。",
    ical: "iCal 订阅",
    invite: "有活动想法？",
    inviteBody: "日历也收录社区活动。通过 hack0 提交你的活动。",
    ecosystemLabel: "生态",
    ecosystem: "秘鲁的初创公司、基金和联合办公空间",
    propose: "在 Luma 提交活动",
    collaborate: "与 Crafter 合作",
    passport: "HACK0 护照",
    passportTitle: "我们已经相聚过的城市。",
    passportBody: "每个印章都是日历上的一座城市，数据来自 hack0。下一座也许就是你的城市。",
    stamps: "{count} 座城市",
    subscribeLabel: "订阅",
    crafterLabel: "Crafter 聚会",
    submitLabel: "想办活动？",
    citiesLabel: "城市",
    calendarLabel: "日历",
    dateLabel: "日期",
    timeLabel: "时间",
    cityLabel: "城市",
    organizerLabel: "主办方",
  },
  ja: {
    name: "hack0 イベント",
    eyebrow: "HACK0 / BY CRAFTER STATION",
    title: ["会おう、", "hack0 で。"],
    description:
      "ミートアップ、ハッカソン、楽しい会話。みんなのカレンダーで、次の集まりをもっと身近に。",
    explore: "予定を探す",
    follow: "hack0.dev ですべて見る",
    next: "次の予定",
    happening: "開催中",
    details: "イベントを見る",
    upcoming: "開催予定",
    past: "アーカイブ",
    all: "すべて",
    source: "hack0 の公開カレンダーから",
    search: "イベント、場所、主催者…",
    searchLabel: "イベントを検索",
    timezone: "タイムゾーン",
    localTime: "自分の時間帯",
    allDay: "終日",
    locationPending: "場所は未定",
    by: "主催",
    results: "{count} 件のイベント",
    result: "{count} 件のイベント",
    empty: "検索条件に合うイベントがありません。",
    noUpcoming: "新しい集まりはまだありません。過去のイベントをご覧ください。",
    unavailable: "カレンダーを読み込めませんでした。hack0.dev ですべてのイベントをご確認ください。",
    reset: "検索をクリア",
    more: "もっと見る",
    archive: "アーカイブを見る",
    subscribe: "次の集まりを、あなたのカレンダーに。",
    subscribeBody: "hack0 のカレンダーを購読して、新しい日程や変更を受け取りましょう。",
    ical: "iCal フィード",
    invite: "何か企画していますか？",
    inviteBody: "コミュニティのイベントも掲載しています。hack0 からお送りください。",
    ecosystemLabel: "エコシステム",
    ecosystem: "ペルーのスタートアップ、ファンド、コワーキング",
    propose: "Luma でイベントを提案",
    collaborate: "Crafter と協力する",
    passport: "HACK0 パスポート",
    passportTitle: "これまでに集まった都市。",
    passportBody:
      "スタンプはカレンダーに載った都市で、hack0 から数えています。次はあなたの街かもしれません。",
    stamps: "{count} 都市",
    subscribeLabel: "購読",
    crafterLabel: "Crafter の集まり",
    submitLabel: "何か開催しますか？",
    citiesLabel: "都市",
    calendarLabel: "カレンダー",
    dateLabel: "日付",
    timeLabel: "時間",
    cityLabel: "都市",
    organizerLabel: "主催",
  },
}
