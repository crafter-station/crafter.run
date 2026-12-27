"use client"

import { useMemo } from "react"
import { PhotoGallery } from "@/components/photo-gallery"
import type { AlbumSeries } from "@/lib/event-albums"
import type { GalleryViewState } from "@/lib/gallery-view"
import type { Locale } from "@/lib/i18n"
import type { GalleryItem } from "@/lib/photo-gallery"

type Photo = GalleryItem & { album: string; series: AlbumSeries }

export function EventsGalleryBrowser({
  photos,
  series,
  locale,
  allLabel,
  filterLabel,
  backHref,
  backLabel,
  title,
  pathname,
  initialView,
}: {
  photos: Photo[]
  series: { id: AlbumSeries; label: string; count: number }[]
  locale: Locale
  allLabel: string
  filterLabel: string
  backHref: string
  backLabel: string
  title: string
  pathname: string
  initialView: GalleryViewState
}) {
  const groupedItems = useMemo(
    () => photos.map((photo) => ({ ...photo, group: photo.series })),
    [photos],
  )

  return (
    <PhotoGallery
      items={groupedItems}
      locale={locale}
      initialView={initialView}
      groups={series}
      allLabel={allLabel}
      filterLabel={filterLabel}
      header={{
        title,
        backHref,
        backLabel,
        pathname,
      }}
    />
  )
}
