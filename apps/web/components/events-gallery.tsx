"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PhotoGallery } from "@/components/photo-gallery";
import type { AlbumSeries } from "@/lib/event-albums";
import type { Locale } from "@/lib/i18n";
import type { GalleryItem } from "@/lib/photo-gallery";
import { useWebMcpTools } from "@/lib/use-webmcp";

type Photo = GalleryItem & { album: string; series: AlbumSeries };

export function EventsGalleryBrowser({
	photos,
	series,
	locale,
	allLabel,
	filterLabel,
}: {
	photos: Photo[];
	series: { id: AlbumSeries; label: string; count: number }[];
	locale: Locale;
	allLabel: string;
	filterLabel: string;
}) {
	const [active, setActive] = useState<AlbumSeries | null>(null);

	useEffect(() => {
		const value = new URLSearchParams(window.location.search).get("event");
		if (series.some((item) => item.id === value))
			setActive(value as AlbumSeries);
	}, [series]);

	const choose = useCallback((next: AlbumSeries | null) => {
		setActive(next);
		const url = new URL(window.location.href);
		if (next) url.searchParams.set("event", next);
		else url.searchParams.delete("event");
		url.hash = "";
		history.replaceState(null, "", url);
	}, []);

	const visible = useMemo(
		() => (active ? photos.filter((photo) => photo.series === active) : photos),
		[active, photos],
	);

	const latest = useRef({ active, photos, series, choose });
	latest.current = { active, photos, series, choose };

	useWebMcpTools(
		() => [
			{
				name: "filter_gallery_event",
				description:
					"Filter the live Crafter Station events gallery by event series ('all' or one of the active series IDs).",
				inputSchema: {
					type: "object",
					properties: {
						event: {
							type: "string",
							enum: ["all", ...series.map((item) => item.id)],
							description: "Event series to show, or 'all' for every photo.",
						},
					},
					required: ["event"],
					additionalProperties: false,
				},
				annotations: { readOnlyHint: false },
				execute(input) {
					const current = latest.current;
					const requested = typeof input.event === "string" ? input.event : "";
					if (requested === "all") {
						current.choose(null);
						return {
							ok: true,
							activeEvent: "all",
							count: current.photos.length,
							availableEvents: current.series.map((item) => item.id),
						};
					}
					const match = current.series.find((item) => item.id === requested);
					if (!match) {
						return {
							ok: false,
							error: `Unknown event "${requested}". Valid values: all, ${current.series.map((item) => item.id).join(", ")}.`,
						};
					}
					current.choose(match.id);
					return {
						ok: true,
						activeEvent: match.id,
						label: match.label,
						count: match.count,
					};
				},
			},
		],
		[series],
	);

	return (
		<>
			<fieldset className="ev-gallery-chips">
				<legend className="sr-only">{filterLabel}</legend>
				<button
					type="button"
					aria-pressed={active === null}
					onClick={() => choose(null)}
				>
					{allLabel} <span>{photos.length}</span>
				</button>
				{series.map((item) => (
					<button
						key={item.id}
						type="button"
						aria-pressed={active === item.id}
						onClick={() => choose(item.id)}
					>
						{item.label} <span>{item.count}</span>
					</button>
				))}
			</fieldset>
			<PhotoGallery key={active ?? "all"} items={visible} locale={locale} />
		</>
	);
}
