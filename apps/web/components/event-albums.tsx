import Link from "next/link"

import { EventStamp } from "@/components/event-stamp"
import { RecapImage } from "@/components/hot-reload-recap-image"
import {
  albumDate,
  type EventAlbum,
  eventsGalleryCopy,
  seriesLabel,
  seriesStamp,
} from "@/lib/event-albums"
import { hotReloadArchive, hotReloadUrl } from "@/lib/hot-reload-links"
import { recapCopy } from "@/lib/hot-reload-recap"
import { type Locale, withLocale } from "@/lib/i18n"

export function AlbumCards({ albums, locale }: { albums: EventAlbum[]; locale: Locale }) {
  const r = recapCopy[locale]
  const t = eventsGalleryCopy(locale)
  return (
    <ul className="ev-albums">
      {albums.map((album) => {
        const cover = album.bento(locale)[0] ?? album.items(locale)[0]
        const count = album.items(locale).length
        return (
          <li key={album.id}>
            <Link
              href={withLocale(album.galleryPath, locale)}
              className="ev-album"
              aria-label={`${t.viewAlbum}: ${album.title}`}
            >
              {cover ? (
                <RecapImage
                  src={cover.thumb}
                  depth={cover.depth}
                  blur={cover.blur}
                  alt={cover.alt}
                  width={cover.width}
                  height={cover.height}
                  sizes="(min-width: 900px) 33vw, 100vw"
                  className="ev-album-cover"
                />
              ) : null}
              <EventStamp src={seriesStamp[album.series]} className="ev-album-stamp" />
              <span className="ev-album-body">
                <span className="ev-album-series station-label">{seriesLabel[album.series]}</span>
                <span className="ev-album-title">{album.title}</span>
                <span className="ev-album-meta">
                  {albumDate(album, locale)} · {album.city} ·{" "}
                  {r.photos.replace("{count}", String(count))}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
      <li className="ev-album">
        <a href={hotReloadUrl(locale, "/gallery")}>
          <div className="ev-album-cover grid place-items-center">
            <img
              className="home-poster-brew-mark"
              src="/events/hot-reload/wordmark.webp"
              alt=""
              width={1024}
              height={1024}
              loading="lazy"
            />
          </div>
          <span className="ev-album-body">
            <span className="ev-album-series station-label">Hot Reload</span>
            <span className="ev-album-title">{r.viewGallery} ↗</span>
          </span>
        </a>
        <div className="home-head-action px-4 pb-4">
          {hotReloadArchive.map(({ number, title }) => (
            <a
              key={number}
              href={hotReloadUrl(locale, `/${number}/gallery`)}
              className="home-secondary-link"
              aria-label={`${t.viewAlbum}: ${title}`}
            >
              {title} ↗
            </a>
          ))}
        </div>
      </li>
    </ul>
  )
}
