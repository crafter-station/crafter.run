import "./entry2-nwznahac.js"
import { ba as J0 } from "./entry2-hr21v5qn.js"
import {
  Da as V0,
  Ea as p,
  fa as t,
  oa as e,
  pa as _0,
  qa as $0,
  ta as Z0,
  ya as Q0,
  za as G0,
} from "./entry2-tqhcj7s1.js"
import { Ua as c } from "./entry2-73q8pw6v.js"
import {
  forwardRef as K0,
  useEffect as y,
  useImperativeHandle as I0,
  useRef as U,
  useState as f,
} from "react"
import { jsx as C, jsxs as U0 } from "react/jsx-runtime"
import { useEffect as r0, useRef as a0, useState as t0 } from "react"
import { jsx as _1, jsxs as $1 } from "react/jsx-runtime"
function b(Z, L = "front", Y = !1, N = "badge", H = !1) {
  return {
    side: L,
    finish: ["crystal", "opal", "obsidian"].indexOf(Z.finish),
    spectral: 0.66,
    motion: Z.motion !== "paused",
    fluid: Z.motion === "fluid",
    flat: Y,
    frame: N,
    measures: H,
  }
}
function N0(Z) {
  let L = _0(Z.document),
    Y = e(Z.document)
  if (!L) return
  let N = Y?.lanyard
  return [
    L,
    Y?.card?.finish ?? "gloss",
    Y?.card?.punch ?? "round",
    N?.clasp ?? "lobster",
    N?.opener ? "opener" : "",
    N?.end ?? "swivel",
    N?.width ?? 20,
    N?.ribbon ?? "polyester",
  ].join(":")
}
async function L0(Z) {
  if (t(Z.document?.product))
    return (await import("./signage-scene-IZ6WEX6G-6t9e57nh.js")).startSignage
  return N0(Z)
    ? (await import("./laminated-scene-DC6R43HE-yx34g8dc.js")).startLaminated
    : (await import("./renderer-RJL3QKXN-qaydtfv5.js")).startPrism
}
async function B0(Z, L, Y, N, H) {
  let M = await L0(Z)
  if (N.aborted) throw new DOMException("Aborted", "AbortError")
  let j = document.createElement("canvas")
  return new Promise((v, x) => {
    let O = !1
    function W(B, V) {
      if (O) return
      if (((O = !0), clearTimeout(h), N.removeEventListener("abort", E), q?.dispose(), B)) x(B)
      else if (V) v(V)
    }
    let E = () => W(new DOMException("Aborted", "AbortError")),
      h = setTimeout(() => W(Error("La exportación tardó demasiado. Inténtalo otra vez.")), 30000)
    N.addEventListener("abort", E, { once: !0 })
    let q = M(
      j,
      b(L, H),
      Z,
      L,
      Y,
      !0,
      () => {
        q?.exportImage()
          .then((B) => W(void 0, B))
          .catch(W)
      },
      (B) => W(Error(B)),
    )
  })
}
var W0 = K0(
  (
    {
      data: Z,
      exportData: L,
      appearance: Y,
      fallbackUrl: N,
      assetsBaseUrl: H = "/prism",
      onStatus: M,
      side: j,
      onSideChange: v,
      reverseFallbackUrl: x,
      flat: O = !1,
      frame: W = "badge",
      measures: E = !1,
    },
    h,
  ) => {
    let [q, B] = f("front"),
      V = j ?? q,
      A = V === "back" ? x : N,
      Y0 = () => {
        let _ = V === "front" ? "back" : "front"
        if (j === void 0) B(_)
        v?.(_)
      },
      D = U(!1),
      z = U(null),
      u = U(null),
      l = U(null),
      P = U(null),
      X = G0(Y),
      Q = U({
        data: Z,
        exportData: L,
        appearance: X,
        onStatus: M,
        side: V,
        flat: O,
        frame: W,
        measures: E,
      })
    Q.current = {
      data: Z,
      exportData: L,
      appearance: X,
      onStatus: M,
      side: V,
      flat: O,
      frame: W,
      measures: E,
    }
    let S = JSON.stringify({ data: Z, appearance: X }),
      o = Z.document?.product ?? "badge",
      m = o === "card" ? (Z.document?.name ?? "Card") : Z.name,
      [J, R] = f("loading"),
      [n, w] = f(""),
      [H0, s] = f(!1),
      i = X.recipe?.shader?.code,
      F = N0(Z),
      k = U(0),
      d = U(new Set()),
      g = U(new Map())
    return (
      y(() => {
        let _ = !0,
          $,
          G = u.current
        if (!G) return
        return (
          R("loading"),
          s(!1),
          Q.current.onStatus?.("loading"),
          L0(Q.current.data)
            .then((K) => {
              if (!_ || Q.current.appearance.recipe?.shader?.code !== i) return
              let I = Q.current
              ;(($ = K(
                G,
                b(I.appearance, I.side, I.flat, I.frame, Q.current.measures),
                I.data,
                I.appearance,
                H,
                !1,
                () => {
                  if (_) (R("ready"), s(G.dataset.labStatus === "fallback"))
                },
                () => {
                  if (_) R("fallback")
                },
              )),
                (P.current = $))
            })
            .catch(() => {
              if (_) R("fallback")
            }),
          () => {
            ;((_ = !1), $?.dispose(), (P.current = null))
            for (let K of d.current) K.abort()
          }
        )
      }, [H, i, o, F]),
      y(() => {
        let _ = ++k.current,
          $ = JSON.parse(S),
          G = P.current
        if (
          (G?.setOptions(
            b($.appearance, Q.current.side, Q.current.flat, Q.current.frame, Q.current.measures),
          ),
          J !== "ready" || !G)
        )
          return
        return (
          Q.current.onStatus?.("loading"),
          G.setContent($.data, $.appearance)
            .then(() => {
              if (_ === k.current) (w(""), Q.current.onStatus?.("ready"))
            })
            .catch((K) => {
              if (_ === k.current && K.name !== "AbortError")
                (w("Could not load the design. Try reloading its images."), R("fallback"))
            }),
          () => {
            k.current++
          }
        )
      }, [S, J]),
      y(() => {
        P.current?.setOptions(b(Q.current.appearance, V, Q.current.flat, W, E))
      }, [V, O, W, E]),
      y(() => {
        if (J !== "fallback") return
        let _ = l.current
        if (!_) return
        let $ = JSON.parse(S),
          G = new AbortController()
        return (
          Q.current.onStatus?.("loading"),
          p(_, $.data, $.appearance, G.signal, V)
            .then(() => {
              if (!G.signal.aborted) (w(""), Q.current.onStatus?.("fallback"))
            })
            .catch(() => {
              if (!G.signal.aborted)
                w("Could not load the design. Reload the page or change the image.")
            }),
          () => G.abort()
        )
      }, [J, S, V]),
      I0(
        h,
        () => ({
          exportPng(_ = "front") {
            let $ = Q.current,
              G = $.exportData ?? $.data,
              K = `${_}:${JSON.stringify(G)}:${JSON.stringify($.appearance)}:${J}:${H}`,
              I = g.current.get(K)
            if (I) return I
            let T = new AbortController()
            d.current.add(T)
            let r = (async () => {
              if (J === "ready") return B0(G, $.appearance, H, T.signal, _)
              let a = document.createElement("canvas")
              return (await p(a, G, $.appearance, T.signal, _), V0(a, T.signal))
            })().finally(() => {
              ;(g.current.delete(K), d.current.delete(T))
            })
            return (g.current.set(K, r), r)
          },
        }),
        [J, H],
      ),
      U0("button", {
        type: "button",
        "data-prism-status": J,
        "data-prism-side": V,
        "data-badge-holder": F ? F.split(":")[0] : "bare",
        tabIndex: 0,
        "aria-label": `${m}, ${V}. Press Enter to flip. Arrow keys explore the light.`,
        onClick: (_) => {
          if (_.detail === 0 || !D.current) Y0()
          D.current = !1
        },
        onKeyDown: (_) => {
          if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"].includes(_.key))
            (_.preventDefault(),
              u.current?.dispatchEvent(new KeyboardEvent("keydown", { key: _.key })))
        },
        onPointerDown: (_) => {
          if (((D.current = !1), _.isPrimary && _.button === 0))
            z.current = { x: _.clientX, y: _.clientY, id: _.pointerId }
        },
        onPointerCancel: () => {
          ;((z.current = null), (D.current = !0))
        },
        onPointerUp: (_) => {
          let $ = z.current
          ;((z.current = null),
            (D.current =
              !$ || $.id !== _.pointerId || Math.hypot(_.clientX - $.x, _.clientY - $.y) >= 8))
        },
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          minHeight: 0,
          border: 0,
          padding: 0,
          background: "transparent",
        },
        children: [
          A && J !== "ready"
            ? C("img", {
                src: A,
                alt: `${m}, ${V}`,
                width: 1080,
                height: 1440,
                style: {
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                },
              })
            : null,
          C(
            "canvas",
            {
              ref: u,
              "aria-hidden": J !== "ready",
              style: {
                width: "100%",
                height: "100%",
                display: "block",
                opacity: J === "ready" ? 1 : 0,
                touchAction: F ? "none" : "pan-y",
              },
            },
            F ?? "prism",
          ),
          C("canvas", {
            ref: l,
            "aria-hidden": J !== "fallback" || Boolean(A),
            role: "img",
            "aria-label": `${m}, ${V}, static preview`,
            style: {
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              opacity: J === "fallback" && !A ? 1 : 0,
              pointerEvents: "none",
            },
          }),
          J === "loading" && !A
            ? C("output", {
                style: {
                  position: "absolute",
                  inset: 0,
                  display: "grid",
                  placeItems: "center",
                  fontSize: 12,
                  color: "#596769",
                },
                children: "Preparing the light…",
              })
            : null,
          H0 || (X.recipe?.shader && J === "fallback")
            ? C("output", {
                style: { position: "absolute", left: 20, right: 20, bottom: 0, fontSize: 12 },
                children: "This device is showing the fallback texture.",
              })
            : null,
          n
            ? C("span", {
                role: "alert",
                style: {
                  position: "absolute",
                  left: 20,
                  right: 20,
                  bottom: 0,
                  fontSize: 12,
                  color: "#93332c",
                },
                children: n,
              })
            : null,
        ],
      })
    )
  },
)
W0.displayName = "PrismBadge"
export {
  J0 as renderDesignFace,
  $0 as designImageUrls,
  Z0 as designAppearance,
  Q0 as defaultPrismAppearance,
  W0 as PrismBadge,
}
