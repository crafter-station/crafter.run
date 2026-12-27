"use client"

import type { ImgAutoParallaxElement } from "img-auto-parallax"
import { type CSSProperties, useEffect, useRef, useState } from "react"

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "img-auto-parallax": React.DetailedHTMLProps<
        React.HTMLAttributes<ImgAutoParallaxElement>,
        ImgAutoParallaxElement
      > & {
        src?: string
        "src-depth"?: string
        alt?: string
        width?: number | string
        height?: number | string
        sizes?: string
        loading?: "eager" | "lazy"
        decoding?: "async" | "auto" | "sync"
        fetchpriority?: "high" | "low" | "auto"
        strength?: number | string
        "focus-depth"?: number | string
        defocus?: number | string
        refocus?: boolean
        smoothing?: number | string
        trigger?: string
        idle?: "none" | "sway"
        view?: "image" | "depth"
        disabled?: boolean
      }
    }
  }
}

let definePromise: Promise<unknown> | null = null

function ensureParallaxDefined() {
  if (typeof window === "undefined") return Promise.resolve()
  definePromise ??= import("img-auto-parallax/define")
  return definePromise
}

type RecapImageProps = {
  src: string
  depth?: string
  blur: string
  alt: string
  width: number
  height: number
  sizes: string
  priority?: boolean
  className?: string
  strength?: number
  defocus?: number
  refocus?: boolean
  smoothing?: number
  trigger?: string
  idle?: "none" | "sway"
  view?: "image" | "depth"
}

export function RecapImage({
  src,
  depth,
  blur,
  alt,
  width,
  height,
  sizes,
  priority,
  className,
  strength = 0.035,
  defocus = 0.35,
  refocus = true,
  smoothing = 260,
  trigger = "auto",
  idle = "none",
  view = "image",
}: RecapImageProps) {
  const ref = useRef<ImgAutoParallaxElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReducedMotion(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let cancelled = false
    setLoaded(false)

    const markLoaded = () => {
      if (!cancelled) setLoaded(true)
    }

    el.addEventListener("load", markLoaded)
    el.addEventListener("parallax-ready", markLoaded)
    el.addEventListener("error", markLoaded)

    void ensureParallaxDefined().then(() => {
      if (cancelled) return
      el.refocus = refocus
      el.disabled = reducedMotion
      if (el.complete && el.naturalWidth > 0) setLoaded(true)
    })

    return () => {
      cancelled = true
      el.removeEventListener("load", markLoaded)
      el.removeEventListener("parallax-ready", markLoaded)
      el.removeEventListener("error", markLoaded)
    }
  }, [src, refocus, reducedMotion])

  const style = {
    backgroundImage: `url(${blur})`,
    "--hr-img-w": String(width),
    "--hr-img-h": String(height),
  } as CSSProperties

  return (
    <span
      className={`hr-recap-image ${className ?? ""}`}
      style={style}
      data-loaded={loaded ? "" : undefined}
    >
      <img-auto-parallax
        ref={ref}
        src={src}
        src-depth={depth}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        loading={priority ? undefined : "lazy"}
        decoding="async"
        fetchpriority={priority ? "high" : undefined}
        strength={strength}
        focus-depth="0.5"
        defocus={defocus}
        refocus={refocus || undefined}
        smoothing={smoothing}
        trigger={trigger}
        idle={idle}
        view={view}
        disabled={reducedMotion || undefined}
      />
    </span>
  )
}
