import {
  $ as oB,
  A as pB,
  B as WB,
  C as TB,
  D as BB,
  E as s,
  M as g,
  O as cB,
  R as dB,
  T as I,
  U as nB,
  V as hB,
  W as sB,
  X as LB,
  _ as rB,
  aa as aB,
  b as yB,
  d as mB,
  f as wB,
  i as OB,
  j as QB,
  m as FB,
  o as xB,
  p as r,
  q as qB,
  r as bB,
  s as uB,
  u as gB,
  w as lB,
  x as CB,
  z as e,
} from "./entry2-19hncws6.js"
import { ba as vB } from "./entry2-hr21v5qn.js"
import { ea as zB, fa as fB, ga as kB } from "./entry2-tqhcj7s1.js"
import "./entry2-73q8pw6v.js"
function KG(G, Y, K, J, B, N = 0) {
  let Z = 1 - ((2 * Y) / J) ** 2
  if (G === "backing") {
    let H = 1 - Math.abs((2 * K) / B)
    return (
      0.006 * Math.sin(Y * 9 + K * 2) * Math.cos(K * 7) +
      0.004 * Math.sin(Y * 23) * H +
      0.02 * N * H * Z
    )
  }
  if (G === "roller-up") {
    let H = (K + B / 2) / B
    return 0.012 * Z + 0.03 * N * H * H
  }
  if (G === "stage-backdrop") {
    let H = 1 - Math.abs((2 * K) / B)
    return 0.008 * Math.sin(Y * 5 + K * 2) * Math.cos(K * 4) + 0.03 * N * H * Z
  }
  if (G === "popup-wall") return -0.35 * ((2 * Y) / J) ** 2
  if (G === "hanging-banner") {
    let H = (B / 2 - K) / B
    return 0.01 * Z + 0.06 * N * H * H
  }
  if (G === "feather-flag") {
    let H = (Y + J / 2) / J
    return 0.05 * H * Math.sin(K * 3 + 1) + 0.08 * N * H * H
  }
  if (G === "table-throw") return 0.004 * Math.sin(Y * 14) * ((B / 2 - K) / B)
  return 0
}
function iB(G, Y) {
  return { offset: G / Y, repeat: 1 / Y }
}
function M(G, Y) {
  let K = new e(G, Y)
  return ((K.castShadow = K.receiveShadow = !0), K)
}
function O(G, Y, K, J, B = 0, N = 0, Z = 0) {
  let H = M(new BB(G, Y, K), J)
  return (H.position.set(B, N, Z), H)
}
function NG(G, Y) {
  let K = new r(),
    J = Y.width / 100,
    B = Y.height / 100,
    N = new I({ color: "#c9ccd1", metalness: 1, roughness: 0.28 }),
    Z = new I({ color: "#1f2024", metalness: 0.7, roughness: 0.4 }),
    H = [],
    C = [],
    W = (L) => {
      let E = new nB(L)
      return (C.push(E), E)
    },
    U = (L, E) => {
      let P = M(L.geometry, new I({ color: E, roughness: 0.85, side: mB }))
      L.add(P)
    }
  if (G === "totem") {
    let L = (Y.depth ?? Y.width) / 100,
      E = Y.panels ?? 4,
      V = new I({ color: "#faf8f3", roughness: 0.6 }),
      o = [1, 3, -1, -1, 0, 2].map((l) => {
        if (l < 0) return V
        let p = W({ roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4 })
        return ((p.userData.panel = iB(l, E)), p)
      })
    return (
      K.add(f(M(new BB(J, B, L), o), 0, 0.04 + B / 2, 0)),
      K.add(O(J + 0.03, 0.04, L + 0.03, Z, 0, 0.02, 0)),
      K.add(O(J + 0.01, 0.012, L + 0.01, Z, 0, 0.04 + B + 0.006, 0)),
      { group: K, sheets: H, prints: C, width: J, height: B + 0.04 }
    )
  }
  if (G === "roller-up") {
    let E = M(new g(J, B, 48, 96), W({ roughness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4 }))
    ;((E.position.y = 0.11 + B / 2 - 0.04),
      H.push(E),
      U(E, "#e9e7e2"),
      K.add(E, O(J + 0.04, 0.11, 0.1, N, 0, 0.07, 0)))
    let P = M(new s(0.012, 0.012, J + 0.02, 24), N)
    ;((P.rotation.z = Math.PI / 2),
      K.add(f(P, 0, 0.11 + B - 0.035, 0.005)),
      K.add(f(M(new s(0.008, 0.008, B, 16), Z), 0, 0.11 + B / 2 - 0.04, -0.03)))
    for (let V of [-1, 1]) {
      let A = O(0.04, 0.02, 0.42, N, V * (J / 2 - 0.08), 0.012, 0)
      ;((A.rotation.y = V * 0.12), K.add(A))
    }
    return { group: K, sheets: H, prints: C, width: J, height: B + 0.11 }
  }
  let T = QG(G, Y, { width: J, height: B, alu: N, frame: Z, print: W, reverse: U, sheets: H })
  if (T) return { group: T.group, sheets: H, prints: C, width: T.width ?? J, height: T.height }
  let Q = 0.08,
    $ = 0.035,
    F = M(
      new g(J, B, 120, 90),
      W({ roughness: 0.82, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new qB("#ffffff") }),
    )
  ;((F.position.y = Q + B / 2), H.push(F), U(F, "#2a2a2e"), K.add(F))
  for (let L of [Q, Q + B]) K.add(O(J + $, $, $, Z, 0, L, -0.03))
  for (let L of [-J / 2, 0, J / 2])
    (K.add(O($, B, $, Z, L, Q + B / 2, -0.03)), K.add(O(0.05, 0.02, 0.55, Z, L, 0.01, -0.03)))
  return { group: K, sheets: H, prints: C, width: J, height: B + Q }
}
function f(G, Y, K, J) {
  return (G.position.set(Y, K, J), G)
}
function VB(G, Y, K) {
  let J = G.geometry,
    { width: B, height: N } = J.parameters,
    Z = J.attributes.position
  for (let H = 0; H < Z.count; H++) Z.setZ(H, KG(Y, Z.getX(H), Z.getY(H), B, N, K))
  ;((Z.needsUpdate = !0), J.computeVertexNormals())
}
var h = { roughness: 0.4, clearcoat: 0.2, clearcoatRoughness: 0.4 },
  t = { roughness: 0.82, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new qB("#ffffff") }
