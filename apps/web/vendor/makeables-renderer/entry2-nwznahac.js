var _ = "#30382d",
  $ = 7.2
function j(T) {
  let P = T
  return () => {
    return ((P = (P * 1664525 + 1013904223) >>> 0), P / 4294967296)
  }
}
function J(T, P = 0.085) {
  let E = T?.lanyard,
    X = E?.print ?? "plain",
    Y = E?.accent ?? "none",
    B = 4096,
    A = Math.max(48, Math.round(4096 / ($ / (2 * P)))),
    V = document.createElement("canvas")
  ;((V.width = A), (V.height = 4096))
  let q = V.getContext("2d")
  if (!q) return
  let Z = E?.ink ?? "#f4f1e8"
  ;((q.fillStyle = T?.strap ?? _), q.fillRect(0, 0, A, 4096))
  let F = Y === "none" ? 0 : Math.round(4096 * (Y === "split" ? 0.2 : 0.17))
  if (F && Y === "split")
    ((q.fillStyle = E?.accentInk ?? "#f4f4f2"),
      q.beginPath(),
      q.moveTo(0, 0),
      q.lineTo(A, 0),
      q.lineTo(A, F * 0.55),
      q.lineTo(0, F),
      q.closePath(),
      q.fill())
  else if (F) {
    let D = j(41),
      N = 4,
      C = A * 0.06,
      K = (A - C * 5) / 4
    q.fillStyle = E?.accentInk ?? "#62c94a"
    for (let G = 0; G < 4; G++) {
      let Q = F * (0.55 + D() * 0.45)
      for (let O = C; O < Q; O += K + C * 0.9)
        if (D() > (O / Q) ** 3 * 0.9) q.fillRect(C + G * (K + C), O, K, K * 0.92)
    }
  }
  if (((q.fillStyle = Z), (q.strokeStyle = Z), X === "text")) {
    let D = E?.text || "MAKEABLES",
      N = E?.font === "script"
    ;(q.save(),
      q.translate(A / 2, 4096),
      q.rotate(-Math.PI / 2),
      (q.font = N
        ? `italic 400 ${A * 0.62}px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive`
        : `700 ${A * 0.5}px Inter, system-ui, sans-serif`),
      (q.textAlign = "center"),
      (q.textBaseline = "middle"))
    let C = E?.mark ? A * 0.7 : 0,
      K = q.measureText(D).width + C * 1.4 + A * 2.2
    for (let G = K / 2; G < 4096 - F; G += K) {
      if ((q.fillText(D, G + C * 0.7, 0), !C)) continue
      let Q = G - q.measureText(D).width / 2 - C * 0.3,
        O = C * 0.22
      ;((q.lineWidth = C * 0.16),
        q.beginPath(),
        q.roundRect(Q - C, -C / 2, C, C, O),
        q.stroke(),
        q.fillRect(Q - C * 0.78, -C * 0.08, C * 0.56, C * 0.16))
    }
    q.restore()
  } else if (X === "grid")
    for (let D = F + 8; D < 4096; D += A * 0.32)
      for (let N = A * 0.1; N < A * 0.9; N += A * 0.28) q.fillRect(N, D, A * 0.2, A * 0.22)
  else if (X === "diagonal") {
    q.lineWidth = A * 0.26
    for (let D = F; D < 4096 + A; D += A)
      (q.beginPath(), q.moveTo(-10, D + A * 0.55), q.lineTo(A + 10, D - A * 0.55), q.stroke())
  }
  return V
}
export { J as a }
