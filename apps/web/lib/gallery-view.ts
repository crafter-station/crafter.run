export type GalleryMode = "reel" | "archive"
export type GalleryLayer = "image" | "depth"

export type GalleryViewState = {
  view: GalleryMode
  filter: string | null
  photo: string | null
  layer: GalleryLayer
}

export type GalleryViewItem = {
  readonly id: string
  readonly group: string
  readonly liveSrc?: string
  readonly depthSrc?: string
}

export type RawSearchParams = URLSearchParams | Record<string, string | string[] | undefined>

function readParam(params: RawSearchParams, key: string): string | null {
  if (params instanceof URLSearchParams) {
    const val = params.get(key)
    return val ? val.trim() : null
  }
  const raw = params[key]
  if (Array.isArray(raw)) return raw[0]?.trim() || null
  return typeof raw === "string" && raw.trim() ? raw.trim() : null
}

export function parseViewMode(raw: string | null): GalleryMode {
  if (!raw) return "reel"
  const norm = raw.toLowerCase()
  if (norm === "archive" || norm === "archivo") return "archive"
  return "reel"
}

export function parseLayer(raw: string | null): GalleryLayer {
  return raw?.toLowerCase() === "depth" ? "depth" : "image"
}

export function filterGalleryItems<T extends GalleryViewItem>(
  items: readonly T[],
  filter: string | null,
): T[] {
  if (!filter) return [...items]
  if (filter === "live") return items.filter((item) => Boolean(item.liveSrc))
  return items.filter((item) => item.group === filter)
}

export function normalizeGalleryView<T extends GalleryViewItem>(
  raw: Partial<GalleryViewState>,
  items: readonly T[],
  validFilters: readonly string[],
): GalleryViewState {
  const view: GalleryMode = raw.view === "archive" ? "archive" : "reel"
  const hasLive = items.some((item) => Boolean(item.liveSrc))
  const allowed = new Set(validFilters)
  if (hasLive) allowed.add("live")

  let filter = raw.filter && allowed.has(raw.filter) ? raw.filter : null
  const byId = new Map(items.map((item) => [item.id, item]))
  const requestedPhoto = raw.photo && byId.has(raw.photo) ? raw.photo : null

  let visible = filterGalleryItems(items, filter)
  if (visible.length === 0) {
    filter = null
    visible = [...items]
  }

  if (requestedPhoto && !visible.some((item) => item.id === requestedPhoto)) {
    filter = null
    visible = [...items]
  }

  const photo = requestedPhoto ?? (view === "reel" ? (visible[0]?.id ?? null) : null)
  const activeItem = photo ? byId.get(photo) : visible[0]
  const layer: GalleryLayer =
    raw.layer === "depth" && Boolean(activeItem?.depthSrc) ? "depth" : "image"

  return { view, filter, photo, layer }
}

export function parseGalleryView<T extends GalleryViewItem>(
  params: RawSearchParams,
  items: readonly T[],
  validFilters: readonly string[],
  legacyHash?: string | null,
): GalleryViewState {
  const view = parseViewMode(readParam(params, "view"))
  const filter =
    readParam(params, "filtro") ?? readParam(params, "filter") ?? readParam(params, "event")
  const hashId = legacyHash ? legacyHash.replace(/^#/, "").trim() || null : null
  const photo = readParam(params, "foto") ?? readParam(params, "photo") ?? hashId
  const layer = parseLayer(readParam(params, "capa") ?? readParam(params, "layer"))

  return normalizeGalleryView({ view, filter, photo, layer }, items, validFilters)
}

export function serializeGalleryView(
  state: GalleryViewState,
  defaultPhotoId: string | null,
): string {
  const params = new URLSearchParams()
  if (state.view === "archive") params.set("view", "archive")
  if (state.filter) params.set("filtro", state.filter)
  const includePhoto =
    Boolean(state.photo) &&
    (state.view === "archive" ||
      state.photo !== defaultPhotoId ||
      Boolean(state.filter) ||
      state.layer === "depth")
  if (includePhoto && state.photo) params.set("foto", state.photo)
  if (state.layer === "depth") params.set("capa", "depth")
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export function buildGalleryHref(
  pathname: string,
  state: GalleryViewState,
  defaultPhotoId: string | null,
): string {
  return `${pathname}${serializeGalleryView(state, defaultPhotoId)}`
}
