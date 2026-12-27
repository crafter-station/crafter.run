"use client"

import type { ImgAutoParallaxElement } from "img-auto-parallax"
import Link from "next/link"
import {
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { flushSync } from "react-dom"

import { EventStamp } from "@/components/event-stamp"
import { RecapImage } from "@/components/hot-reload-recap-image"
import { KineticParallaxWall } from "@/components/kinetic-parallax-wall"
import type { LivePhase } from "@/components/live-depth-frame"
import {
  buildGalleryHref,
  filterGalleryItems,
  type GalleryLayer,
  type GalleryMode,
  type GalleryViewState,
  normalizeGalleryView,
  parseGalleryView,
} from "@/lib/gallery-view"
import type { Locale } from "@/lib/i18n"
import type { GalleryItem } from "@/lib/photo-gallery"
import { useWebMcpTools } from "@/lib/use-webmcp"

export type GalleryHeader = {
  title: string
  backHref: string
  backLabel: string
  pathname: string
}

export type GalleryGroup = {
  id: string
  label: string
  count: number
}

export type StationGalleryItem = GalleryItem & {
  group?: string
}

type UiCopy = {
  all: string
  liveOnly: string
  reelMode: string
  archiveMode: string
  shareView: string
  copiedView: string
  replayLive: string
  depthXray: string
  showPhoto: string
  openFull: string
  downloadLive: string
  prev: string
  next: string
  photosUnit: string
  eventLabel: string
  sequenceLabel: string
  kbdHint: string
}

const UI_COPY: Record<Locale, UiCopy> = {
  es: {
    all: "Todas",
    liveOnly: "Solo Live",
    reelMode: "Muro 3D",
    archiveMode: "Archivo",
    shareView: "Compartir vista",
    copiedView: "Vista copiada",
    replayLive: "Repetir Live",
    depthXray: "Depth Loupe",
    showPhoto: "Ver color",
    openFull: "Abrir en Full HD",
    downloadLive: "Live .mp4",
    prev: "Foto anterior",
    next: "Foto siguiente",
    photosUnit: "fotos",
    eventLabel: "Evento",
    sequenceLabel: "Secuencia",
    kbdHint: "Scroll o arrastra · Hover para 3D + Live · D Depth Loupe",
  },
  en: {
    all: "All",
    liveOnly: "Live only",
    reelMode: "3D Wall",
    archiveMode: "Archive",
    shareView: "Share view",
    copiedView: "View copied",
    replayLive: "Replay Live",
    depthXray: "Depth Loupe",
    showPhoto: "Color wall",
    openFull: "Open Full HD",
    downloadLive: "Live .mp4",
    prev: "Previous photo",
    next: "Next photo",
    photosUnit: "photos",
    eventLabel: "Event",
    sequenceLabel: "Sequence",
    kbdHint: "Scroll or drag · Hover for 3D + Live · D Depth Loupe",
  },
  pt: {
    all: "Todas",
    liveOnly: "Só Live",
    reelMode: "Muro 3D",
    archiveMode: "Arquivo",
    shareView: "Compartilhar vista",
    copiedView: "Vista copiada",
    replayLive: "Repetir Live",
    depthXray: "Depth Loupe",
    showPhoto: "Ver cor",
    openFull: "Abrir em Full HD",
    downloadLive: "Live .mp4",
    prev: "Foto anterior",
    next: "Próxima foto",
    photosUnit: "fotos",
    eventLabel: "Evento",
    sequenceLabel: "Sequência",
    kbdHint: "Scroll ou arraste · Hover para 3D + Live · D Depth Loupe",
  },
  zh: {
    all: "全部",
    liveOnly: "仅实况",
    reelMode: "3D 动态墙",
    archiveMode: "图库",
    shareView: "分享视图",
    copiedView: "已复制视图",
    replayLive: "重播 Live",
    depthXray: "深度透视",
    showPhoto: "彩色视图",
    openFull: "查看高清原图",
    downloadLive: "Live .mp4",
    prev: "上一张",
    next: "下一张",
    photosUnit: "张",
    eventLabel: "活动",
    sequenceLabel: "顺序",
    kbdHint: "滚动或拖动 · 悬停激活 3D + Live · D 深度透视",
  },
  ja: {
    all: "すべて",
    liveOnly: "Live のみ",
    reelMode: "3D ウォール",
    archiveMode: "アーカイブ",
    shareView: "ビュー共有",
    copiedView: "コピー済み",
    replayLive: "Live 再生",
    depthXray: "Depth Loupe",
    showPhoto: "カラー表示",
    openFull: "フルHDで開く",
    downloadLive: "Live .mp4",
    prev: "前の写真",
    next: "次の写真",
    photosUnit: "枚",
    eventLabel: "イベント",
    sequenceLabel: "順番",
    kbdHint: "スクロール・ドラッグ · ホバーで 3D + Live · D 深度表示",
  },
}

type DocumentWithVT = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void> }
}

