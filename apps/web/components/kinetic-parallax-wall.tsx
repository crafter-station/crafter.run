"use client"

import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { EventStamp } from "@/components/event-stamp"
import { RecapImage } from "@/components/hot-reload-recap-image"
import { LinkedInShare } from "@/components/linkedin-share"
import { LiveDepthFrame, type LivePhase } from "@/components/live-depth-frame"
import type { GalleryLayer } from "@/lib/gallery-view"
import type { Locale } from "@/lib/i18n"
import type { GalleryItem } from "@/lib/photo-gallery"

const LANE_SPEEDS_DESKTOP = [0.76, 1.24, 0.9, 1.32] as const
const LANE_SPEEDS_MOBILE = [0.85, 1.18] as const

type UiCopy = {
  replayLive: string
  depthLoupe: string
  colorWall: string
  openFull: string
  downloadLive: string
  prev: string
  next: string
  close: string
  hint: string
}

type Props = {
  items: readonly GalleryItem[]
  activeIndex: number
  locale: Locale
  layer: GalleryLayer
  autoLive: boolean
  replayToken: number
  livePhase: LivePhase
  ui: UiCopy
  onSelectPhoto: (key: string) => void
  onStep: (delta: number) => void
  onReplayLive: () => void
  onToggleDepth: () => void
  onPhaseChange: (phase: LivePhase) => void
}

