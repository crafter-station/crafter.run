var G = Object.create
var { getPrototypeOf: H, defineProperty: _, getOwnPropertyNames: S } = Object
var X = Object.prototype.hasOwnProperty
function j(b) {
  return this[b]
}
var v,
  C,
  R = (b, q, w) => {
    var z = b != null && typeof b === "object"
    if (z) {
      var O = q ? (v ??= new WeakMap()) : (C ??= new WeakMap()),
        P = O.get(b)
      if (P) return P
    }
    w = b != null ? G(H(b)) : {}
    let B = q || !b || !b.__esModule ? _(w, "default", { value: b, enumerable: !0 }) : w
    for (let J of S(b)) if (!X.call(B, J)) _(B, J, { get: j.bind(b, J), enumerable: !0 })
    if (z) O.set(b, B)
    return B
  }
var U = (b, q) => () => (q || b((q = { exports: {} }).exports, q), q.exports)
var D = (b) => b
function I(b, q) {
  this[b] = D.bind(null, q)
}
var k = (b, q) => {
  for (var w in q) _(b, w, { get: q[w], enumerable: !0, configurable: !0, set: I.bind(q, w) })
}
var F = ((b) =>
  typeof require < "u"
    ? require
    : typeof Proxy < "u"
      ? new Proxy(b, { get: (q, w) => (typeof require < "u" ? require : q)[w] })
      : b)(function (b) {
  if (typeof require < "u") return require.apply(this, arguments)
  throw Error('Dynamic require of "' + b + '" is not supported')
})
function V(b = { seed: 0, version: 1 }) {
  let q = b.seed >>> 0,
    w = q.toString(16).padStart(8, "0").toUpperCase()
  return {
    code: `${w.slice(0, 4)}·${w.slice(4)}`,
    seed: q,
    values: [q & 255, (q >>> 8) & 255, (q >>> 16) & 255, q >>> 24].map((z) => z / 255),
  }
}
var E = [
    "abs",
    "acos",
    "asin",
    "atan",
    "atan2",
    "ceil",
    "clamp",
    "cos",
    "cross",
    "distance",
    "dot",
    "exp",
    "exp2",
    "floor",
    "fract",
    "length",
    "log",
    "log2",
    "max",
    "min",
    "mix",
    "normalize",
    "pow",
    "reflect",
    "round",
    "select",
    "sign",
    "sin",
    "smoothstep",
    "sqrt",
    "step",
    "tan",
    "tanh",
    "trunc",
    "vec2f",
    "vec3f",
    "vec4f",
    "f32",
    "noise2",
    "cells2",
  ],
  L = new Set(E),
  M = ["p", "t", "pointer", "seed"]
function x(b) {
  if (!b || b.length > 4800) return "Usa una fórmula de hasta 4800 caracteres."
  if (!/^[\x20-\x7e\n\r\t]+$/.test(b) || /\/[/*]|\*\//.test(b))
    return "La fórmula solo admite código sin comentarios."
  let q = b.trim().split(";")
  if (q.pop()?.trim() || q.length < 1 || q.length > 40)
    return "La fórmula debe terminar en return y tener hasta 40 instrucciones."
  let w = new Set([...M, ...E, "true", "false"]),
    z = 0,
    O = 0,
    P = 0
  for (let [B, J] of q.entries()) {
    let W = B === q.length - 1,
      Q = W
        ? /^\s*return\s+([\s\S]+)$/.exec(J)
        : /^\s*let\s+([A-Za-z][A-Za-z0-9_]*)\s*=\s*([\s\S]+)$/.exec(J)
    if (!Q) return "Usa declaraciones let y un único return final."
    let N = W ? void 0 : Q[1]
    if (N && (w.has(N) || N.startsWith("__"))) return "Nombre reservado o repetido."
    let $ = W ? Q[1] : Q[2],
      A =
        $.match(
          /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?f?|[A-Za-z_][A-Za-z0-9_]*|\s+|&&|\|\||==|!=|<=|>=|[().,+\-*/%<>!]/g,
        ) ?? []
    if (A.join("") !== $) return "La fórmula contiene sintaxis no admitida."
    let Y = A.filter((T) => T.trim()),
      Z = 0
    for (let [T, y] of Y.entries()) {
      if (++z > 700) return "La fórmula es demasiado compleja."
      if (y === "(" && ++Z > 16) return "Demasiados niveles en la fórmula."
      if (y === ")" && --Z < 0) return "Paréntesis incompletos."
      if (!/^[A-Za-z_]/.test(y)) continue
      if (Y[T - 1] === ".") {
        if (!/^[xyzwrgba]{1,4}$/.test(y)) return "Solo se permiten componentes de vectores."
      } else if (Y[T + 1] === "(") {
        if (!L.has(y)) return `Función no admitida: ${y}.`
        if (++O > 80) return "La fórmula admite hasta 80 llamadas."
        if ((y === "noise2" || y === "cells2") && ++P > 12)
          return "Usa como máximo 12 muestras de ruido."
      } else if (!w.has(y)) return "La fórmula usa una variable no disponible."
    }
    if (Z !== 0) return "Paréntesis incompletos."
    if (N) w.add(N)
  }
}
export { R as Ra, U as Sa, k as Ta, F as Ua, V as Va, x as Wa }
