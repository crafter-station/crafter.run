import type { Locale } from "@/lib/i18n";

export type RecapPhoto = {
	id: string;
	width: number;
	height: number;
	blur: string;
	alt: { es: string; en: string };
};

export const recapCopy: Record<
	Locale,
	{
		recap: string;
		journal: string;
		personal: string;
		gallery: string;
		viewGallery: string;
		photos: string;
		close: string;
		previous: string;
		next: string;
		download: string;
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
	},
};
