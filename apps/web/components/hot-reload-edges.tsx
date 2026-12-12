const maskUrl = (side: "left" | "right") => `url("/events/hot-reload/edge-${side}.svg")`

export function HotReloadEdges() {
  return (
    <>
      {(["left", "right"] as const).map((side) => {
        const mask = maskUrl(side)
        return (
          <div
            key={side}
            aria-hidden="true"
            className="hot-reload-edge"
            style={{ [side]: 0, maskImage: mask, maskRepeat: "repeat-y", WebkitMaskImage: mask, WebkitMaskRepeat: "repeat-y" }}
          />
        )
      })}
    </>
  )
}
