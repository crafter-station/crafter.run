import type { Locale } from "@/lib/i18n"

export type RecapPhoto = {
  id: string
  width: number
  height: number
  blur: string
  live?: boolean
  alt: { es: string; en: string }
}

export const recapCopy: Record<
  Locale,
  {
    recap: string
    journal: string
    personal: string
    gallery: string
    viewGallery: string
    photos: string
    close: string
    previous: string
    next: string
    download: string
    downloadLive: string
    immersive: string
    archive: string
    liveOn: string
    liveOff: string
    mode3d: string
    canvasHint: string
  }
> = {
  es: {
    recap: "Recap",
    journal: "Leer en el Crafter Journal",
    personal: "Leer en railly.dev",
    gallery: "Galería",
    viewGallery: "Ver galería",
    photos: "{count} fotos",
    close: "Cerrar",
    previous: "Anterior",
    next: "Siguiente",
    download: "Abrir en Full HD",
    downloadLive: "Live .mp4",
    immersive: "Inmersivo",
    archive: "Archivo",
    liveOn: "Live activo",
    liveOff: "Live pausa",
    mode3d: "3D Depth",
    canvasHint: "Arrastra o desliza · Hover para Live · Click para ampliar",
  },
  en: {
    recap: "Recap",
    journal: "Read on the Crafter Journal",
    personal: "Read on railly.dev",
    gallery: "Gallery",
    viewGallery: "View gallery",
    photos: "{count} photos",
    close: "Close",
    previous: "Previous",
    next: "Next",
    download: "Open in Full HD",
    downloadLive: "Live .mp4",
    immersive: "Immersive",
    archive: "Archive",
    liveOn: "Live on",
    liveOff: "Live paused",
    mode3d: "3D Depth",
    canvasHint: "Drag or scroll · Hover for Live · Click to expand",
  },
  pt: {
    recap: "Recap",
    journal: "Ler no Crafter Journal",
    personal: "Ler no railly.dev",
    gallery: "Galeria",
    viewGallery: "Ver galeria",
    photos: "{count} fotos",
    close: "Fechar",
    previous: "Anterior",
    next: "Próxima",
    download: "Abrir em Full HD",
    downloadLive: "Live .mp4",
    immersive: "Imersivo",
    archive: "Arquivo",
    liveOn: "Live ativo",
    liveOff: "Live pausa",
    mode3d: "3D Depth",
    canvasHint: "Arraste ou role · Passe o mouse para Live · Clique para abrir",
  },
  zh: {
    recap: "回顾",
    journal: "在 Crafter Journal 阅读",
    personal: "在 railly.dev 阅读",
    gallery: "相册",
    viewGallery: "查看相册",
    photos: "{count} 张照片",
    close: "关闭",
    previous: "上一张",
    next: "下一张",
    download: "查看全高清",
    downloadLive: "实况 .mp4",
    immersive: "沉浸画布",
    archive: "归档网格",
    liveOn: "实况开启",
    liveOff: "实况暂停",
    mode3d: "3D 景深",
    canvasHint: "拖动或滑动浏览 · 悬停播放实况 · 点击查看大图",
  },
  ja: {
    recap: "振り返り",
    journal: "Crafter Journalで読む",
    personal: "railly.devで読む",
    gallery: "ギャラリー",
    viewGallery: "ギャラリーを見る",
    photos: "{count}枚の写真",
    close: "閉じる",
    previous: "前へ",
    next: "次へ",
    download: "フルHDで開く",
    downloadLive: "Live .mp4",
    immersive: "没入ビュー",
    archive: "アーカイブ",
    liveOn: "Live オン",
    liveOff: "Live 一時停止",
    mode3d: "3D 深度",
    canvasHint: "ドラッグ・スクロールで探索 · ホバーでLive再生 · クリックで拡大",
  },
}