const EMPTY_GROUPS: GalleryGroup[] = []

function runTransition(update: () => void) {
  if (typeof document === "undefined") {
    update()
    return
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const doc = document as DocumentWithVT
  if (!reduced && typeof doc.startViewTransition === "function") {
    doc.startViewTransition(() => {
      flushSync(update)
    })
  } else {
    update()
  }
}

function padIndex(n: number) {
  return String(n).padStart(2, "0")
}

export function PhotoGallery({
  items,
  locale,
  header,
  initialView,
  groups = EMPTY_GROUPS,
  allLabel,
  filterLabel,
}: {
  items: StationGalleryItem[]
  locale: Locale
  header: GalleryHeader
  initialView: GalleryViewState
  groups?: GalleryGroup[]
  allLabel?: string
  filterLabel?: string
}) {
  const ui = UI_COPY[locale] ?? UI_COPY.en
  const defaultPhotoId = items[0]?.key ?? null
  const validFilters = useMemo(() => groups.map((g) => g.id), [groups])

  const viewItems = useMemo(
    () =>
      items.map((item) => ({
        id: item.key,
        group: item.group ?? item.tag ?? "",
        liveSrc: item.live,
        depthSrc: item.depth,
      })),
    [items],
  )

  const [state, setState] = useState<GalleryViewState>(initialView)
  const [replayToken, setReplayToken] = useState(0)
  const [autoLive, setAutoLive] = useState(true)
  const [livePhase, setLivePhase] = useState<LivePhase>("idle")
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [flashKey, setFlashKey] = useState<string | null>(null)
  const [vtKey, setVtKey] = useState<string | null>(null)

  const shellRef = useRef<HTMLDivElement>(null)
  const enlargerRef = useRef<HTMLDivElement>(null)
  const prevViewRef = useRef<GalleryMode>(initialView.view)
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null)
  const shareTimerRef = useRef<number | null>(null)
  const flashTimerRef = useRef<number | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const liveCount = useMemo(() => items.filter((item) => Boolean(item.live)).length, [items])
  const showLiveChip = liveCount > 0 && liveCount < items.length

  const visible = useMemo(() => {
    const ids = new Set(filterGalleryItems(viewItems, state.filter).map((i) => i.id))
    return items.filter((item) => ids.has(item.key))
  }, [items, viewItems, state.filter])

  const activeIndex = useMemo(() => {
    if (visible.length === 0) return -1
    if (!state.photo) return 0
    const idx = visible.findIndex((i) => i.key === state.photo)
    return Math.max(idx, 0)
  }, [visible, state.photo])

  const activeItem = activeIndex >= 0 ? visible[activeIndex] : null
  const prevItem =
    visible.length > 1 && activeIndex >= 0
      ? visible[(activeIndex - 1 + visible.length) % visible.length]
      : null
  const nextItem =
    visible.length > 1 && activeIndex >= 0 ? visible[(activeIndex + 1) % visible.length] : null

  const commitState = useCallback(
    (
      patch: Partial<GalleryViewState>,
      options: {
        history?: "push" | "replace"
        transition?: boolean
        autoLive?: boolean
        afterApply?: (next: GalleryViewState) => void
      } = {},
    ) => {
      const next = normalizeGalleryView({ ...stateRef.current, ...patch }, viewItems, validFilters)
      const historyMode = options.history ?? "replace"
      const nextHref = buildGalleryHref(header.pathname, next, defaultPhotoId)

      const apply = () => {
        setAutoLive(options.autoLive ?? true)
        setState(next)
        setReplayToken(0)
      }

      if (options.transition) {
        setVtKey(next.photo ?? stateRef.current.photo)
        runTransition(() => {
          apply()
          options.afterApply?.(next)
        })
      } else {
        apply()
        options.afterApply?.(next)
      }

      if (typeof window !== "undefined") {
        const currentHref = `${window.location.pathname}${window.location.search}`
        if (currentHref !== nextHref) {
          if (historyMode === "push") {
            window.history.pushState(null, "", nextHref)
          } else {
            window.history.replaceState(null, "", nextHref)
          }
        }
      }
      return next
    },
    [viewItems, validFilters, header.pathname, defaultPhotoId],
  )

  useEffect(() => {
    if (window.location.hash) {
      const parsed = parseGalleryView(
        new URLSearchParams(window.location.search),
        viewItems,
        validFilters,
        window.location.hash,
      )
      setState(parsed)
      window.history.replaceState(
        null,
        "",
        buildGalleryHref(header.pathname, parsed, defaultPhotoId),
      )
    }

    const onPopState = () => {
      const parsed = parseGalleryView(
        new URLSearchParams(window.location.search),
        viewItems,
        validFilters,
        window.location.hash,
      )
      setAutoLive(true)
      setState(parsed)
      setReplayToken(0)
    }

    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [viewItems, validFilters, header.pathname, defaultPhotoId])

  useEffect(() => {
    if (state.view !== "reel") return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const inertNodes: HTMLElement[] = []
    const shell = shellRef.current
    if (shell) {
      let current: HTMLElement | null = shell
      while (current?.parentElement && current !== document.body) {
        for (const sibling of Array.from(current.parentElement.children)) {
          if (sibling !== current && sibling instanceof HTMLElement && !sibling.inert) {
            sibling.inert = true
            inertNodes.push(sibling)
          }
        }
        current = current.parentElement
      }
    }

    if (enlargerRef.current && !shell?.contains(document.activeElement)) {
      enlargerRef.current.focus({ preventScroll: true })
    }

    return () => {
      document.body.style.overflow = prevOverflow
      for (const node of inertNodes) {
        node.inert = false
      }
    }
  }, [state.view])

  useEffect(() => {
    const cameFromReel = prevViewRef.current === "reel" && state.view === "archive"
    prevViewRef.current = state.view
    if (state.view !== "archive" || !state.photo) return

    const target = state.photo
    const el = document.getElementById(`photo-${target}`)
    if (!el) return
    el.scrollIntoView({ behavior: "instant", block: "center" })

    if (cameFromReel) {
      const trigger = el.querySelector<HTMLElement>("button, a")
      trigger?.focus({ preventScroll: true })
      setFlashKey(target)
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current)
      flashTimerRef.current = window.setTimeout(() => setFlashKey(null), 1200)
    }
  }, [state.view, state.photo])

  useEffect(() => {
    if (state.view !== "reel") return
    for (const neighbor of [prevItem, nextItem]) {
      if (!neighbor) continue
      const img = new window.Image()
      img.src = neighbor.src
    }
  }, [state.view, prevItem, nextItem])

  useEffect(() => {
    if (state.view !== "archive") return
    const cards = visible
      .map((item) => document.getElementById(`photo-${item.key}`))
      .filter((el): el is HTMLElement => el !== null)
    if (cards.length === 0) return

    let armed = false
    let throttle: number | null = null
    const arm = () => {
      armed = true
    }
    window.addEventListener("wheel", arm, { passive: true, once: true })
    window.addEventListener("touchmove", arm, { passive: true, once: true })
    window.addEventListener("keydown", arm, { passive: true, once: true })

    const observer = new IntersectionObserver(
      (entries) => {
        if (!armed) return
        let bestId: string | null = null
        let bestRatio = 0
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio
            bestId = entry.target.getAttribute("data-archive-photo")
          }
        }
        if (!bestId || bestId === stateRef.current.photo) return
        if (throttle !== null) window.clearTimeout(throttle)
        throttle = window.setTimeout(() => {
          const next: GalleryViewState = { ...stateRef.current, photo: bestId }
          setState(next)
          window.history.replaceState(
            null,
            "",
            buildGalleryHref(header.pathname, next, defaultPhotoId),
          )
        }, 280)
      },
      { rootMargin: "-25% 0px -45% 0px", threshold: [0.25, 0.5, 0.75] },
    )

    for (const card of cards) observer.observe(card)
    return () => {
      window.removeEventListener("wheel", arm)
      window.removeEventListener("touchmove", arm)
      window.removeEventListener("keydown", arm)
      observer.disconnect()
      if (throttle !== null) window.clearTimeout(throttle)
    }
  }, [state.view, visible, header.pathname, defaultPhotoId])

  const switchMode = useCallback(
    (nextMode: GalleryMode, targetKey?: string) => {
      const target = targetKey ?? stateRef.current.photo ?? visible[0]?.key ?? null
      const prevMode = stateRef.current.view
      commitState(
        {
          view: nextMode,
          photo: target,
          layer: nextMode === "archive" ? "image" : stateRef.current.layer,
        },
        {
          history: "push",
          transition: prevMode !== nextMode,
          afterApply: (next) => {
            if (next.view === "archive" && next.photo) {
              document.getElementById(`photo-${next.photo}`)?.scrollIntoView({
                behavior: "instant",
                block: "center",
              })
            }
          },
        },
      )
    },
    [commitState, visible],
  )

  const selectFilter = useCallback(
    (nextFilter: string | null) => {
      const subset = filterGalleryItems(viewItems, nextFilter)
      const keep = stateRef.current.photo && subset.some((i) => i.id === stateRef.current.photo)
      commitState(
        {
          filter: nextFilter,
          photo: keep ? stateRef.current.photo : (subset[0]?.id ?? null),
        },
        { history: "push" },
      )
    },
    [commitState, viewItems],
  )

  const stepPhoto = useCallback(
    (delta: number) => {
      if (visible.length === 0) return
      const base = Math.max(activeIndex, 0)
      const nextIdx = (base + delta + visible.length) % visible.length
      commitState({ photo: visible[nextIdx].key, layer: "image" }, { history: "replace" })
    },
    [visible, activeIndex, commitState],
  )

  const selectPhoto = useCallback(
    (key: string) => {
      commitState({ photo: key, layer: "image" }, { history: "replace" })
    },
    [commitState],
  )

  const toggleDepthLayer = useCallback(() => {
    if (!activeItem?.depth) return
    const nextLayer: GalleryLayer = stateRef.current.layer === "depth" ? "image" : "depth"
    commitState({ layer: nextLayer }, { history: "replace", autoLive: false })
  }, [activeItem, commitState])

  const replayLive = useCallback(() => {
    if (!activeItem?.live) return
    if (stateRef.current.layer === "depth") {
      commitState({ layer: "image" }, { history: "replace", autoLive: false })
    }
    setReplayToken((n) => n + 1)
  }, [activeItem, commitState])

  const shareCurrentView = useCallback(async () => {
    const current = stateRef.current
    const href = buildGalleryHref(header.pathname, current, defaultPhotoId)
    const fullUrl = typeof window !== "undefined" ? `${window.location.origin}${href}` : href

    const modeLabel = current.view === "reel" ? ui.reelMode : ui.archiveMode
    const parts: string[] = [modeLabel]
    if (current.filter) {
      const g = groups.find((item) => item.id === current.filter)
      parts.push(current.filter === "live" ? ui.liveOnly : (g?.label ?? current.filter))
    }
    const idx = visible.findIndex((i) => i.key === current.photo)
    if (idx >= 0) parts.push(`${padIndex(idx + 1)}/${padIndex(visible.length)}`)
    if (current.layer === "depth") parts.push("3D")
    const summary = parts.join(" · ")

    let shared = false
    try {
      const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
      if (coarse && typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: header.title,
          text: summary,
          url: fullUrl,
        })
        shared = true
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl)
        shared = true
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          await navigator.clipboard.writeText(fullUrl)
          shared = true
        }
      } catch {
        shared = false
      }
    }

    if (!shared) return
    setShareNote(summary)
    if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current)
    shareTimerRef.current = window.setTimeout(() => setShareNote(null), 2600)
  }, [header.pathname, header.title, defaultPhotoId, ui, groups, visible])

  const latest = useRef({
    visible,
    activeIndex,
    state,
    groups,
    switchMode,
    selectFilter,
    commitState,
  })
  latest.current = {
    visible,
    activeIndex,
    state,
    groups,
    switchMode,
    selectFilter,
    commitState,
  }

  useWebMcpTools(
    () => [
      {
        name: "list_gallery_photos",
        description: "List the photos currently visible in the Crafter Station event gallery.",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "integer", minimum: 1, maximum: 200 },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        execute(input) {
          const cur = latest.current
          const limit =
            typeof input.limit === "number"
              ? Math.max(1, Math.min(200, Math.floor(input.limit)))
              : cur.visible.length
          return {
            total: cur.visible.length,
            view: cur.state.view,
            activeIndex: cur.activeIndex,
            activeKey: cur.visible[cur.activeIndex]?.key ?? null,
            photos: cur.visible.slice(0, limit).map((item, idx) => ({
              index: idx,
              key: item.key,
              alt: item.alt,
              tag: item.tag ?? null,
              src: item.src,
              live: item.live ?? null,
              depth: item.depth ?? null,
            })),
          }
        },
      },
      {
        name: "open_gallery_photo",
        description: "Open a specific photo in the fullscreen Enlarger view.",
        inputSchema: {
          type: "object",
          properties: {
            key: { type: "string" },
            index: { type: "integer", minimum: 0 },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute(input) {
          const cur = latest.current
          const key = typeof input.key === "string" ? input.key.trim() : ""
          const target = key
            ? cur.visible.find((item) => item.key === key)
            : typeof input.index === "number"
              ? cur.visible[Math.floor(input.index)]
              : undefined
          if (!target) return { ok: false, error: "Photo not found." }
          cur.switchMode("reel", target.key)
          return { ok: true, key: target.key, alt: target.alt }
        },
      },
      {
        name: "set_gallery_view",
        description:
          "Switch the gallery between 'reel' (fullscreen Enlarger) and 'archive' (contact sheet).",
        inputSchema: {
          type: "object",
          properties: {
            view: { type: "string", enum: ["reel", "archive"] },
          },
          required: ["view"],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute(input) {
          const mode = input.view === "archive" ? "archive" : "reel"
          latest.current.switchMode(mode)
          return { ok: true, view: mode }
        },
      },
      {
        name: "close_gallery_photo",
        description: "Return from the fullscreen Enlarger view to the Archive.",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute() {
          const wasReel = latest.current.state.view === "reel"
          latest.current.switchMode("archive")
          return { ok: true, closed: wasReel }
        },
      },
      {
        name: "set_gallery_parallax_view",
        description:
          "Switch live WebGPU <img-auto-parallax> photos between 'image' and 'depth' X-ray.",
        inputSchema: {
          type: "object",
          properties: {
            view: { type: "string", enum: ["image", "depth"] },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false },
        execute(input) {
          const next: GalleryLayer = input.view === "depth" ? "depth" : "image"
          latest.current.commitState({ layer: next }, { history: "replace", autoLive: false })
          const targets = Array.from(
            document.querySelectorAll<ImgAutoParallaxElement>(
              ".hr-stage-plate img-auto-parallax, img-auto-parallax",
            ),
          )
          for (const el of targets) {
            el.view = next
          }
          return { ok: true, view: next, updated: targets.length }
        },
      },
      ...(groups.length > 0
        ? [
            {
              name: "filter_gallery_event",
              description:
                "Filter the Crafter Station events gallery by event series ('all', 'live', or series ID).",
              inputSchema: {
                type: "object" as const,
                properties: {
                  event: {
                    type: "string",
                    enum: ["all", "live", ...groups.map((g) => g.id)],
                  },
                },
                required: ["event"],
                additionalProperties: false,
              },
              annotations: { readOnlyHint: false },
              execute(input: Record<string, unknown>) {
                const requested = typeof input.event === "string" ? input.event : ""
                if (requested === "all") {
                  latest.current.selectFilter(null)
                  return { ok: true, activeEvent: "all" }
                }
                latest.current.selectFilter(requested)
                return { ok: true, activeEvent: requested }
              },
            },
          ]
        : []),
    ],
    [groups],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return
      }
      const key = e.key.toLowerCase()
      if (key === "v") {
        e.preventDefault()
        switchMode(stateRef.current.view === "reel" ? "archive" : "reel")
        return
      }
      if (key === "c") {
        e.preventDefault()
        void shareCurrentView()
        return
      }
      if (groups.length > 0 && key >= "1" && key <= "9") {
        const g = groups[Number(key) - 1]
        if (g) {
          e.preventDefault()
          selectFilter(stateRef.current.filter === g.id ? null : g.id)
        }
        return
      }
      if (key === "0" && groups.length > 0) {
        e.preventDefault()
        selectFilter(null)
        return
      }

      if (stateRef.current.view !== "reel") return
      if (e.key === "Escape") {
        e.preventDefault()
        switchMode("archive")
      } else if (e.key === "ArrowLeft") {
        e.preventDefault()
        stepPhoto(-1)
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        stepPhoto(1)
      } else if (e.key === "Home" && visible[0]) {
        e.preventDefault()
        selectPhoto(visible[0].key)
      } else if (e.key === "End" && visible[visible.length - 1]) {
        e.preventDefault()
        selectPhoto(visible[visible.length - 1].key)
      } else if (key === "l") {
        e.preventDefault()
        replayLive()
      } else if (key === "d") {
        e.preventDefault()
        toggleDepthLayer()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [
    switchMode,
    shareCurrentView,
    groups,
    selectFilter,
    stepPhoto,
    selectPhoto,
    visible,
    replayLive,
    toggleDepthLayer,
  ])

  const handleTouchStart = useCallback((e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return
    const t = e.touches[0]
    swipeStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() }
  }, [])

  const handleTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLDivElement>) => {
      const start = swipeStartRef.current
      swipeStartRef.current = null
      if (!start || e.changedTouches.length !== 1) return
      const t = e.changedTouches[0]
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      if (Date.now() - start.time > 650) return

      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        stepPhoto(dx < 0 ? 1 : -1)
      } else if (dy > 84 && dy > Math.abs(dx) * 1.4) {
        switchMode("archive")
      }
    },
    [stepPhoto, switchMode],
  )

  const handleLinkClick = (action: () => void) => (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    action()
  }

  const filterHref = (nextFilter: string | null) => {
    const subset = filterGalleryItems(viewItems, nextFilter)
    const keep = state.photo && subset.some((i) => i.id === state.photo)
    return buildGalleryHref(
      header.pathname,
      {
        ...state,
        filter: nextFilter,
        photo: keep ? state.photo : (subset[0]?.id ?? null),
      },
      defaultPhotoId,
    )
  }

  const modeHref = (nextMode: GalleryMode) =>
    buildGalleryHref(
      header.pathname,
      {
        ...state,
        view: nextMode,
        photo: state.photo ?? visible[0]?.key ?? defaultPhotoId,
        layer: nextMode === "archive" ? "image" : state.layer,
      },
      defaultPhotoId,
    )

  const landscape = visible.filter((item) => item.width > item.height).length > visible.length / 2

  const unifiedBar = (
    <header className="hr-bar" data-mode={state.view}>
      <div className="hr-bar-left">
        <Link
          href={header.backHref}
          className="hr-bar-back station-label"
          aria-label={header.backLabel}
        >
          <span aria-hidden="true">←</span>
          <span>{header.backLabel}</span>
        </Link>
        <span className="hr-bar-stat station-label">
          {items.length} {ui.photosUnit}
          {liveCount > 0 ? ` · ${liveCount} Live` : ""}
        </span>
      </div>

      {groups.length > 0 || showLiveChip ? (
        <nav className="hr-bar-filters" aria-label={filterLabel ?? ui.eventLabel}>
          {groups.length > 0 ? (
            <>
              <a
                href={filterHref(null)}
                className="hr-bar-tab station-label"
                aria-current={state.filter === null ? "true" : undefined}
                onClick={handleLinkClick(() => selectFilter(null))}
              >
                <span>{allLabel ?? ui.all}</span>
                <span className="hr-bar-tab-n">{items.length}</span>
              </a>
              {groups.map((g) => (
                <a
                  key={g.id}
                  href={filterHref(g.id)}
                  className="hr-bar-tab station-label"
                  aria-current={state.filter === g.id ? "true" : undefined}
                  onClick={handleLinkClick(() => selectFilter(g.id))}
                >
                  <span>{g.label}</span>
                  <span className="hr-bar-tab-n">{g.count}</span>
                </a>
              ))}
            </>
          ) : null}
          {showLiveChip ? (
            <a
              href={filterHref(state.filter === "live" ? null : "live")}
              className="hr-bar-tab station-label"
              aria-current={state.filter === "live" ? "true" : undefined}
              onClick={handleLinkClick(() => selectFilter(state.filter === "live" ? null : "live"))}
            >
              <span className="hr-live-dot" aria-hidden="true" />
              <span>{ui.liveOnly}</span>
              <span className="hr-bar-tab-n">{liveCount}</span>
            </a>
          ) : null}
        </nav>
      ) : (
        <span className="hr-bar-spacer" />
      )}

      <div className="hr-bar-right">
        <button
          type="button"
          className={`hr-bar-share station-label${shareNote ? " is-copied" : ""}`}
          onClick={() => void shareCurrentView()}
          title={`${ui.shareView} (C)`}
        >
          <span>{shareNote ? ui.copiedView : ui.shareView}</span>
        </button>

        <nav className="hr-mode-switch" aria-label={ui.reelMode}>
          <a
            href={modeHref("reel")}
            className="hr-mode-link station-label"
            aria-current={state.view === "reel" ? "page" : undefined}
            onClick={handleLinkClick(() => switchMode("reel"))}
          >
            {ui.reelMode}
          </a>
          <a
            href={modeHref("archive")}
            className="hr-mode-link station-label"
            aria-current={state.view === "archive" ? "page" : undefined}
            onClick={handleLinkClick(() => switchMode("archive"))}
          >
            {ui.archiveMode}
          </a>
        </nav>
      </div>

      {shareNote ? (
        <output className="hr-share-toast station-label" aria-live="polite">
          {shareNote}
        </output>
      ) : null}
    </header>
  )

  return (
    <div ref={shellRef} className="hr-shell" data-view={state.view}>
      {unifiedBar}

      {state.view === "reel" && activeItem ? (
        <div ref={enlargerRef} tabIndex={-1} className="cr-wall-host">
          <KineticParallaxWall
            items={visible}
            activeIndex={activeIndex}
            locale={locale}
            layer={state.layer}
            autoLive={autoLive}
            replayToken={replayToken}
            livePhase={livePhase}
            ui={{
              replayLive: ui.replayLive,
              depthLoupe: ui.depthXray,
              colorWall: ui.showPhoto,
              openFull: ui.openFull,
              downloadLive: ui.downloadLive,
              prev: ui.prev,
              next: ui.next,
              close:
                locale === "es"
                  ? "Cerrar"
                  : locale === "pt"
                    ? "Fechar"
                    : locale === "zh"
                      ? "关闭"
                      : locale === "ja"
                        ? "閉じる"
                        : "Close",
              hint: ui.kbdHint,
            }}
            onSelectPhoto={selectPhoto}
            onStep={stepPhoto}
            onReplayLive={replayLive}
            onToggleDepth={toggleDepthLayer}
            onPhaseChange={setLivePhase}
          />
        </div>
      ) : null}

      <div className="hr-archive-surface" hidden={state.view === "reel"}>
        <ul className="hr-gallery" data-layout={landscape ? "landscape" : undefined}>
          {visible.map((item, i) => {
            const wide = item.width > item.height
            return (
              <li
                key={item.key}
                id={`photo-${item.key}`}
                data-archive-photo={item.key}
                data-flash={flashKey === item.key ? "true" : undefined}
                data-wide={wide ? "" : undefined}
              >
                <button
                  type="button"
                  className="hr-gallery-item"
                  style={vtKey === item.key ? { viewTransitionName: "cr-active-plate" } : undefined}
                  onClick={() => switchMode("reel", item.key)}
                  aria-label={item.alt}
                >
                  {item.stamp ? <EventStamp src={item.stamp.src} /> : null}
                  {item.tag ? (
                    <span className="hr-gallery-tag station-label">{item.tag}</span>
                  ) : null}
                  {item.live ? (
                    <span className="hr-gallery-live station-label">
                      <span className="hr-live-dot" aria-hidden="true" />
                      LIVE
                    </span>
                  ) : null}
                  <RecapImage
                    src={item.thumb}
                    depth={item.depth}
                    blur={item.blur}
                    alt={item.alt}
                    width={item.width}
                    height={item.height}
                    sizes={
                      landscape || wide
                        ? "(max-width: 760px) 100vw, 66vw"
                        : "(max-width: 760px) 50vw, 33vw"
                    }
                    priority={i < 3}
                    strength={0.025}
                    defocus={0.2}
                    refocus={false}
                    smoothing={200}
                  />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
