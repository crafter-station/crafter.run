"use client";

import type { ImgAutoParallaxElement } from "img-auto-parallax";
import { useCallback, useEffect, useRef, useState } from "react";

import { EventStamp } from "@/components/event-stamp";
import { RecapImage } from "@/components/hot-reload-recap-image";
import { LinkedInShare } from "@/components/linkedin-share";
import { recapCopy } from "@/lib/hot-reload-recap";
import type { Locale } from "@/lib/i18n";
import type { GalleryItem } from "@/lib/photo-gallery";
import { useWebMcpTools } from "@/lib/use-webmcp";

export function PhotoGallery({
	items,
	locale,
}: {
	items: GalleryItem[];
	locale: Locale;
}) {
	const landscape =
		items.filter((item) => item.width > item.height).length > items.length / 2;
	const t = recapCopy[locale];
	const dialog = useRef<HTMLDialogElement>(null);
	const [index, setIndex] = useState<number | null>(null);

	const mark = useCallback(
		(next: number) => {
			const item = items[next];
			if (item) history.replaceState(null, "", `#${item.key}`);
		},
		[items],
	);

	const open = useCallback(
		(next: number) => {
			setIndex(next);
			if (!dialog.current?.open) dialog.current?.showModal();
			mark(next);
		},
		[mark],
	);

	const close = useCallback(() => {
		dialog.current?.close();
	}, []);

	const step = useCallback(
		(delta: number) => {
			setIndex((current) => {
				if (current === null) return current;
				const next = (current + delta + items.length) % items.length;
				mark(next);
				return next;
			});
		},
		[items.length, mark],
	);

	useEffect(() => {
		const key = window.location.hash.slice(1);
		if (key)
			document
				.getElementById(`photo-${key}`)
				?.scrollIntoView({ block: "center" });
	}, []);

	useEffect(() => {
		if (index === null) return;
		for (const offset of [1, -1]) {
			const neighbour = items[(index + offset + items.length) % items.length];
			if (neighbour) {
				new window.Image().src = neighbour.src;
				if (neighbour.depth) new window.Image().src = neighbour.depth;
			}
		}
	}, [index, items]);

	useEffect(() => {
		const node = dialog.current;
		if (!node) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "ArrowRight") step(1);
			if (event.key === "ArrowLeft") step(-1);
		};
		const onClose = () => {
			setIndex(null);
			history.replaceState(null, "", window.location.pathname);
		};
		node.addEventListener("keydown", onKey);
		node.addEventListener("close", onClose);
		return () => {
			node.removeEventListener("keydown", onKey);
			node.removeEventListener("close", onClose);
		};
	}, [step]);

	const current = index === null ? null : items[index];
	const latest = useRef({ items, index, open, close });
	latest.current = { items, index, open, close };

	useWebMcpTools(
		() => [
			{
				name: "list_gallery_photos",
				description:
					"List the photos currently visible in the event gallery, including keys, captions, dimensions, and lightbox status.",
				inputSchema: {
					type: "object",
					properties: {
						limit: {
							type: "integer",
							minimum: 1,
							maximum: 100,
							description: "Maximum photos to return. Defaults to 40.",
						},
						offset: {
							type: "integer",
							minimum: 0,
							description: "Zero-based offset. Defaults to 0.",
						},
					},
					additionalProperties: false,
				},
				annotations: { readOnlyHint: true },
				execute(input) {
					const state = latest.current;
					const offset =
						typeof input.offset === "number" && Number.isFinite(input.offset)
							? Math.max(0, Math.trunc(input.offset))
							: 0;
					const limit =
						typeof input.limit === "number" && Number.isFinite(input.limit)
							? Math.max(1, Math.min(100, Math.trunc(input.limit)))
							: 40;
					const activeItem =
						state.index === null ? null : state.items[state.index] ?? null;
					const slice = state.items
						.slice(offset, offset + limit)
						.map((item, idx) => ({
							index: offset + idx,
							key: item.key,
							alt: item.alt,
							tag: item.tag ?? null,
							width: item.width,
							height: item.height,
							src: item.src,
							depth: item.depth ?? null,
						}));
					return {
						ok: true,
						total: state.items.length,
						lightboxOpen: state.index !== null,
						activeIndex: state.index,
						activeKey: activeItem?.key ?? null,
						photos: slice,
					};
				},
			},
			{
				name: "open_gallery_photo",
				description:
					"Open a gallery photo in the live 3D WebGPU parallax lightbox by photo key (from list_gallery_photos) or zero-based index.",
				inputSchema: {
					type: "object",
					properties: {
						key: {
							type: "string",
							description: "Photo key, for example 'devday-lima-04' or 'hot-reload-01-14'.",
						},
						index: {
							type: "integer",
							minimum: 0,
							description: "Zero-based index in the currently visible gallery.",
						},
					},
					additionalProperties: false,
				},
				annotations: { readOnlyHint: false },
				execute(input) {
					const state = latest.current;
					let targetIndex = -1;
					if (typeof input.key === "string" && input.key.trim().length > 0) {
						targetIndex = state.items.findIndex(
							(item) => item.key === input.key,
						);
					} else if (
						typeof input.index === "number" &&
						Number.isInteger(input.index)
					) {
						targetIndex = input.index;
					} else {
						return {
							ok: false,
							error: "Provide either 'key' or 'index' to open a photo.",
						};
					}

					const target = state.items[targetIndex];
					if (!target) {
						return {
							ok: false,
							error: `Photo not found (valid indices: 0..${Math.max(0, state.items.length - 1)}).`,
						};
					}

					document
						.getElementById(`photo-${target.key}`)
						?.scrollIntoView({ block: "center" });
					state.open(targetIndex);
					return {
						ok: true,
						index: targetIndex,
						key: target.key,
						alt: target.alt,
						src: target.src,
						depth: target.depth ?? null,
					};
				},
			},
			{
				name: "close_gallery_photo",
				description: "Close the currently open gallery photo lightbox.",
				inputSchema: {
					type: "object",
					properties: {},
					additionalProperties: false,
				},
				annotations: { readOnlyHint: false },
				execute() {
					const state = latest.current;
					const wasOpen = state.index !== null;
					state.close();
					return { ok: true, closed: wasOpen };
				},
			},
			{
				name: "set_gallery_parallax_view",
				description:
					"Switch live WebGPU <img-auto-parallax> photos between 'image' (color + 3D parallax) and 'depth' (Depth Anything V2 depth map), and optionally steer the 3D parallax pointer (x, y in -1..1).",
				inputSchema: {
					type: "object",
					properties: {
						view: {
							type: "string",
							enum: ["image", "depth"],
							description: "Display mode: 'image' or 'depth'.",
						},
						scope: {
							type: "string",
							enum: ["lightbox", "all"],
							description:
								"Apply to the open lightbox photo or every gallery photo. Defaults to 'lightbox' when open, otherwise 'all'.",
						},
						pointer: {
							type: ["object", "null"],
							properties: {
								x: { type: "number", minimum: -1, maximum: 1 },
								y: { type: "number", minimum: -1, maximum: 1 },
							},
							description:
								"Steer 3D parallax and focus point with x, y in -1..1, or pass null to release control.",
						},
					},
					additionalProperties: false,
				},
				annotations: { readOnlyHint: false },
				execute(input) {
					const lightboxEl = dialog.current?.open
						? dialog.current.querySelector<ImgAutoParallaxElement>(
								".hr-lightbox-image img-auto-parallax",
							)
						: null;
					const requestedScope =
						input.scope === "all" || input.scope === "lightbox"
							? input.scope
							: lightboxEl
								? "lightbox"
								: "all";

					const targets =
						requestedScope === "lightbox"
							? lightboxEl
								? [lightboxEl]
								: []
							: Array.from(
									document.querySelectorAll<ImgAutoParallaxElement>(
										"img-auto-parallax",
									),
								);

					if (targets.length === 0) {
						return {
							ok: false,
							error:
								requestedScope === "lightbox"
									? "Lightbox is not open."
									: "No parallax images found on this page.",
						};
					}

					const view =
						input.view === "image" || input.view === "depth"
							? input.view
							: undefined;
					if (input.view !== undefined && !view) {
						return { ok: false, error: "view must be 'image' or 'depth'." };
					}

					let pointerArg: [number, number] | null | undefined;
					if (input.pointer === null) {
						pointerArg = null;
					} else if (
						typeof input.pointer === "object" &&
						input.pointer !== null
					) {
						const p = input.pointer as { x?: unknown; y?: unknown };
						if (
							typeof p.x !== "number" ||
							!Number.isFinite(p.x) ||
							typeof p.y !== "number" ||
							!Number.isFinite(p.y)
						) {
							return {
								ok: false,
								error: "pointer must have numeric x and y in -1..1.",
							};
						}
						pointerArg = [
							Math.max(-1, Math.min(1, p.x)),
							Math.max(-1, Math.min(1, p.y)),
						];
					}

					for (const el of targets) {
						if (view) el.view = view;
						if (pointerArg === null && typeof el.setPointer === "function") {
							el.setPointer(null);
						} else if (
							Array.isArray(pointerArg) &&
							typeof el.setPointer === "function"
						) {
							el.setPointer(pointerArg[0], pointerArg[1]);
						}
					}

					return {
						ok: true,
						scope: requestedScope,
						updated: targets.length,
						view: view ?? targets[0]?.view ?? "image",
						states: targets.slice(0, 6).map((el) => el.dataset.state ?? "none"),
					};
				},
			},
		],
		[items],
	);

	return (
		<>
			<ul
				className="hr-gallery"
				data-layout={landscape ? "landscape" : undefined}
			>
				{items.map((item, i) => {
					const wide = item.width > item.height;
					return (
						<li
							key={item.key}
							id={`photo-${item.key}`}
							data-wide={wide ? "" : undefined}
						>
							<button
								type="button"
								className="hr-gallery-item"
								onClick={() => open(i)}
								aria-label={item.alt}
							>
								<RecapImage
									src={item.src}
									depth={item.depth}
									blur={item.blur}
									alt={item.alt}
									width={item.width}
									height={item.height}
									sizes={
										wide
											? "(min-width: 900px) 66vw, 100vw"
											: "(min-width: 900px) 33vw, 100vw"
									}
									priority={i < 3}
								/>
								{item.tag ? (
									<span className="hr-gallery-tag hot-reload-caps">
										{item.tag}
									</span>
								) : null}
								{item.stamp ? <EventStamp src={item.stamp.src} /> : null}
							</button>
						</li>
					);
				})}
			</ul>
			<dialog
				ref={dialog}
				className="hr-lightbox"
				aria-label={current ? current.alt : t.gallery}
				onClick={(event) => {
					if (event.target === event.currentTarget) close();
				}}
				onKeyDown={() => undefined}
			>
				{current ? (
					<figure className="hr-lightbox-frame">
						<RecapImage
							key={current.key}
							src={current.src}
							depth={current.depth}
							blur={current.blur}
							alt={current.alt}
							width={current.width}
							height={current.height}
							sizes="100vw"
							priority
							strength={0.04}
							defocus={0.4}
							smoothing={280}
							className="hr-lightbox-image"
						/>
						<figcaption className="hot-reload-caps">
							<span>
								{String((index ?? 0) + 1).padStart(2, "0")} /{" "}
								{String(items.length).padStart(2, "0")}
								{current.tag ? ` · ${current.tag}` : ""}
							</span>
							<span className="hr-lightbox-alt">{current.alt}</span>
							<a href={current.src} target="_blank" rel="noopener noreferrer">
								{t.download} ↗
							</a>
							{current.share ? (
								<LinkedInShare
									id={`photo-${current.key}`}
									locale={locale}
									text={current.share}
									image={{ path: current.src, alt: current.alt }}
									className="hr-lightbox-share"
								/>
							) : null}
						</figcaption>
					</figure>
				) : null}
				<button
					type="button"
					className="hr-lightbox-nav hot-reload-caps"
					data-side="prev"
					onClick={() => step(-1)}
					aria-label={t.previous}
				>
					←
				</button>
				<button
					type="button"
					className="hr-lightbox-nav hot-reload-caps"
					data-side="next"
					onClick={() => step(1)}
					aria-label={t.next}
				>
					→
				</button>
				<button
					type="button"
					className="hr-lightbox-close hot-reload-caps"
					onClick={close}
				>
					{t.close} ✕
				</button>
			</dialog>
		</>
	);
}