function j(G, Y, K, J, B = !1, N = "#e9e7e2") {
  let Z = M(new g(Y, K, B ? 64 : 1, B ? 96 : 1), G.print(J))
  if (B) G.sheets.push(Z)
  return (G.reverse(Z, N), Z)
}
function QG(G, Y, K) {
  let { width: J, height: B, alu: N, frame: Z } = K,
    H = new r(),
    C = (U, T) => {
      return ((U.userData.panel = iB(T, Y.panels ?? 1)), U)
    },
    W = (U) => {
      if (Y.shape) U.userData.cut = !0
      return U
    }
  if (G === "stage-backdrop") {
    let U = j(K, J, B, t, !0, "#2a2a2e")
    W(U.material)
    let T = 0.4
    ;(U.position.set(0, T + B / 2 + 0.05, 0), H.add(U))
    for (let $ of [T + 0.05, T + B + 0.05]) H.add(O(J + 0.04, 0.04, 0.04, Z, 0, $, -0.04))
    for (let $ of [-J / 2, -J / 6, J / 6, J / 2])
      H.add(O(0.04, B + T, 0.04, Z, $, (B + T) / 2, -0.04))
    let Q = new I({ color: "#2b2b2f", roughness: 0.7 })
    return (H.add(O(J * 0.9, T, 2, Q, 0, T / 2, 1.05)), { group: H, height: B + T + 0.05 })
  }
  if (G === "entrance-arch") {
    let U = j(K, J, B, h, !1, "#3a3a40")
    ;(W(U.material), U.position.set(0, B / 2, (Y.depth ?? 40) / 200), H.add(U))
    for (let T of [-1, 1]) H.add(O(0.12, 0.05, 0.6, Z, T * (J / 2 - J * 0.085), 0.025, 0))
    return { group: H, height: B }
  }
  if (G === "hanging-banner") {
    let Q = j(K, J, B, t, !0, "#d9d6cf")
    ;(W(Q.material), (Q.position.y = 1.1 + B / 2))
    let $ = M(new s(0.012, 0.012, J + 0.12, 16), N)
    ;(($.rotation.z = Math.PI / 2), H.add(Q, f($, 0, 1.1 + B + 0.01, 0)))
    for (let F of [-1, 1]) H.add(O(0.004, 0.7, 0.004, Z, F * (J / 2), 1.1 + B + 0.35, 0))
    return { group: H, height: 1.1 + B + 0.7 }
  }
  if (G === "feather-flag") {
    let U = j(K, J, B, t, !0, "#d9d6cf")
    W(U.material)
    let T = 0.12
    ;(U.position.set(J / 2, T + B / 2, 0),
      H.add(U),
      H.add(f(M(new s(0.012, 0.016, B + 0.2, 12), N), 0, T + B / 2, 0)))
    for (let $ = 0; $ < 4; $++) {
      let F = O(0.02, 0.02, 0.5, Z, 0, 0.02, 0)
      ;((F.rotation.y = ($ * Math.PI) / 2 + Math.PI / 4), H.add(F))
    }
    let Q = new r()
    return (Q.add(H), (H.position.x = -J / 2), { group: Q, height: B + T + 0.1 })
  }
  if (G === "podium-front" || G === "registration-counter") {
    let U = G === "podium-front",
      T = U ? 0.45 : 0.6,
      Q = new I({ color: "#2b2b2f", roughness: 0.6 }),
      $ = K.print(h)
    H.add(f(M(new BB(J, B, T), [Q, Q, Q, Q, $, Q]), 0, B / 2, 0))
    let F = new I({ color: "#f2efe8", roughness: 0.5 })
    if (U) {
      let L = O(J + 0.08, 0.025, T * 0.8, F, 0, B + 0.06, -0.02)
      ;((L.rotation.x = 0.25), H.add(L))
    } else H.add(O(J + 0.1, 0.04, T + 0.12, F, 0, B + 0.02, 0.02))
    return { group: H, height: B + 0.1 }
  }
  if (G === "table-throw") {
    let T = new I({ color: "#efece6", roughness: 0.9 })
    H.add(O(J, 0.02, 0.76, T, 0, B, 0))
    for (let $ of [-1, 1]) H.add(O(0.01, B, 0.76, T, $ * (J / 2), B / 2, 0))
    H.add(O(J, B, 0.01, T, 0, B / 2, -0.38))
    let Q = j(K, J, B, t, !0, "#d9d6cf")
    return (Q.position.set(0, B / 2, 0.386), H.add(Q), { group: H, height: B + 0.05 })
  }
  if (G === "popup-wall") {
    let U = j(K, J, B, t, !0, "#2a2a2e")
    ;((U.position.y = 0.05 + B / 2), H.add(U))
    for (let T of [-1, 0, 1]) H.add(O(0.08, 0.05, 0.4, Z, T * (J / 2 - 0.1), 0.025, -0.35 * T * T))
    return { group: H, height: B + 0.05 }
  }
  if (G === "wayfinding") {
    ;(H.add(f(M(new s(0.02, 0.02, 2.1, 16), Z), 0, 1.05, 0)),
      H.add(O(0.4, 0.03, 0.4, Z, 0, 0.015, 0)))
    for (let T of [0, 1]) {
      let Q = j(K, J, B, h, !1, "#3a3a40")
      ;(C(Q.material, T),
        W(Q.material),
        Q.position.set(T ? -J / 2 + 0.02 : J / 2 - 0.02, 1.9000000000000001 - T * (B + 0.12), 0.03),
        H.add(Q))
    }
    return { group: H, height: 2.1, width: J * 2 }
  }
  if (G === "venue-map") {
    let Q = new I({ color: "#2b2b2f", roughness: 0.6 }),
      $ = K.print(h)
    H.add(f(M(new BB(J, B, 0.03), [Q, Q, Q, Q, $, Q]), 0, 0.9 + B / 2, 0))
    for (let F of [-1, 1])
      (H.add(O(0.04, 0.9 + B * 0.6, 0.04, Z, F * (J / 2 - 0.08), (0.9 + B * 0.6) / 2, -0.04)),
        H.add(O(0.06, 0.02, 0.4, Z, F * (J / 2 - 0.08), 0.01, -0.04)))
    return { group: H, height: 0.9 + B }
  }
  if (G === "room-sign") {
    let U = new I({ color: "#cdbfa9", roughness: 0.7 }),
      T = new I({ color: "#b5a68e", roughness: 0.7 })
    ;(H.add(O(1, 2.2, 0.06, T, 0, 1.1, -0.02)),
      H.add(O(0.88, 2.1, 0.05, U, 0, 1.05, 0)),
      H.add(f(M(new cB(0.025, 16, 12), N), 0.34, 1, 0.04)))
    let Q = j(K, J, B, h, !1, "#3a3a40")
    return (Q.position.set(0, 1.55, 0.03), H.add(Q), { group: H, height: 2.2, width: 1 })
  }
  if (G === "floor-vinyl") {
    let U = j(K, J, B, { roughness: 0.55 }, !1, "#cfcac0")
    ;(W(U.material), (U.rotation.x = -Math.PI / 2), (U.position.y = 0.002))
    let T = new I({ color: "#d8d3c8", roughness: 0.85 }),
      Q = M(new g(J * 3, J * 3), T)
    return ((Q.rotation.x = -Math.PI / 2), H.add(Q, U), { group: H, height: 0.01 })
  }
  if (G === "table-tent") {
    let Q = new I({ color: "#c9b48f", roughness: 0.6 })
    H.add(O(J * 2.2, 0.02, B * 2, Q, 0, 0.01, 0))
    for (let $ of [0, 1]) {
      let F = j(K, J, B, h, !1, "#f2efe8")
      C(F.material, $)
      let L = $ ? -1 : 1
      ;(F.rotation.set(-L * 0.28, $ ? Math.PI : 0, 0),
        F.position.set(0, 0.02 + (B / 2) * Math.cos(0.28), L * (B / 2) * Math.sin(0.28)),
        H.add(F))
    }
    return { group: H, height: 0.02 + B, width: J * 1.6 }
  }
  return
}
function OG(G, Y, K, J, B, N, Z, H) {
  let C = K.document?.product
  if (!fB(C)) throw Error("Signage scenes need a signage design.")
  let W = C,
    U = kB({ product: W }),
    T = U.signage
  if (!T) throw Error(`${U.label} has no physical size.`)
  let Q = !1,
    $ = !1,
    F = 0,
    L = 0,
    E = 0,
    P = !0,
    V = Y,
    A,
    o,
    l,
    p,
    GB = new AbortController(),
    AB = new AbortController(),
    EB = window.matchMedia("(prefers-reduced-motion: reduce)"),
    tB = N || new URLSearchParams(window.location.search).has("still"),
    HB = () => V.motion && !V.flat && !EB.matches && !tB,
    m = new bB(),
    S = new sB(30, 1, 0.05, 60),
    D = NG(W, T),
    RB =
      {
        totem: -0.55,
        "roller-up": -0.18,
        "entrance-arch": -0.3,
        "podium-front": -0.35,
        "registration-counter": -0.3,
        "table-throw": -0.3,
        "venue-map": -0.25,
        wayfinding: -0.35,
        "table-tent": -0.6,
        "feather-flag": -0.3,
      }[W] ?? 0,
    c = TG(new uB().setFromObject(D.group), T)
  ;((c.visible = Boolean(Y.measures)), D.group.add(c), (D.group.rotation.y = RB), m.add(D.group))
  let UB = new e(new g(60, 60), new dB({ opacity: 0.22 }))
  ;((UB.rotation.x = -Math.PI / 2), (UB.receiveShadow = !0), m.add(UB))
  let k = new LB("#fff6ea", 2.2)
  ;(k.position.set(-3, 6, 5),
    (k.castShadow = !0),
    k.shadow.mapSize.set(2048, 2048),
    (k.shadow.radius = 6),
    (k.shadow.bias = -0.0004))
  let JB = Math.max(D.width, D.height) * 1.4
  Object.assign(k.shadow.camera, { left: -JB, right: JB, top: JB, bottom: -JB, near: 0.5, far: 20 })
  let XB = new LB("#e8f0ff", 0.6)
  ;(XB.position.set(4, 2, 3), m.add(k, XB, new hB("#ffffff", "#8a8072", 0.45)))
  let v = 0,
    w = 0,
    x = 0,
    d = 0,
    z = null,
    YB = 0,
    DB = (_) => {
      if (Q) return
      ;(PB(), H(_ instanceof Error ? _.message : "Could not start the signage preview."))
    }
  function ZB() {
    if (!A || Q) return
    let _ = G.getBoundingClientRect(),
      R = N ? 1440 : Math.max(1, _.width),
      q = N ? 1440 : Math.max(1, _.height)
    ;(A.setSize(R, q, !1), (S.aspect = R / q))
    let X = QB.degToRad(S.fov)
    if (W === "floor-vinyl") {
      let u = ((D.width / Math.min(1, S.aspect)) * 1.35) / 2 / Math.tan(X / 2)
      ;(S.position.set(0, u * 0.85, u * 0.55), S.lookAt(0, 0, 0))
    } else {
      let u =
        (Math.max(D.height, D.width / S.aspect) * (c.visible ? 1.55 : 1.25)) / 2 / Math.tan(X / 2)
      ;(S.position.set(0, D.height * 0.55, u), S.lookAt(0, D.height * 0.48, 0))
    }
    ;(S.updateProjectionMatrix(), KB())
  }
  function KB() {
    if (A && $ && !Q) A.render(m, S)
  }
  let eB = () => z === null && Math.abs(v) + Math.abs(w) + Math.abs(x) + Math.abs(d) < 0.0001
  function MB(_) {
    if (((F = 0), Q || document.hidden || !P || V.active === !1)) return
    let R = Math.min((_ - (L || _)) / 1000, 0.05)
    if (((L = _), !HB() || V.flat)) v = w = x = d = 0
    else {
      let q = Math.max(1, Math.ceil(R * 120)),
        X = R / q
      for (let b = 0; b < q; b++) {
        if (z === null) w += (-v * 14 - w * 5) * X
        ;((v += w * X), (d += (-x * 60 - d * 3.2 - w * 4) * X), (x += d * X))
      }
      x = QB.clamp(x, -1, 1)
    }
    D.group.rotation.y = RB + v
    for (let q of D.sheets) VB(q, W, x)
    if ((KB(), !eB())) F = requestAnimationFrame(MB)
  }
  function a() {
    if (!Q && $ && !F && !document.hidden && P && V.active !== !1)
      ((L = 0), (F = requestAnimationFrame(MB)))
  }
  function NB() {
    if (z !== null && G.hasPointerCapture(z)) G.releasePointerCapture(z)
    ;((z = null), (G.style.cursor = "grab"))
  }
  function BG(_) {
    if (_.button !== 0 || !HB()) return
    ;((z = _.pointerId),
      (YB = _.clientX),
      G.setPointerCapture(z),
      (G.style.cursor = "grabbing"),
      a())
  }
  function GG(_) {
    if (z !== _.pointerId) return
    let R = G.getBoundingClientRect(),
      q = ((_.clientX - YB) / R.width) * Math.PI
    YB = _.clientX
    let X = QB.clamp(v + q, -1.2, 1.2)
    ;((w = (X - v) * 60), (v = X), a())
  }
  function _B() {
    if ((NB(), (L = 0), F)) cancelAnimationFrame(F)
    ;((F = 0), a())
  }
  async function IB(_) {
    let R = ++E
    ;(GB.abort(), (GB = new AbortController()))
    let q = GB.signal,
      X = await vB(_, "front", q)
    if (Q || R !== E || q.aborted) throw new DOMException("Aborted", "AbortError")
    let b = zB(U),
      u = b ? UG(X, b, U.width, U.height) : void 0
    for (let y of D.prints) {
      let i = new TB(X)
      ;((i.colorSpace = OB), (i.anisotropy = A?.capabilities.getMaxAnisotropy() ?? 1))
      let n = y.userData.panel
      if (n) (i.repeat.set(n.repeat, 1), i.offset.set(n.offset, 0))
      if ((y.map?.dispose(), (y.map = i), u && y.userData.cut)) {
        let $B = new TB(u)
        if (n) ($B.repeat.set(n.repeat, 1), $B.offset.set(n.offset, 0))
        ;(y.alphaMap?.dispose(), (y.alphaMap = $B), (y.alphaTest = 0.5))
      }
      y.needsUpdate = !0
    }
    KB()
  }
  async function HG() {
    ;((A = new oB({
      canvas: G,
      alpha: !0,
      antialias: !0,
      powerPreference: "high-performance",
      preserveDrawingBuffer: N,
    })),
      A.setPixelRatio(N ? 1 : Math.min(window.devicePixelRatio, 2)),
      A.setClearColor(0, 0),
      (A.shadowMap.enabled = !0),
      (A.shadowMap.type = yB),
      (A.toneMapping = wB),
      (A.toneMappingExposure = 0.85))
    let _ = new rB(A),
      R = new aB()
    ;((o = _.fromScene(R, 0.04)),
      (m.environment = o.texture),
      (m.environmentIntensity = 0.45),
      R.dispose(),
      _.dispose())
    for (let q of D.sheets) VB(q, W, 0)
    if ((await IB(K), Q)) return
    if ((($ = !0), ZB(), !N)) {
      ;((l = new ResizeObserver(ZB)),
        l.observe(G),
        (p = new IntersectionObserver(([X]) => {
          ;((P = X.isIntersecting), _B())
        })),
        p.observe(G))
      let q = AB.signal
      ;(G.addEventListener("pointerdown", BG, { signal: q }),
        G.addEventListener("pointermove", GG, { signal: q }))
      for (let X of ["pointerup", "pointercancel", "lostpointercapture"])
        G.addEventListener(X, NB, { signal: q })
      if (
        (G.addEventListener("webglcontextlost", () => DB(Error("The graphics context was lost.")), {
          signal: q,
        }),
        document.addEventListener("visibilitychange", _B, { signal: q }),
        EB.addEventListener("change", _B, { signal: q }),
        (G.style.cursor = "grab"),
        HB())
      )
        d = 1.4
      a()
    }
    ;((G.dataset.side = "front"), (G.dataset.facing = "1"), Z())
  }
  function PB() {
    if (Q) return
    ;((Q = !0),
      E++,
      NB(),
      GB.abort(),
      AB.abort(),
      cancelAnimationFrame(F),
      l?.disconnect(),
      p?.disconnect(),
      c.traverse((_) => {
        if (!(_ instanceof WB || _ instanceof CB)) return
        ;(_.geometry.dispose(), _.material.map?.dispose(), _.material.dispose())
      }),
      m.traverse((_) => {
        if (!(_ instanceof e)) return
        _.geometry.dispose()
        for (let R of [_.material].flat()) (R.map?.dispose(), R.dispose())
      }),
      o?.dispose(),
      k.shadow.dispose(),
      A?.dispose())
  }
  return (
    HG().catch(DB),
    {
      setContent: (_) => IB(_),
      setOptions(_) {
        if (((V = _), c.visible !== Boolean(_.measures))) ((c.visible = Boolean(_.measures)), ZB())
        if (!HB()) NB()
        a()
      },
      exportImage() {
        if (!$ || Q) return Promise.reject(Error("The signage preview is not ready."))
        return (
          KB(),
          new Promise((_, R) =>
            G.toBlob(
              (q) => (q ? _(q) : R(Error("Could not export the signage preview."))),
              "image/png",
            ),
          )
        )
      },
      dispose: PB,
    }
  )
}
function SB(G) {
  let Y = (K) => String(Number(K.toFixed(2)))
  return G < 100 ? `${Y(G)} cm` : `${Y(G / 100)} m`
}
function jB(G, Y) {
  let K = document.createElement("canvas"),
    J = 4,
    B = "600 96px system-ui, sans-serif",
    N = K.getContext("2d")
  if (!N) return new xB()
  N.font = "600 96px system-ui, sans-serif"
  let Z = 56
  ;((K.width = Math.ceil(N.measureText(G).width + Z * 2)),
    (K.height = 160),
    (N.font = "600 96px system-ui, sans-serif"),
    (N.fillStyle = "#f4f4f4"),
    N.beginPath(),
    N.roundRect(0, 0, K.width, K.height, K.height / 2),
    N.fill(),
    (N.fillStyle = "#111111"),
    (N.textBaseline = "middle"),
    N.fillText(G, Z, K.height / 2 + 4))
  let H = new TB(K)
  H.colorSpace = OB
  let C = new CB(new lB({ map: H, depthTest: !1, transparent: !0, toneMapped: !1 }))
  return (C.scale.set((Y * K.width) / K.height, Y, 1), (C.renderOrder = 11), C)
}
function TG(G, Y) {
  let K = new r(),
    J = Math.max(G.max.x - G.min.x, G.max.y - G.min.y),
    B = J * 0.06,
    N = J * 0.025,
    Z = G.max.z + J * 0.02,
    H = G.max.y + B,
    C = G.max.x + B,
    W = [
      [G.min.x, H, G.max.x, H],
      [G.min.x, H - N, G.min.x, H + N],
      [G.max.x, H - N, G.max.x, H + N],
      [C, G.min.y, C, G.max.y],
      [C - N, G.min.y, C + N, G.min.y],
      [C - N, G.max.y, C + N, G.max.y],
    ].flatMap(([F, L, E, P]) => [new FB(F, L, Z), new FB(E, P, Z)]),
    U = new WB(
      new gB().setFromPoints(W),
      new pB({ color: "#f4f4f4", depthTest: !1, toneMapped: !1 }),
    )
  U.renderOrder = 10
  let T = J * 0.06,
    Q = jB(`Width ${SB(Y.width)}`, T)
  Q.position.set((G.min.x + G.max.x) / 2, H + T * 0.9, Z)
  let $ = jB(`Height ${SB(Y.height)}`, T)
  return ($.position.set(C + N + $.scale.x / 2, (G.min.y + G.max.y) / 2, Z), K.add(U, Q, $), K)
}
function UG(G, Y, K, J) {
  let B = document.createElement("canvas")
  ;((B.width = G.width), (B.height = G.height))
  let N = B.getContext("2d")
  if (!N) return
  return (
    (N.fillStyle = "#000"),
    N.fillRect(0, 0, B.width, B.height),
    N.scale(B.width / K, B.height / J),
    (N.fillStyle = "#fff"),
    N.fill(new Path2D(Y), "evenodd"),
    B
  )
}
export { OG as startSignage }
