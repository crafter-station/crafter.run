"use client"

import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react"
import { RecapImage } from "@/components/hot-reload-recap-image"
import type { GalleryLayer } from "@/lib/gallery-view"

function prefersSaveData(): boolean {
  if (typeof navigator === "undefined") return false
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return Boolean(conn?.saveData)
}

export type LivePhase = "idle" | "playing" | "settled"

type LiveDepthFrameProps = {
  src: string
  depth?: string
  live?: string
  blur: string
  alt: string
  width: number
  height: number
  layer: GalleryLayer
  autoLive?: boolean
  replayToken: number
  viewTransitionName?: string
  onPhaseChange?: (phase: LivePhase) => void
  onReplayRequest?: () => void
}

export function LiveDepthFrame({
  src,
  depth,
  live,
  blur,
  alt,
  width,
  height,
  layer,
  autoLive = true,
  replayToken,
  viewTransitionName,
  onPhaseChange,
  onReplayRequest,
}: LiveDepthFrameProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const holdTimerRef = useRef<number | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [saveData, setSaveData] = useState(false)
  const [videoMounted, setVideoMounted] = useState(false)
  const [videoVisible, setVideoVisible] = useState(false)
  const [progress, setProgress] = useState(0)
  const [phase, setPhase] = useState<LivePhase>("idle")

  useEffect(() => {
    setSaveData(prefersSaveData())
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReducedMotion(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    onPhaseChange?.(phase)
  }, [phase, onPhaseChange])

  useEffect(() => {
    setVideoMounted(false)
    setVideoVisible(false)
    setProgress(0)

    if (!live || layer === "depth") {
      setPhase("settled")
      return
    }

    const explicitReplay = replayToken > 0
    if (!explicitReplay && (!autoLive || reducedMotion || saveData)) {
      setPhase("settled")
      return
    }

    setPhase("idle")
    const delay = explicitReplay ? 0 : 150
    const timer = window.setTimeout(() => {
      if (document.hidden) {
        setPhase("settled")
        return
      }
      setVideoMounted(true)
    }, delay)

    return () => window.clearTimeout(timer)
  }, [live, layer, autoLive, replayToken, reducedMotion, saveData])

  useEffect(() => {
    if (!videoMounted || !live) return
    const v = videoRef.current
    if (!v) return

    let cancelled = false

    const handlePlaying = () => {
      if (cancelled) return
      setVideoVisible(true)
      setPhase("playing")
    }

    const handleTimeUpdate = () => {
      if (cancelled || !v.duration || !Number.isFinite(v.duration)) return
      setProgress(Math.min(1, v.currentTime / v.duration))
    }

    const handleFinish = () => {
      if (cancelled) return
      setProgress(1)
      setVideoVisible(false)
      setPhase("settled")
      window.setTimeout(() => {
        if (!cancelled) {
          setVideoMounted(false)
          setProgress(0)
        }
      }, 250)
    }

    const handleVisibility = () => {
      if (document.hidden) {
        v.pause()
        handleFinish()
      }
    }

    v.addEventListener("playing", handlePlaying)
    v.addEventListener("timeupdate", handleTimeUpdate)
    v.addEventListener("ended", handleFinish)
    v.addEventListener("error", handleFinish)
    document.addEventListener("visibilitychange", handleVisibility)

    v.currentTime = 0
    const p = v.play()
    if (p && typeof p.catch === "function") p.catch(handleFinish)

    return () => {
      cancelled = true
      v.removeEventListener("playing", handlePlaying)
      v.removeEventListener("timeupdate", handleTimeUpdate)
      v.removeEventListener("ended", handleFinish)
      v.removeEventListener("error", handleFinish)
      document.removeEventListener("visibilitychange", handleVisibility)
      v.pause()
    }
  }, [videoMounted, live])

  const cancelHold = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current)
      holdTimerRef.current = null
    }
  }, [])

  const handlePointerDown = useCallback(() => {
    if (!live || !onReplayRequest || layer === "depth") return
    cancelHold()
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null
      onReplayRequest()
    }, 280)
  }, [live, onReplayRequest, layer, cancelHold])

  useEffect(() => cancelHold, [cancelHold])

  const frameStyle = {
    "--frame-ar": `${width} / ${height}`,
    "--frame-ar-num": String(width / height),
    ...(viewTransitionName ? { viewTransitionName } : {}),
  } as CSSProperties

  return (
    <div
      className="hr-stage-plate"
      data-orient={width >= height ? "landscape" : "portrait"}
      data-live={live ? "true" : undefined}
      data-phase={phase}
      data-layer={layer}
      style={frameStyle}
      onPointerDown={handlePointerDown}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onPointerLeave={cancelHold}
    >
      <RecapImage
        src={src}
        depth={depth}
        blur={blur}
        alt={alt}
        width={width}
        height={height}
        sizes="(max-width: 900px) 96vw, 68vw"
        priority
        strength={0.032}
        defocus={0.28}
        smoothing={240}
        view={layer === "depth" ? "depth" : "image"}
        className="hr-stage-parallax"
      />

      {videoMounted && live ? (
        <video
          ref={videoRef}
          className={`hr-stage-video${videoVisible ? " is-visible" : ""}`}
          src={live}
          muted
          playsInline
          preload="auto"
          tabIndex={-1}
        />
      ) : null}

      {live ? (
        <span
          className={`hr-stage-live-badge station-label${phase === "playing" ? " is-playing" : ""}`}
        >
          <span className="hr-live-dot" aria-hidden="true" />
          <span>{phase === "playing" ? "LIVE" : depth ? "LIVE · 3D" : "LIVE"}</span>
        </span>
      ) : depth ? (
        <span
          className={`hr-stage-live-badge station-label${layer === "depth" ? " is-depth" : ""}`}
        >
          <span>{layer === "depth" ? "DEPTH X-RAY" : "3D DEPTH"}</span>
        </span>
      ) : null}

      {videoMounted ? (
        <span className="hr-stage-progress" aria-hidden="true">
          <span className="hr-stage-progress-fill" style={{ transform: `scaleX(${progress})` }} />
        </span>
      ) : null}
    </div>
  )
}
