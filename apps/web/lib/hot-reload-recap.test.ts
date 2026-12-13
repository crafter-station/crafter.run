import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { albumPhotos, eventAlbums } from "./event-albums";
import { allRecapItems, findRecap, toGalleryItems } from "./hot-reload-recap";
import { locales } from "./i18n";

const album = eventAlbums().find(({ id }) => id === "hot-reload-02");
if (!album) throw new Error("Missing Hot Reload 02 album");
const asset = (src: string) => new URL(`../public${src}`, import.meta.url);

test("Hot Reload 02 links its Journal post and its photos across both galleries", () => {
	expect(album.galleryPath).toBe("/events/hot-reload/2/gallery");
	expect(findRecap(1)?.personalUrl).toBeTruthy();
	expect(
		new Set(toGalleryItems(allRecapItems(), "es").map((item) => item.key)).size,
	).toBe(allRecapItems().length);
	for (const lang of locales) {
		const post = readFileSync(
			new URL(
				`../content/blog/${album.journalSlug}.${lang}.mdx`,
				import.meta.url,
			),
			"utf8",
		);
		expect(post).toContain(`](${album.galleryPath})`);
		for (const [, src = ""] of post.matchAll(
			/(?:src=|poster=|image: |og: )"([^"]+)"/g,
		)) {
			expect(existsSync(asset(src))).toBe(true);
		}
		const items = album.items(lang);
		expect(items).toHaveLength(17);
		expect(items.some((item) => item.alt.includes("Clamore Café"))).toBe(true);
		expect(album.bento(lang)).toHaveLength(5);
		expect(
			albumPhotos(lang).filter((item) => item.album === album.id),
		).toHaveLength(items.length);
		for (const item of items) {
			expect(item.share).toContain(`/${lang}${album.galleryPath}#${item.key}`);
			expect(item.alt.trim()).not.toBe("");
		}
	}
});

const metadata = (src: string) => sharp(readFileSync(asset(src))).metadata();

test("each Hot Reload 02 photo has an HD image, thumbnail, depth map and blur", async () => {
	for (const item of album.items("es")) {
		if (!item.depth) throw new Error(`Missing depth map for ${item.key}`);
		const [full, thumb, depth] = await Promise.all([
			metadata(item.src),
			metadata(item.thumb),
			metadata(item.depth),
		]);
		expect(full).toMatchObject({
			width: item.width,
			height: item.height,
			format: "webp",
		});
		expect(full.exif).toBeUndefined();
		expect(Math.max(item.width, item.height)).toBe(1920);
		expect(Math.max(thumb.width, thumb.height)).toBe(720);
		expect(depth.format).toBe("png");
		expect(item.blur).toStartWith("data:image/webp;base64,");
	}
});