export function KineticParallaxWall({
  items,
  activeIndex,
  locale,
  layer,
  autoLive,
  replayToken,
  livePhase,
  ui,
  onSelectPhoto,
  onStep,
  onReplayLive,
  onToggleDepth,
  onPhaseChange,
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [isCompact, setIsCompact] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [scrollPos, setScrollPos] = useState(0)
  const [tiltDeg, setTiltDeg] = useState(0)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [inspectOpen, setInspectOpen] = useState(false)

  const physRef = useRef({ pos: 0, vel: 0, dragging: false })
  const rafRef = useRef<number | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startY: number
    lastY: number
    lastTime: number
    moved: boolean
  } | null>(null)

  useEffect(() => {
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const mqWidth = window.matchMedia("(max-width: 900px)")
    const sync = () => {
      setReducedMotion(mqMotion.matches)
      setIsCompact(mqWidth.matches)
    }
    sync()
    mqMotion.addEventListener("change", sync)
    mqWidth.addEventListener("change", sync)
    return () => {
      mqMotion.removeEventListener("change", sync)
      mqWidth.removeEventListener("change", sync)
    }
  }, [])

  const laneCount = isCompact ? 2 : 4
  const laneSpeeds = isCompact ? LANE_SPEEDS_MOBILE : LANE_SPEEDS_DESKTOP

  // Distribute items across lanes in round-robin order with balanced visual rhythm
  const lanes = useMemo(() => {
    const cols: { item: GalleryItem; index: number }[][] = Array.from(
      { length: laneCount },
      () => [],
    )
    items.forEach((item, index) => {
      cols[index % laneCount].push({ item, index })
    })
    return cols
  }, [items, laneCount])

  const maxScroll = useMemo(() => {
    const maxColItems = Math.max(1, ...lanes.map((c) => c.length))
    return Math.max(420, (maxColItems - 1.5) * 330)
  }, [lanes])

  // Self-stopping kinetic physics loop (0 rAF at idle!)
  const wake = useCallback(() => {
    if (rafRef.current !== null) return
    const tick = () => {
      const p = physRef.current
      if (!p.dragging) {
        p.pos += p.vel
        p.vel *= 0.9
        if (Math.abs(p.vel) < 0.08) p.vel = 0

        // Soft elastic bounds
        if (p.pos < 0) {
          p.pos *= 0.78
          if (Math.abs(p.pos) < 0.5) p.pos = 0
        } else if (p.pos > maxScroll) {
          p.pos = maxScroll + (p.pos - maxScroll) * 0.78
          if (Math.abs(p.pos - maxScroll) < 0.5) p.pos = maxScroll
        }
      }

      const nextTilt = reducedMotion ? 0 : Math.max(-11, Math.min(11, p.vel * 0.24))
      setScrollPos(p.pos)
      setTiltDeg(nextTilt)

      const outOfBounds = p.pos < 0 || p.pos > maxScroll
      if (p.dragging || p.vel !== 0 || outOfBounds) {
        rafRef.current = window.requestAnimationFrame(tick)
      } else {
        setTiltDeg(0)
        rafRef.current = null
      }
    }
    rafRef.current = window.requestAnimationFrame(tick)
  }, [maxScroll, reducedMotion])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === "Escape" && inspectOpen) {
        e.preventDefault()
        e.stopPropagation()
        setInspectOpen(false)
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [inspectOpen])

  const handleWheel = useCallback(
    (e: ReactWheelEvent<HTMLDivElement>) => {
      if (inspectOpen) return
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      if (Math.abs(delta) < 0.5) return
      const p = physRef.current
      p.pos = Math.max(-120, Math.min(maxScroll + 120, p.pos + delta * 0.85))
      p.vel = Math.max(-46, Math.min(46, delta * 0.26))
      wake()
    },
    [inspectOpen, maxScroll, wake],
  )

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || inspectOpen) return
      if ((e.target as HTMLElement).closest(".cr-wall-dock, .cr-wall-minimap")) return
      e.currentTarget.setPointerCapture(e.pointerId)
      physRef.current.dragging = true
      physRef.current.vel = 0
      dragRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        lastY: e.clientY,
        lastTime: performance.now(),
        moved: false,
      }
      wake()
    },
    [inspectOpen, wake],
  )

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      const dy = e.clientY - drag.lastY
      if (Math.abs(e.clientY - drag.startY) > 6) drag.moved = true
      const now = performance.now()
      const dt = Math.max(8, now - drag.lastTime)
      physRef.current.pos = Math.max(
        -120,
        Math.min(maxScroll + 120, physRef.current.pos - dy * 1.1),
      )
      physRef.current.vel = Math.max(-46, Math.min(46, (-dy * 16) / dt))
      drag.lastY = e.clientY
      drag.lastTime = now
      wake()
    },
    [maxScroll, wake],
  )

  const handlePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      physRef.current.dragging = false
      dragRef.current = null
      wake()
    },
    [wake],
  )

  const jumpToRatio = useCallback(
    (ratio: number) => {
      physRef.current.pos = Math.max(0, Math.min(maxScroll, ratio * maxScroll))
      physRef.current.vel = 0
      setScrollPos(physRef.current.pos)
      wake()
    },
    [maxScroll, wake],
  )

  const openPlate = useCallback(
    (key: string) => {
      if (dragRef.current?.moved) return
      onSelectPhoto(key)
      setInspectOpen(true)
    },
    [onSelectPhoto],
  )

  const activeItem = items[activeIndex] ?? items[0]
  const spotlightItem = (hoveredKey ? items.find((i) => i.key === hoveredKey) : null) ?? activeItem
  if (!activeItem || !spotlightItem) return null

  const scrollProgress = Math.max(0, Math.min(1, scrollPos / Math.max(1, maxScroll)))

  return (
    <section
      className="cr-wall-shell"
      data-spotlight={hoveredKey ? "true" : undefined}
      data-depth-loupe={layer === "depth" ? "true" : undefined}
      aria-label="Muro Cinético 3D · Crafter Station"
    >
      <div
        ref={viewportRef}
        className="cr-wall-viewport"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="cr-wall-lanes"
          style={{ "--lane-count": String(laneCount) } as CSSProperties}
        >
          {lanes.map((col, colIdx) => {
            const speed = laneSpeeds[colIdx] ?? 1
            const baseOffset = (colIdx % 2) * -68
            const ty = baseOffset - scrollPos * speed
            const tz = reducedMotion ? 0 : colIdx % 2 === 0 ? 12 : -18
            const laneTilt = tiltDeg * (colIdx % 2 === 0 ? 1 : -0.75)

            return (
              <div
                key={`lane-${colIdx}`}
                className="cr-wall-lane"
                style={{
                  transform: `translate3d(0px, ${ty}px, ${tz}px) rotateX(${laneTilt}deg)`,
                }}
              >
                {col.map(({ item, index }) => {
                  const isSpot = hoveredKey === item.key
                  const showDepth = layer === "depth" && Boolean(item.depth)

                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`cr-wall-card${isSpot ? " is-spot" : ""}`}
                      style={{
                        aspectRatio: `${item.width} / ${item.height}`,
                      }}
                      onMouseEnter={() => {
                        setHoveredKey(item.key)
                        onSelectPhoto(item.key)
                      }}
                      onMouseLeave={() =>
                        setHoveredKey((prev) => (prev === item.key ? null : prev))
                      }
                      onClick={() => openPlate(item.key)}
                      aria-label={item.alt}
                    >
                      {isSpot && item.depth && !showDepth ? (
                        <RecapImage
                          src={item.thumb}
                          depth={item.depth}
                          blur={item.blur}
                          alt={item.alt}
                          width={item.width}
                          height={item.height}
                          sizes="32vw"
                          priority
                          strength={0.036}
                          defocus={0.22}
                          smoothing={180}
                          className="cr-wall-parallax"
                        />
                      ) : (
                        <img
                          src={showDepth && item.depth ? item.depth : item.thumb}
                          alt={item.alt}
                          width={item.width}
                          height={item.height}
                          className={`cr-wall-img${showDepth ? " is-depth" : ""}`}
                          loading={index < 8 ? "eager" : "lazy"}
                          decoding="async"
                        />
                      )}

                      {item.live && (isSpot || index === 0) && !showDepth ? (
                        <video
                          className="cr-wall-video"
                          src={item.live}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload="auto"
                          tabIndex={-1}
                        />
                      ) : null}

                      {item.stamp && index % 6 === 0 ? <EventStamp src={item.stamp.src} /> : null}

                      <span className="cr-wall-index station-label">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      {item.live ? (
                        <span className="cr-wall-live station-label">
                          <span className="hr-live-dot" aria-hidden="true" />
                          LIVE
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>

        {/* Right-edge Event Minimap Scrubber */}
        <aside className="cr-wall-minimap" aria-label="Progreso del muro">
          <div className="cr-minimap-track">
            <span className="cr-minimap-thumb" style={{ top: `${scrollProgress * 78}%` }} />
            {items.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                className={`cr-minimap-pip${item.key === spotlightItem.key ? " is-active" : ""}`}
                onClick={() => {
                  onSelectPhoto(item.key)
                  jumpToRatio(idx / Math.max(1, items.length - 1))
                }}
                aria-label={`Ir a foto ${idx + 1}`}
              />
            ))}
          </div>
        </aside>

        {/* Bottom Station Telemetry Dock (>= 14px Crafter Sans, soft surfaces) */}
        <div className="cr-wall-dock">
          <div className="cr-wall-caption-wrap">
            <span className="cr-wall-kicker station-label">
              {spotlightItem.tag ? `${spotlightItem.tag} · ` : ""}
              {layer === "depth" ? "DEPTH LOUPE · 3D" : ui.hint}
            </span>
            <p className="cr-wall-caption">{spotlightItem.alt}</p>
          </div>

          <div className="cr-wall-controls">
            <button
              type="button"
              className={`cr-wall-pill station-label${layer === "depth" ? " is-active" : ""}`}
              onClick={onToggleDepth}
            >
              <span>{layer === "depth" ? ui.colorWall : ui.depthLoupe}</span>
              <kbd>D</kbd>
            </button>

            <button
              type="button"
              className="cr-wall-pill cr-wall-primary station-label"
              onClick={() => setInspectOpen(true)}
            >
              {ui.openFull} ↗
            </button>
          </div>
        </div>
      </div>

      {/* Focused Station Inspection Sheet */}
      {inspectOpen ? (
        <div
          className="cr-inspect-modal"
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.alt}
        >
          <button
            type="button"
            className="cr-inspect-backdrop"
            onClick={() => setInspectOpen(false)}
            aria-label={ui.close}
          />
          <div className="cr-inspect-card">
            <div className="cr-inspect-bar">
              <span className="station-label">
                {activeItem.tag ? `${activeItem.tag} · ` : ""}
                {String(activeIndex + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
              </span>
              <div className="cr-wall-controls">
                <button
                  type="button"
                  className="cr-wall-pill station-label"
                  onClick={() => onStep(-1)}
                  aria-label={ui.prev}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="cr-wall-pill station-label"
                  onClick={() => onStep(1)}
                  aria-label={ui.next}
                >
                  →
                </button>
                <button
                  type="button"
                  className="cr-wall-pill station-label"
                  onClick={() => setInspectOpen(false)}
                >
                  {ui.close} ×
                </button>
              </div>
            </div>

            <div className="cr-inspect-well">
              <LiveDepthFrame
                key={`wall-inspect-${activeItem.key}`}
                src={activeItem.src}
                depth={activeItem.depth}
                live={activeItem.live}
                blur={activeItem.blur}
                alt={activeItem.alt}
                width={activeItem.width}
                height={activeItem.height}
                layer={layer}
                autoLive={autoLive}
                replayToken={replayToken}
                onPhaseChange={onPhaseChange}
                onReplayRequest={onReplayLive}
              />
            </div>

            <div className="cr-inspect-foot">
              <p className="cr-inspect-caption">{activeItem.alt}</p>
              <div className="cr-wall-controls">
                {activeItem.live ? (
                  <button
                    type="button"
                    className={`cr-wall-pill station-label${livePhase === "playing" ? " is-active" : ""}`}
                    onClick={onReplayLive}
                  >
                    <span className="hr-live-dot" aria-hidden="true" />
                    <span>{ui.replayLive}</span>
                    <kbd>L</kbd>
                  </button>
                ) : null}
                {activeItem.depth ? (
                  <button
                    type="button"
                    className={`cr-wall-pill station-label${layer === "depth" ? " is-active" : ""}`}
                    onClick={onToggleDepth}
                  >
                    <span>{layer === "depth" ? ui.colorWall : ui.depthLoupe}</span>
                    <kbd>D</kbd>
                  </button>
                ) : null}
                <a
                  className="cr-wall-pill cr-wall-primary station-label"
                  href={activeItem.src}
                  target="_blank"
                  rel="noreferrer"
                >
                  {ui.openFull} ↗
                </a>
                {activeItem.live ? (
                  <a
                    className="cr-wall-pill station-label"
                    href={activeItem.live}
                    download={`crafter-${activeItem.key}-live.mp4`}
                  >
                    {ui.downloadLive} ↓
                  </a>
                ) : null}
                {activeItem.share ? (
                  <LinkedInShare
                    id={`wall-${activeItem.key}`}
                    locale={locale}
                    text={activeItem.share}
                    image={{ path: activeItem.src, alt: activeItem.alt }}
                    className="hr-lightbox-share station-label"
                  />
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
