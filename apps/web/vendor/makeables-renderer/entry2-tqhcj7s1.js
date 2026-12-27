import { Ra as N1, Sa as f, Ta as H5, Va as o$, Wa as p2 } from "./entry2-73q8pw6v.js"
var N9 = f((GY, B9) => {
  B9.exports = function () {
    return typeof Promise === "function" && Promise.prototype && Promise.prototype.then
  }
})
var T0 = f((x5) => {
  var g1,
    l5 = [
      0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991,
      1085, 1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185, 2323, 2465, 2611, 2761,
      2876, 3034, 3196, 3362, 3532, 3706,
    ]
  x5.getSymbolSize = function (J) {
    if (!J) throw Error('"version" cannot be null or undefined')
    if (J < 1 || J > 40) throw Error('"version" should be in range from 1 to 40')
    return J * 4 + 17
  }
  x5.getSymbolTotalCodewords = function (J) {
    return l5[J]
  }
  x5.getBCHDigit = function ($) {
    let J = 0
    while ($ !== 0) (J++, ($ >>>= 1))
    return J
  }
  x5.setToSJISFunction = function (J) {
    if (typeof J !== "function") throw Error('"toSJISFunc" is not a valid function.')
    g1 = J
  }
  x5.isKanjiModeEnabled = function () {
    return typeof g1 < "u"
  }
  x5.toSJIS = function (J) {
    return g1(J)
  }
})
var M1 = f((a5) => {
  a5.L = { bit: 1 }
  a5.M = { bit: 0 }
  a5.Q = { bit: 3 }
  a5.H = { bit: 2 }
  function i5($) {
    if (typeof $ !== "string") throw Error("Param is not a string")
    switch ($.toLowerCase()) {
      case "l":
      case "low":
        return a5.L
      case "m":
      case "medium":
        return a5.M
      case "q":
      case "quartile":
        return a5.Q
      case "h":
      case "high":
        return a5.H
      default:
        throw Error("Unknown EC Level: " + $)
    }
  }
  a5.isValid = function (J) {
    return J && typeof J.bit < "u" && J.bit >= 0 && J.bit < 4
  }
  a5.from = function (J, Q) {
    if (a5.isValid(J)) return J
    try {
      return i5(J)
    } catch (q) {
      return Q
    }
  }
})
var I9 = f((_Y, S9) => {
  function L9() {
    ;((this.buffer = []), (this.length = 0))
  }
  L9.prototype = {
    get: function ($) {
      let J = Math.floor($ / 8)
      return ((this.buffer[J] >>> (7 - ($ % 8))) & 1) === 1
    },
    put: function ($, J) {
      for (let Q = 0; Q < J; Q++) this.putBit((($ >>> (J - Q - 1)) & 1) === 1)
    },
    getLengthInBits: function () {
      return this.length
    },
    putBit: function ($) {
      let J = Math.floor(this.length / 8)
      if (this.buffer.length <= J) this.buffer.push(0)
      if ($) this.buffer[J] |= 128 >>> (this.length % 8)
      this.length++
    },
  }
  S9.exports = L9
})
var C9 = f((OY, P9) => {
  function h$($) {
    if (!$ || $ < 1) throw Error("BitMatrix size must be defined and greater than 0")
    ;((this.size = $),
      (this.data = new Uint8Array($ * $)),
      (this.reservedBit = new Uint8Array($ * $)))
  }
  h$.prototype.set = function ($, J, Q, q) {
    let W = $ * this.size + J
    if (((this.data[W] = Q), q)) this.reservedBit[W] = !0
  }
  h$.prototype.get = function ($, J) {
    return this.data[$ * this.size + J]
  }
  h$.prototype.xor = function ($, J, Q) {
    this.data[$ * this.size + J] ^= Q
  }
  h$.prototype.isReserved = function ($, J) {
    return this.reservedBit[$ * this.size + J]
  }
  P9.exports = h$
})
var T9 = f(($6) => {
  var e5 = T0().getSymbolSize
  $6.getRowColCoords = function (J) {
    if (J === 1) return []
    let Q = Math.floor(J / 7) + 2,
      q = e5(J),
      W = q === 145 ? 26 : Math.ceil((q - 13) / (2 * Q - 2)) * 2,
      Y = [q - 7]
    for (let H = 1; H < Q - 1; H++) Y[H] = Y[H - 1] - W
    return (Y.push(6), Y.reverse())
  }
  $6.getPositions = function (J) {
    let Q = [],
      q = $6.getRowColCoords(J),
      W = q.length
    for (let Y = 0; Y < W; Y++)
      for (let H = 0; H < W; H++) {
        if ((Y === 0 && H === 0) || (Y === 0 && H === W - 1) || (Y === W - 1 && H === 0)) continue
        Q.push([q[Y], q[H]])
      }
    return Q
  }
})
var k9 = f((q6) => {
  var Q6 = T0().getSymbolSize
  q6.getPositions = function (J) {
    let Q = Q6(J)
    return [
      [0, 0],
      [Q - 7, 0],
      [0, Q - 7],
    ]
  }
})
var h9 = f((H6) => {
  H6.Patterns = {
    PATTERN000: 0,
    PATTERN001: 1,
    PATTERN010: 2,
    PATTERN011: 3,
    PATTERN100: 4,
    PATTERN101: 5,
    PATTERN110: 6,
    PATTERN111: 7,
  }
  var p0 = { N1: 3, N2: 3, N3: 40, N4: 10 }
  H6.isValid = function (J) {
    return J != null && J !== "" && !isNaN(J) && J >= 0 && J <= 7
  }
  H6.from = function (J) {
    return H6.isValid(J) ? parseInt(J, 10) : void 0
  }
  H6.getPenaltyN1 = function (J) {
    let Q = J.size,
      q = 0,
      W = 0,
      Y = 0,
      H = null,
      X = null
    for (let G = 0; G < Q; G++) {
      ;((W = Y = 0), (H = X = null))
      for (let M = 0; M < Q; M++) {
        let _ = J.get(G, M)
        if (_ === H) W++
        else {
          if (W >= 5) q += p0.N1 + (W - 5)
          ;((H = _), (W = 1))
        }
        if (((_ = J.get(M, G)), _ === X)) Y++
        else {
          if (Y >= 5) q += p0.N1 + (Y - 5)
          ;((X = _), (Y = 1))
        }
      }
      if (W >= 5) q += p0.N1 + (W - 5)
      if (Y >= 5) q += p0.N1 + (Y - 5)
    }
    return q
  }
  H6.getPenaltyN2 = function (J) {
    let Q = J.size,
      q = 0
    for (let W = 0; W < Q - 1; W++)
      for (let Y = 0; Y < Q - 1; Y++) {
        let H = J.get(W, Y) + J.get(W, Y + 1) + J.get(W + 1, Y) + J.get(W + 1, Y + 1)
        if (H === 4 || H === 0) q++
      }
    return q * p0.N2
  }
  H6.getPenaltyN3 = function (J) {
    let Q = J.size,
      q = 0,
      W = 0,
      Y = 0
    for (let H = 0; H < Q; H++) {
      W = Y = 0
      for (let X = 0; X < Q; X++) {
        if (((W = ((W << 1) & 2047) | J.get(H, X)), X >= 10 && (W === 1488 || W === 93))) q++
        if (((Y = ((Y << 1) & 2047) | J.get(X, H)), X >= 10 && (Y === 1488 || Y === 93))) q++
      }
    }
    return q * p0.N3
  }
  H6.getPenaltyN4 = function (J) {
    let Q = 0,
      q = J.data.length
    for (let Y = 0; Y < q; Y++) Q += J.data[Y]
    return Math.abs(Math.ceil((Q * 100) / q / 5) - 10) * p0.N4
  }
  function W6($, J, Q) {
    switch ($) {
      case H6.Patterns.PATTERN000:
        return (J + Q) % 2 === 0
      case H6.Patterns.PATTERN001:
        return J % 2 === 0
      case H6.Patterns.PATTERN010:
        return Q % 3 === 0
      case H6.Patterns.PATTERN011:
        return (J + Q) % 3 === 0
      case H6.Patterns.PATTERN100:
        return (Math.floor(J / 2) + Math.floor(Q / 3)) % 2 === 0
      case H6.Patterns.PATTERN101:
        return ((J * Q) % 2) + ((J * Q) % 3) === 0
      case H6.Patterns.PATTERN110:
        return (((J * Q) % 2) + ((J * Q) % 3)) % 2 === 0
      case H6.Patterns.PATTERN111:
        return (((J * Q) % 3) + ((J + Q) % 2)) % 2 === 0
      default:
        throw Error("bad maskPattern:" + $)
    }
  }
  H6.applyMask = function (J, Q) {
    let q = Q.size
    for (let W = 0; W < q; W++)
      for (let Y = 0; Y < q; Y++) {
        if (Q.isReserved(Y, W)) continue
        Q.xor(Y, W, W6(J, Y, W))
      }
  }
  H6.getBestMask = function (J, Q) {
    let q = Object.keys(H6.Patterns).length,
      W = 0,
      Y = 1 / 0
    for (let H = 0; H < q; H++) {
      ;(Q(H), H6.applyMask(H, J))
      let X = H6.getPenaltyN1(J) + H6.getPenaltyN2(J) + H6.getPenaltyN3(J) + H6.getPenaltyN4(J)
      if ((H6.applyMask(H, J), X < Y)) ((Y = X), (W = H))
    }
    return W
  }
})
var y1 = f((M6) => {
  var k0 = M1(),
    V1 = [
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 2, 2, 4, 1, 2, 4, 4, 2, 4, 4, 4, 2, 4, 6, 5, 2, 4, 6,
      6, 2, 5, 8, 8, 4, 5, 8, 8, 4, 5, 8, 11, 4, 8, 10, 11, 4, 9, 12, 16, 4, 9, 16, 16, 6, 10, 12,
      18, 6, 10, 17, 16, 6, 11, 16, 19, 6, 13, 18, 21, 7, 14, 21, 25, 8, 16, 20, 25, 8, 17, 23, 25,
      9, 17, 23, 34, 9, 18, 25, 30, 10, 20, 27, 32, 12, 21, 29, 35, 12, 23, 34, 37, 12, 25, 34, 40,
      13, 26, 35, 42, 14, 28, 38, 45, 15, 29, 40, 48, 16, 31, 43, 51, 17, 33, 45, 54, 18, 35, 48,
      57, 19, 37, 51, 60, 19, 38, 53, 63, 20, 40, 56, 66, 21, 43, 59, 70, 22, 45, 62, 74, 24, 47,
      65, 77, 25, 49, 68, 81,
    ],
    _1 = [
      7, 10, 13, 17, 10, 16, 22, 28, 15, 26, 36, 44, 20, 36, 52, 64, 26, 48, 72, 88, 36, 64, 96,
      112, 40, 72, 108, 130, 48, 88, 132, 156, 60, 110, 160, 192, 72, 130, 192, 224, 80, 150, 224,
      264, 96, 176, 260, 308, 104, 198, 288, 352, 120, 216, 320, 384, 132, 240, 360, 432, 144, 280,
      408, 480, 168, 308, 448, 532, 180, 338, 504, 588, 196, 364, 546, 650, 224, 416, 600, 700, 224,
      442, 644, 750, 252, 476, 690, 816, 270, 504, 750, 900, 300, 560, 810, 960, 312, 588, 870,
      1050, 336, 644, 952, 1110, 360, 700, 1020, 1200, 390, 728, 1050, 1260, 420, 784, 1140, 1350,
      450, 812, 1200, 1440, 480, 868, 1290, 1530, 510, 924, 1350, 1620, 540, 980, 1440, 1710, 570,
      1036, 1530, 1800, 570, 1064, 1590, 1890, 600, 1120, 1680, 1980, 630, 1204, 1770, 2100, 660,
      1260, 1860, 2220, 720, 1316, 1950, 2310, 750, 1372, 2040, 2430,
    ]
  M6.getBlocksCount = function (J, Q) {
    switch (Q) {
      case k0.L:
        return V1[(J - 1) * 4 + 0]
      case k0.M:
        return V1[(J - 1) * 4 + 1]
      case k0.Q:
        return V1[(J - 1) * 4 + 2]
      case k0.H:
        return V1[(J - 1) * 4 + 3]
      default:
        return
    }
  }
  M6.getTotalCodewordsCount = function (J, Q) {
    switch (Q) {
      case k0.L:
        return _1[(J - 1) * 4 + 0]
      case k0.M:
        return _1[(J - 1) * 4 + 1]
      case k0.Q:
        return _1[(J - 1) * 4 + 2]
      case k0.H:
        return _1[(J - 1) * 4 + 3]
      default:
        return
    }
  }
})
var g9 = f((O6) => {
  var g$ = new Uint8Array(512),
    O1 = new Uint8Array(256)
  ;(function () {
    let J = 1
    for (let Q = 0; Q < 255; Q++) if (((g$[Q] = J), (O1[J] = Q), (J <<= 1), J & 256)) J ^= 285
    for (let Q = 255; Q < 512; Q++) g$[Q] = g$[Q - 255]
  })()
  O6.log = function (J) {
    if (J < 1) throw Error("log(" + J + ")")
    return O1[J]
  }
  O6.exp = function (J) {
    return g$[J]
  }
  O6.mul = function (J, Q) {
    if (J === 0 || Q === 0) return 0
    return g$[O1[J] + O1[Q]]
  }
})
var y9 = f((B6) => {
  var u1 = g9()
  B6.mul = function (J, Q) {
    let q = new Uint8Array(J.length + Q.length - 1)
    for (let W = 0; W < J.length; W++)
      for (let Y = 0; Y < Q.length; Y++) q[W + Y] ^= u1.mul(J[W], Q[Y])
    return q
  }
  B6.mod = function (J, Q) {
    let q = new Uint8Array(J)
    while (q.length - Q.length >= 0) {
      let W = q[0]
      for (let H = 0; H < Q.length; H++) q[H] ^= u1.mul(Q[H], W)
      let Y = 0
      while (Y < q.length && q[Y] === 0) Y++
      q = q.slice(Y)
    }
    return q
  }
  B6.generateECPolynomial = function (J) {
    let Q = new Uint8Array([1])
    for (let q = 0; q < J; q++) Q = B6.mul(Q, new Uint8Array([1, u1.exp(q)]))
    return Q
  }
})
var l9 = f((RY, p9) => {
  var u9 = y9()
  function p1($) {
    if (((this.genPoly = void 0), (this.degree = $), this.degree)) this.initialize(this.degree)
  }
  p1.prototype.initialize = function (J) {
    ;((this.degree = J), (this.genPoly = u9.generateECPolynomial(this.degree)))
  }
  p1.prototype.encode = function (J) {
    if (!this.genPoly) throw Error("Encoder not initialized")
    let Q = new Uint8Array(J.length + this.degree)
    Q.set(J)
    let q = u9.mod(Q, this.genPoly),
      W = this.degree - q.length
    if (W > 0) {
      let Y = new Uint8Array(this.degree)
      return (Y.set(q, W), Y)
    }
    return q
  }
  p9.exports = p1
})
var l1 = f((R6) => {
  R6.isValid = function (J) {
    return !isNaN(J) && J >= 1 && J <= 40
  }
})
var x1 = f((I6) => {
  var m$ =
    "(?:[u3000-u303F]|[u3040-u309F]|[u30A0-u30FF]|[uFF00-uFFEF]|[u4E00-u9FAF]|[u2605-u2606]|[u2190-u2195]|u203B|[u2010u2015u2018u2019u2025u2026u201Cu201Du2225u2260]|[u0391-u0451]|[u00A7u00A8u00B1u00B4u00D7u00F7])+"
  m$ = m$.replace(/u/g, "\\u")
  var F6 =
    "(?:(?![A-Z0-9 $%*+\\-./:]|" +
    m$ +
    `)(?:.|[\r
]))+`
  I6.KANJI = new RegExp(m$, "g")
  I6.BYTE_KANJI = new RegExp("[^A-Z0-9 $%*+\\-./:]+", "g")
  I6.BYTE = new RegExp(F6, "g")
  I6.NUMERIC = new RegExp("[0-9]+", "g")
  I6.ALPHANUMERIC = new RegExp("[A-Z $%*+\\-./:]+", "g")
  var D6 = new RegExp("^" + m$ + "$"),
    L6 = new RegExp("^[0-9]+$"),
    S6 = new RegExp("^[A-Z0-9 $%*+\\-./:]+$")
  I6.testKanji = function (J) {
    return D6.test(J)
  }
  I6.testNumeric = function (J) {
    return L6.test(J)
  }
  I6.testAlphanumeric = function (J) {
    return S6.test(J)
  }
})
var z0 = f((h6) => {
  var Z6 = l1(),
    n1 = x1()
  h6.NUMERIC = { id: "Numeric", bit: 1, ccBits: [10, 12, 14] }
  h6.ALPHANUMERIC = { id: "Alphanumeric", bit: 2, ccBits: [9, 11, 13] }
  h6.BYTE = { id: "Byte", bit: 4, ccBits: [8, 16, 16] }
  h6.KANJI = { id: "Kanji", bit: 8, ccBits: [8, 10, 12] }
  h6.MIXED = { bit: -1 }
  h6.getCharCountIndicator = function (J, Q) {
    if (!J.ccBits) throw Error("Invalid mode: " + J)
    if (!Z6.isValid(Q)) throw Error("Invalid version: " + Q)
    if (Q >= 1 && Q < 10) return J.ccBits[0]
    else if (Q < 27) return J.ccBits[1]
    return J.ccBits[2]
  }
  h6.getBestModeForData = function (J) {
    if (n1.testNumeric(J)) return h6.NUMERIC
    else if (n1.testAlphanumeric(J)) return h6.ALPHANUMERIC
    else if (n1.testKanji(J)) return h6.KANJI
    else return h6.BYTE
  }
  h6.toString = function (J) {
    if (J && J.id) return J.id
    throw Error("Invalid mode")
  }
  h6.isValid = function (J) {
    return J && J.bit && J.ccBits
  }
  function v6($) {
    if (typeof $ !== "string") throw Error("Param is not a string")
    switch ($.toLowerCase()) {
      case "numeric":
        return h6.NUMERIC
      case "alphanumeric":
        return h6.ALPHANUMERIC
      case "kanji":
        return h6.KANJI
      case "byte":
        return h6.BYTE
      default:
        throw Error("Unknown mode: " + $)
    }
  }
  h6.from = function (J, Q) {
    if (h6.isValid(J)) return J
    try {
      return v6(J)
    } catch (q) {
      return Q
    }
  }
})
var r9 = f((o6) => {
  var U1 = T0(),
    l6 = y1(),
    n9 = M1(),
    b0 = z0(),
    s1 = l1(),
    d9 = U1.getBCHDigit(7973)
  function x6($, J, Q) {
    for (let q = 1; q <= 40; q++) if (J <= o6.getCapacity(q, Q, $)) return q
    return
  }
  function o9($, J) {
    return b0.getCharCountIndicator($, J) + 4
  }
  function n6($, J) {
    let Q = 0
    return (
      $.forEach(function (q) {
        let W = o9(q.mode, J)
        Q += W + q.getBitsLength()
      }),
      Q
    )
  }
  function d6($, J) {
    for (let Q = 1; Q <= 40; Q++) if (n6($, Q) <= o6.getCapacity(Q, J, b0.MIXED)) return Q
    return
  }
  o6.from = function (J, Q) {
    if (s1.isValid(J)) return parseInt(J, 10)
    return Q
  }
  o6.getCapacity = function (J, Q, q) {
    if (!s1.isValid(J)) throw Error("Invalid QR Code version")
    if (typeof q > "u") q = b0.BYTE
    let W = U1.getSymbolTotalCodewords(J),
      Y = l6.getTotalCodewordsCount(J, Q),
      H = (W - Y) * 8
    if (q === b0.MIXED) return H
    let X = H - o9(q, J)
    switch (q) {
      case b0.NUMERIC:
        return Math.floor((X / 10) * 3)
      case b0.ALPHANUMERIC:
        return Math.floor((X / 11) * 2)
      case b0.KANJI:
        return Math.floor(X / 13)
      case b0.BYTE:
      default:
        return Math.floor(X / 8)
    }
  }
  o6.getBestVersionForData = function (J, Q) {
    let q,
      W = n9.from(Q, n9.M)
    if (Array.isArray(J)) {
      if (J.length > 1) return d6(J, W)
      if (J.length === 0) return 1
      q = J[0]
    } else q = J
    return x6(q.mode, q.getLength(), W)
  }
  o6.getEncodedBits = function (J) {
    if (!s1.isValid(J) || J < 7) throw Error("Invalid QR Code version")
    let Q = J << 12
    while (U1.getBCHDigit(Q) - d9 >= 0) Q ^= 7973 << (U1.getBCHDigit(Q) - d9)
    return (J << 12) | Q
  }
})
var i9 = f((i6) => {
  var i1 = T0(),
    s9 = i1.getBCHDigit(1335)
  i6.getEncodedBits = function (J, Q) {
    let q = (J.bit << 3) | Q,
      W = q << 10
    while (i1.getBCHDigit(W) - s9 >= 0) W ^= 1335 << (i1.getBCHDigit(W) - s9)
    return ((q << 10) | W) ^ 21522
  }
})
var t9 = f((IY, a9) => {
  var t6 = z0()
  function M$($) {
    ;((this.mode = t6.NUMERIC), (this.data = $.toString()))
  }
  M$.getBitsLength = function (J) {
    return 10 * Math.floor(J / 3) + (J % 3 ? (J % 3) * 3 + 1 : 0)
  }
  M$.prototype.getLength = function () {
    return this.data.length
  }
  M$.prototype.getBitsLength = function () {
    return M$.getBitsLength(this.data.length)
  }
  M$.prototype.write = function (J) {
    let Q, q, W
    for (Q = 0; Q + 3 <= this.data.length; Q += 3)
      ((q = this.data.substr(Q, 3)), (W = parseInt(q, 10)), J.put(W, 10))
    let Y = this.data.length - Q
    if (Y > 0) ((q = this.data.substr(Q)), (W = parseInt(q, 10)), J.put(W, Y * 3 + 1))
  }
  a9.exports = M$
})
var $8 = f((PY, e9) => {
  var e6 = z0(),
    a1 = [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "O",
      "P",
      "Q",
      "R",
      "S",
      "T",
      "U",
      "V",
      "W",
      "X",
      "Y",
      "Z",
      " ",
      "$",
      "%",
      "*",
      "+",
      "-",
      ".",
      "/",
      ":",
    ]
  function V$($) {
    ;((this.mode = e6.ALPHANUMERIC), (this.data = $))
  }
  V$.getBitsLength = function (J) {
    return 11 * Math.floor(J / 2) + 6 * (J % 2)
  }
  V$.prototype.getLength = function () {
    return this.data.length
  }
  V$.prototype.getBitsLength = function () {
    return V$.getBitsLength(this.data.length)
  }
  V$.prototype.write = function (J) {
    let Q
    for (Q = 0; Q + 2 <= this.data.length; Q += 2) {
      let q = a1.indexOf(this.data[Q]) * 45
      ;((q += a1.indexOf(this.data[Q + 1])), J.put(q, 11))
    }
    if (this.data.length % 2) J.put(a1.indexOf(this.data[Q]), 6)
  }
  e9.exports = V$
})
var Q8 = f((CY, J8) => {
  var $7 = z0()
  function _$($) {
    if (((this.mode = $7.BYTE), typeof $ === "string")) this.data = new TextEncoder().encode($)
    else this.data = new Uint8Array($)
  }
  _$.getBitsLength = function (J) {
    return J * 8
  }
  _$.prototype.getLength = function () {
    return this.data.length
  }
  _$.prototype.getBitsLength = function () {
    return _$.getBitsLength(this.data.length)
  }
  _$.prototype.write = function ($) {
    for (let J = 0, Q = this.data.length; J < Q; J++) $.put(this.data[J], 8)
  }
  J8.exports = _$
})
var Y8 = f((wY, q8) => {
  var J7 = z0(),
    Q7 = T0()
  function O$($) {
    ;((this.mode = J7.KANJI), (this.data = $))
  }
  O$.getBitsLength = function (J) {
    return J * 13
  }
  O$.prototype.getLength = function () {
    return this.data.length
  }
  O$.prototype.getBitsLength = function () {
    return O$.getBitsLength(this.data.length)
  }
  O$.prototype.write = function ($) {
    let J
    for (J = 0; J < this.data.length; J++) {
      let Q = Q7.toSJIS(this.data[J])
      if (Q >= 33088 && Q <= 40956) Q -= 33088
      else if (Q >= 57408 && Q <= 60351) Q -= 49472
      else
        throw Error(
          "Invalid SJIS character: " +
            this.data[J] +
            `
Make sure your charset is UTF-8`,
        )
      ;((Q = ((Q >>> 8) & 255) * 192 + (Q & 255)), $.put(Q, 13))
    }
  }
  q8.exports = O$
})
var W8 = f((TY, t1) => {
  var y$ = {
    single_source_shortest_paths: function ($, J, Q) {
      var q = {},
        W = {}
      W[J] = 0
      var Y = y$.PriorityQueue.make()
      Y.push(J, 0)
      var H, X, G, M, _, O, U, R, N
      while (!Y.empty()) {
        ;((H = Y.pop()), (X = H.value), (M = H.cost), (_ = $[X] || {}))
        for (G in _)
          if (_.hasOwnProperty(G)) {
            if (((O = _[G]), (U = M + O), (R = W[G]), (N = typeof W[G] > "u"), N || R > U))
              ((W[G] = U), Y.push(G, U), (q[G] = X))
          }
      }
      if (typeof Q < "u" && typeof W[Q] > "u") {
        var D = ["Could not find a path from ", J, " to ", Q, "."].join("")
        throw Error(D)
      }
      return q
    },
    extract_shortest_path_from_predecessor_list: function ($, J) {
      var Q = [],
        q = J,
        W
      while (q) (Q.push(q), (W = $[q]), (q = $[q]))
      return (Q.reverse(), Q)
    },
    find_path: function ($, J, Q) {
      var q = y$.single_source_shortest_paths($, J, Q)
      return y$.extract_shortest_path_from_predecessor_list(q, Q)
    },
    PriorityQueue: {
      make: function ($) {
        var J = y$.PriorityQueue,
          Q = {},
          q
        $ = $ || {}
        for (q in J) if (J.hasOwnProperty(q)) Q[q] = J[q]
        return ((Q.queue = []), (Q.sorter = $.sorter || J.default_sorter), Q)
      },
      default_sorter: function ($, J) {
        return $.cost - J.cost
      },
      push: function ($, J) {
        var Q = { value: $, cost: J }
        ;(this.queue.push(Q), this.queue.sort(this.sorter))
      },
      pop: function () {
        return this.queue.shift()
      },
      empty: function () {
        return this.queue.length === 0
      },
    },
  }
  if (typeof t1 < "u") t1.exports = y$
})
var U8 = f((X7) => {
  var b = z0(),
    G8 = t9(),
    M8 = $8(),
    V8 = Q8(),
    _8 = Y8(),
    u$ = x1(),
    j1 = T0(),
    q7 = W8()
  function H8($) {
    return unescape(encodeURIComponent($)).length
  }
  function p$($, J, Q) {
    let q = [],
      W
    while ((W = $.exec(Q)) !== null)
      q.push({ data: W[0], index: W.index, mode: J, length: W[0].length })
    return q
  }
  function O8($) {
    let J = p$(u$.NUMERIC, b.NUMERIC, $),
      Q = p$(u$.ALPHANUMERIC, b.ALPHANUMERIC, $),
      q,
      W
    if (j1.isKanjiModeEnabled()) ((q = p$(u$.BYTE, b.BYTE, $)), (W = p$(u$.KANJI, b.KANJI, $)))
    else ((q = p$(u$.BYTE_KANJI, b.BYTE, $)), (W = []))
    return J.concat(Q, q, W)
      .sort(function (H, X) {
        return H.index - X.index
      })
      .map(function (H) {
        return { data: H.data, mode: H.mode, length: H.length }
      })
  }
  function e1($, J) {
    switch (J) {
      case b.NUMERIC:
        return G8.getBitsLength($)
      case b.ALPHANUMERIC:
        return M8.getBitsLength($)
      case b.KANJI:
        return _8.getBitsLength($)
      case b.BYTE:
        return V8.getBitsLength($)
    }
  }
  function Y7($) {
    return $.reduce(function (J, Q) {
      let q = J.length - 1 >= 0 ? J[J.length - 1] : null
      if (q && q.mode === Q.mode) return ((J[J.length - 1].data += Q.data), J)
      return (J.push(Q), J)
    }, [])
  }
  function W7($) {
    let J = []
    for (let Q = 0; Q < $.length; Q++) {
      let q = $[Q]
      switch (q.mode) {
        case b.NUMERIC:
          J.push([
            q,
            { data: q.data, mode: b.ALPHANUMERIC, length: q.length },
            { data: q.data, mode: b.BYTE, length: q.length },
          ])
          break
        case b.ALPHANUMERIC:
          J.push([q, { data: q.data, mode: b.BYTE, length: q.length }])
          break
        case b.KANJI:
          J.push([q, { data: q.data, mode: b.BYTE, length: H8(q.data) }])
          break
        case b.BYTE:
          J.push([{ data: q.data, mode: b.BYTE, length: H8(q.data) }])
      }
    }
    return J
  }
  function H7($, J) {
    let Q = {},
      q = { start: {} },
      W = ["start"]
    for (let Y = 0; Y < $.length; Y++) {
      let H = $[Y],
        X = []
      for (let G = 0; G < H.length; G++) {
        let M = H[G],
          _ = "" + Y + G
        ;(X.push(_), (Q[_] = { node: M, lastCount: 0 }), (q[_] = {}))
        for (let O = 0; O < W.length; O++) {
          let U = W[O]
          if (Q[U] && Q[U].node.mode === M.mode)
            ((q[U][_] = e1(Q[U].lastCount + M.length, M.mode) - e1(Q[U].lastCount, M.mode)),
              (Q[U].lastCount += M.length))
          else {
            if (Q[U]) Q[U].lastCount = M.length
            q[U][_] = e1(M.length, M.mode) + 4 + b.getCharCountIndicator(M.mode, J)
          }
        }
      }
      W = X
    }
    for (let Y = 0; Y < W.length; Y++) q[W[Y]].end = 0
    return { map: q, table: Q }
  }
  function X8($, J) {
    let Q,
      q = b.getBestModeForData($)
    if (((Q = b.from(J, q)), Q !== b.BYTE && Q.bit < q.bit))
      throw Error(
        '"' +
          $ +
          '" cannot be encoded with mode ' +
          b.toString(Q) +
          `.
 Suggested mode is: ` +
          b.toString(q),
      )
    if (Q === b.KANJI && !j1.isKanjiModeEnabled()) Q = b.BYTE
    switch (Q) {
      case b.NUMERIC:
        return new G8($)
      case b.ALPHANUMERIC:
        return new M8($)
      case b.KANJI:
        return new _8($)
      case b.BYTE:
        return new V8($)
    }
  }
  X7.fromArray = function (J) {
    return J.reduce(function (Q, q) {
      if (typeof q === "string") Q.push(X8(q, null))
      else if (q.data) Q.push(X8(q.data, q.mode))
      return Q
    }, [])
  }
  X7.fromString = function (J, Q) {
    let q = O8(J, j1.isKanjiModeEnabled()),
      W = W7(q),
      Y = H7(W, Q),
      H = q7.find_path(Y.map, "start", "end"),
      X = []
    for (let G = 1; G < H.length - 1; G++) X.push(Y.table[H[G]].node)
    return X7.fromArray(Y7(X))
  }
  X7.rawSplit = function (J) {
    return X7.fromArray(O8(J, j1.isKanjiModeEnabled()))
  }
})
var j8 = f((I7) => {
  var B1 = T0(),
    J2 = M1(),
    V7 = I9(),
    _7 = C9(),
    O7 = T9(),
    U7 = k9(),
    Y2 = h9(),
    W2 = y1(),
    j7 = l9(),
    K1 = r9(),
    K7 = i9(),
    B7 = z0(),
    Q2 = U8()
  function N7($, J) {
    let Q = $.size,
      q = U7.getPositions(J)
    for (let W = 0; W < q.length; W++) {
      let Y = q[W][0],
        H = q[W][1]
      for (let X = -1; X <= 7; X++) {
        if (Y + X <= -1 || Q <= Y + X) continue
        for (let G = -1; G <= 7; G++) {
          if (H + G <= -1 || Q <= H + G) continue
          if (
            (X >= 0 && X <= 6 && (G === 0 || G === 6)) ||
            (G >= 0 && G <= 6 && (X === 0 || X === 6)) ||
            (X >= 2 && X <= 4 && G >= 2 && G <= 4)
          )
            $.set(Y + X, H + G, !0, !0)
          else $.set(Y + X, H + G, !1, !0)
        }
      }
    }
  }
  function E7($) {
    let J = $.size
    for (let Q = 8; Q < J - 8; Q++) {
      let q = Q % 2 === 0
      ;($.set(Q, 6, q, !0), $.set(6, Q, q, !0))
    }
  }
  function R7($, J) {
    let Q = O7.getPositions(J)
    for (let q = 0; q < Q.length; q++) {
      let W = Q[q][0],
        Y = Q[q][1]
      for (let H = -2; H <= 2; H++)
        for (let X = -2; X <= 2; X++)
          if (H === -2 || H === 2 || X === -2 || X === 2 || (H === 0 && X === 0))
            $.set(W + H, Y + X, !0, !0)
          else $.set(W + H, Y + X, !1, !0)
    }
  }
  function A7($, J) {
    let Q = $.size,
      q = K1.getEncodedBits(J),
      W,
      Y,
      H
    for (let X = 0; X < 18; X++)
      ((W = Math.floor(X / 3)),
        (Y = (X % 3) + Q - 8 - 3),
        (H = ((q >> X) & 1) === 1),
        $.set(W, Y, H, !0),
        $.set(Y, W, H, !0))
  }
  function q2($, J, Q) {
    let q = $.size,
      W = K7.getEncodedBits(J, Q),
      Y,
      H
    for (Y = 0; Y < 15; Y++) {
      if (((H = ((W >> Y) & 1) === 1), Y < 6)) $.set(Y, 8, H, !0)
      else if (Y < 8) $.set(Y + 1, 8, H, !0)
      else $.set(q - 15 + Y, 8, H, !0)
      if (Y < 8) $.set(8, q - Y - 1, H, !0)
      else if (Y < 9) $.set(8, 15 - Y - 1 + 1, H, !0)
      else $.set(8, 15 - Y - 1, H, !0)
    }
    $.set(q - 8, 8, 1, !0)
  }
  function F7($, J) {
    let Q = $.size,
      q = -1,
      W = Q - 1,
      Y = 7,
      H = 0
    for (let X = Q - 1; X > 0; X -= 2) {
      if (X === 6) X--
      while (!0) {
        for (let G = 0; G < 2; G++)
          if (!$.isReserved(W, X - G)) {
            let M = !1
            if (H < J.length) M = ((J[H] >>> Y) & 1) === 1
            if (($.set(W, X - G, M), Y--, Y === -1)) (H++, (Y = 7))
          }
        if (((W += q), W < 0 || Q <= W)) {
          ;((W -= q), (q = -q))
          break
        }
      }
    }
  }
  function D7($, J, Q) {
    let q = new V7()
    Q.forEach(function (G) {
      ;(q.put(G.mode.bit, 4), q.put(G.getLength(), B7.getCharCountIndicator(G.mode, $)), G.write(q))
    })
    let W = B1.getSymbolTotalCodewords($),
      Y = W2.getTotalCodewordsCount($, J),
      H = (W - Y) * 8
    if (q.getLengthInBits() + 4 <= H) q.put(0, 4)
    while (q.getLengthInBits() % 8 !== 0) q.putBit(0)
    let X = (H - q.getLengthInBits()) / 8
    for (let G = 0; G < X; G++) q.put(G % 2 ? 17 : 236, 8)
    return L7(q, $, J)
  }
  function L7($, J, Q) {
    let q = B1.getSymbolTotalCodewords(J),
      W = W2.getTotalCodewordsCount(J, Q),
      Y = q - W,
      H = W2.getBlocksCount(J, Q),
      X = q % H,
      G = H - X,
      M = Math.floor(q / H),
      _ = Math.floor(Y / H),
      O = _ + 1,
      U = M - _,
      R = new j7(U),
      N = 0,
      D = Array(H),
      I = Array(H),
      T = 0,
      v = new Uint8Array($.buffer)
    for (let i = 0; i < H; i++) {
      let J0 = i < G ? _ : O
      ;((D[i] = v.slice(N, N + J0)), (I[i] = R.encode(D[i])), (N += J0), (T = Math.max(T, J0)))
    }
    let h = new Uint8Array(q),
      k = 0,
      x,
      n
    for (x = 0; x < T; x++) for (n = 0; n < H; n++) if (x < D[n].length) h[k++] = D[n][x]
    for (x = 0; x < U; x++) for (n = 0; n < H; n++) h[k++] = I[n][x]
    return h
  }
  function S7($, J, Q, q) {
    let W
    if (Array.isArray($)) W = Q2.fromArray($)
    else if (typeof $ === "string") {
      let M = J
      if (!M) {
        let _ = Q2.rawSplit($)
        M = K1.getBestVersionForData(_, Q)
      }
      W = Q2.fromString($, M || 40)
    } else throw Error("Invalid data")
    let Y = K1.getBestVersionForData(W, Q)
    if (!Y) throw Error("The amount of data is too big to be stored in a QR Code")
    if (!J) J = Y
    else if (J < Y)
      throw Error(
        `
The chosen QR Code version cannot contain this amount of data.
Minimum version required to store current data is: ` +
          Y +
          `.
`,
      )
    let H = D7(J, Q, W),
      X = B1.getSymbolSize(J),
      G = new _7(X)
    if ((N7(G, J), E7(G), R7(G, J), q2(G, Q, 0), J >= 7)) A7(G, J)
    if ((F7(G, H), isNaN(q))) q = Y2.getBestMask(G, q2.bind(null, G, Q))
    return (
      Y2.applyMask(q, G),
      q2(G, Q, q),
      { modules: G, version: J, errorCorrectionLevel: Q, maskPattern: q, segments: W }
    )
  }
  I7.create = function (J, Q) {
    if (typeof J > "u" || J === "") throw Error("No input text")
    let q = J2.M,
      W,
      Y
    if (typeof Q < "u") {
      if (
        ((q = J2.from(Q.errorCorrectionLevel, J2.M)),
        (W = K1.from(Q.version)),
        (Y = Y2.from(Q.maskPattern)),
        Q.toSJISFunc)
      )
        B1.setToSJISFunction(Q.toSJISFunc)
    }
    return S7(J, W, q, Y)
  }
})
var X2 = f((C7) => {
  function K8($) {
    if (typeof $ === "number") $ = $.toString()
    if (typeof $ !== "string") throw Error("Color should be defined as hex string")
    let J = $.slice().replace("#", "").split("")
    if (J.length < 3 || J.length === 5 || J.length > 8) throw Error("Invalid hex color: " + $)
    if (J.length === 3 || J.length === 4)
      J = Array.prototype.concat.apply(
        [],
        J.map(function (q) {
          return [q, q]
        }),
      )
    if (J.length === 6) J.push("F", "F")
    let Q = parseInt(J.join(""), 16)
    return {
      r: (Q >> 24) & 255,
      g: (Q >> 16) & 255,
      b: (Q >> 8) & 255,
      a: Q & 255,
      hex: "#" + J.slice(0, 6).join(""),
    }
  }
  C7.getOptions = function (J) {
    if (!J) J = {}
    if (!J.color) J.color = {}
    let Q = typeof J.margin > "u" || J.margin === null || J.margin < 0 ? 4 : J.margin,
      q = J.width && J.width >= 21 ? J.width : void 0,
      W = J.scale || 4
    return {
      width: q,
      scale: q ? 4 : W,
      margin: Q,
      color: { dark: K8(J.color.dark || "#000000ff"), light: K8(J.color.light || "#ffffffff") },
      type: J.type,
      rendererOpts: J.rendererOpts || {},
    }
  }
  C7.getScale = function (J, Q) {
    return Q.width && Q.width >= J + Q.margin * 2 ? Q.width / (J + Q.margin * 2) : Q.scale
  }
  C7.getImageWidth = function (J, Q) {
    let q = C7.getScale(J, Q)
    return Math.floor((J + Q.margin * 2) * q)
  }
  C7.qrToImageData = function (J, Q, q) {
    let W = Q.modules.size,
      Y = Q.modules.data,
      H = C7.getScale(W, q),
      X = Math.floor((W + q.margin * 2) * H),
      G = q.margin * H,
      M = [q.color.light, q.color.dark]
    for (let _ = 0; _ < X; _++)
      for (let O = 0; O < X; O++) {
        let U = (_ * X + O) * 4,
          R = q.color.light
        if (_ >= G && O >= G && _ < X - G && O < X - G) {
          let N = Math.floor((_ - G) / H),
            D = Math.floor((O - G) / H)
          R = M[Y[N * W + D] ? 1 : 0]
        }
        ;((J[U++] = R.r), (J[U++] = R.g), (J[U++] = R.b), (J[U] = R.a))
      }
  }
})
var N8 = f((f7) => {
  var G2 = X2()
  function z7($, J, Q) {
    if (($.clearRect(0, 0, J.width, J.height), !J.style)) J.style = {}
    ;((J.height = Q), (J.width = Q), (J.style.height = Q + "px"), (J.style.width = Q + "px"))
  }
  function b7() {
    try {
      return document.createElement("canvas")
    } catch ($) {
      throw Error("You need to specify a canvas element")
    }
  }
  f7.render = function (J, Q, q) {
    let W = q,
      Y = Q
    if (typeof W > "u" && (!Q || !Q.getContext)) ((W = Q), (Q = void 0))
    if (!Q) Y = b7()
    W = G2.getOptions(W)
    let H = G2.getImageWidth(J.modules.size, W),
      X = Y.getContext("2d"),
      G = X.createImageData(H, H)
    return (G2.qrToImageData(G.data, J, W), z7(X, Y, H), X.putImageData(G, 0, 0), Y)
  }
  f7.renderToDataURL = function (J, Q, q) {
    let W = q
    if (typeof W > "u" && (!Q || !Q.getContext)) ((W = Q), (Q = void 0))
    if (!W) W = {}
    let Y = f7.render(J, Q, W),
      H = W.type || "image/png",
      X = W.rendererOpts || {}
    return Y.toDataURL(H, X.quality)
  }
})
var R8 = f((g7) => {
  var v7 = X2()
  function E8($, J) {
    let Q = $.a / 255,
      q = J + '="' + $.hex + '"'
    return Q < 1 ? q + " " + J + '-opacity="' + Q.toFixed(2).slice(1) + '"' : q
  }
  function M2($, J, Q) {
    let q = $ + J
    if (typeof Q < "u") q += " " + Q
    return q
  }
  function h7($, J, Q) {
    let q = "",
      W = 0,
      Y = !1,
      H = 0
    for (let X = 0; X < $.length; X++) {
      let G = Math.floor(X % J),
        M = Math.floor(X / J)
      if (!G && !Y) Y = !0
      if ($[X]) {
        if ((H++, !(X > 0 && G > 0 && $[X - 1])))
          ((q += Y ? M2("M", G + Q, 0.5 + M + Q) : M2("m", W, 0)), (W = 0), (Y = !1))
        if (!(G + 1 < J && $[X + 1])) ((q += M2("h", H)), (H = 0))
      } else W++
    }
    return q
  }
  g7.render = function (J, Q, q) {
    let W = v7.getOptions(Q),
      Y = J.modules.size,
      H = J.modules.data,
      X = Y + W.margin * 2,
      G = !W.color.light.a
        ? ""
        : "<path " + E8(W.color.light, "fill") + ' d="M0 0h' + X + "v" + X + 'H0z"/>',
      M = "<path " + E8(W.color.dark, "stroke") + ' d="' + h7(H, Y, W.margin) + '"/>',
      _ = 'viewBox="0 0 ' + X + " " + X + '"',
      U =
        '<svg xmlns="http://www.w3.org/2000/svg" ' +
        (!W.width ? "" : 'width="' + W.width + '" height="' + W.width + '" ') +
        _ +
        ' shape-rendering="crispEdges">' +
        G +
        M +
        `</svg>
`
    if (typeof q === "function") q(null, U)
    return U
  }
})
var l$ = f((p7) => {
  var y7 = N9(),
    V2 = j8(),
    A8 = N8(),
    u7 = R8()
  function _2($, J, Q, q, W) {
    let Y = [].slice.call(arguments, 1),
      H = Y.length,
      X = typeof Y[H - 1] === "function"
    if (!X && !y7()) throw Error("Callback required as last argument")
    if (X) {
      if (H < 2) throw Error("Too few arguments provided")
      if (H === 2) ((W = Q), (Q = J), (J = q = void 0))
      else if (H === 3)
        if (J.getContext && typeof W > "u") ((W = q), (q = void 0))
        else ((W = q), (q = Q), (Q = J), (J = void 0))
    } else {
      if (H < 1) throw Error("Too few arguments provided")
      if (H === 1) ((Q = J), (J = q = void 0))
      else if (H === 2 && !J.getContext) ((q = Q), (Q = J), (J = void 0))
      return new Promise(function (G, M) {
        try {
          let _ = V2.create(Q, q)
          G($(_, J, q))
        } catch (_) {
          M(_)
        }
      })
    }
    try {
      let G = V2.create(Q, q)
      W(null, $(G, J, q))
    } catch (G) {
      W(G)
    }
  }
  p7.create = V2.create
  p7.toCanvas = _2.bind(null, A8.render)
  p7.toDataURL = _2.bind(null, A8.renderToDataURL)
  p7.toString = _2.bind(null, function ($, J, Q) {
    return u7.render($, Q)
  })
})
var V = {}
H5(V, {
  void: () => fJ,
  util: () => w,
  unknown: () => zJ,
  union: () => gJ,
  undefined: () => wJ,
  tuple: () => uJ,
  transformer: () => iJ,
  symbol: () => CJ,
  string: () => h2,
  strictObject: () => hJ,
  setErrorMap: () => t8,
  set: () => xJ,
  record: () => pJ,
  quotelessJson: () => i8,
  promise: () => sJ,
  preprocess: () => eJ,
  pipeline: () => $5,
  ostring: () => J5,
  optional: () => aJ,
  onumber: () => Q5,
  oboolean: () => q5,
  objectUtil: () => P1,
  object: () => vJ,
  number: () => g2,
  nullable: () => tJ,
  null: () => TJ,
  never: () => bJ,
  nativeEnum: () => rJ,
  nan: () => SJ,
  map: () => lJ,
  makeIssue: () => L$,
  literal: () => oJ,
  lazy: () => dJ,
  late: () => DJ,
  isValid: () => S0,
  isDirty: () => e$,
  isAsync: () => r0,
  isAborted: () => t$,
  intersection: () => yJ,
  instanceof: () => LJ,
  getParsedType: () => M0,
  getErrorMap: () => c0,
  function: () => nJ,
  enum: () => cJ,
  effect: () => iJ,
  discriminatedUnion: () => mJ,
  defaultErrorMap: () => K0,
  datetimeRegex: () => f2,
  date: () => PJ,
  custom: () => v2,
  coerce: () => Y5,
  boolean: () => m2,
  bigint: () => IJ,
  array: () => ZJ,
  any: () => kJ,
  addIssueToContext: () => E,
  ZodVoid: () => I$,
  ZodUnknown: () => I0,
  ZodUnion: () => $$,
  ZodUndefined: () => t0,
  ZodType: () => C,
  ZodTuple: () => _0,
  ZodTransformer: () => G0,
  ZodSymbol: () => S$,
  ZodString: () => Y0,
  ZodSet: () => y0,
  ZodSchema: () => C,
  ZodRecord: () => P$,
  ZodReadonly: () => X$,
  ZodPromise: () => u0,
  ZodPipeline: () => T$,
  ZodParsedType: () => B,
  ZodOptional: () => H0,
  ZodObject: () => m,
  ZodNumber: () => P0,
  ZodNullable: () => N0,
  ZodNull: () => e0,
  ZodNever: () => V0,
  ZodNativeEnum: () => Y$,
  ZodNaN: () => w$,
  ZodMap: () => C$,
  ZodLiteral: () => q$,
  ZodLazy: () => Q$,
  ZodIssueCode: () => j,
  ZodIntersection: () => J$,
  ZodFunction: () => i0,
  ZodFirstPartyTypeKind: () => S,
  ZodError: () => e,
  ZodEnum: () => w0,
  ZodEffects: () => G0,
  ZodDiscriminatedUnion: () => $1,
  ZodDefault: () => W$,
  ZodDate: () => g0,
  ZodCatch: () => H$,
  ZodBranded: () => J1,
  ZodBoolean: () => a0,
  ZodBigInt: () => C0,
  ZodArray: () => W0,
  ZodAny: () => m0,
  Schema: () => C,
  ParseStatus: () => o,
  OK: () => c,
  NEVER: () => W5,
  INVALID: () => L,
  EMPTY_PATH: () => e8,
  DIRTY: () => h0,
  BRAND: () => FJ,
})
var w
;(function ($) {
  $.assertEqual = (W) => {}
  function J(W) {}
  $.assertIs = J
  function Q(W) {
    throw Error()
  }
  ;(($.assertNever = Q),
    ($.arrayToEnum = (W) => {
      let Y = {}
      for (let H of W) Y[H] = H
      return Y
    }),
    ($.getValidEnumValues = (W) => {
      let Y = $.objectKeys(W).filter((X) => typeof W[W[X]] !== "number"),
        H = {}
      for (let X of Y) H[X] = W[X]
      return $.objectValues(H)
    }),
    ($.objectValues = (W) => {
      return $.objectKeys(W).map(function (Y) {
        return W[Y]
      })
    }),
    ($.objectKeys =
      typeof Object.keys === "function"
        ? (W) => Object.keys(W)
        : (W) => {
            let Y = []
            for (let H in W) if (Object.prototype.hasOwnProperty.call(W, H)) Y.push(H)
            return Y
          }),
    ($.find = (W, Y) => {
      for (let H of W) if (Y(H)) return H
      return
    }),
    ($.isInteger =
      typeof Number.isInteger === "function"
        ? (W) => Number.isInteger(W)
        : (W) => typeof W === "number" && Number.isFinite(W) && Math.floor(W) === W))
  function q(W, Y = " | ") {
    return W.map((H) => (typeof H === "string" ? `'${H}'` : H)).join(Y)
  }
  ;(($.joinValues = q),
    ($.jsonStringifyReplacer = (W, Y) => {
      if (typeof Y === "bigint") return Y.toString()
      return Y
    }))
})(w || (w = {}))
var P1
;(function ($) {
  $.mergeShapes = (J, Q) => {
    return { ...J, ...Q }
  }
})(P1 || (P1 = {}))
var B = w.arrayToEnum([
    "string",
    "nan",
    "number",
    "integer",
    "float",
    "boolean",
    "date",
    "bigint",
    "symbol",
    "function",
    "undefined",
    "null",
    "array",
    "object",
    "unknown",
    "promise",
    "void",
    "never",
    "map",
    "set",
  ]),
  M0 = ($) => {
    switch (typeof $) {
      case "undefined":
        return B.undefined
      case "string":
        return B.string
      case "number":
        return Number.isNaN($) ? B.nan : B.number
      case "boolean":
        return B.boolean
      case "function":
        return B.function
      case "bigint":
        return B.bigint
      case "symbol":
        return B.symbol
      case "object":
        if (Array.isArray($)) return B.array
        if ($ === null) return B.null
        if ($.then && typeof $.then === "function" && $.catch && typeof $.catch === "function")
          return B.promise
        if (typeof Map < "u" && $ instanceof Map) return B.map
        if (typeof Set < "u" && $ instanceof Set) return B.set
        if (typeof Date < "u" && $ instanceof Date) return B.date
        return B.object
      default:
        return B.unknown
    }
  }
var j = w.arrayToEnum([
    "invalid_type",
    "invalid_literal",
    "custom",
    "invalid_union",
    "invalid_union_discriminator",
    "invalid_enum_value",
    "unrecognized_keys",
    "invalid_arguments",
    "invalid_return_type",
    "invalid_date",
    "invalid_string",
    "too_small",
    "too_big",
    "invalid_intersection_types",
    "not_multiple_of",
    "not_finite",
  ]),
  i8 = ($) => {
    return JSON.stringify($, null, 2).replace(/"([^"]+)":/g, "$1:")
  }
class e extends Error {
  get errors() {
    return this.issues
  }
  constructor($) {
    super()
    ;((this.issues = []),
      (this.addIssue = (Q) => {
        this.issues = [...this.issues, Q]
      }),
      (this.addIssues = (Q = []) => {
        this.issues = [...this.issues, ...Q]
      }))
    let J = new.target.prototype
    if (Object.setPrototypeOf) Object.setPrototypeOf(this, J)
    else this.__proto__ = J
    ;((this.name = "ZodError"), (this.issues = $))
  }
  format($) {
    let J =
        $ ||
        function (W) {
          return W.message
        },
      Q = { _errors: [] },
      q = (W) => {
        for (let Y of W.issues)
          if (Y.code === "invalid_union") Y.unionErrors.map(q)
          else if (Y.code === "invalid_return_type") q(Y.returnTypeError)
          else if (Y.code === "invalid_arguments") q(Y.argumentsError)
          else if (Y.path.length === 0) Q._errors.push(J(Y))
          else {
            let H = Q,
              X = 0
            while (X < Y.path.length) {
              let G = Y.path[X]
              if (X !== Y.path.length - 1) H[G] = H[G] || { _errors: [] }
              else ((H[G] = H[G] || { _errors: [] }), H[G]._errors.push(J(Y)))
              ;((H = H[G]), X++)
            }
          }
      }
    return (q(this), Q)
  }
  static assert($) {
    if (!($ instanceof e)) throw Error(`Not a ZodError: ${$}`)
  }
  toString() {
    return this.message
  }
  get message() {
    return JSON.stringify(this.issues, w.jsonStringifyReplacer, 2)
  }
  get isEmpty() {
    return this.issues.length === 0
  }
  flatten($ = (J) => J.message) {
    let J = {},
      Q = []
    for (let q of this.issues)
      if (q.path.length > 0) {
        let W = q.path[0]
        ;((J[W] = J[W] || []), J[W].push($(q)))
      } else Q.push($(q))
    return { formErrors: Q, fieldErrors: J }
  }
  get formErrors() {
    return this.flatten()
  }
}
e.create = ($) => {
  return new e($)
}
var a8 = ($, J) => {
    let Q
    switch ($.code) {
      case j.invalid_type:
        if ($.received === B.undefined) Q = "Required"
        else Q = `Expected ${$.expected}, received ${$.received}`
        break
      case j.invalid_literal:
        Q = `Invalid literal value, expected ${JSON.stringify($.expected, w.jsonStringifyReplacer)}`
        break
      case j.unrecognized_keys:
        Q = `Unrecognized key(s) in object: ${w.joinValues($.keys, ", ")}`
        break
      case j.invalid_union:
        Q = "Invalid input"
        break
      case j.invalid_union_discriminator:
        Q = `Invalid discriminator value. Expected ${w.joinValues($.options)}`
        break
      case j.invalid_enum_value:
        Q = `Invalid enum value. Expected ${w.joinValues($.options)}, received '${$.received}'`
        break
      case j.invalid_arguments:
        Q = "Invalid function arguments"
        break
      case j.invalid_return_type:
        Q = "Invalid function return type"
        break
      case j.invalid_date:
        Q = "Invalid date"
        break
      case j.invalid_string:
        if (typeof $.validation === "object")
          if ("includes" in $.validation) {
            if (
              ((Q = `Invalid input: must include "${$.validation.includes}"`),
              typeof $.validation.position === "number")
            )
              Q = `${Q} at one or more positions greater than or equal to ${$.validation.position}`
          } else if ("startsWith" in $.validation)
            Q = `Invalid input: must start with "${$.validation.startsWith}"`
          else if ("endsWith" in $.validation)
            Q = `Invalid input: must end with "${$.validation.endsWith}"`
          else w.assertNever($.validation)
        else if ($.validation !== "regex") Q = `Invalid ${$.validation}`
        else Q = "Invalid"
        break
      case j.too_small:
        if ($.type === "array")
          Q = `Array must contain ${$.exact ? "exactly" : $.inclusive ? "at least" : "more than"} ${$.minimum} element(s)`
        else if ($.type === "string")
          Q = `String must contain ${$.exact ? "exactly" : $.inclusive ? "at least" : "over"} ${$.minimum} character(s)`
        else if ($.type === "number")
          Q = `Number must be ${$.exact ? "exactly equal to " : $.inclusive ? "greater than or equal to " : "greater than "}${$.minimum}`
        else if ($.type === "bigint")
          Q = `Number must be ${$.exact ? "exactly equal to " : $.inclusive ? "greater than or equal to " : "greater than "}${$.minimum}`
        else if ($.type === "date")
          Q = `Date must be ${$.exact ? "exactly equal to " : $.inclusive ? "greater than or equal to " : "greater than "}${new Date(Number($.minimum))}`
        else Q = "Invalid input"
        break
      case j.too_big:
        if ($.type === "array")
          Q = `Array must contain ${$.exact ? "exactly" : $.inclusive ? "at most" : "less than"} ${$.maximum} element(s)`
        else if ($.type === "string")
          Q = `String must contain ${$.exact ? "exactly" : $.inclusive ? "at most" : "under"} ${$.maximum} character(s)`
        else if ($.type === "number")
          Q = `Number must be ${$.exact ? "exactly" : $.inclusive ? "less than or equal to" : "less than"} ${$.maximum}`
        else if ($.type === "bigint")
          Q = `BigInt must be ${$.exact ? "exactly" : $.inclusive ? "less than or equal to" : "less than"} ${$.maximum}`
        else if ($.type === "date")
          Q = `Date must be ${$.exact ? "exactly" : $.inclusive ? "smaller than or equal to" : "smaller than"} ${new Date(Number($.maximum))}`
        else Q = "Invalid input"
        break
      case j.custom:
        Q = "Invalid input"
        break
      case j.invalid_intersection_types:
        Q = "Intersection results could not be merged"
        break
      case j.not_multiple_of:
        Q = `Number must be a multiple of ${$.multipleOf}`
        break
      case j.not_finite:
        Q = "Number must be finite"
        break
      default:
        ;((Q = J.defaultError), w.assertNever($))
    }
    return { message: Q }
  },
  K0 = a8
var w2 = K0
function t8($) {
  w2 = $
}
function c0() {
  return w2
}
var L$ = ($) => {
    let { data: J, path: Q, errorMaps: q, issueData: W } = $,
      Y = [...Q, ...(W.path || [])],
      H = { ...W, path: Y }
    if (W.message !== void 0) return { ...W, path: Y, message: W.message }
    let X = "",
      G = q
        .filter((M) => !!M)
        .slice()
        .reverse()
    for (let M of G) X = M(H, { data: J, defaultError: X }).message
    return { ...W, path: Y, message: X }
  },
  e8 = []
function E($, J) {
  let Q = c0(),
    q = L$({
      issueData: J,
      data: $.data,
      path: $.path,
      errorMaps: [$.common.contextualErrorMap, $.schemaErrorMap, Q, Q === K0 ? void 0 : K0].filter(
        (W) => !!W,
      ),
    })
  $.common.issues.push(q)
}
class o {
  constructor() {
    this.value = "valid"
  }
  dirty() {
    if (this.value === "valid") this.value = "dirty"
  }
  abort() {
    if (this.value !== "aborted") this.value = "aborted"
  }
  static mergeArray($, J) {
    let Q = []
    for (let q of J) {
      if (q.status === "aborted") return L
      if (q.status === "dirty") $.dirty()
      Q.push(q.value)
    }
    return { status: $.value, value: Q }
  }
  static async mergeObjectAsync($, J) {
    let Q = []
    for (let q of J) {
      let W = await q.key,
        Y = await q.value
      Q.push({ key: W, value: Y })
    }
    return o.mergeObjectSync($, Q)
  }
  static mergeObjectSync($, J) {
    let Q = {}
    for (let q of J) {
      let { key: W, value: Y } = q
      if (W.status === "aborted") return L
      if (Y.status === "aborted") return L
      if (W.status === "dirty") $.dirty()
      if (Y.status === "dirty") $.dirty()
      if (W.value !== "__proto__" && (typeof Y.value < "u" || q.alwaysSet)) Q[W.value] = Y.value
    }
    return { status: $.value, value: Q }
  }
}
var L = Object.freeze({ status: "aborted" }),
  h0 = ($) => ({ status: "dirty", value: $ }),
  c = ($) => ({ status: "valid", value: $ }),
  t$ = ($) => $.status === "aborted",
  e$ = ($) => $.status === "dirty",
  S0 = ($) => $.status === "valid",
  r0 = ($) => typeof Promise < "u" && $ instanceof Promise
var F
;(function ($) {
  ;(($.errToObj = (J) => (typeof J === "string" ? { message: J } : J || {})),
    ($.toString = (J) => (typeof J === "string" ? J : J?.message)))
})(F || (F = {}))
class X0 {
  constructor($, J, Q, q) {
    ;((this._cachedPath = []),
      (this.parent = $),
      (this.data = J),
      (this._path = Q),
      (this._key = q))
  }
  get path() {
    if (!this._cachedPath.length)
      if (Array.isArray(this._key)) this._cachedPath.push(...this._path, ...this._key)
      else this._cachedPath.push(...this._path, this._key)
    return this._cachedPath
  }
}
var T2 = ($, J) => {
  if (S0(J)) return { success: !0, data: J.value }
  else {
    if (!$.common.issues.length) throw Error("Validation failed but no issues detected.")
    return {
      success: !1,
      get error() {
        if (this._error) return this._error
        let Q = new e($.common.issues)
        return ((this._error = Q), this._error)
      },
    }
  }
}
function P($) {
  if (!$) return {}
  let { errorMap: J, invalid_type_error: Q, required_error: q, description: W } = $
  if (J && (Q || q))
    throw Error(
      `Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`,
    )
  if (J) return { errorMap: J, description: W }
  return {
    errorMap: (H, X) => {
      let { message: G } = $
      if (H.code === "invalid_enum_value") return { message: G ?? X.defaultError }
      if (typeof X.data > "u") return { message: G ?? q ?? X.defaultError }
      if (H.code !== "invalid_type") return { message: X.defaultError }
      return { message: G ?? Q ?? X.defaultError }
    },
    description: W,
  }
}
class C {
  get description() {
    return this._def.description
  }
  _getType($) {
    return M0($.data)
  }
  _getOrReturnCtx($, J) {
    return (
      J || {
        common: $.parent.common,
        data: $.data,
        parsedType: M0($.data),
        schemaErrorMap: this._def.errorMap,
        path: $.path,
        parent: $.parent,
      }
    )
  }
  _processInputParams($) {
    return {
      status: new o(),
      ctx: {
        common: $.parent.common,
        data: $.data,
        parsedType: M0($.data),
        schemaErrorMap: this._def.errorMap,
        path: $.path,
        parent: $.parent,
      },
    }
  }
  _parseSync($) {
    let J = this._parse($)
    if (r0(J)) throw Error("Synchronous parse encountered promise.")
    return J
  }
  _parseAsync($) {
    let J = this._parse($)
    return Promise.resolve(J)
  }
  parse($, J) {
    let Q = this.safeParse($, J)
    if (Q.success) return Q.data
    throw Q.error
  }
  safeParse($, J) {
    let Q = {
        common: { issues: [], async: J?.async ?? !1, contextualErrorMap: J?.errorMap },
        path: J?.path || [],
        schemaErrorMap: this._def.errorMap,
        parent: null,
        data: $,
        parsedType: M0($),
      },
      q = this._parseSync({ data: $, path: Q.path, parent: Q })
    return T2(Q, q)
  }
  "~validate"($) {
    let J = {
      common: { issues: [], async: !!this["~standard"].async },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data: $,
      parsedType: M0($),
    }
    if (!this["~standard"].async)
      try {
        let Q = this._parseSync({ data: $, path: [], parent: J })
        return S0(Q) ? { value: Q.value } : { issues: J.common.issues }
      } catch (Q) {
        if (Q?.message?.toLowerCase()?.includes("encountered")) this["~standard"].async = !0
        J.common = { issues: [], async: !0 }
      }
    return this._parseAsync({ data: $, path: [], parent: J }).then((Q) =>
      S0(Q) ? { value: Q.value } : { issues: J.common.issues },
    )
  }
  async parseAsync($, J) {
    let Q = await this.safeParseAsync($, J)
    if (Q.success) return Q.data
    throw Q.error
  }
  async safeParseAsync($, J) {
    let Q = {
        common: { issues: [], contextualErrorMap: J?.errorMap, async: !0 },
        path: J?.path || [],
        schemaErrorMap: this._def.errorMap,
        parent: null,
        data: $,
        parsedType: M0($),
      },
      q = this._parse({ data: $, path: Q.path, parent: Q }),
      W = await (r0(q) ? q : Promise.resolve(q))
    return T2(Q, W)
  }
  refine($, J) {
    let Q = (q) => {
      if (typeof J === "string" || typeof J > "u") return { message: J }
      else if (typeof J === "function") return J(q)
      else return J
    }
    return this._refinement((q, W) => {
      let Y = $(q),
        H = () => W.addIssue({ code: j.custom, ...Q(q) })
      if (typeof Promise < "u" && Y instanceof Promise)
        return Y.then((X) => {
          if (!X) return (H(), !1)
          else return !0
        })
      if (!Y) return (H(), !1)
      else return !0
    })
  }
  refinement($, J) {
    return this._refinement((Q, q) => {
      if (!$(Q)) return (q.addIssue(typeof J === "function" ? J(Q, q) : J), !1)
      else return !0
    })
  }
  _refinement($) {
    return new G0({
      schema: this,
      typeName: S.ZodEffects,
      effect: { type: "refinement", refinement: $ },
    })
  }
  superRefine($) {
    return this._refinement($)
  }
  constructor($) {
    ;((this.spa = this.safeParseAsync),
      (this._def = $),
      (this.parse = this.parse.bind(this)),
      (this.safeParse = this.safeParse.bind(this)),
      (this.parseAsync = this.parseAsync.bind(this)),
      (this.safeParseAsync = this.safeParseAsync.bind(this)),
      (this.spa = this.spa.bind(this)),
      (this.refine = this.refine.bind(this)),
      (this.refinement = this.refinement.bind(this)),
      (this.superRefine = this.superRefine.bind(this)),
      (this.optional = this.optional.bind(this)),
      (this.nullable = this.nullable.bind(this)),
      (this.nullish = this.nullish.bind(this)),
      (this.array = this.array.bind(this)),
      (this.promise = this.promise.bind(this)),
      (this.or = this.or.bind(this)),
      (this.and = this.and.bind(this)),
      (this.transform = this.transform.bind(this)),
      (this.brand = this.brand.bind(this)),
      (this.default = this.default.bind(this)),
      (this.catch = this.catch.bind(this)),
      (this.describe = this.describe.bind(this)),
      (this.pipe = this.pipe.bind(this)),
      (this.readonly = this.readonly.bind(this)),
      (this.isNullable = this.isNullable.bind(this)),
      (this.isOptional = this.isOptional.bind(this)),
      (this["~standard"] = { version: 1, vendor: "zod", validate: (J) => this["~validate"](J) }))
  }
  optional() {
    return H0.create(this, this._def)
  }
  nullable() {
    return N0.create(this, this._def)
  }
  nullish() {
    return this.nullable().optional()
  }
  array() {
    return W0.create(this)
  }
  promise() {
    return u0.create(this, this._def)
  }
  or($) {
    return $$.create([this, $], this._def)
  }
  and($) {
    return J$.create(this, $, this._def)
  }
  transform($) {
    return new G0({
      ...P(this._def),
      schema: this,
      typeName: S.ZodEffects,
      effect: { type: "transform", transform: $ },
    })
  }
  default($) {
    let J = typeof $ === "function" ? $ : () => $
    return new W$({ ...P(this._def), innerType: this, defaultValue: J, typeName: S.ZodDefault })
  }
  brand() {
    return new J1({ typeName: S.ZodBranded, type: this, ...P(this._def) })
  }
  catch($) {
    let J = typeof $ === "function" ? $ : () => $
    return new H$({ ...P(this._def), innerType: this, catchValue: J, typeName: S.ZodCatch })
  }
  describe($) {
    return new this.constructor({ ...this._def, description: $ })
  }
  pipe($) {
    return T$.create(this, $)
  }
  readonly() {
    return X$.create(this)
  }
  isOptional() {
    return this.safeParse(void 0).success
  }
  isNullable() {
    return this.safeParse(null).success
  }
}
var $J = /^c[^\s-]{8,}$/i,
  JJ = /^[0-9a-z]+$/,
  QJ = /^[0-9A-HJKMNP-TV-Z]{26}$/i,
  qJ = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i,
  YJ = /^[a-z0-9_-]{21}$/i,
  WJ = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/,
  HJ =
    /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/,
  XJ = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i,
  GJ = "^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$",
  C1,
  MJ =
    /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,
  VJ =
    /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/,
  _J =
    /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/,
  OJ =
    /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,
  UJ = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/,
  jJ = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/,
  z2 =
    "((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))",
  KJ = new RegExp(`^${z2}$`)
function b2($) {
  let J = "[0-5]\\d"
  if ($.precision) J = `${J}\\.\\d{${$.precision}}`
  else if ($.precision == null) J = `${J}(\\.\\d+)?`
  let Q = $.precision ? "+" : "?"
  return `([01]\\d|2[0-3]):[0-5]\\d(:${J})${Q}`
}
function BJ($) {
  return new RegExp(`^${b2($)}$`)
}
function f2($) {
  let J = `${z2}T${b2($)}`,
    Q = []
  if ((Q.push($.local ? "Z?" : "Z"), $.offset)) Q.push("([+-]\\d{2}:?\\d{2})")
  return ((J = `${J}(${Q.join("|")})`), new RegExp(`^${J}$`))
}
function NJ($, J) {
  if ((J === "v4" || !J) && MJ.test($)) return !0
  if ((J === "v6" || !J) && _J.test($)) return !0
  return !1
}
function EJ($, J) {
  if (!WJ.test($)) return !1
  try {
    let [Q] = $.split(".")
    if (!Q) return !1
    let q = Q.replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(Q.length + ((4 - (Q.length % 4)) % 4), "="),
      W = JSON.parse(atob(q))
    if (typeof W !== "object" || W === null) return !1
    if ("typ" in W && W?.typ !== "JWT") return !1
    if (!W.alg) return !1
    if (J && W.alg !== J) return !1
    return !0
  } catch {
    return !1
  }
}
function RJ($, J) {
  if ((J === "v4" || !J) && VJ.test($)) return !0
  if ((J === "v6" || !J) && OJ.test($)) return !0
  return !1
}
class Y0 extends C {
  _parse($) {
    if (this._def.coerce) $.data = String($.data)
    if (this._getType($) !== B.string) {
      let W = this._getOrReturnCtx($)
      return (E(W, { code: j.invalid_type, expected: B.string, received: W.parsedType }), L)
    }
    let Q = new o(),
      q = void 0
    for (let W of this._def.checks)
      if (W.kind === "min") {
        if ($.data.length < W.value)
          ((q = this._getOrReturnCtx($, q)),
            E(q, {
              code: j.too_small,
              minimum: W.value,
              type: "string",
              inclusive: !0,
              exact: !1,
              message: W.message,
            }),
            Q.dirty())
      } else if (W.kind === "max") {
        if ($.data.length > W.value)
          ((q = this._getOrReturnCtx($, q)),
            E(q, {
              code: j.too_big,
              maximum: W.value,
              type: "string",
              inclusive: !0,
              exact: !1,
              message: W.message,
            }),
            Q.dirty())
      } else if (W.kind === "length") {
        let Y = $.data.length > W.value,
          H = $.data.length < W.value
        if (Y || H) {
          if (((q = this._getOrReturnCtx($, q)), Y))
            E(q, {
              code: j.too_big,
              maximum: W.value,
              type: "string",
              inclusive: !0,
              exact: !0,
              message: W.message,
            })
          else if (H)
            E(q, {
              code: j.too_small,
              minimum: W.value,
              type: "string",
              inclusive: !0,
              exact: !0,
              message: W.message,
            })
          Q.dirty()
        }
      } else if (W.kind === "email") {
        if (!XJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "email", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "emoji") {
        if (!C1) C1 = new RegExp(GJ, "u")
        if (!C1.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "emoji", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "uuid") {
        if (!qJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "uuid", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "nanoid") {
        if (!YJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "nanoid", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "cuid") {
        if (!$J.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "cuid", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "cuid2") {
        if (!JJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "cuid2", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "ulid") {
        if (!QJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "ulid", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "url")
        try {
          new URL($.data)
        } catch {
          ;((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "url", code: j.invalid_string, message: W.message }),
            Q.dirty())
        }
      else if (W.kind === "regex") {
        if (((W.regex.lastIndex = 0), !W.regex.test($.data)))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "regex", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "trim") $.data = $.data.trim()
      else if (W.kind === "includes") {
        if (!$.data.includes(W.value, W.position))
          ((q = this._getOrReturnCtx($, q)),
            E(q, {
              code: j.invalid_string,
              validation: { includes: W.value, position: W.position },
              message: W.message,
            }),
            Q.dirty())
      } else if (W.kind === "toLowerCase") $.data = $.data.toLowerCase()
      else if (W.kind === "toUpperCase") $.data = $.data.toUpperCase()
      else if (W.kind === "startsWith") {
        if (!$.data.startsWith(W.value))
          ((q = this._getOrReturnCtx($, q)),
            E(q, {
              code: j.invalid_string,
              validation: { startsWith: W.value },
              message: W.message,
            }),
            Q.dirty())
      } else if (W.kind === "endsWith") {
        if (!$.data.endsWith(W.value))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { code: j.invalid_string, validation: { endsWith: W.value }, message: W.message }),
            Q.dirty())
      } else if (W.kind === "datetime") {
        if (!f2(W).test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { code: j.invalid_string, validation: "datetime", message: W.message }),
            Q.dirty())
      } else if (W.kind === "date") {
        if (!KJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { code: j.invalid_string, validation: "date", message: W.message }),
            Q.dirty())
      } else if (W.kind === "time") {
        if (!BJ(W).test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { code: j.invalid_string, validation: "time", message: W.message }),
            Q.dirty())
      } else if (W.kind === "duration") {
        if (!HJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "duration", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "ip") {
        if (!NJ($.data, W.version))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "ip", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "jwt") {
        if (!EJ($.data, W.alg))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "jwt", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "cidr") {
        if (!RJ($.data, W.version))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "cidr", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "base64") {
        if (!UJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "base64", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else if (W.kind === "base64url") {
        if (!jJ.test($.data))
          ((q = this._getOrReturnCtx($, q)),
            E(q, { validation: "base64url", code: j.invalid_string, message: W.message }),
            Q.dirty())
      } else w.assertNever(W)
    return { status: Q.value, value: $.data }
  }
  _regex($, J, Q) {
    return this.refinement((q) => $.test(q), {
      validation: J,
      code: j.invalid_string,
      ...F.errToObj(Q),
    })
  }
  _addCheck($) {
    return new Y0({ ...this._def, checks: [...this._def.checks, $] })
  }
  email($) {
    return this._addCheck({ kind: "email", ...F.errToObj($) })
  }
  url($) {
    return this._addCheck({ kind: "url", ...F.errToObj($) })
  }
  emoji($) {
    return this._addCheck({ kind: "emoji", ...F.errToObj($) })
  }
  uuid($) {
    return this._addCheck({ kind: "uuid", ...F.errToObj($) })
  }
  nanoid($) {
    return this._addCheck({ kind: "nanoid", ...F.errToObj($) })
  }
  cuid($) {
    return this._addCheck({ kind: "cuid", ...F.errToObj($) })
  }
  cuid2($) {
    return this._addCheck({ kind: "cuid2", ...F.errToObj($) })
  }
  ulid($) {
    return this._addCheck({ kind: "ulid", ...F.errToObj($) })
  }
  base64($) {
    return this._addCheck({ kind: "base64", ...F.errToObj($) })
  }
  base64url($) {
    return this._addCheck({ kind: "base64url", ...F.errToObj($) })
  }
  jwt($) {
    return this._addCheck({ kind: "jwt", ...F.errToObj($) })
  }
  ip($) {
    return this._addCheck({ kind: "ip", ...F.errToObj($) })
  }
  cidr($) {
    return this._addCheck({ kind: "cidr", ...F.errToObj($) })
  }
  datetime($) {
    if (typeof $ === "string")
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: !1,
        local: !1,
        message: $,
      })
    return this._addCheck({
      kind: "datetime",
      precision: typeof $?.precision > "u" ? null : $?.precision,
      offset: $?.offset ?? !1,
      local: $?.local ?? !1,
      ...F.errToObj($?.message),
    })
  }
  date($) {
    return this._addCheck({ kind: "date", message: $ })
  }
  time($) {
    if (typeof $ === "string") return this._addCheck({ kind: "time", precision: null, message: $ })
    return this._addCheck({
      kind: "time",
      precision: typeof $?.precision > "u" ? null : $?.precision,
      ...F.errToObj($?.message),
    })
  }
  duration($) {
    return this._addCheck({ kind: "duration", ...F.errToObj($) })
  }
  regex($, J) {
    return this._addCheck({ kind: "regex", regex: $, ...F.errToObj(J) })
  }
  includes($, J) {
    return this._addCheck({
      kind: "includes",
      value: $,
      position: J?.position,
      ...F.errToObj(J?.message),
    })
  }
  startsWith($, J) {
    return this._addCheck({ kind: "startsWith", value: $, ...F.errToObj(J) })
  }
  endsWith($, J) {
    return this._addCheck({ kind: "endsWith", value: $, ...F.errToObj(J) })
  }
  min($, J) {
    return this._addCheck({ kind: "min", value: $, ...F.errToObj(J) })
  }
  max($, J) {
    return this._addCheck({ kind: "max", value: $, ...F.errToObj(J) })
  }
  length($, J) {
    return this._addCheck({ kind: "length", value: $, ...F.errToObj(J) })
  }
  nonempty($) {
    return this.min(1, F.errToObj($))
  }
  trim() {
    return new Y0({ ...this._def, checks: [...this._def.checks, { kind: "trim" }] })
  }
  toLowerCase() {
    return new Y0({ ...this._def, checks: [...this._def.checks, { kind: "toLowerCase" }] })
  }
  toUpperCase() {
    return new Y0({ ...this._def, checks: [...this._def.checks, { kind: "toUpperCase" }] })
  }
  get isDatetime() {
    return !!this._def.checks.find(($) => $.kind === "datetime")
  }
  get isDate() {
    return !!this._def.checks.find(($) => $.kind === "date")
  }
  get isTime() {
    return !!this._def.checks.find(($) => $.kind === "time")
  }
  get isDuration() {
    return !!this._def.checks.find(($) => $.kind === "duration")
  }
  get isEmail() {
    return !!this._def.checks.find(($) => $.kind === "email")
  }
  get isURL() {
    return !!this._def.checks.find(($) => $.kind === "url")
  }
  get isEmoji() {
    return !!this._def.checks.find(($) => $.kind === "emoji")
  }
  get isUUID() {
    return !!this._def.checks.find(($) => $.kind === "uuid")
  }
  get isNANOID() {
    return !!this._def.checks.find(($) => $.kind === "nanoid")
  }
  get isCUID() {
    return !!this._def.checks.find(($) => $.kind === "cuid")
  }
  get isCUID2() {
    return !!this._def.checks.find(($) => $.kind === "cuid2")
  }
  get isULID() {
    return !!this._def.checks.find(($) => $.kind === "ulid")
  }
  get isIP() {
    return !!this._def.checks.find(($) => $.kind === "ip")
  }
  get isCIDR() {
    return !!this._def.checks.find(($) => $.kind === "cidr")
  }
  get isBase64() {
    return !!this._def.checks.find(($) => $.kind === "base64")
  }
  get isBase64url() {
    return !!this._def.checks.find(($) => $.kind === "base64url")
  }
  get minLength() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "min") {
        if ($ === null || J.value > $) $ = J.value
      }
    return $
  }
  get maxLength() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "max") {
        if ($ === null || J.value < $) $ = J.value
      }
    return $
  }
}
Y0.create = ($) => {
  return new Y0({ checks: [], typeName: S.ZodString, coerce: $?.coerce ?? !1, ...P($) })
}
function AJ($, J) {
  let Q = ($.toString().split(".")[1] || "").length,
    q = (J.toString().split(".")[1] || "").length,
    W = Q > q ? Q : q,
    Y = Number.parseInt($.toFixed(W).replace(".", "")),
    H = Number.parseInt(J.toFixed(W).replace(".", ""))
  return (Y % H) / 10 ** W
}
class P0 extends C {
  constructor() {
    super(...arguments)
    ;((this.min = this.gte), (this.max = this.lte), (this.step = this.multipleOf))
  }
  _parse($) {
    if (this._def.coerce) $.data = Number($.data)
    if (this._getType($) !== B.number) {
      let W = this._getOrReturnCtx($)
      return (E(W, { code: j.invalid_type, expected: B.number, received: W.parsedType }), L)
    }
    let Q = void 0,
      q = new o()
    for (let W of this._def.checks)
      if (W.kind === "int") {
        if (!w.isInteger($.data))
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, {
              code: j.invalid_type,
              expected: "integer",
              received: "float",
              message: W.message,
            }),
            q.dirty())
      } else if (W.kind === "min") {
        if (W.inclusive ? $.data < W.value : $.data <= W.value)
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, {
              code: j.too_small,
              minimum: W.value,
              type: "number",
              inclusive: W.inclusive,
              exact: !1,
              message: W.message,
            }),
            q.dirty())
      } else if (W.kind === "max") {
        if (W.inclusive ? $.data > W.value : $.data >= W.value)
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, {
              code: j.too_big,
              maximum: W.value,
              type: "number",
              inclusive: W.inclusive,
              exact: !1,
              message: W.message,
            }),
            q.dirty())
      } else if (W.kind === "multipleOf") {
        if (AJ($.data, W.value) !== 0)
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, { code: j.not_multiple_of, multipleOf: W.value, message: W.message }),
            q.dirty())
      } else if (W.kind === "finite") {
        if (!Number.isFinite($.data))
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, { code: j.not_finite, message: W.message }),
            q.dirty())
      } else w.assertNever(W)
    return { status: q.value, value: $.data }
  }
  gte($, J) {
    return this.setLimit("min", $, !0, F.toString(J))
  }
  gt($, J) {
    return this.setLimit("min", $, !1, F.toString(J))
  }
  lte($, J) {
    return this.setLimit("max", $, !0, F.toString(J))
  }
  lt($, J) {
    return this.setLimit("max", $, !1, F.toString(J))
  }
  setLimit($, J, Q, q) {
    return new P0({
      ...this._def,
      checks: [...this._def.checks, { kind: $, value: J, inclusive: Q, message: F.toString(q) }],
    })
  }
  _addCheck($) {
    return new P0({ ...this._def, checks: [...this._def.checks, $] })
  }
  int($) {
    return this._addCheck({ kind: "int", message: F.toString($) })
  }
  positive($) {
    return this._addCheck({ kind: "min", value: 0, inclusive: !1, message: F.toString($) })
  }
  negative($) {
    return this._addCheck({ kind: "max", value: 0, inclusive: !1, message: F.toString($) })
  }
  nonpositive($) {
    return this._addCheck({ kind: "max", value: 0, inclusive: !0, message: F.toString($) })
  }
  nonnegative($) {
    return this._addCheck({ kind: "min", value: 0, inclusive: !0, message: F.toString($) })
  }
  multipleOf($, J) {
    return this._addCheck({ kind: "multipleOf", value: $, message: F.toString(J) })
  }
  finite($) {
    return this._addCheck({ kind: "finite", message: F.toString($) })
  }
  safe($) {
    return this._addCheck({
      kind: "min",
      inclusive: !0,
      value: Number.MIN_SAFE_INTEGER,
      message: F.toString($),
    })._addCheck({
      kind: "max",
      inclusive: !0,
      value: Number.MAX_SAFE_INTEGER,
      message: F.toString($),
    })
  }
  get minValue() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "min") {
        if ($ === null || J.value > $) $ = J.value
      }
    return $
  }
  get maxValue() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "max") {
        if ($ === null || J.value < $) $ = J.value
      }
    return $
  }
  get isInt() {
    return !!this._def.checks.find(
      ($) => $.kind === "int" || ($.kind === "multipleOf" && w.isInteger($.value)),
    )
  }
  get isFinite() {
    let $ = null,
      J = null
    for (let Q of this._def.checks)
      if (Q.kind === "finite" || Q.kind === "int" || Q.kind === "multipleOf") return !0
      else if (Q.kind === "min") {
        if (J === null || Q.value > J) J = Q.value
      } else if (Q.kind === "max") {
        if ($ === null || Q.value < $) $ = Q.value
      }
    return Number.isFinite(J) && Number.isFinite($)
  }
}
P0.create = ($) => {
  return new P0({ checks: [], typeName: S.ZodNumber, coerce: $?.coerce || !1, ...P($) })
}
class C0 extends C {
  constructor() {
    super(...arguments)
    ;((this.min = this.gte), (this.max = this.lte))
  }
  _parse($) {
    if (this._def.coerce)
      try {
        $.data = BigInt($.data)
      } catch {
        return this._getInvalidInput($)
      }
    if (this._getType($) !== B.bigint) return this._getInvalidInput($)
    let Q = void 0,
      q = new o()
    for (let W of this._def.checks)
      if (W.kind === "min") {
        if (W.inclusive ? $.data < W.value : $.data <= W.value)
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, {
              code: j.too_small,
              type: "bigint",
              minimum: W.value,
              inclusive: W.inclusive,
              message: W.message,
            }),
            q.dirty())
      } else if (W.kind === "max") {
        if (W.inclusive ? $.data > W.value : $.data >= W.value)
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, {
              code: j.too_big,
              type: "bigint",
              maximum: W.value,
              inclusive: W.inclusive,
              message: W.message,
            }),
            q.dirty())
      } else if (W.kind === "multipleOf") {
        if ($.data % W.value !== BigInt(0))
          ((Q = this._getOrReturnCtx($, Q)),
            E(Q, { code: j.not_multiple_of, multipleOf: W.value, message: W.message }),
            q.dirty())
      } else w.assertNever(W)
    return { status: q.value, value: $.data }
  }
  _getInvalidInput($) {
    let J = this._getOrReturnCtx($)
    return (E(J, { code: j.invalid_type, expected: B.bigint, received: J.parsedType }), L)
  }
  gte($, J) {
    return this.setLimit("min", $, !0, F.toString(J))
  }
  gt($, J) {
    return this.setLimit("min", $, !1, F.toString(J))
  }
  lte($, J) {
    return this.setLimit("max", $, !0, F.toString(J))
  }
  lt($, J) {
    return this.setLimit("max", $, !1, F.toString(J))
  }
  setLimit($, J, Q, q) {
    return new C0({
      ...this._def,
      checks: [...this._def.checks, { kind: $, value: J, inclusive: Q, message: F.toString(q) }],
    })
  }
  _addCheck($) {
    return new C0({ ...this._def, checks: [...this._def.checks, $] })
  }
  positive($) {
    return this._addCheck({ kind: "min", value: BigInt(0), inclusive: !1, message: F.toString($) })
  }
  negative($) {
    return this._addCheck({ kind: "max", value: BigInt(0), inclusive: !1, message: F.toString($) })
  }
  nonpositive($) {
    return this._addCheck({ kind: "max", value: BigInt(0), inclusive: !0, message: F.toString($) })
  }
  nonnegative($) {
    return this._addCheck({ kind: "min", value: BigInt(0), inclusive: !0, message: F.toString($) })
  }
  multipleOf($, J) {
    return this._addCheck({ kind: "multipleOf", value: $, message: F.toString(J) })
  }
  get minValue() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "min") {
        if ($ === null || J.value > $) $ = J.value
      }
    return $
  }
  get maxValue() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "max") {
        if ($ === null || J.value < $) $ = J.value
      }
    return $
  }
}
C0.create = ($) => {
  return new C0({ checks: [], typeName: S.ZodBigInt, coerce: $?.coerce ?? !1, ...P($) })
}
class a0 extends C {
  _parse($) {
    if (this._def.coerce) $.data = Boolean($.data)
    if (this._getType($) !== B.boolean) {
      let Q = this._getOrReturnCtx($)
      return (E(Q, { code: j.invalid_type, expected: B.boolean, received: Q.parsedType }), L)
    }
    return c($.data)
  }
}
a0.create = ($) => {
  return new a0({ typeName: S.ZodBoolean, coerce: $?.coerce || !1, ...P($) })
}
class g0 extends C {
  _parse($) {
    if (this._def.coerce) $.data = new Date($.data)
    if (this._getType($) !== B.date) {
      let W = this._getOrReturnCtx($)
      return (E(W, { code: j.invalid_type, expected: B.date, received: W.parsedType }), L)
    }
    if (Number.isNaN($.data.getTime())) {
      let W = this._getOrReturnCtx($)
      return (E(W, { code: j.invalid_date }), L)
    }
    let Q = new o(),
      q = void 0
    for (let W of this._def.checks)
      if (W.kind === "min") {
        if ($.data.getTime() < W.value)
          ((q = this._getOrReturnCtx($, q)),
            E(q, {
              code: j.too_small,
              message: W.message,
              inclusive: !0,
              exact: !1,
              minimum: W.value,
              type: "date",
            }),
            Q.dirty())
      } else if (W.kind === "max") {
        if ($.data.getTime() > W.value)
          ((q = this._getOrReturnCtx($, q)),
            E(q, {
              code: j.too_big,
              message: W.message,
              inclusive: !0,
              exact: !1,
              maximum: W.value,
              type: "date",
            }),
            Q.dirty())
      } else w.assertNever(W)
    return { status: Q.value, value: new Date($.data.getTime()) }
  }
  _addCheck($) {
    return new g0({ ...this._def, checks: [...this._def.checks, $] })
  }
  min($, J) {
    return this._addCheck({ kind: "min", value: $.getTime(), message: F.toString(J) })
  }
  max($, J) {
    return this._addCheck({ kind: "max", value: $.getTime(), message: F.toString(J) })
  }
  get minDate() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "min") {
        if ($ === null || J.value > $) $ = J.value
      }
    return $ != null ? new Date($) : null
  }
  get maxDate() {
    let $ = null
    for (let J of this._def.checks)
      if (J.kind === "max") {
        if ($ === null || J.value < $) $ = J.value
      }
    return $ != null ? new Date($) : null
  }
}
g0.create = ($) => {
  return new g0({ checks: [], coerce: $?.coerce || !1, typeName: S.ZodDate, ...P($) })
}
class S$ extends C {
  _parse($) {
    if (this._getType($) !== B.symbol) {
      let Q = this._getOrReturnCtx($)
      return (E(Q, { code: j.invalid_type, expected: B.symbol, received: Q.parsedType }), L)
    }
    return c($.data)
  }
}
S$.create = ($) => {
  return new S$({ typeName: S.ZodSymbol, ...P($) })
}
class t0 extends C {
  _parse($) {
    if (this._getType($) !== B.undefined) {
      let Q = this._getOrReturnCtx($)
      return (E(Q, { code: j.invalid_type, expected: B.undefined, received: Q.parsedType }), L)
    }
    return c($.data)
  }
}
t0.create = ($) => {
  return new t0({ typeName: S.ZodUndefined, ...P($) })
}
class e0 extends C {
  _parse($) {
    if (this._getType($) !== B.null) {
      let Q = this._getOrReturnCtx($)
      return (E(Q, { code: j.invalid_type, expected: B.null, received: Q.parsedType }), L)
    }
    return c($.data)
  }
}
e0.create = ($) => {
  return new e0({ typeName: S.ZodNull, ...P($) })
}
class m0 extends C {
  constructor() {
    super(...arguments)
    this._any = !0
  }
  _parse($) {
    return c($.data)
  }
}
m0.create = ($) => {
  return new m0({ typeName: S.ZodAny, ...P($) })
}
class I0 extends C {
  constructor() {
    super(...arguments)
    this._unknown = !0
  }
  _parse($) {
    return c($.data)
  }
}
I0.create = ($) => {
  return new I0({ typeName: S.ZodUnknown, ...P($) })
}
class V0 extends C {
  _parse($) {
    let J = this._getOrReturnCtx($)
    return (E(J, { code: j.invalid_type, expected: B.never, received: J.parsedType }), L)
  }
}
V0.create = ($) => {
  return new V0({ typeName: S.ZodNever, ...P($) })
}
class I$ extends C {
  _parse($) {
    if (this._getType($) !== B.undefined) {
      let Q = this._getOrReturnCtx($)
      return (E(Q, { code: j.invalid_type, expected: B.void, received: Q.parsedType }), L)
    }
    return c($.data)
  }
}
I$.create = ($) => {
  return new I$({ typeName: S.ZodVoid, ...P($) })
}
class W0 extends C {
  _parse($) {
    let { ctx: J, status: Q } = this._processInputParams($),
      q = this._def
    if (J.parsedType !== B.array)
      return (E(J, { code: j.invalid_type, expected: B.array, received: J.parsedType }), L)
    if (q.exactLength !== null) {
      let Y = J.data.length > q.exactLength.value,
        H = J.data.length < q.exactLength.value
      if (Y || H)
        (E(J, {
          code: Y ? j.too_big : j.too_small,
          minimum: H ? q.exactLength.value : void 0,
          maximum: Y ? q.exactLength.value : void 0,
          type: "array",
          inclusive: !0,
          exact: !0,
          message: q.exactLength.message,
        }),
          Q.dirty())
    }
    if (q.minLength !== null) {
      if (J.data.length < q.minLength.value)
        (E(J, {
          code: j.too_small,
          minimum: q.minLength.value,
          type: "array",
          inclusive: !0,
          exact: !1,
          message: q.minLength.message,
        }),
          Q.dirty())
    }
    if (q.maxLength !== null) {
      if (J.data.length > q.maxLength.value)
        (E(J, {
          code: j.too_big,
          maximum: q.maxLength.value,
          type: "array",
          inclusive: !0,
          exact: !1,
          message: q.maxLength.message,
        }),
          Q.dirty())
    }
    if (J.common.async)
      return Promise.all(
        [...J.data].map((Y, H) => {
          return q.type._parseAsync(new X0(J, Y, J.path, H))
        }),
      ).then((Y) => {
        return o.mergeArray(Q, Y)
      })
    let W = [...J.data].map((Y, H) => {
      return q.type._parseSync(new X0(J, Y, J.path, H))
    })
    return o.mergeArray(Q, W)
  }
  get element() {
    return this._def.type
  }
  min($, J) {
    return new W0({ ...this._def, minLength: { value: $, message: F.toString(J) } })
  }
  max($, J) {
    return new W0({ ...this._def, maxLength: { value: $, message: F.toString(J) } })
  }
  length($, J) {
    return new W0({ ...this._def, exactLength: { value: $, message: F.toString(J) } })
  }
  nonempty($) {
    return this.min(1, $)
  }
}
W0.create = ($, J) => {
  return new W0({
    type: $,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: S.ZodArray,
    ...P(J),
  })
}
function s0($) {
  if ($ instanceof m) {
    let J = {}
    for (let Q in $.shape) {
      let q = $.shape[Q]
      J[Q] = H0.create(s0(q))
    }
    return new m({ ...$._def, shape: () => J })
  } else if ($ instanceof W0) return new W0({ ...$._def, type: s0($.element) })
  else if ($ instanceof H0) return H0.create(s0($.unwrap()))
  else if ($ instanceof N0) return N0.create(s0($.unwrap()))
  else if ($ instanceof _0) return _0.create($.items.map((J) => s0(J)))
  else return $
}
class m extends C {
  constructor() {
    super(...arguments)
    ;((this._cached = null), (this.nonstrict = this.passthrough), (this.augment = this.extend))
  }
  _getCached() {
    if (this._cached !== null) return this._cached
    let $ = this._def.shape(),
      J = w.objectKeys($)
    return ((this._cached = { shape: $, keys: J }), this._cached)
  }
  _parse($) {
    if (this._getType($) !== B.object) {
      let G = this._getOrReturnCtx($)
      return (E(G, { code: j.invalid_type, expected: B.object, received: G.parsedType }), L)
    }
    let { status: Q, ctx: q } = this._processInputParams($),
      { shape: W, keys: Y } = this._getCached(),
      H = []
    if (!(this._def.catchall instanceof V0 && this._def.unknownKeys === "strip")) {
      for (let G in q.data) if (!Y.includes(G)) H.push(G)
    }
    let X = []
    for (let G of Y) {
      let M = W[G],
        _ = q.data[G]
      X.push({
        key: { status: "valid", value: G },
        value: M._parse(new X0(q, _, q.path, G)),
        alwaysSet: G in q.data,
      })
    }
    if (this._def.catchall instanceof V0) {
      let G = this._def.unknownKeys
      if (G === "passthrough")
        for (let M of H)
          X.push({
            key: { status: "valid", value: M },
            value: { status: "valid", value: q.data[M] },
          })
      else if (G === "strict") {
        if (H.length > 0) (E(q, { code: j.unrecognized_keys, keys: H }), Q.dirty())
      } else if (G === "strip");
      else throw Error("Internal ZodObject error: invalid unknownKeys value.")
    } else {
      let G = this._def.catchall
      for (let M of H) {
        let _ = q.data[M]
        X.push({
          key: { status: "valid", value: M },
          value: G._parse(new X0(q, _, q.path, M)),
          alwaysSet: M in q.data,
        })
      }
    }
    if (q.common.async)
      return Promise.resolve()
        .then(async () => {
          let G = []
          for (let M of X) {
            let _ = await M.key,
              O = await M.value
            G.push({ key: _, value: O, alwaysSet: M.alwaysSet })
          }
          return G
        })
        .then((G) => {
          return o.mergeObjectSync(Q, G)
        })
    else return o.mergeObjectSync(Q, X)
  }
  get shape() {
    return this._def.shape()
  }
  strict($) {
    return (
      F.errToObj,
      new m({
        ...this._def,
        unknownKeys: "strict",
        ...($ !== void 0
          ? {
              errorMap: (J, Q) => {
                let q = this._def.errorMap?.(J, Q).message ?? Q.defaultError
                if (J.code === "unrecognized_keys") return { message: F.errToObj($).message ?? q }
                return { message: q }
              },
            }
          : {}),
      })
    )
  }
  strip() {
    return new m({ ...this._def, unknownKeys: "strip" })
  }
  passthrough() {
    return new m({ ...this._def, unknownKeys: "passthrough" })
  }
  extend($) {
    return new m({ ...this._def, shape: () => ({ ...this._def.shape(), ...$ }) })
  }
  merge($) {
    return new m({
      unknownKeys: $._def.unknownKeys,
      catchall: $._def.catchall,
      shape: () => ({ ...this._def.shape(), ...$._def.shape() }),
      typeName: S.ZodObject,
    })
  }
  setKey($, J) {
    return this.augment({ [$]: J })
  }
  catchall($) {
    return new m({ ...this._def, catchall: $ })
  }
  pick($) {
    let J = {}
    for (let Q of w.objectKeys($)) if ($[Q] && this.shape[Q]) J[Q] = this.shape[Q]
    return new m({ ...this._def, shape: () => J })
  }
  omit($) {
    let J = {}
    for (let Q of w.objectKeys(this.shape)) if (!$[Q]) J[Q] = this.shape[Q]
    return new m({ ...this._def, shape: () => J })
  }
  deepPartial() {
    return s0(this)
  }
  partial($) {
    let J = {}
    for (let Q of w.objectKeys(this.shape)) {
      let q = this.shape[Q]
      if ($ && !$[Q]) J[Q] = q
      else J[Q] = q.optional()
    }
    return new m({ ...this._def, shape: () => J })
  }
  required($) {
    let J = {}
    for (let Q of w.objectKeys(this.shape))
      if ($ && !$[Q]) J[Q] = this.shape[Q]
      else {
        let W = this.shape[Q]
        while (W instanceof H0) W = W._def.innerType
        J[Q] = W
      }
    return new m({ ...this._def, shape: () => J })
  }
  keyof() {
    return Z2(w.objectKeys(this.shape))
  }
}
m.create = ($, J) => {
  return new m({
    shape: () => $,
    unknownKeys: "strip",
    catchall: V0.create(),
    typeName: S.ZodObject,
    ...P(J),
  })
}
m.strictCreate = ($, J) => {
  return new m({
    shape: () => $,
    unknownKeys: "strict",
    catchall: V0.create(),
    typeName: S.ZodObject,
    ...P(J),
  })
}
m.lazycreate = ($, J) => {
  return new m({
    shape: $,
    unknownKeys: "strip",
    catchall: V0.create(),
    typeName: S.ZodObject,
    ...P(J),
  })
}
class $$ extends C {
  _parse($) {
    let { ctx: J } = this._processInputParams($),
      Q = this._def.options
    function q(W) {
      for (let H of W) if (H.result.status === "valid") return H.result
      for (let H of W)
        if (H.result.status === "dirty")
          return (J.common.issues.push(...H.ctx.common.issues), H.result)
      let Y = W.map((H) => new e(H.ctx.common.issues))
      return (E(J, { code: j.invalid_union, unionErrors: Y }), L)
    }
    if (J.common.async)
      return Promise.all(
        Q.map(async (W) => {
          let Y = { ...J, common: { ...J.common, issues: [] }, parent: null }
          return { result: await W._parseAsync({ data: J.data, path: J.path, parent: Y }), ctx: Y }
        }),
      ).then(q)
    else {
      let W = void 0,
        Y = []
      for (let X of Q) {
        let G = { ...J, common: { ...J.common, issues: [] }, parent: null },
          M = X._parseSync({ data: J.data, path: J.path, parent: G })
        if (M.status === "valid") return M
        else if (M.status === "dirty" && !W) W = { result: M, ctx: G }
        if (G.common.issues.length) Y.push(G.common.issues)
      }
      if (W) return (J.common.issues.push(...W.ctx.common.issues), W.result)
      let H = Y.map((X) => new e(X))
      return (E(J, { code: j.invalid_union, unionErrors: H }), L)
    }
  }
  get options() {
    return this._def.options
  }
}
$$.create = ($, J) => {
  return new $$({ options: $, typeName: S.ZodUnion, ...P(J) })
}
var B0 = ($) => {
  if ($ instanceof Q$) return B0($.schema)
  else if ($ instanceof G0) return B0($.innerType())
  else if ($ instanceof q$) return [$.value]
  else if ($ instanceof w0) return $.options
  else if ($ instanceof Y$) return w.objectValues($.enum)
  else if ($ instanceof W$) return B0($._def.innerType)
  else if ($ instanceof t0) return [void 0]
  else if ($ instanceof e0) return [null]
  else if ($ instanceof H0) return [void 0, ...B0($.unwrap())]
  else if ($ instanceof N0) return [null, ...B0($.unwrap())]
  else if ($ instanceof J1) return B0($.unwrap())
  else if ($ instanceof X$) return B0($.unwrap())
  else if ($ instanceof H$) return B0($._def.innerType)
  else return []
}
class $1 extends C {
  _parse($) {
    let { ctx: J } = this._processInputParams($)
    if (J.parsedType !== B.object)
      return (E(J, { code: j.invalid_type, expected: B.object, received: J.parsedType }), L)
    let Q = this.discriminator,
      q = J.data[Q],
      W = this.optionsMap.get(q)
    if (!W)
      return (
        E(J, {
          code: j.invalid_union_discriminator,
          options: Array.from(this.optionsMap.keys()),
          path: [Q],
        }),
        L
      )
    if (J.common.async) return W._parseAsync({ data: J.data, path: J.path, parent: J })
    else return W._parseSync({ data: J.data, path: J.path, parent: J })
  }
  get discriminator() {
    return this._def.discriminator
  }
  get options() {
    return this._def.options
  }
  get optionsMap() {
    return this._def.optionsMap
  }
  static create($, J, Q) {
    let q = new Map()
    for (let W of J) {
      let Y = B0(W.shape[$])
      if (!Y.length)
        throw Error(
          `A discriminator value for key \`${$}\` could not be extracted from all schema options`,
        )
      for (let H of Y) {
        if (q.has(H))
          throw Error(`Discriminator property ${String($)} has duplicate value ${String(H)}`)
        q.set(H, W)
      }
    }
    return new $1({
      typeName: S.ZodDiscriminatedUnion,
      discriminator: $,
      options: J,
      optionsMap: q,
      ...P(Q),
    })
  }
}
function w1($, J) {
  let Q = M0($),
    q = M0(J)
  if ($ === J) return { valid: !0, data: $ }
  else if (Q === B.object && q === B.object) {
    let W = w.objectKeys(J),
      Y = w.objectKeys($).filter((X) => W.indexOf(X) !== -1),
      H = { ...$, ...J }
    for (let X of Y) {
      let G = w1($[X], J[X])
      if (!G.valid) return { valid: !1 }
      H[X] = G.data
    }
    return { valid: !0, data: H }
  } else if (Q === B.array && q === B.array) {
    if ($.length !== J.length) return { valid: !1 }
    let W = []
    for (let Y = 0; Y < $.length; Y++) {
      let H = $[Y],
        X = J[Y],
        G = w1(H, X)
      if (!G.valid) return { valid: !1 }
      W.push(G.data)
    }
    return { valid: !0, data: W }
  } else if (Q === B.date && q === B.date && +$ === +J) return { valid: !0, data: $ }
  else return { valid: !1 }
}
class J$ extends C {
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($),
      q = (W, Y) => {
        if (t$(W) || t$(Y)) return L
        let H = w1(W.value, Y.value)
        if (!H.valid) return (E(Q, { code: j.invalid_intersection_types }), L)
        if (e$(W) || e$(Y)) J.dirty()
        return { status: J.value, value: H.data }
      }
    if (Q.common.async)
      return Promise.all([
        this._def.left._parseAsync({ data: Q.data, path: Q.path, parent: Q }),
        this._def.right._parseAsync({ data: Q.data, path: Q.path, parent: Q }),
      ]).then(([W, Y]) => q(W, Y))
    else
      return q(
        this._def.left._parseSync({ data: Q.data, path: Q.path, parent: Q }),
        this._def.right._parseSync({ data: Q.data, path: Q.path, parent: Q }),
      )
  }
}
J$.create = ($, J, Q) => {
  return new J$({ left: $, right: J, typeName: S.ZodIntersection, ...P(Q) })
}
class _0 extends C {
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($)
    if (Q.parsedType !== B.array)
      return (E(Q, { code: j.invalid_type, expected: B.array, received: Q.parsedType }), L)
    if (Q.data.length < this._def.items.length)
      return (
        E(Q, {
          code: j.too_small,
          minimum: this._def.items.length,
          inclusive: !0,
          exact: !1,
          type: "array",
        }),
        L
      )
    if (!this._def.rest && Q.data.length > this._def.items.length)
      (E(Q, {
        code: j.too_big,
        maximum: this._def.items.length,
        inclusive: !0,
        exact: !1,
        type: "array",
      }),
        J.dirty())
    let W = [...Q.data]
      .map((Y, H) => {
        let X = this._def.items[H] || this._def.rest
        if (!X) return null
        return X._parse(new X0(Q, Y, Q.path, H))
      })
      .filter((Y) => !!Y)
    if (Q.common.async)
      return Promise.all(W).then((Y) => {
        return o.mergeArray(J, Y)
      })
    else return o.mergeArray(J, W)
  }
  get items() {
    return this._def.items
  }
  rest($) {
    return new _0({ ...this._def, rest: $ })
  }
}
_0.create = ($, J) => {
  if (!Array.isArray($)) throw Error("You must pass an array of schemas to z.tuple([ ... ])")
  return new _0({ items: $, typeName: S.ZodTuple, rest: null, ...P(J) })
}
class P$ extends C {
  get keySchema() {
    return this._def.keyType
  }
  get valueSchema() {
    return this._def.valueType
  }
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($)
    if (Q.parsedType !== B.object)
      return (E(Q, { code: j.invalid_type, expected: B.object, received: Q.parsedType }), L)
    let q = [],
      W = this._def.keyType,
      Y = this._def.valueType
    for (let H in Q.data)
      q.push({
        key: W._parse(new X0(Q, H, Q.path, H)),
        value: Y._parse(new X0(Q, Q.data[H], Q.path, H)),
        alwaysSet: H in Q.data,
      })
    if (Q.common.async) return o.mergeObjectAsync(J, q)
    else return o.mergeObjectSync(J, q)
  }
  get element() {
    return this._def.valueType
  }
  static create($, J, Q) {
    if (J instanceof C) return new P$({ keyType: $, valueType: J, typeName: S.ZodRecord, ...P(Q) })
    return new P$({ keyType: Y0.create(), valueType: $, typeName: S.ZodRecord, ...P(J) })
  }
}
class C$ extends C {
  get keySchema() {
    return this._def.keyType
  }
  get valueSchema() {
    return this._def.valueType
  }
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($)
    if (Q.parsedType !== B.map)
      return (E(Q, { code: j.invalid_type, expected: B.map, received: Q.parsedType }), L)
    let q = this._def.keyType,
      W = this._def.valueType,
      Y = [...Q.data.entries()].map(([H, X], G) => {
        return {
          key: q._parse(new X0(Q, H, Q.path, [G, "key"])),
          value: W._parse(new X0(Q, X, Q.path, [G, "value"])),
        }
      })
    if (Q.common.async) {
      let H = new Map()
      return Promise.resolve().then(async () => {
        for (let X of Y) {
          let G = await X.key,
            M = await X.value
          if (G.status === "aborted" || M.status === "aborted") return L
          if (G.status === "dirty" || M.status === "dirty") J.dirty()
          H.set(G.value, M.value)
        }
        return { status: J.value, value: H }
      })
    } else {
      let H = new Map()
      for (let X of Y) {
        let { key: G, value: M } = X
        if (G.status === "aborted" || M.status === "aborted") return L
        if (G.status === "dirty" || M.status === "dirty") J.dirty()
        H.set(G.value, M.value)
      }
      return { status: J.value, value: H }
    }
  }
}
C$.create = ($, J, Q) => {
  return new C$({ valueType: J, keyType: $, typeName: S.ZodMap, ...P(Q) })
}
class y0 extends C {
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($)
    if (Q.parsedType !== B.set)
      return (E(Q, { code: j.invalid_type, expected: B.set, received: Q.parsedType }), L)
    let q = this._def
    if (q.minSize !== null) {
      if (Q.data.size < q.minSize.value)
        (E(Q, {
          code: j.too_small,
          minimum: q.minSize.value,
          type: "set",
          inclusive: !0,
          exact: !1,
          message: q.minSize.message,
        }),
          J.dirty())
    }
    if (q.maxSize !== null) {
      if (Q.data.size > q.maxSize.value)
        (E(Q, {
          code: j.too_big,
          maximum: q.maxSize.value,
          type: "set",
          inclusive: !0,
          exact: !1,
          message: q.maxSize.message,
        }),
          J.dirty())
    }
    let W = this._def.valueType
    function Y(X) {
      let G = new Set()
      for (let M of X) {
        if (M.status === "aborted") return L
        if (M.status === "dirty") J.dirty()
        G.add(M.value)
      }
      return { status: J.value, value: G }
    }
    let H = [...Q.data.values()].map((X, G) => W._parse(new X0(Q, X, Q.path, G)))
    if (Q.common.async) return Promise.all(H).then((X) => Y(X))
    else return Y(H)
  }
  min($, J) {
    return new y0({ ...this._def, minSize: { value: $, message: F.toString(J) } })
  }
  max($, J) {
    return new y0({ ...this._def, maxSize: { value: $, message: F.toString(J) } })
  }
  size($, J) {
    return this.min($, J).max($, J)
  }
  nonempty($) {
    return this.min(1, $)
  }
}
y0.create = ($, J) => {
  return new y0({ valueType: $, minSize: null, maxSize: null, typeName: S.ZodSet, ...P(J) })
}
class i0 extends C {
  constructor() {
    super(...arguments)
    this.validate = this.implement
  }
  _parse($) {
    let { ctx: J } = this._processInputParams($)
    if (J.parsedType !== B.function)
      return (E(J, { code: j.invalid_type, expected: B.function, received: J.parsedType }), L)
    function Q(H, X) {
      return L$({
        data: H,
        path: J.path,
        errorMaps: [J.common.contextualErrorMap, J.schemaErrorMap, c0(), K0].filter((G) => !!G),
        issueData: { code: j.invalid_arguments, argumentsError: X },
      })
    }
    function q(H, X) {
      return L$({
        data: H,
        path: J.path,
        errorMaps: [J.common.contextualErrorMap, J.schemaErrorMap, c0(), K0].filter((G) => !!G),
        issueData: { code: j.invalid_return_type, returnTypeError: X },
      })
    }
    let W = { errorMap: J.common.contextualErrorMap },
      Y = J.data
    if (this._def.returns instanceof u0) {
      let H = this
      return c(async function (...X) {
        let G = new e([]),
          M = await H._def.args.parseAsync(X, W).catch((U) => {
            throw (G.addIssue(Q(X, U)), G)
          }),
          _ = await Reflect.apply(Y, this, M)
        return await H._def.returns._def.type.parseAsync(_, W).catch((U) => {
          throw (G.addIssue(q(_, U)), G)
        })
      })
    } else {
      let H = this
      return c(function (...X) {
        let G = H._def.args.safeParse(X, W)
        if (!G.success) throw new e([Q(X, G.error)])
        let M = Reflect.apply(Y, this, G.data),
          _ = H._def.returns.safeParse(M, W)
        if (!_.success) throw new e([q(M, _.error)])
        return _.data
      })
    }
  }
  parameters() {
    return this._def.args
  }
  returnType() {
    return this._def.returns
  }
  args(...$) {
    return new i0({ ...this._def, args: _0.create($).rest(I0.create()) })
  }
  returns($) {
    return new i0({ ...this._def, returns: $ })
  }
  implement($) {
    return this.parse($)
  }
  strictImplement($) {
    return this.parse($)
  }
  static create($, J, Q) {
    return new i0({
      args: $ ? $ : _0.create([]).rest(I0.create()),
      returns: J || I0.create(),
      typeName: S.ZodFunction,
      ...P(Q),
    })
  }
}
class Q$ extends C {
  get schema() {
    return this._def.getter()
  }
  _parse($) {
    let { ctx: J } = this._processInputParams($)
    return this._def.getter()._parse({ data: J.data, path: J.path, parent: J })
  }
}
Q$.create = ($, J) => {
  return new Q$({ getter: $, typeName: S.ZodLazy, ...P(J) })
}
class q$ extends C {
  _parse($) {
    if ($.data !== this._def.value) {
      let J = this._getOrReturnCtx($)
      return (E(J, { received: J.data, code: j.invalid_literal, expected: this._def.value }), L)
    }
    return { status: "valid", value: $.data }
  }
  get value() {
    return this._def.value
  }
}
q$.create = ($, J) => {
  return new q$({ value: $, typeName: S.ZodLiteral, ...P(J) })
}
function Z2($, J) {
  return new w0({ values: $, typeName: S.ZodEnum, ...P(J) })
}
class w0 extends C {
  _parse($) {
    if (typeof $.data !== "string") {
      let J = this._getOrReturnCtx($),
        Q = this._def.values
      return (E(J, { expected: w.joinValues(Q), received: J.parsedType, code: j.invalid_type }), L)
    }
    if (!this._cache) this._cache = new Set(this._def.values)
    if (!this._cache.has($.data)) {
      let J = this._getOrReturnCtx($),
        Q = this._def.values
      return (E(J, { received: J.data, code: j.invalid_enum_value, options: Q }), L)
    }
    return c($.data)
  }
  get options() {
    return this._def.values
  }
  get enum() {
    let $ = {}
    for (let J of this._def.values) $[J] = J
    return $
  }
  get Values() {
    let $ = {}
    for (let J of this._def.values) $[J] = J
    return $
  }
  get Enum() {
    let $ = {}
    for (let J of this._def.values) $[J] = J
    return $
  }
  extract($, J = this._def) {
    return w0.create($, { ...this._def, ...J })
  }
  exclude($, J = this._def) {
    return w0.create(
      this.options.filter((Q) => !$.includes(Q)),
      { ...this._def, ...J },
    )
  }
}
w0.create = Z2
class Y$ extends C {
  _parse($) {
    let J = w.getValidEnumValues(this._def.values),
      Q = this._getOrReturnCtx($)
    if (Q.parsedType !== B.string && Q.parsedType !== B.number) {
      let q = w.objectValues(J)
      return (E(Q, { expected: w.joinValues(q), received: Q.parsedType, code: j.invalid_type }), L)
    }
    if (!this._cache) this._cache = new Set(w.getValidEnumValues(this._def.values))
    if (!this._cache.has($.data)) {
      let q = w.objectValues(J)
      return (E(Q, { received: Q.data, code: j.invalid_enum_value, options: q }), L)
    }
    return c($.data)
  }
  get enum() {
    return this._def.values
  }
}
Y$.create = ($, J) => {
  return new Y$({ values: $, typeName: S.ZodNativeEnum, ...P(J) })
}
class u0 extends C {
  unwrap() {
    return this._def.type
  }
  _parse($) {
    let { ctx: J } = this._processInputParams($)
    if (J.parsedType !== B.promise && J.common.async === !1)
      return (E(J, { code: j.invalid_type, expected: B.promise, received: J.parsedType }), L)
    let Q = J.parsedType === B.promise ? J.data : Promise.resolve(J.data)
    return c(
      Q.then((q) => {
        return this._def.type.parseAsync(q, { path: J.path, errorMap: J.common.contextualErrorMap })
      }),
    )
  }
}
u0.create = ($, J) => {
  return new u0({ type: $, typeName: S.ZodPromise, ...P(J) })
}
class G0 extends C {
  innerType() {
    return this._def.schema
  }
  sourceType() {
    return this._def.schema._def.typeName === S.ZodEffects
      ? this._def.schema.sourceType()
      : this._def.schema
  }
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($),
      q = this._def.effect || null,
      W = {
        addIssue: (Y) => {
          if ((E(Q, Y), Y.fatal)) J.abort()
          else J.dirty()
        },
        get path() {
          return Q.path
        },
      }
    if (((W.addIssue = W.addIssue.bind(W)), q.type === "preprocess")) {
      let Y = q.transform(Q.data, W)
      if (Q.common.async)
        return Promise.resolve(Y).then(async (H) => {
          if (J.value === "aborted") return L
          let X = await this._def.schema._parseAsync({ data: H, path: Q.path, parent: Q })
          if (X.status === "aborted") return L
          if (X.status === "dirty") return h0(X.value)
          if (J.value === "dirty") return h0(X.value)
          return X
        })
      else {
        if (J.value === "aborted") return L
        let H = this._def.schema._parseSync({ data: Y, path: Q.path, parent: Q })
        if (H.status === "aborted") return L
        if (H.status === "dirty") return h0(H.value)
        if (J.value === "dirty") return h0(H.value)
        return H
      }
    }
    if (q.type === "refinement") {
      let Y = (H) => {
        let X = q.refinement(H, W)
        if (Q.common.async) return Promise.resolve(X)
        if (X instanceof Promise)
          throw Error(
            "Async refinement encountered during synchronous parse operation. Use .parseAsync instead.",
          )
        return H
      }
      if (Q.common.async === !1) {
        let H = this._def.schema._parseSync({ data: Q.data, path: Q.path, parent: Q })
        if (H.status === "aborted") return L
        if (H.status === "dirty") J.dirty()
        return (Y(H.value), { status: J.value, value: H.value })
      } else
        return this._def.schema._parseAsync({ data: Q.data, path: Q.path, parent: Q }).then((H) => {
          if (H.status === "aborted") return L
          if (H.status === "dirty") J.dirty()
          return Y(H.value).then(() => {
            return { status: J.value, value: H.value }
          })
        })
    }
    if (q.type === "transform")
      if (Q.common.async === !1) {
        let Y = this._def.schema._parseSync({ data: Q.data, path: Q.path, parent: Q })
        if (!S0(Y)) return L
        let H = q.transform(Y.value, W)
        if (H instanceof Promise)
          throw Error(
            "Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.",
          )
        return { status: J.value, value: H }
      } else
        return this._def.schema._parseAsync({ data: Q.data, path: Q.path, parent: Q }).then((Y) => {
          if (!S0(Y)) return L
          return Promise.resolve(q.transform(Y.value, W)).then((H) => ({
            status: J.value,
            value: H,
          }))
        })
    w.assertNever(q)
  }
}
G0.create = ($, J, Q) => {
  return new G0({ schema: $, typeName: S.ZodEffects, effect: J, ...P(Q) })
}
G0.createWithPreprocess = ($, J, Q) => {
  return new G0({
    schema: J,
    effect: { type: "preprocess", transform: $ },
    typeName: S.ZodEffects,
    ...P(Q),
  })
}
class H0 extends C {
  _parse($) {
    if (this._getType($) === B.undefined) return c(void 0)
    return this._def.innerType._parse($)
  }
  unwrap() {
    return this._def.innerType
  }
}
H0.create = ($, J) => {
  return new H0({ innerType: $, typeName: S.ZodOptional, ...P(J) })
}
class N0 extends C {
  _parse($) {
    if (this._getType($) === B.null) return c(null)
    return this._def.innerType._parse($)
  }
  unwrap() {
    return this._def.innerType
  }
}
N0.create = ($, J) => {
  return new N0({ innerType: $, typeName: S.ZodNullable, ...P(J) })
}
class W$ extends C {
  _parse($) {
    let { ctx: J } = this._processInputParams($),
      Q = J.data
    if (J.parsedType === B.undefined) Q = this._def.defaultValue()
    return this._def.innerType._parse({ data: Q, path: J.path, parent: J })
  }
  removeDefault() {
    return this._def.innerType
  }
}
W$.create = ($, J) => {
  return new W$({
    innerType: $,
    typeName: S.ZodDefault,
    defaultValue: typeof J.default === "function" ? J.default : () => J.default,
    ...P(J),
  })
}
class H$ extends C {
  _parse($) {
    let { ctx: J } = this._processInputParams($),
      Q = { ...J, common: { ...J.common, issues: [] } },
      q = this._def.innerType._parse({ data: Q.data, path: Q.path, parent: { ...Q } })
    if (r0(q))
      return q.then((W) => {
        return {
          status: "valid",
          value:
            W.status === "valid"
              ? W.value
              : this._def.catchValue({
                  get error() {
                    return new e(Q.common.issues)
                  },
                  input: Q.data,
                }),
        }
      })
    else
      return {
        status: "valid",
        value:
          q.status === "valid"
            ? q.value
            : this._def.catchValue({
                get error() {
                  return new e(Q.common.issues)
                },
                input: Q.data,
              }),
      }
  }
  removeCatch() {
    return this._def.innerType
  }
}
H$.create = ($, J) => {
  return new H$({
    innerType: $,
    typeName: S.ZodCatch,
    catchValue: typeof J.catch === "function" ? J.catch : () => J.catch,
    ...P(J),
  })
}
class w$ extends C {
  _parse($) {
    if (this._getType($) !== B.nan) {
      let Q = this._getOrReturnCtx($)
      return (E(Q, { code: j.invalid_type, expected: B.nan, received: Q.parsedType }), L)
    }
    return { status: "valid", value: $.data }
  }
}
w$.create = ($) => {
  return new w$({ typeName: S.ZodNaN, ...P($) })
}
var FJ = Symbol("zod_brand")
class J1 extends C {
  _parse($) {
    let { ctx: J } = this._processInputParams($),
      Q = J.data
    return this._def.type._parse({ data: Q, path: J.path, parent: J })
  }
  unwrap() {
    return this._def.type
  }
}
class T$ extends C {
  _parse($) {
    let { status: J, ctx: Q } = this._processInputParams($)
    if (Q.common.async)
      return (async () => {
        let W = await this._def.in._parseAsync({ data: Q.data, path: Q.path, parent: Q })
        if (W.status === "aborted") return L
        if (W.status === "dirty") return (J.dirty(), h0(W.value))
        else return this._def.out._parseAsync({ data: W.value, path: Q.path, parent: Q })
      })()
    else {
      let q = this._def.in._parseSync({ data: Q.data, path: Q.path, parent: Q })
      if (q.status === "aborted") return L
      if (q.status === "dirty") return (J.dirty(), { status: "dirty", value: q.value })
      else return this._def.out._parseSync({ data: q.value, path: Q.path, parent: Q })
    }
  }
  static create($, J) {
    return new T$({ in: $, out: J, typeName: S.ZodPipeline })
  }
}
class X$ extends C {
  _parse($) {
    let J = this._def.innerType._parse($),
      Q = (q) => {
        if (S0(q)) q.value = Object.freeze(q.value)
        return q
      }
    return r0(J) ? J.then((q) => Q(q)) : Q(J)
  }
  unwrap() {
    return this._def.innerType
  }
}
X$.create = ($, J) => {
  return new X$({ innerType: $, typeName: S.ZodReadonly, ...P(J) })
}
function k2($, J) {
  let Q = typeof $ === "function" ? $(J) : typeof $ === "string" ? { message: $ } : $
  return typeof Q === "string" ? { message: Q } : Q
}
function v2($, J = {}, Q) {
  if ($)
    return m0.create().superRefine((q, W) => {
      let Y = $(q)
      if (Y instanceof Promise)
        return Y.then((H) => {
          if (!H) {
            let X = k2(J, q),
              G = X.fatal ?? Q ?? !0
            W.addIssue({ code: "custom", ...X, fatal: G })
          }
        })
      if (!Y) {
        let H = k2(J, q),
          X = H.fatal ?? Q ?? !0
        W.addIssue({ code: "custom", ...H, fatal: X })
      }
      return
    })
  return m0.create()
}
var DJ = { object: m.lazycreate },
  S
;(function ($) {
  ;(($.ZodString = "ZodString"),
    ($.ZodNumber = "ZodNumber"),
    ($.ZodNaN = "ZodNaN"),
    ($.ZodBigInt = "ZodBigInt"),
    ($.ZodBoolean = "ZodBoolean"),
    ($.ZodDate = "ZodDate"),
    ($.ZodSymbol = "ZodSymbol"),
    ($.ZodUndefined = "ZodUndefined"),
    ($.ZodNull = "ZodNull"),
    ($.ZodAny = "ZodAny"),
    ($.ZodUnknown = "ZodUnknown"),
    ($.ZodNever = "ZodNever"),
    ($.ZodVoid = "ZodVoid"),
    ($.ZodArray = "ZodArray"),
    ($.ZodObject = "ZodObject"),
    ($.ZodUnion = "ZodUnion"),
    ($.ZodDiscriminatedUnion = "ZodDiscriminatedUnion"),
    ($.ZodIntersection = "ZodIntersection"),
    ($.ZodTuple = "ZodTuple"),
    ($.ZodRecord = "ZodRecord"),
    ($.ZodMap = "ZodMap"),
    ($.ZodSet = "ZodSet"),
    ($.ZodFunction = "ZodFunction"),
    ($.ZodLazy = "ZodLazy"),
    ($.ZodLiteral = "ZodLiteral"),
    ($.ZodEnum = "ZodEnum"),
    ($.ZodEffects = "ZodEffects"),
    ($.ZodNativeEnum = "ZodNativeEnum"),
    ($.ZodOptional = "ZodOptional"),
    ($.ZodNullable = "ZodNullable"),
    ($.ZodDefault = "ZodDefault"),
    ($.ZodCatch = "ZodCatch"),
    ($.ZodPromise = "ZodPromise"),
    ($.ZodBranded = "ZodBranded"),
    ($.ZodPipeline = "ZodPipeline"),
    ($.ZodReadonly = "ZodReadonly"))
})(S || (S = {}))
var LJ = ($, J = { message: `Input not instance of ${$.name}` }) => v2((Q) => Q instanceof $, J),
  h2 = Y0.create,
  g2 = P0.create,
  SJ = w$.create,
  IJ = C0.create,
  m2 = a0.create,
  PJ = g0.create,
  CJ = S$.create,
  wJ = t0.create,
  TJ = e0.create,
  kJ = m0.create,
  zJ = I0.create,
  bJ = V0.create,
  fJ = I$.create,
  ZJ = W0.create,
  vJ = m.create,
  hJ = m.strictCreate,
  gJ = $$.create,
  mJ = $1.create,
  yJ = J$.create,
  uJ = _0.create,
  pJ = P$.create,
  lJ = C$.create,
  xJ = y0.create,
  nJ = i0.create,
  dJ = Q$.create,
  oJ = q$.create,
  cJ = w0.create,
  rJ = Y$.create,
  sJ = u0.create,
  iJ = G0.create,
  aJ = H0.create,
  tJ = N0.create,
  eJ = G0.createWithPreprocess,
  $5 = T$.create,
  J5 = () => h2().optional(),
  Q5 = () => g2().optional(),
  q5 = () => m2().optional(),
  Y5 = {
    string: ($) => Y0.create({ ...$, coerce: !0 }),
    number: ($) => P0.create({ ...$, coerce: !0 }),
    boolean: ($) => a0.create({ ...$, coerce: !0 }),
    bigint: ($) => C0.create({ ...$, coerce: !0 }),
    date: ($) => g0.create({ ...$, coerce: !0 }),
  }
var W5 = L
var Q1 = ($) =>
    V.string()
      .trim()
      .min(1)
      .max($)
      .regex(/^[^\p{Cc}\p{Cf}]+$/u),
  y = ($, J) => V.number().finite().min($).max(J),
  T1 = V.string().regex(/^#[0-9a-fA-F]{6}$/),
  z1 = V.object({
    layers: V.array(
      V.object({
        basis: V.enum(["noise", "cells", "ribbons", "rings"]),
        scale: y(0.5, 6),
        stretch: y(0.3, 3),
        angle: y(-180, 180),
        warp: y(0, 2),
        drift: y(-0.5, 0.5),
        weight: y(0.1, 1),
        blend: V.enum(["add", "multiply"]),
      }).strict(),
    )
      .min(1)
      .max(4)
      .refine(($) => $[0]?.blend === "add", "Start with an additive layer."),
    relief: y(0, 1),
    refraction: y(0, 0.5),
    film: y(0, 1),
    coverage: y(0.15, 1),
  }).strict(),
  k1 = V.object({
    version: V.literal(1),
    code: V.string()
      .max(4800)
      .superRefine(($, J) => {
        let Q = p2($)
        if (Q) J.addIssue({ code: V.ZodIssueCode.custom, message: Q })
      }),
  }).strict(),
  G$ = V.object({
    version: V.literal(1),
    name: Q1(48),
    description: Q1(160),
    surface: V.enum(["prism", "satin", "chrome"]),
    finish: V.enum(["crystal", "opal", "obsidian"]),
    palette: V.array(T1).length(3),
    accent: T1,
    portrait: V.object({
      strength: y(0, 1),
      saturation: y(0, 1.5),
      contrast: y(0.65, 1.4),
    }).strict(),
    texture: V.object({
      pattern: V.enum(["none", "grain", "contours", "brushed", "grid"]),
      amount: y(0, 0.45),
      scale: y(0.25, 2),
    }).strict(),
    material: V.object({ roughness: y(0.12, 0.85), iridescence: y(0, 0.65) }).strict(),
    field: z1.optional(),
    shader: k1.optional(),
    motion: V.object({ speed: y(0, 1), amplitude: y(0, 0.75) }).strict(),
    heading: V.enum(["sans", "serif", "mono"]),
  }).strict(),
  b1 = G$.extend({
    material: V.object({ roughness: y(0, 1), iridescence: y(0, 0.65) }).strict(),
    seed: V.number().int().min(0).max(4294967295),
    promptVersion: V.enum([
      "style-director-v1",
      "material-director-v2",
      "material-director-v3",
      "shader-director-v1",
      "shader-director-v2",
    ]),
    model: Q1(100),
  })
    .strict()
    .refine(($) => !$.shader || Boolean($.field), {
      path: ["field"],
      message: "A shader material requires a fallback field.",
    }),
  Aq = V.object({
    prompt: Q1(600),
    mode: V.enum(["compositor", "shader"]).optional(),
    current: b1.optional(),
  }).strict(),
  Fq = V.object({
    styles: V.array(G$.extend({ field: z1 }))
      .min(1)
      .max(3),
  }).strict(),
  y2 = ($) =>
    y(0, 1)
      .transform((J) => Math.min($.maxValue ?? 1, Math.max($.minValue ?? 0, J)))
      .pipe($),
  u2 = V.string()
    .trim()
    .regex(
      /^#{0,2}[0-9a-fA-F]{6}$/,
      "Use six hexadecimal digits, e.g. #e06c9f. Convert color names to hex; no CSS names or functions.",
    )
    .transform(($) => `#${$.replace(/^#+/, "")}`)
    .pipe(T1)
    .describe("A six-digit hexadecimal color with one #, e.g. #e06c9f. No color names."),
  X5 = V.object({
    styles: V.array(
      G$.omit({ version: !0, shader: !0 }).extend({
        field: z1,
        palette: V.array(u2).length(3),
        accent: u2,
        material: G$.shape.material.extend({
          roughness: y2(G$.shape.material.shape.roughness),
          iridescence: y2(G$.shape.material.shape.iridescence),
        }),
      }),
    )
      .min(1)
      .max(3),
  }).strict(),
  Dq = V.object({
    style: X5.shape.styles.element.extend({
      shader: k1
        .omit({ version: !0 })
        .extend({
          code: k1.shape.code.refine(
            ($) => !/\bnormalize\s*\(/.test($),
            "normalize can receive a zero vector. Use v / max(length(v), 0.0001) instead.",
          ),
        }),
    }),
  }).strict()
var l2 = 1e6,
  G5 =
    /<\/([a-z][\w:.-]*)\s*>|<([a-z][\w:.-]*)((?:\s+[^\s=<>/]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/gi,
  M5 = /([^\s=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
  V5 = /url\(\s*(["']?)(.*?)\1\s*\)/gi,
  _5 = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i,
  O5 = new Set([
    "script",
    "foreignobject",
    "iframe",
    "embed",
    "object",
    "audio",
    "video",
    "canvas",
    "handler",
    "listener",
    "animate",
    "animatemotion",
    "animatetransform",
    "set",
    "discard",
  ]),
  U5 = 20000
function g($) {
  return { ok: !1, error: $ }
}
function k$($) {
  return $.toLowerCase().replace(/^[\w.-]+:/, "")
}
function z$($) {
  let J = $.replace(/^﻿/, "").trim()
  if (!J) return g("The file is empty.")
  if (new TextEncoder().encode(J).byteLength > l2) return g("The SVG must be 1 MB or smaller.")
  if (/<!(?:doctype|entity)/i.test(J)) return g("DOCTYPE and entity declarations are not allowed.")
  let Q = J.replace(/^<\?xml\s+[^?<>]*\?>/i, "")
  if (Q.includes("<?")) return g("XML processing instructions are not allowed.")
  if (J.includes("&")) return g("XML entities are not allowed.")
  if (J.includes("\\")) return g("CSS escapes are not allowed.")
  if (/(?:java|vb)script\s*:/i.test(J)) return g("Script URLs are not allowed.")
  if (/@import/i.test(J)) return g("CSS @import is not allowed.")
  for (let M of J.matchAll(V5))
    if (!M[2]?.trim().startsWith("#"))
      return g("CSS url() may only reference elements inside the file (#id).")
  let q = Q.replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "")
      .trim(),
    W = /^<([a-z][\w:.-]*)/i.exec(q)?.[1]
  if (k$(W ?? "") !== "svg") return g("The file must be an SVG document starting with <svg>.")
  if (!/<\/svg\s*>$/i.test(q)) return g("The SVG is incomplete.")
  let Y = [],
    H = [],
    X = 0
  for (let M of q.matchAll(G5)) {
    if (q.slice(X, M.index).includes("<")) return g("The SVG contains malformed markup.")
    if (((X = (M.index ?? 0) + M[0].length), M[1])) {
      if (H.pop() !== M[1]) return g("The SVG contains mismatched tags.")
    } else {
      if (Y.length > 0 && H.length === 0) return g("The SVG has multiple roots.")
      if ((Y.push(M), Y.length > U5)) return g("The SVG has too many elements.")
      if (M[4] !== "/") H.push(M[2] ?? "")
    }
  }
  if (q.slice(X).includes("<") || H.length > 0) return g("The SVG contains malformed markup.")
  let [G] = Y
  if (G?.index !== 0 || k$(G[2] ?? "") !== "svg")
    return g("The file must be an SVG document starting with <svg>.")
  for (let [M, _] of Y.entries()) {
    let O = k$(_[2] ?? "")
    if (O5.has(O)) return g(`<${_[2]}> elements are not allowed.`)
    for (let U of (_[3] ?? "").matchAll(M5)) {
      let R = k$(U[1] ?? ""),
        N = (U[2] ?? U[3] ?? "").trim()
      if (R.startsWith("on"))
        return g("Event handler attributes (onload, onclick…) are not allowed.")
      if (R === "base" || R === "src") return g("External resource attributes are not allowed.")
      if (R === "href" && !N.startsWith("#") && !_5.test(N))
        return g(
          "Links must point inside the file (#id) or embed a base64 PNG, JPEG, WebP, or GIF.",
        )
      if (R === "attributename" && k$(N) === "href") return g("Animating links is not allowed.")
      if (M === 0 && R === "viewbox") {
        if (
          N.split(/[\s,]+/)
            .map(Number)
            .join(" ") !== "0 0 1200 756"
        )
          return g('The <svg> element needs viewBox="0 0 1200 756".')
      }
    }
  }
  if (!/\sviewBox\s*=/i.test(G[3] ?? ""))
    return g('The <svg> element needs viewBox="0 0 1200 756".')
  return { ok: !0, svg: J }
}
var o2 = [
    "M1060 134 Q1068 143 1060 152",
    "M1072 124 Q1088 143 1072 162",
    "M1084 114 Q1108 143 1084 172",
    "M1096 104 Q1128 143 1096 182",
  ],
  c2 = 7.5
var r2 = {
    showChip: !0,
    chipColor: "#d9b875",
    chipSlot: "middle-left",
    showContactless: !0,
    contactlessColor: "#ffffff",
    contactlessSlot: "upper-right",
    network: "mastercard",
    networkColorMode: "brand",
    networkSlot: "lower-right",
    visaVariant: "boxed",
  },
  s2 = { "middle-left": [0, 0], "upper-left": [0, -125] },
  i2 = { "upper-right": [-70, 60], "middle-right": [-70, 245] },
  a2 = {
    "lower-right": {
      mastercard: [990, 585],
      visa: [905, 550],
      amex: [995, 565],
      discover: [925, 600],
    },
    "upper-right": {
      mastercard: [990, 290],
      visa: [905, 290],
      amex: [995, 280],
      discover: [925, 300],
    },
  },
  j5 =
    "m 651.18503,0.50000002 c -70.93272,0 -134.32163,36.76584998 -134.32163,104.69357998 0,77.90028 112.42264,83.28082 112.42264,122.41576 0,16.47806 -18.88384,31.22851 -51.13668,31.22851 -45.77308,0 -79.98403,-20.61081 -79.98403,-20.61081 l -14.63836,68.54658 c 0,0 39.41037,17.40989 91.73375,17.40989 77.55217,0 138.57651,-38.57104 138.57651,-107.66029 0,-82.3157 -112.89106,-87.53633 -112.89106,-123.86008 0,-12.9082 15.50201,-27.05169 47.66251,-27.05169 36.28682,0 65.89216,14.98968 65.89216,14.98968 l 14.32608,-66.20444 c 0,0 -32.21317,-13.89668998 -77.64189,-13.89668998 z M 2.2175605,5.49657 0.49999253,15.48969 c 0,0 29.84159547,5.46149 56.71878047,16.35593 34.606624,12.4927 37.071853,19.7653 42.900167,42.35367 l 63.51098,244.83152 85.13673,0 131.15974,-313.53424 -84.94155,0 L 210.7069,218.67018 176.3165,37.97422 C 173.1626,17.29371 157.18709,5.49657 137.63219,5.49657 l -135.4146295,0 z m 411.8650095,0 -66.63383,313.53424 80.99895,0 66.39962,-313.53424 -80.76474,0 z m 451.75943,0 c -19.53181,0 -29.88045,10.45695 -37.47421,28.73022 l -118.66834,284.80402 84.94155,0 16.434,-47.46734 103.48348,0 9.99312,47.46734 74.94843,0 -65.3847,-313.53424 -68.27333,0 z m 11.04709,84.70733 25.17799,117.65341 -67.45359,0 42.2756,-117.65341 z"
function K5($, J, Q) {
  let q = J === "white" ? "#ffffff" : "#111111"
  if ($ === "mastercard")
    return `<circle cx="50" cy="42" r="39" fill="${J === "brand" ? "#eb001b" : q}"/><circle cx="96" cy="42" r="39" fill="${J === "brand" ? "#f79e1b" : q}"/><circle cx="96" cy="42" r="39" fill="${J === "brand" ? "#ff5f00" : q}" clip-path="url(#mc-overlap)"/>`
  if ($ === "visa") {
    let X = `<path d="${j5}" fill="${Q === "boxed" || J === "brand" ? "url(#visa-brand)" : q}"/>`
    return Q === "boxed"
      ? `<rect width="240" height="120" fill="#ffffff"/><g transform="translate(10 24) scale(.22)">${X}</g>`
      : `<g transform="translate(15 0) scale(.22)">${X}</g>`
  }
  if ($ === "amex") {
    let H = J === "brand" ? "#2e77bc" : q,
      X = J === "black" ? "#ffffff" : J === "white" ? "#111111" : "#ffffff"
    return `<rect width="142" height="94" rx="4" fill="${H}"/><text x="71" y="42" text-anchor="middle" fill="${X}" font-family="Arial,Helvetica,sans-serif" font-size="23" font-weight="900" letter-spacing="-1.5">AMERICAN</text><text x="71" y="70" text-anchor="middle" fill="${X}" font-family="Arial,Helvetica,sans-serif" font-size="27" font-weight="900" letter-spacing="-1.8">EXPRESS</text>`
  }
  return `<g transform="scale(.88)"><g font-family="Arial,Helvetica,sans-serif" font-size="44" font-weight="900" letter-spacing="-2" fill="${J === "brand" ? "#202024" : q}"><text x="0" y="63">DISC</text><text x="153" y="63">VER</text></g><circle cx="132" cy="46" r="19" fill="none" stroke="${J === "brand" ? "#f58220" : q}" stroke-width="10"/></g>`
}
function t2($) {
  let [J, Q] = s2[$.chipSlot],
    [q, W] = i2[$.contactlessSlot],
    [Y, H] = $.network === "none" ? [0, 0] : a2[$.networkSlot][$.network]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="756" viewBox="0 0 1200 756">
    <defs>
      <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".22" stop-color="#000" stop-opacity=".18"/><stop offset=".48" stop-color="#fff" stop-opacity=".55"/><stop offset=".72" stop-color="#000" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
      <linearGradient id="visa-brand" x1="0" y1="0" x2="1000" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#20225f"/><stop offset=".2" stop-color="#1a1f61"/><stop offset=".41" stop-color="#172272"/><stop offset=".6" stop-color="#152682"/><stop offset=".8" stop-color="#12288e"/><stop offset="1" stop-color="#0e2c9a"/></linearGradient>
      <clipPath id="mc-overlap"><circle cx="50" cy="42" r="39"/></clipPath>
    </defs>
    ${$.showChip ? `<g transform="translate(${J} ${Q})"><rect x="84" y="357" width="151" height="112" rx="17" fill="#100e0b" fill-opacity=".8" stroke="${$.chipColor}" stroke-opacity=".32" stroke-width="2"/><rect x="90" y="363" width="139" height="100" rx="13" fill="${$.chipColor}" stroke="#fff" stroke-opacity=".65" stroke-width="2"/><rect x="90" y="363" width="139" height="100" rx="13" fill="url(#metal)"/><path d="M90 397H229M90 430H229M137 363V463M183 363V463" fill="none" stroke="#1b1715" stroke-opacity=".55" stroke-width="2.4"/><rect x="137" y="397" width="46" height="33" rx="8" fill="none" stroke="#1b1715" stroke-opacity=".7" stroke-width="2.4"/><path d="M137 412H90M183 412H229" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/></g>` : ""}
    ${$.showContactless ? `<g transform="translate(${q} ${W}) translate(1086 143) scale(1.3 1.15) translate(-1086 -143)" fill="none" stroke="${$.contactlessColor}" stroke-width="${c2}" stroke-linecap="round" stroke-linejoin="round">${o2.map((X) => `<path d="${X}"/>`).join("")}</g>` : ""}
    ${$.network === "none" ? "" : `<g transform="translate(${Y} ${H + ($.network === "visa" && $.visaVariant === "plain" ? 45 : 0)})">${K5($.network, $.networkColorMode, $.visaVariant)}</g>`}
  </svg>`
}
var B5 = {
  mastercard: { x: 8, y: 0, w: 130, h: 84 },
  visa: { x: 0, y: 0, w: 240, h: 120 },
  amex: { x: 0, y: 0, w: 142, h: 94 },
  discover: { x: 0, y: 0, w: 228, h: 66 },
}
function b$($) {
  if ($.mark === "chip") {
    let [, Y] = s2[$.slot] ?? [0, 0]
    return { x: 82, y: 355 + Y, w: 155, h: 116 }
  }
  if ($.mark === "contactless") {
    let [Y, H] = i2[$.slot] ?? [0, 0]
    return { x: 1036 + Y, y: 86 + H, w: 92, h: 114 }
  }
  let J = $.network ?? "mastercard",
    [Q, q] = a2[$.slot]?.[J] ?? [0, 0],
    W = B5[J]
  if (J === "visa" && $.visaVariant === "plain") return { x: Q + 15, y: q + 45, w: 222, h: 76 }
  return { x: Q + W.x, y: q + W.y, w: W.w, h: W.h }
}
function v1($) {
  let J = {
    ...r2,
    showChip: $.mark === "chip",
    showContactless: $.mark === "contactless",
    network: $.mark === "network" ? ($.network ?? "mastercard") : "none",
  }
  if ($.mark === "chip") {
    if (((J.chipSlot = $.slot), $.color)) J.chipColor = $.color
  } else if ($.mark === "contactless") {
    if (((J.contactlessSlot = $.slot), $.color)) J.contactlessColor = $.color
  } else
    ((J.networkSlot = $.slot),
      (J.networkColorMode = $.colorMode ?? "brand"),
      (J.visaVariant = $.visaVariant ?? "boxed"))
  let { x: Q, y: q, w: W, h: Y } = b$($)
  return t2(J).replace(
    'width="1200" height="756" viewBox="0 0 1200 756"',
    `width="${W}" height="${Y}" viewBox="${Q} ${q} ${W} ${Y}"`,
  )
}
var e2 = [
    "roller-up",
    "totem",
    "backing",
    "stage-backdrop",
    "entrance-arch",
    "hanging-banner",
    "feather-flag",
    "podium-front",
    "registration-counter",
    "table-throw",
    "popup-wall",
    "wayfinding",
    "venue-map",
    "room-sign",
    "floor-vinyl",
    "table-tent",
  ],
  $9 = ["badge", "card", "sticker", ...e2],
  J9 = ["post", "square", "story", "landscape"],
  Q9 = [...$9, ...J9],
  h1 = {
    badge: {
      id: "badge",
      label: "Badge",
      width: 1024,
      height: 1536,
      kinds: ["text", "shape", "portrait", "graphic", "effect", "gradient", "image"],
      keepClear: [],
      preview: "lanyard",
    },
    card: {
      id: "card",
      label: "Card",
      width: 1200,
      height: 756,
      kinds: ["text", "shape", "graphic", "gradient", "effect"],
      keepClear: [{ label: "card number", x: 64, y: 615, w: 406, h: 100 }],
      preview: "card",
    },
    sticker: {
      id: "sticker",
      label: "Sticker",
      width: 1024,
      height: 1024,
      kinds: ["text", "shape", "graphic", "gradient", "image"],
      keepClear: [],
      preview: "die-cut",
    },
    post: q1("post", "Post", 1080, 1350),
    square: q1("square", "Square", 1080, 1080),
    story: q1("story", "Story", 1080, 1920),
    landscape: q1("landscape", "Landscape", 1920, 1080),
    "roller-up": r("roller-up", "Roller up", {
      width: 85,
      height: 200,
      hidden: { top: 3, bottom: 10 },
    }),
    totem: r("totem", "Totem", { width: 60, height: 180, depth: 60, panels: 4 }),
    backing: r("backing", "Backing", { width: 300, height: 225, tile: { width: 50, height: 25 } }),
    "stage-backdrop": r("stage-backdrop", "Stage backdrop", { width: 600, height: 300 }),
    "entrance-arch": r("entrance-arch", "Entrance arch", {
      width: 400,
      height: 300,
      depth: 40,
      shape: "arch",
    }),
    "hanging-banner": r("hanging-banner", "Hanging banner", {
      width: 100,
      height: 200,
      shape: "pennant",
    }),
    "feather-flag": r("feather-flag", "Feather flag", { width: 80, height: 300, shape: "flag" }),
    "podium-front": r("podium-front", "Podium front", { width: 60, height: 100 }),
    "registration-counter": r("registration-counter", "Registration counter", {
      width: 200,
      height: 100,
    }),
    "table-throw": r("table-throw", "Table throw", { width: 180, height: 75 }),
    "popup-wall": r("popup-wall", "Pop-up wall", { width: 300, height: 230 }),
    wayfinding: r("wayfinding", "Wayfinding", { width: 60, height: 20, panels: 2, shape: "arrow" }),
    "venue-map": r("venue-map", "Venue map", { width: 100, height: 70 }),
    "room-sign": r("room-sign", "Room sign", { width: 30, height: 20 }),
    "floor-vinyl": r("floor-vinyl", "Floor vinyl", { width: 100, height: 100, shape: "circle" }),
    "table-tent": r("table-tent", "Table tent", { width: 20, height: 15, panels: 2 }),
  }
function N5($) {
  let J = $.signage?.shape
  if (!J) return
  let { width: Q, height: q } = $
  if (J === "pennant") return `M0 0H${Q}V${q * 0.85}L${Q / 2} ${q}L0 ${q * 0.85}Z`
  if (J === "flag") return `M0 0C${Q * 0.9} 0 ${Q} ${q * 0.12} ${Q} ${q * 0.3}L${Q * 0.82} ${q}H0Z`
  if (J === "circle")
    return `M0 ${q / 2}A${Q / 2} ${q / 2} 0 1 0 ${Q} ${q / 2}A${Q / 2} ${q / 2} 0 1 0 0 ${q / 2}Z`
  if (J === "arch") {
    let H = Q * 0.17,
      X = q * 0.78,
      G = (Q - H * 2) / 2
    return `M0 ${q}V${q * 0.35}A${Q / 2} ${q * 0.35} 0 0 1 ${Q} ${q * 0.35}V${q}H${Q - H}V${q - X + G}A${G} ${G} 0 0 0 ${H} ${q - X + G}V${q}Z`
  }
  let W = Q / 2,
    Y = q * 0.5
  return `M0 0H${W - Y}L${W} ${q / 2}L${W - Y} ${q}H0Z M${W + Y} 0H${Q}V${q}H${W + Y}L${W} ${q / 2}Z`
}
function r($, J, Q) {
  return {
    id: $,
    label: J,
    width: Q.width * 10 * (Q.panels ?? 1),
    height: Q.height * 10,
    kinds: ["text", "shape", "qr", "graphic", "gradient", "effect", "image"],
    keepClear: [],
    preview: "signage",
    signage: Q,
  }
}
function q1($, J, Q, q) {
  return {
    id: $,
    label: J,
    width: Q,
    height: q,
    kinds: ["text", "shape", "portrait", "graphic", "gradient", "effect", "image"],
    keepClear: [],
    preview: "flat",
    digital: !0,
  }
}
function E5($) {
  return Boolean($ && h1[$].signage)
}
function E0($) {
  return h1[$.product ?? "badge"]
}
var R5 = V.object({
  finish: V.enum(["glitter", "holographic", "vinyl"]),
  border: V.number().min(0).max(40),
  widthMm: V.number().min(10).max(300).optional(),
  sparkle: V.number().min(0).max(1),
  gloss: V.number().min(0).max(1.5),
  seed: V.number().int().min(0).max(4294967295),
  holography: V.number().min(0).max(1).optional(),
  relief: V.number().min(0).max(1.5).optional(),
  flakes: V.number().min(40).max(500).optional(),
  stock: V.enum(["white", "holographic", "holo-glitter"]).optional(),
  laminate: V.enum(["gloss", "matte"]).optional(),
  liner: V.string().min(1).max(40).optional(),
  effectMap: V.object({
    asset: V.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
    layer: V.string().min(1).max(80),
  }).optional(),
  regions: V.record(
    V.string().min(1).max(80),
    V.object({
      foil: V.number().min(0).max(1),
      glitter: V.number().min(0).max(1),
      relief: V.number().min(0).max(1),
    }),
  ).optional(),
})
var A5 = new Set([
    "g",
    "defs",
    "rect",
    "circle",
    "ellipse",
    "path",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "image",
    "use",
    "symbol",
    "linearGradient",
    "radialGradient",
    "stop",
    "pattern",
    "clipPath",
    "mask",
    "filter",
    "feTurbulence",
    "feColorMatrix",
    "feGaussianBlur",
    "feMerge",
    "feMergeNode",
    "feDropShadow",
    "feOffset",
  ]),
  F5 = new Set([
    "viewBox",
    "width",
    "height",
    "role",
    "aria-label",
    "aria-labelledby",
    "id",
    "x1",
    "y1",
    "x2",
    "y2",
    "offset",
    "stop-color",
    "x",
    "y",
    "type",
    "baseFrequency",
    "numOctaves",
    "seed",
    "stitchTiles",
    "values",
    "fill",
    "d",
    "stroke",
    "stroke-width",
    "opacity",
    "cx",
    "cy",
    "r",
    "style",
    "clip-path",
    "filter",
    "gradientUnits",
    "stop-opacity",
    "stdDeviation",
    "result",
    "in",
    "mask",
    "rx",
    "transform",
    "ry",
    "patternUnits",
    "shape-rendering",
    "href",
    "stroke-opacity",
    "font-family",
    "font-size",
    "font-weight",
    "letter-spacing",
    "fill-opacity",
    "stroke-linecap",
    "stroke-linejoin",
    "text-anchor",
    "stroke-dasharray",
    "points",
    "fill-rule",
    "dx",
    "dy",
    "flood-color",
    "preserveAspectRatio",
    "gradientTransform",
    "spreadMethod",
    "clip-rule",
    "color-interpolation-filters",
    "filterUnits",
    "maskUnits",
  ]),
  D5 =
    /^mix-blend-mode:\s*(normal|multiply|screen|overlay|soft-light|hard-light|color-dodge|color-burn|darken|lighten);?$/,
  L5 = ($, J) => {
    if (!F5.has(J)) return !1
    if (J === "href")
      return (
        /^#[\w.-]+$/.test($) || /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test($)
      )
    if (J === "style") return D5.test($)
    if (/url\s*\(/i.test($)) return /^url\(#[\w.-]+\)$/.test($)
    return !/[<>]/.test($)
  },
  X1 = V.lazy(() =>
    V.object({
      tag: V.string().refine(($) => A5.has($), "Unsupported SVG element"),
      attrs: V.record(V.string().max(2800000))
        .superRefine(($, J) => {
          for (let [Q, q] of Object.entries($))
            if (!L5(q, Q))
              J.addIssue({ code: "custom", message: `Unsupported SVG attribute: ${Q}` })
        })
        .optional(),
      text: V.string().max(2000).optional(),
      children: V.array(X1).max(1000).optional(),
    }),
  ),
  q9 = V.object({
    definitions: V.array(X1).max(100),
    originalSha256: V.string().regex(/^[a-f0-9]{64}$/),
    attribution: V.string().max(5000).optional(),
  }),
  Z1 = ($) =>
    $.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
function f$($, J = "", Q = {}) {
  let q = Object.entries($.attrs ?? {})
    .map(([W, Y]) => {
      let H = Q[Y] ?? Y
      if (W === "id") H = `${J}${H}`
      else if (W === "href" && H.startsWith("#")) H = `#${J}${H.slice(1)}`
      else H = H.replace(/url\(#([\w.-]+)\)/g, (X, G) => `url(#${J}${G})`)
      return ` ${W}="${Z1(H)}"`
    })
    .join("")
  return `<${$.tag}${q}>${Z1($.text ?? "")}${($.children ?? []).map((W) => f$(W, J, Q)).join("")}</${$.tag}>`
}
var Y9 = ($) => {
    let J = $.replace("#", "").slice(0, 6)
    return [0, 2, 4].map((Q) => Number.parseInt(J.slice(Q, Q + 2), 16) / 255)
  },
  x2 = ($) => {
    let [J, Q, q] = Y9($).map((W) => (W <= 0.03928 ? W / 12.92 : ((W + 0.055) / 1.055) ** 2.4))
    return 0.2126 * J + 0.7152 * Q + 0.0722 * q
  },
  n2 = ($, J) => {
    let [Q, q] = [x2($), x2(J)].sort((W, Y) => Y - W)
    return (Q + 0.05) / (q + 0.05)
  },
  f1 = ($) => {
    let [J, Q, q] = Y9($)
    return Math.max(J, Q, q) - Math.min(J, Q, q)
  }
function S5($) {
  let J = [$.front.background]
  for (let Q of $.front.layers) {
    if ("color" in Q && typeof Q.color === "string") J.push(Q.color)
    if ("accent" in Q && typeof Q.accent === "string") J.push(Q.accent)
  }
  return J.filter((Q) => /^#[0-9a-f]{6}/i.test(Q))
}
function W9($) {
  let J = S5($),
    Q = [...J].sort((H, X) => f1(X) - f1(H)).find((H) => f1(H) > 0.25) ?? $.front.background,
    q = [...J, "#ffffff", "#111111"].sort((H, X) => n2(X, Q) - n2(H, Q))[0],
    W = $.material.surface,
    Y = $.event.startsWith("$") ? "" : $.event.slice(0, 40)
  return {
    holder: W === "prism" || W === "chrome" ? "bare" : "pvc",
    strap: Q.slice(0, 7),
    card: {
      finish: W === "prism" ? "holographic" : W === "chrome" ? "gloss" : "matte",
      punch: "round",
    },
    lanyard: Y
      ? { print: "text", text: Y, font: "sans", ink: q.slice(0, 7), width: 20 }
      : { print: "plain", width: 20 },
  }
}
function Z$($) {
  let J = $.material
  if (J.holder === "bare") return { holder: "bare", strap: J.strap ?? "#30382d" }
  if (J.holder && J.lanyard)
    return { holder: J.holder, strap: J.strap ?? "#30382d", lanyard: J.lanyard, card: J.card }
  let Q = W9($)
  return {
    holder: J.holder ?? Q.holder,
    strap: J.strap ?? Q.strap,
    lanyard: J.lanyard ?? Q.lanyard,
    card: J.card ?? (J.holder && J.holder !== "pvc" ? void 0 : Q.card),
  }
}
function I5($) {
  if (($.product ?? "badge") !== "badge") return $
  let J = Z$($)
  return { ...$, material: { ...$.material, ...J } }
}
function P5($) {
  return { eye: $?.opener ? 0.42 : 0, clasp: $?.clasp === "trigger" ? 0.3 : 0 }
}
var u = V.string().regex(/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i),
  O0 = {
    id: V.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
    name: V.string().min(1).max(80).optional(),
    x: V.number().min(0).max(5999),
    y: V.number().min(0).max(2999),
    w: V.number().min(1).max(6000),
    h: V.number().min(1).max(3000),
    rotation: V.number().min(-180).max(180).optional(),
    opacity: V.number().min(0).max(1).optional(),
    visible: V.boolean().optional(),
    channel: V.enum(["print", "ink"]).optional(),
    protectMaterial: V.boolean().optional(),
    finish: V.enum(["foil", "raised"]).optional(),
  },
  C5 = V.object({
    ...O0,
    kind: V.literal("text"),
    text: V.string().max(160),
    binding: V.enum([
      "none",
      "name",
      "role",
      "organization",
      "number",
      "event",
      "location",
      "date",
      "bio",
      "roleOrganization",
      "website",
      "roleCode",
      "admissionRole",
      "signature",
      "template",
    ]),
    color: u,
    font: V.enum([
      "sans",
      "serif",
      "mono",
      "display",
      "brand",
      "script",
      "pixel",
      "archive",
      "rounded",
    ]),
    strokeColor: u.optional(),
    strokeWidth: V.number().min(0).max(40).optional(),
    size: V.number().min(12).max(1200),
    weight: V.enum(["400", "500", "600", "700", "800", "900"]),
    align: V.enum(["left", "center", "right"]),
    tracking: V.number().min(-8).max(40).optional(),
    lineHeight: V.number().min(0.7).max(2).optional(),
    transform: V.enum(["none", "uppercase", "lowercase"]).optional(),
    segment: V.enum(["all", "first", "last"]).optional(),
    fit: V.enum(["wrap", "shrink", "spread"]).optional(),
    baseline: V.enum(["top", "alphabetic"]).optional(),
    italic: V.boolean().optional(),
    fontAsset: V.string()
      .regex(/^[a-z][a-z0-9-]{0,39}$/)
      .optional(),
    prefix: V.string().max(30).optional(),
    suffix: V.string().max(30).optional(),
    highlights: V.array(V.object({ text: V.string().min(1).max(40), color: u }))
      .max(8)
      .optional(),
    baselineOffset: V.number().min(0).max(260).optional(),
    numberDigits: V.number().int().min(1).max(8).optional(),
  }),
  w5 = V.object({
    ...O0,
    kind: V.literal("shape"),
    shape: V.enum(["rectangle", "ellipse", "line", "frame", "corners", "arch", "bevel", "pill"]),
    color: u,
    radius: V.number().min(0).max(160),
    stroke: V.number().min(0).max(20),
    fill: V.boolean().optional(),
    opacity: V.number().min(0).max(1),
  }),
  T5 = V.object({
    ...O0,
    kind: V.literal("portrait"),
    radius: V.number().min(0).max(400),
    filter: V.enum([
      "original",
      "mono",
      "rose",
      "blue",
      "warm",
      "thermal",
      "silver",
      "cyanotype",
      "vintage",
    ]),
    crop: V.object({
      x: V.number().min(0).max(1),
      y: V.number().min(0).max(1),
      zoom: V.number().min(1).max(12),
    }).optional(),
    cropMode: V.enum(["cover", "focus"]).optional(),
    fade: V.object({
      x: V.number().min(0).max(0.5),
      right: V.number().min(0).max(0.5).optional(),
      top: V.number().min(0).max(0.5),
      bottom: V.number().min(0).max(0.5),
    }).optional(),
    tint: u.optional(),
    tintMode: V.enum(["multiply", "color"]).optional(),
    tintOpacity: V.number().min(0).max(1).optional(),
    contrast: V.number().min(0.5).max(2).optional(),
    brightness: V.number().min(0.3).max(1.8).optional(),
    blur: V.number().min(0).max(24).optional(),
    saturation: V.number().min(0).max(2).optional(),
    clip: V.enum(["rectangle", "arch", "ellipse"]).optional(),
  }),
  k5 = V.object({
    ...O0,
    kind: V.literal("qr"),
    value: V.string()
      .url()
      .max(512)
      .refine(($) => /^https?:/.test($))
      .optional(),
    foreground: u.optional(),
    background: u.optional(),
    align: V.enum(["center", "start"]).optional(),
    maxCellSize: V.number().int().min(2).max(20).optional(),
  }),
  z5 = V.object({
    ...O0,
    kind: V.literal("effect"),
    effect: V.enum(["ribbons", "contours", "orbits", "grain", "chromatic-flow"]),
    colors: V.array(u).length(3),
    scale: V.number().min(0.5).max(6),
    opacity: V.number().min(0).max(1),
  }),
  b5 = V.object({
    ...O0,
    kind: V.literal("graphic"),
    pattern: V.enum([
      "grid",
      "snow",
      "sky",
      "grain",
      "terrain",
      "seal",
      "cross",
      "window",
      "stamp",
      "scanlines",
      "signal",
      "path",
      "paper",
      "chromatic-paper",
      "checkerboard",
    ]),
    color: u,
    ink: u.optional(),
    accent: u,
    density: V.number().min(0.1).max(3),
    seed: V.number().int().min(0).max(4294967295),
    path: V.string()
      .max(16000)
      .regex(/^[MmLlHhVvCcSsQqTtAaZz0-9.,eE+\-\s]*$/)
      .optional(),
    viewBox: V.object({
      width: V.number().min(1).max(16384),
      height: V.number().min(1).max(16384),
    }).optional(),
    stroke: V.number().min(0).max(20).optional(),
    variant: V.enum([
      "plain",
      "technical",
      "editorial",
      "postal",
      "snow",
      "grid",
      "waves",
    ]).optional(),
    reverse: V.boolean().optional(),
    fill: V.boolean().optional(),
  }),
  f5 = V.object({
    ...O0,
    kind: V.literal("gradient"),
    direction: V.enum(["horizontal", "vertical", "diagonal", "radial"]),
    stops: V.array(V.object({ at: V.number().min(0).max(1), color: u }))
      .min(2)
      .max(8),
  }),
  v$ = ($) => `mk-font-${$}`,
  G1 = "art",
  H9 = V.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  Y1 = V.object({ label: V.string().min(1).max(120), url: V.string().url() }),
  X9 = V.discriminatedUnion("source", [
    V.object({
      source: V.literal("sticker"),
      collection: V.enum(["typingmind", "community", "moraleja"]),
      slug: V.string().regex(/^[a-z0-9-]{1,80}$/),
      file: V.enum(["artwork", "effects"]),
      name: V.string().min(1).max(80),
      credit: Y1,
    }),
    V.object({
      source: V.literal("petdex"),
      slug: V.string().regex(/^[a-z0-9-]{1,80}$/),
      name: V.string().min(1).max(80),
      credit: Y1.optional(),
    }),
    V.object({
      source: V.literal("gallery"),
      slug: V.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
      file: V.enum(["artwork.svg", "editor-artwork.svg"]).optional(),
      name: V.string().min(1).max(80),
    }),
    V.object({
      source: V.literal("font"),
      name: V.string().min(1).max(80),
      data: V.string()
        .regex(/^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/=]+$/)
        .max(2000000),
    }),
    V.object({
      source: V.literal("image"),
      name: V.string().min(1).max(80),
      data: V.string()
        .regex(/^data:image\/(png|webp|jpeg|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/)
        .max(2800000)
        .superRefine(($, J) => {
          if (!$.startsWith("data:image/svg+xml;base64,")) return
          try {
            let Q = new TextDecoder().decode(
                Uint8Array.from(atob($.split(",")[1]), (W) => W.charCodeAt(0)),
              ),
              q = z$(Q)
            if (!q.ok) J.addIssue({ code: "custom", message: q.error })
          } catch {
            J.addIssue({ code: "custom", message: "Invalid embedded SVG." })
          }
        }),
      pixelated: V.boolean().optional(),
      sourcePixels: V.object({
        width: V.number().int().positive().max(24000),
        height: V.number().int().positive().max(24000),
      })
        .strict()
        .optional(),
      credit: Y1.optional(),
    }),
    V.object({
      source: V.literal("stored"),
      name: V.string().min(1).max(80),
      url: V.string().regex(/^\/api\/projects\/[0-9a-f-]{36}\/assets\/[0-9a-f-]{36}$/),
      pixelated: V.boolean().optional(),
      sourcePixels: V.object({
        width: V.number().int().positive().max(24000),
        height: V.number().int().positive().max(24000),
      })
        .strict()
        .optional(),
      credit: Y1.optional(),
    }),
  ]),
  Z5 = V.object({
    ...O0,
    kind: V.literal("image"),
    asset: H9,
    fit: V.enum(["cover", "contain"]).optional(),
    background: V.boolean().optional(),
    opacity: V.number().min(0).max(1),
    radius: V.number().min(0).max(160),
    filter: V.enum(["original", "mono", "halftone", "duotone"]).optional(),
    tint: u.optional(),
  }),
  v5 = V.object({
    ...O0,
    kind: V.literal("card-mark"),
    mark: V.enum(["chip", "contactless", "network"]),
    slot: V.enum(["middle-left", "upper-left", "upper-right", "middle-right", "lower-right"]),
    color: u.optional(),
    network: V.enum(["mastercard", "visa", "amex", "discover"]).optional(),
    colorMode: V.enum(["brand", "white", "black"]).optional(),
    visaVariant: V.enum(["boxed", "plain"]).optional(),
  }),
  h5 = V.object({
    ...O0,
    kind: V.literal("svg"),
    nodes: V.array(X1).min(1).max(1000),
    sourceBox: V.object({
      x: V.number(),
      y: V.number(),
      w: V.number().positive(),
      h: V.number().positive(),
    }),
    colors: V.record(V.string(), u).optional(),
  }),
  G9 = V.discriminatedUnion("kind", [h5, v5, C5, w5, T5, k5, z5, Z5, b5, f5]),
  M9 = ["bare", "laminated", "pvc", "acrylic"],
  V9 = V.object({
    print: V.enum(["plain", "text", "grid", "diagonal"]).optional(),
    ink: u.optional(),
    text: V.string().max(40).optional(),
    mark: V.boolean().optional(),
    ribbon: V.enum(["polyester", "satin", "woven", "nylon"]).optional(),
    font: V.enum(["sans", "script"]).optional(),
    accent: V.enum(["none", "equalizer", "split"]).optional(),
    accentInk: u.optional(),
    width: V.union([V.literal(15), V.literal(20), V.literal(25)]).optional(),
    clasp: V.enum(["lobster", "trigger", "clip", "ring"]).optional(),
    end: V.enum(["swivel", "rivet"]).optional(),
    opener: V.boolean().optional(),
  }).strict(),
  _9 = V.object({
    finish: V.enum(["gloss", "matte", "holographic"]).optional(),
    punch: V.enum(["round", "slot"]).optional(),
  }).strict(),
  d2 = V.object({ background: u, layers: V.array(G9).max(96) }),
  O9 = V.object({
    product: V.enum(Q9).optional(),
    sticker: R5.optional(),
    version: V.literal(1),
    source: V.string().max(60).optional(),
    name: V.string().min(1).max(60),
    description: V.string().max(180),
    artwork: V.object({ assetId: V.string().uuid() }).optional(),
    assets: V.record(H9, X9).optional(),
    svgSource: q9.optional(),
    event: V.string().min(1).max(80),
    artPrompt: V.string().max(1200),
    material: V.object({
      holder: V.enum(M9).optional(),
      strap: u.optional(),
      lanyard: V9.optional(),
      card: _9.optional(),
      surface: V.enum(["satin", "prism", "chrome"]),
      stock: V.enum(["metal", "holographic", "soft-touch"]).optional(),
      optics: V.object({
        grain: V.enum(["linear", "radial", "concentric"]).optional(),
        angle: V.number().min(0).max(180).optional(),
        center: V.object({ x: V.number().min(0).max(1), y: V.number().min(0).max(1) }).optional(),
        grainStrength: V.number().min(0).max(1).optional(),
        foil: u.optional(),
        light: u.optional(),
        spectrum: V.array(u).length(3).optional(),
        diffraction: V.enum(["linear", "radial"]).optional(),
        sparkle: V.number().min(0).max(1).optional(),
        relief: V.number().min(0).max(1).optional(),
        sheen: V.number().min(0).max(1).optional(),
      })
        .strict()
        .optional(),
      roughness: V.number().min(0).max(1),
      iridescence: V.number().min(0).max(0.65),
      speed: V.number().min(0).max(1),
      recipe: b1.optional(),
      effect: V.enum(["standard", "ribbons", "topographic"]).optional(),
      focus: V.object({
        x: V.number().min(0).max(1),
        y: V.number().min(0).max(1),
        radius: V.number().min(0.1).max(0.5),
      }).optional(),
    }),
    tiles: V.object({
      columns: V.number().int().min(1).max(20),
      rows: V.number().int().min(1).max(20),
    })
      .strict()
      .optional(),
    front: d2,
    back: d2,
  })
function U9($) {
  return (
    $.kind === "text" &&
    (["role", "roleOrganization", "admissionRole"].includes($.binding) ||
      ($.binding === "template" && /\{(?:role|roleOrganization|admissionRole)\}/.test($.text)))
  )
}
function g5($, J) {
  let Q = H1($),
    q = H1(J)
  return Q.x < q.x + q.w && Q.x + Q.w > q.x && Q.y < q.y + q.h && Q.y + Q.h > q.y
}
function H1($) {
  let J = (($.rotation ?? 0) * Math.PI) / 180,
    Q = Math.abs($.rotation ?? 0) === 90,
    q = Q ? $.h : $.w,
    W = Q ? $.w : $.h,
    Y = Math.abs(Math.cos(J)) * q + Math.abs(Math.sin(J)) * W,
    H = Math.abs(Math.sin(J)) * q + Math.abs(Math.cos(J)) * W
  return { x: $.x + ($.w - Y) / 2, y: $.y + ($.h - H) / 2, w: Y, h: H }
}
function W1($) {
  return [1, 3, 5]
    .map((Q) => Number.parseInt($.slice(Q, Q + 2), 16) / 255)
    .map((Q) => (Q <= 0.04045 ? Q / 12.92 : ((Q + 0.055) / 1.055) ** 2.4))
    .reduce((Q, q, W) => Q + q * [0.2126, 0.7152, 0.0722][W], 0)
}
function j9($) {
  let J = [],
    Q = E0($),
    q = Q.id === "badge"
  if (!q && $.material.holder) J.push("A holder is only available for badges.")
  if (!q && ($.material.lanyard || $.material.card))
    J.push("A lanyard and a PVC card are only available for badges.")
  if (Q.id !== "card" && ($.material.stock || $.material.optics))
    J.push("Stock and optics are only available for cards.")
  for (let H of ["front", "back"])
    for (let X of $[H].layers) {
      if (!X.finish) continue
      if (Q.id !== "card") J.push(`${H}.${X.id}: finish is only available for cards.`)
      else if (X.finish === "raised" && H === "back")
        J.push(`back.${X.id}: raised finish is only available on the front.`)
    }
  let W = $.assets ?? {}
  if ($.sticker?.effectMap) {
    let { asset: H, layer: X } = $.sticker.effectMap
    if (!W[H]) J.push(`sticker.effectMap: missing asset ${H}`)
    if (!$.front.layers.some((G) => G.id === X && G.kind === "image"))
      J.push(`sticker.effectMap: ${X} must name a front image layer`)
  }
  for (let H of Object.keys($.sticker?.regions ?? {}))
    if (!$.front.layers.some((X) => X.id === H)) J.push(`sticker.regions: missing front layer ${H}`)
  if (Q.id === "sticker" && $.back.layers.length)
    J.push("Stickers have one editable face; keep back layers empty.")
  if ($.tiles && !Q.signage?.tile) J.push("tiles: only a backing has a step-and-repeat grid.")
  if ($.tiles && $.tiles.columns * $.tiles.rows > 90)
    J.push("tiles: 90 tiles at most, so every tile fits a layer.")
  if ((Q.digital || Q.signage) && $.back.layers.length)
    J.push(`${Q.label} is a single image; keep back layers empty.`)
  if (Object.keys(W).length > 24) J.push("assets: 24 como máximo")
  for (let H of ["front", "back"])
    for (let X of $[H].layers)
      if (X.kind === "image" && X.asset !== G1 && !W[X.asset])
        J.push(`${H}.${X.id}: falta el asset ${X.asset}`)
      else if (X.kind === "text" && X.fontAsset && W[X.fontAsset]?.source !== "font")
        J.push(`${H}.${X.id}: fontAsset ${X.fontAsset} is not a font asset`)
  for (let H of ["front", "back"]) {
    let X = $[H].layers,
      G = new Set()
    for (let [M, _] of X.entries()) {
      if (G.has(_.id)) J.push(`${H}: ID repetido ${_.id}`)
      G.add(_.id)
      let O = H1(_)
      if (O.x < -0.01 || O.y < -0.01 || O.x + O.w > Q.width + 0.01 || O.y + O.h > Q.height + 0.01)
        J.push(
          `${H}.${_.id}: outside the ${Q.label.toLowerCase()}: its box is x ${Math.round(O.x)}..${Math.round(O.x + O.w)}, y ${Math.round(O.y)}..${Math.round(O.y + O.h)}; the canvas is x 0..${Q.width}, y 0..${Q.height}${Math.abs(_.rotation ?? 0) === 90 ? ` (at ${_.rotation}° the box is its footprint on the canvas: w is the line's height and h its length, so vertical text is narrow and tall)` : ""}`,
        )
      if (Q.id === "sticker" && _.kind === "text" && _.binding !== "none")
        J.push("Sticker text uses free text, without participant bindings.")
      if (Q.id === "sticker" && _.kind === "portrait")
        J.push("Stickers use image layers, not participant portraits.")
      if (!q && !Q.signage && _.kind === "qr")
        J.push(`${H}.${_.id}: QR codes are for badges and signage`)
      if (_.kind === "svg" && !$.svgSource) J.push(`${H}.${_.id}: missing original SVG definitions`)
      if (H === "front" && _.visible !== !1 && !K9(_, Q)) {
        for (let U of Q.keepClear) if (m5(O, U)) J.push(`${H}.${_.id}: covers the ${U.label} area`)
      }
      if (q && ["text", "portrait", "qr"].includes(_.kind) && O.y < 89.99)
        J.push(`${H}.${_.id}: reserva superior de 90 px`)
      if ((_.kind === "portrait" || _.kind === "image") && _.channel === "ink")
        J.push(`${H}.${_.id}: las imágenes pertenecen a la impresión`)
      if (_.kind === "graphic" && _.pattern === "path") {
        let U = _.path?.trim() ?? "",
          R = U.match(/[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g) ?? []
        if (
          !/^[Mm]/.test(U) ||
          R.some((N) => !Number.isFinite(Number(N)) || Math.abs(Number(N)) > 16384)
        )
          J.push(`${H}.${_.id}: trazado inválido o fuera de rango`)
      }
      if (_.kind === "qr") {
        let U = H === "front" ? 128 : 280
        if (_.w < U || _.w !== _.h || _.rotation || (_.opacity ?? 1) !== 1)
          J.push(`${H}.${_.id}: QR cuadrado de al menos ${U} px`)
        let R = _.foreground ?? "#111111",
          N = _.background ?? "#ffffff",
          D = Math.max(W1(R), W1(N)),
          I = Math.min(W1(R), W1(N))
        if (
          (D + 0.05) / (I + 0.05) < 4.5 ||
          [R, N].some((T) => T.length > 7 && T.slice(7).toLowerCase() !== "ff")
        )
          J.push(`${H}.${_.id}: el QR necesita colores opacos y contrastantes`)
        if (_.visible !== !1 && X.slice(M + 1).some((T) => T.visible !== !1 && g5(_, T)))
          J.push(`${H}.${_.id}: QR tapado por otra capa`)
      }
    }
    if (q && X.length < 3) J.push(`${H}: al menos 3 capas`)
    if (q && !X.some((M) => M.kind === "text" && M.binding === "name"))
      J.push(`${H}: falta el nombre vinculado`)
  }
  let Y = $.front.layers.filter((H) => H.kind === "portrait").length
  if (q && (Y < 1 || Y > 4)) J.push("front: debe tener un retrato")
  if (!q && Y > 4) J.push("front: 4 portraits at most")
  for (let H of ["front", "back"])
    if ($[H].layers.filter((X) => X.kind === "effect").length > 24)
      J.push(`${H}: máximo 24 efectos`)
  if (q && !$.back.layers.some((H) => H.kind === "qr")) J.push("back: falta el QR")
  if (q && !$.back.layers.some(U9)) J.push("back: falta el rol vinculado")
  return J
}
function m5($, J) {
  return $.x < J.x + J.w && J.x < $.x + $.w && $.y < J.y + J.h && J.y < $.y + $.h
}
function K9($, J) {
  if ($.kind === "svg" && !$.rotation && ["x", "y", "w", "h"].every((Q) => $[Q] === $.sourceBox[Q]))
    return !0
  return (
    ($.kind === "image" ||
      $.kind === "gradient" ||
      $.kind === "effect" ||
      $.kind === "graphic" ||
      $.kind === "svg") &&
    ($.kind !== "image" || $.fit !== "contain" || $.background === !0) &&
    $.x <= 0 &&
    $.y <= 0 &&
    $.x + $.w >= J.width &&
    $.y + $.h >= J.height
  )
}
var y5 = O9.transform(($) => {
    if ($.product !== "card") return $
    return {
      ...$,
      front: {
        ...$.front,
        layers: $.front.layers.map((J) => (J.kind === "card-mark" ? { ...J, ...b$(J) } : J)),
      },
      back: {
        ...$.back,
        layers: $.back.layers.map((J) => (J.kind === "card-mark" ? { ...J, ...b$(J) } : J)),
      },
    }
  }).superRefine(($, J) => {
    for (let Q of j9($)) J.addIssue({ code: V.ZodIssueCode.custom, message: Q })
  }),
  u5 = V.object({
    front: V.array(V.string()).max(96),
    back: V.array(V.string()).max(96),
    material: V.boolean(),
  })
function p5($, J) {
  let { x: Q, y: q, w: W, h: Y } = b$(J)
  return { id: $, kind: "card-mark", ...J, x: Q, y: q, w: W, h: Y }
}
var F8 = N1(l$(), 1)
function O2($, J, Q = 20) {
  let q = new URL($)
  if (!["http:", "https:"].includes(q.protocol) || q.username || q.password || q.href.length > 400)
    throw Error("El destino del QR no es válido.")
  let W = F8.default.create(q.href, { errorCorrectionLevel: "M" }).modules,
    Y = Math.min(Q, Math.floor(J / (W.size + 8)))
  if (Y < 2) throw Error("El QR necesita más espacio.")
  return { matrix: W, cell: Y }
}
var f8 = N1(l$(), 1),
  F2 = N1(l$(), 1)
var x8 = N1(l$(), 1)
var E1 = { sans: "Arial", serif: "Georgia", mono: "monospace" }
function l0($) {
  return [1, 3, 5].map((J) => Number.parseInt($.slice(J, J + 2), 16))
}
function U2($) {
  return $.reduce((Q, q) => {
    let W = l0(q).map((Y) =>
      Y / 255 <= 0.04045 ? Y / 255 / 12.92 : ((Y / 255 + 0.055) / 1.055) ** 2.4,
    )
    return Q + W[0] * 0.2126 + W[1] * 0.7152 + W[2] * 0.0722
  }, 0) /
    $.length >
    0.179
    ? "#17191d"
    : "#fffaf0"
}
function lY($) {
  if (!$) return
  return { ...$.material, ...Z$($) }
}
function o7($) {
  if (!$ || ($.product ?? "badge") !== "badge") return
  let J = Z$($).holder
  return J === "bare" ? void 0 : J
}
var k8 = ($) => `svg-mask:${$}`,
  z8 = ($, J) => `svg-finish:${$}:${J}`
function b8($, J) {
  let Q = [],
    q
  for (let W of $[J].layers) {
    if (W.kind !== "svg") {
      q = void 0
      continue
    }
    let Y = W.channel ?? "print"
    if (!q || q.channel !== Y) ((q = { id: `svg:${J}:${W.id}`, channel: Y, layers: [] }), Q.push(q))
    q.layers.push(W)
  }
  return Q
}
function j2($, J) {
  let { width: Q, height: q } = E0($),
    W = J.filter((Y) => Y.visible !== !1)
      .map((Y) => {
        let H = `${Y.id}-`,
          X = ($.svgSource?.definitions ?? []).map((I) => f$(I, H, Y.colors)).join(""),
          { x: G, y: M, w: _, h: O, sourceBox: U } = Y,
          R = G === U.x && M === U.y && _ === U.w && O === U.h,
          N = [
            Y.rotation ? `rotate(${Y.rotation} ${G + _ / 2} ${M + O / 2})` : "",
            R ? "" : `translate(${G} ${M}) scale(${_ / U.w} ${O / U.h}) translate(${-U.x} ${-U.y})`,
          ]
            .filter(Boolean)
            .join(" "),
          D = Y.nodes.map((I) => f$(I, H, Y.colors)).join("")
        return `<defs>${X}</defs><g${N ? ` transform="${N}"` : ""}${Y.opacity !== void 0 && Y.opacity !== 1 ? ` opacity="${Y.opacity}"` : ""}>${D}</g>`
      })
      .join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Q}" height="${q}" viewBox="0 0 ${Q} ${q}">${W}</svg>`
}
function c7($, J, Q = !0) {
  let q = {}
  for (let W of ["front", "back"]) {
    if (J && W !== J) continue
    let Y = b8($, W)
    for (let X of Y) q[X.id] = j2($, X.layers)
    let H = Y.flatMap((X) => X.layers).filter((X) => X.protectMaterial && X.channel !== "ink")
    if (Q && H.length) q[k8(W)] = j2($, H)
    if (!Q || $.product !== "card") continue
    for (let X of ["foil", "raised"]) {
      let G = Y.flatMap((M) => M.layers).filter((M) => M.finish === X)
      if (G.length) q[z8(W, X)] = j2($, G)
    }
  }
  return q
}
var E2 = ($) => `mark:${$}`
function oY($, J) {
  let Q = {}
  if (J) Q[G1] = J
  for (let [q, W] of Object.entries($.assets ?? {}))
    if (W.source !== "font")
      Q[q] =
        W.source === "petdex"
          ? `/stickers/petdex/${W.slug}.webp`
          : W.source === "sticker"
            ? `/stickers/${W.collection}/${W.slug}${W.file === "effects" ? "-fx" : ""}.webp`
            : W.source === "gallery"
              ? `/designs/${W.slug}/${W.file === "editor-artwork.svg" ? "editor-preview.webp" : "preview.webp"}`
              : W.source === "stored"
                ? W.url
                : W.data
  for (let q of ["front", "back"])
    for (let W of $[q].layers)
      if (W.kind === "card-mark")
        Q[E2(W.id)] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(v1(W))}`
  for (let [q, W] of Object.entries(c7($)))
    Q[q] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(W)}`
  return Q
}
function r7($, J) {
  if ($.startsWith("data:image/svg+xml;charset=utf-8,")) return $
  if ($.startsWith("data:")) {
    if (
      $.length > 8000000 ||
      !/^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test($)
    )
      throw Error("El recurso visual no es válido.")
    if ($.startsWith("data:image/svg+xml;base64,")) {
      let q = new TextDecoder().decode(
          Uint8Array.from(atob($.split(",")[1]), (Y) => Y.charCodeAt(0)),
        ),
        W = z$(q)
      if (!W.ok) throw Error(W.error)
    }
    return $
  }
  let Q = new URL($, J)
  if (Q.origin !== J || !["http:", "https:", "blob:"].includes(Q.protocol))
    throw Error("El recurso visual debe pertenecer a este estudio.")
  return Q.href
}
async function s7($, J) {
  let Q = r7($, window.location.origin),
    q = await fetch(Q, {
      signal: J ? AbortSignal.any([J, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
    })
  if (!q.ok) throw Error("No se pudo cargar el recurso visual.")
  let W = await q.blob()
  if (W.type.split(";")[0] === "image/svg+xml") return e7(W, J)
  if (W.size > 6000000 || !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(W.type))
    throw Error("El recurso visual no es compatible.")
  let Y = await createImageBitmap(W)
  if (J?.aborted || Y.width > 4096 || Y.height > 4096) {
    if ((Y.close(), J?.aborted)) J.throwIfAborted()
    throw Error("El recurso visual es demasiado grande.")
  }
  return Y
}
var D8 = new Map()
function i7($) {
  if (!$?.assets || typeof FontFace > "u") return Promise.resolve()
  return Promise.all(
    Object.entries($.assets).flatMap(([J, Q]) => {
      if (Q.source !== "font") return []
      let q = `${J}:${Q.data.length}:${Q.data.slice(-32)}`,
        W = D8.get(q)
      if (!W)
        ((W = new FontFace(v$(J), `url(${Q.data})`, { weight: "100 900" })
          .load()
          .then((Y) => void document.fonts.add(Y))
          .catch(() => {})),
          D8.set(q, W))
      return [W]
    }),
  ).then(() => {})
}
async function a7($, J) {
  let Q = new Map()
  if ((await i7($.document), !$.document || !$.imageUrls)) return Q
  let q = new Set(
    ["front", "back"].flatMap(
      (W) =>
        $.document?.[W].layers.flatMap((Y) =>
          Y.kind === "image" ? [Y.asset] : Y.kind === "card-mark" ? [E2(Y.id)] : [],
        ) ?? [],
    ),
  )
  for (let W of Object.keys($.imageUrls))
    if (W.startsWith("svg:") || W.startsWith("svg-mask:")) q.add(W)
  if ($.document.sticker?.effectMap) q.add($.document.sticker.effectMap.asset)
  try {
    await Promise.all(
      [...q].map(async (W) => {
        let Y = $.imageUrls?.[W]
        if (Y) Q.set(W, await s7(Y, J))
      }),
    )
  } catch (W) {
    for (let Y of Q.values()) Y.close()
    throw W
  }
  return Q
}
function t7($) {
  for (let J of $?.values() ?? []) J.close()
}
async function e7($, J) {
  let Q = URL.createObjectURL($)
  try {
    let q = new Image()
    return (
      (q.decoding = "async"),
      (q.src = Q),
      await q.decode(),
      J?.throwIfAborted(),
      await createImageBitmap(q)
    )
  } finally {
    URL.revokeObjectURL(Q)
  }
}
var A0 = "#f6f3ee",
  B$ = "#6f9bff",
  $0 = "#b8bcc5",
  p = '"Andes Mono", monospace',
  R0 = '"Andes Display", "Arial Narrow", sans-serif',
  K2 = '"Andes Brand", Arial, sans-serif'
function R2() {
  let $ = document.createElement("canvas")
  ;(($.width = 1024), ($.height = 1536))
  let J = $.getContext("2d")
  if (!J) throw Error("No se pudo preparar la credencial.")
  return { canvas: $, ctx: J }
}
function z($, J, Q, q, W, Y = p, H = A0, X = 850) {
  ;(($.fillStyle = H), ($.font = `${Y === p ? 400 : 700} ${W}px ${Y}`))
  let G = $.measureText(J).width
  if (G > X) $.font = `${Y === p ? 400 : 700} ${(W * X) / G}px ${Y}`
  $.fillText(J, Q, q)
}
function x0($, J) {
  ;(($.strokeStyle = "#f6f3ee38"),
    ($.lineWidth = 1.5),
    $.beginPath(),
    $.moveTo(84, J),
    $.lineTo(940, J),
    $.stroke())
}
function L8($, J, Q) {
  ;(($.strokeStyle = B$),
    ($.lineWidth = 2),
    $.beginPath(),
    $.moveTo(J - 11, Q),
    $.lineTo(J + 11, Q),
    $.moveTo(J, Q - 11),
    $.lineTo(J, Q + 11),
    $.stroke())
}
function A2($, J, Q, q) {
  ;($.save(), $.beginPath(), $.rect(0, Q, 1024, q), $.clip())
  let W = (J % 997) / 997
  for (let Y = 0; Y < 38; Y++) {
    let H = Y / 37
    $.beginPath()
    for (let X = -20; X <= 1044; X += 4) {
      let G = X / 1024,
        M = Math.exp(-((G - 0.22) ** 2) * 35) * 0.53 + Math.exp(-((G - 0.72) ** 2) * 45) * 0.76,
        _ = Math.sin(G * 43 + H * 8 + W * 4) * 0.027 + Math.sin(G * 91 - H * 3) * 0.01,
        O = Q + q * (0.24 + H * 0.84 - (M + _) * (0.46 - H * 0.15))
      if (X === -20) $.moveTo(X, O)
      else $.lineTo(X, O)
    }
    ;(($.strokeStyle = Y % 7 === 0 ? "#91b0ed99" : "#c6cfdf4d"),
      ($.lineWidth = Y % 7 === 0 ? 1.65 : 1),
      $.stroke())
  }
  $.restore()
}
function Z8($, J, Q, q) {
  ;($.save(), $.translate(Q, q))
  for (let W = 0; W < 15; W++) {
    $.beginPath()
    for (let Y = 0; Y <= 160; Y++) {
      let H = (Y / 160) * Math.PI * 2,
        X =
          12 +
          W * 6.4 +
          Math.sin(H * 3 + W * 0.13 + (J % 9)) * (4 + W * 0.8) +
          Math.sin(H * 5 + W * 0.1) * 3,
        G = Math.cos(H) * X,
        M = Math.sin(H) * X * 0.8
      if (Y) $.lineTo(G, M)
      else $.moveTo(G, M)
    }
    ;(($.strokeStyle = W % 4 === 0 ? "#91b0ed" : "#91b0ed55"), ($.lineWidth = 1.5), $.stroke())
  }
  $.restore()
}
function $Q($, J, Q) {
  let { canvas: q, ctx: W } = R2()
  ;((W.fillStyle = "#080b10"), W.fillRect(0, 0, 1024, 1536))
  let Y = Math.min($.width, $.height) / Q.crop.zoom,
    H = ($.width - Y) * Q.crop.x,
    X = ($.height - Y) * Q.crop.y
  ;((W.filter = "grayscale(1) contrast(1.14) brightness(0.94)"),
    W.drawImage($, H, X, Y, Y, 20, 228, 984, 984),
    (W.filter = "none"))
  let G = W.createLinearGradient(0, 220, 0, 1220)
  ;(G.addColorStop(0, "#080b10"),
    G.addColorStop(0.13, "#080b1000"),
    G.addColorStop(0.65, "#080b1000"),
    G.addColorStop(0.86, "#080b10a0"),
    G.addColorStop(1, "#080b10"),
    (W.fillStyle = G),
    W.fillRect(0, 220, 1024, 1000))
  let M = W.createLinearGradient(0, 0, 1024, 0)
  ;(M.addColorStop(0, "#080b10ed"),
    M.addColorStop(0.2, "#080b1000"),
    M.addColorStop(0.8, "#080b1000"),
    M.addColorStop(1, "#080b10ed"),
    (W.fillStyle = M),
    W.fillRect(0, 220, 1024, 1000),
    (W.globalAlpha = 0.75),
    A2(W, J.signature?.seed ?? 1, 990, 230),
    (W.globalAlpha = 1))
  let _ = W.createLinearGradient(0, 980, 0, 1220)
  return (
    _.addColorStop(0, "#080b1000"),
    _.addColorStop(1, "#080b10"),
    (W.fillStyle = _),
    W.fillRect(0, 980, 1024, 240),
    q
  )
}
function JQ($) {
  let { canvas: J, ctx: Q } = R2()
  return (
    z(Q, "HACK THE", 84, 166, 33, K2),
    z(Q, "ANDES", 79, 255, 102, K2, A0, 630),
    (Q.textAlign = "right"),
    z(Q, "LIMA, PE", 937, 167, 22, p, $0, 200),
    z(Q, "17–18 OCT", 937, 204, 22, p, $0, 200),
    z(Q, "2026", 937, 250, 36, R0, B$, 200),
    (Q.textAlign = "left"),
    x0(Q, 291),
    L8(Q, 84, 338),
    L8(Q, 940, 338),
    Q.save(),
    Q.translate(84, 922),
    Q.rotate(-Math.PI / 2),
    z(Q, "TERRAIN / IDENTITY / 001", 0, 0, 18, p, "#ccd5e4", 540),
    Q.restore(),
    z(Q, $.name.toLocaleUpperCase(), 77, 1273, 140, R0, A0, 850),
    (Q.fillStyle = B$),
    Q.fillRect(84, 1310, 212, 52),
    z(
      Q,
      ($.metadata?.roleLabel || "Builder").toLocaleUpperCase(),
      102,
      1346,
      26,
      p,
      "#080b10",
      176,
    ),
    z(Q, $.organization ?? "", 326, 1348, 36, R0, $0, 450),
    x0(Q, 1400),
    z(Q, "CREAR DESDE LOS ANDES.", 84, 1455, 21, p, $0, 670),
    (Q.textAlign = "right"),
    z(Q, `№ ${String($.number).padStart(3, "0")}`, 940, 1456, 25, p, A0, 190),
    J
  )
}
function QQ($) {
  let { canvas: J, ctx: Q } = R2()
  ;((Q.fillStyle = "#080b10"),
    Q.fillRect(0, 0, 1024, 1536),
    A2(Q, $.signature?.seed ?? 1, 1075, 465))
  let q = Q.createLinearGradient(0, 1000, 0, 1536)
  ;(q.addColorStop(0, "#080b10"),
    q.addColorStop(0.36, "#080b1000"),
    q.addColorStop(1, "#080b10aa"),
    (Q.fillStyle = q),
    Q.fillRect(0, 1000, 1024, 536),
    z(Q, "HACK THE ANDES", 84, 165, 34, K2),
    (Q.textAlign = "right"),
    z(Q, "FIELD NOTES / 26", 940, 165, 19, p, $0, 320),
    (Q.textAlign = "left"),
    x0(Q, 201),
    z(Q, "01 / IDENTIDAD", 84, 256, 21, p, B$),
    z(Q, $.name.toLocaleUpperCase(), 79, 361, 105, R0, A0),
    z(
      Q,
      [$.metadata?.roleLabel || "Builder", $.organization].filter(Boolean).join(" / "),
      84,
      411,
      30,
      p,
      $0,
    ),
    x0(Q, 457),
    z(Q, "02 / ENCUENTRO", 84, 510, 21, p, B$),
    z(Q, $.metadata?.eventDate || "17–18 OCT 2026", 84, 578, 48, R0),
    z(Q, $.metadata?.location || "Lima, Perú", 84, 626, 29, p, $0),
    z(Q, "30", 781, 604, 108, R0),
    z(Q, "HORAS", 791, 638, 19, p, $0),
    x0(Q, 676),
    z(Q, "03 / EXPLORA EL EVENTO", 84, 729, 21, p, B$))
  let W = "https://theandeshackathon.com/",
    Y = f8.default.create(W, { errorCorrectionLevel: "M" }).modules,
    H = 10,
    X = (Y.size + 8) * H
  ;((Q.fillStyle = A0), Q.fillRect(84, 770, X, X), (Q.fillStyle = "#080b10"))
  for (let M = 0; M < Y.size; M++)
    for (let _ = 0; _ < Y.size; _++)
      if (Y.get(M, _)) Q.fillRect(84 + (_ + 4) * H, 770 + (M + 4) * H, H, H)
  let G = 84 + X + 52
  return (
    z(Q, "EL SIGUIENTE", G, 819, 39, R0, A0, 425),
    z(Q, "PASO SE CREA.", G, 865, 39, R0, A0, 425),
    z(Q, "Escanea para conocer", G, 920, 22, p, $0, 425),
    z(Q, "el encuentro.", G, 953, 22, p, $0, 425),
    Z8(Q, $.signature?.seed ?? 1, G + 115, 1097),
    z(Q, "THEANDESHACKATHON.COM", 84, 1200, 22, p, $0),
    x0(Q, 1244),
    z(Q, "TU HUELLA ES ÚNICA.", 84, 1315, 49, R0),
    z(
      Q,
      `RELIEVE ${(($.signature?.seed ?? 1) >>> 0).toString(16).toUpperCase()}`,
      84,
      1356,
      21,
      p,
      $0,
    ),
    x0(Q, 1400),
    z(Q, "CONCEPTO / NO VÁLIDO PARA ACCESO", 84, 1455, 19, p, $0, 720),
    (Q.textAlign = "right"),
    z(Q, `№ ${String($.number).padStart(3, "0")}`, 940, 1456, 25, p, A0, 190),
    J
  )
}
var A = '"Andes Mono", monospace',
  Z = {
    sans: "Arial, Inter, sans-serif",
    display: '"Andes Display", "Arial Narrow", sans-serif',
    serif: "Georgia, serif",
    mono: A,
  }
function c$() {
  let $ = document.createElement("canvas")
  ;(($.width = 1024), ($.height = 1536))
  let J = $.getContext("2d")
  if (!J) throw Error("No se pudo preparar la edición.")
  return { canvas: $, ctx: J }
}
function K($, J, Q, q, W, Y, H, X = 840) {
  ;(($.fillStyle = H), ($.font = `${Y === A ? 400 : 700} ${W}px ${Y}`))
  let G = $.measureText(J).width
  if (G > X) $.font = `${Y === A ? 400 : 700} ${(W * X) / G}px ${Y}`
  $.fillText(J, Q, q)
}
function t($, J, Q, q = 82, W = 860) {
  ;(($.fillStyle = J), $.fillRect(q, Q, W, 1.5))
}
function S1($) {
  let J = $ >>> 0
  return () => {
    return ((J = (Math.imul(J, 1664525) + 1013904223) >>> 0), J / 4294967296)
  }
}
function B2($, J, Q, q) {
  ;($.moveTo(J, Q + q * 0.3),
    $.bezierCurveTo(J - q, Q - q * 0.45, J - q * 0.6, Q - q, J, Q - q * 0.38),
    $.bezierCurveTo(J + q * 0.6, Q - q, J + q, Q - q * 0.45, J, Q + q * 0.3))
}
function D2($, J, Q, q = !1) {
  let W = S1(Q)
  if (J.layout === "archive" || J.layout === "ribbon") return
  if (
    ($.save(),
    ($.strokeStyle = J.accent),
    ($.fillStyle = J.accent),
    ($.lineWidth = 1.3),
    ($.globalAlpha = 0.2),
    J.layout === "editorial")
  ) {
    ;(($.strokeStyle = J.accent), ($.globalAlpha = 0.18))
    for (let [Y, H] of [
      [70, 153],
      [954, 153],
      [70, 1464],
      [954, 1464],
    ])
      ($.beginPath(),
        $.arc(Y, H, 10, 0, Math.PI * 2),
        $.moveTo(Y - 17, H),
        $.lineTo(Y + 17, H),
        $.moveTo(Y, H - 17),
        $.lineTo(Y, H + 17),
        $.stroke())
  } else if (J.layout === "signal") {
    ;(($.strokeStyle = J.ink), ($.globalAlpha = 0.065))
    for (let Y = 0; Y < 80; Y++) {
      let H = Math.floor(W() * 12) * 88,
        X = Math.floor(W() * 18) * 88
      ;($.beginPath(),
        $.moveTo(H - 45, X),
        $.lineTo(H + 70, X),
        $.moveTo(H, X - 45),
        $.lineTo(H, X + 75),
        $.stroke())
    }
  } else if (J.motif === "bars")
    for (let Y = 0; Y < 10; Y++) {
      let H = 28
      while (H < 1000) {
        let X = 3 + Math.floor(W() * 4) * 5
        if (W() > 0.4) $.fillRect(H, 64 + Y * 149, X, 96)
        H += X + 15 + W() * 16
      }
    }
  else if (J.motif === "grid") {
    for (let Y = 30; Y < 1024; Y += 46)
      ($.beginPath(), $.moveTo(Y, 0), $.lineTo(Y, 1536), $.stroke())
    for (let Y = 20; Y < 1536; Y += 46)
      ($.beginPath(), $.moveTo(0, Y), $.lineTo(1024, Y), $.stroke())
  } else if (J.motif === "orbit" || J.motif === "waves") {
    $.globalAlpha = J.layout === "postage" ? 0.11 : 0.32
    for (let Y = 0; Y < 19; Y++) {
      if (($.beginPath(), J.motif === "orbit"))
        $.ellipse(790, q ? 1270 : 690, 70 + Y * 34, 180 + Y * 42, -0.48, 0, Math.PI * 2)
      else
        for (let H = 0; H < 1600; H += 8) {
          let X = 30 + Y * 56 + Math.sin(H * 0.006 + Y * 0.13) * 150
          if (!H) $.moveTo(X, H)
          else $.lineTo(X, H)
        }
      $.stroke()
    }
  } else if (J.motif === "snow") {
    $.globalAlpha = 0.6
    for (let Y = 0; Y < 180; Y++)
      ($.beginPath(), $.arc(W() * 1024, W() * 1536, 0.8 + W() * 2.4, 0, Math.PI * 2), $.fill())
    for (let [Y, H] of [
      [110, 330],
      [906, 580],
      [860, 1210],
      [166, 1430],
    ]) {
      ;($.save(), $.translate(Y, H))
      for (let X = 0; X < 6; X++)
        ($.rotate(Math.PI / 3),
          $.beginPath(),
          $.moveTo(0, 0),
          $.lineTo(0, 24),
          $.moveTo(0, 15),
          $.lineTo(-7, 9),
          $.moveTo(0, 15),
          $.lineTo(7, 9),
          $.stroke())
      $.restore()
    }
  } else if (J.motif === "hearts") {
    $.globalAlpha = 0.14
    for (let Y = 0; Y < 24; Y++)
      ($.beginPath(), B2($, W() * 1024, W() * 1536, 20 + W() * 110), $.stroke())
  } else {
    $.globalAlpha = 0.17
    for (let Y = 0; Y < 18; Y++) {
      ;($.save(), $.translate(W() * 1024, W() * 1536), $.rotate(W() * Math.PI))
      for (let H = 0; H < 5; H++)
        ($.rotate((Math.PI * 2) / 5),
          $.beginPath(),
          $.ellipse(0, 35, 19, 47, 0, 0, Math.PI * 2),
          $.fill())
      $.restore()
    }
  }
  $.restore()
}
function L2($, J, Q) {
  ;(($.fillStyle = J.base), $.fillRect(0, 0, 1024, 1536), D2($, J, Q))
  let q = S1(Q)
  ;(($.fillStyle = J.ink), ($.globalAlpha = 0.04))
  for (let W = 0; W < 3000; W++) $.fillRect(q() * 1024, q() * 1536, 0.5 + q() * 1.5, 0.5 + q())
  $.globalAlpha = 1
}
function f0($, J, Q, q, W, Y, H, X) {
  let G = J.width / J.height,
    M = H / X,
    _ = (G > M ? J.height * M : J.width) / Q.crop.zoom,
    O = _ / M
  if (
    ($.save(),
    ($.filter = {
      mono: "grayscale(1) contrast(1.16)",
      warm: "grayscale(1) sepia(0.5) contrast(1.07)",
      rose: "grayscale(1) contrast(1.2)",
      blue: "grayscale(1) contrast(1.16)",
    }[q.portrait]),
    $.drawImage(J, (J.width - _) * Q.crop.x, (J.height - O) * Q.crop.y, _, O, W, Y, H, X),
    ($.filter = "none"),
    q.portrait === "rose" || q.portrait === "blue")
  )
    (($.globalCompositeOperation = "color"),
      ($.globalAlpha = 0.5),
      ($.fillStyle = q.portrait === "rose" ? "#d74b82" : "#426cae"),
      $.fillRect(W, Y, H, X))
  $.restore()
}
function v8($, J, Q, q, W) {
  ;($.save(), $.translate(Q, q), $.rotate(-0.16), ($.strokeStyle = J.accent), ($.lineWidth = 2))
  for (let Y of [57, 64]) ($.beginPath(), $.arc(0, 0, Y, 0, Math.PI * 2), $.stroke())
  ;(($.textAlign = "center"),
    K($, W, 0, -6, 15, A, J.accent, 98),
    K($, "EDITION", 0, 17, 13, A, J.accent, 98),
    $.restore())
}
function D1($, J, Q, q, W, Y) {
  ;(($.strokeStyle = J), ($.lineWidth = 4))
  for (let [H, X, G, M] of [
    [Q, q, 1, 1],
    [Q + W, q, -1, 1],
    [Q, q + Y, 1, -1],
    [Q + W, q + Y, -1, -1],
  ])
    ($.beginPath(), $.moveTo(H + G * 28, X), $.lineTo(H, X), $.lineTo(H, X + M * 28), $.stroke())
}
function N$($, J, Q, q) {
  ;(($.strokeStyle = `${J.ink}35`),
    ($.lineWidth = 1),
    $.strokeRect(72, Q, 660, q),
    D1($, J.ink, 72, Q, 660, q))
}
function Z0($, J, Q, q, W) {
  let Y = [...J],
    H = Y.map((M) => $.measureText(M).width),
    X = Math.max(0, (W - H.reduce((M, _) => M + _, 0)) / Math.max(1, Y.length - 1)),
    G = Q
  for (let M = 0; M < Y.length; M++) ($.fillText(Y[M], G, q), (G += H[M] + X))
}
function h8($, J, Q) {
  N$($, Q, 148, 190)
  let q = Q.title.join(" ")
  $.font = `400 67px ${Z.sans}`
  let W = Math.min(1, 590 / $.measureText(q).width)
  ;($.save(), $.translate(106, 247), $.scale(W, W))
  let Y = 0
  for (let X of q)
    (($.fillStyle = X === "K" ? Q.accent : Q.ink),
      $.fillText(X, Y, 0),
      (Y += $.measureText(X).width))
  ;($.restore(),
    ($.fillStyle = Q.accent),
    $.fillRect(109, 190, 6, 6),
    ($.fillStyle = Q.ink),
    ($.font = `400 21px ${A}`),
    Z0($, Q.subtitle.toUpperCase(), 107, 297, 587),
    $.save(),
    $.translate(818, 188),
    $.rotate(Math.PI / 2))
  let H = J.role === "attendee" ? "PARTICIPANTE" : (J.metadata?.roleLabel || J.role).toUpperCase()
  ;(($.font = `700 95px ${Z.sans}`),
    ($.fillStyle = Q.ink),
    Z0($, H, 0, 0, 1240),
    $.restore(),
    ($.fillStyle = Q.accent),
    $.fillRect(788, 148, 7, 52))
}
function L1($, J, Q, q) {
  let W = `#${String(J.number).padStart(3, "0")}`
  ;(($.font = `400 26px ${A}`),
    ($.fillStyle = `${Q.ink}65`),
    Z0($, `${W} * ${W} * ${W}`, 108, q, 586))
}
function d0($, J, Q, q, W) {
  let Y
  try {
    if (
      ((Y = new URL(J.publicUrl || J.metadata?.website || "")),
      !["http:", "https:"].includes(Y.protocol) || Y.username || Y.password)
    )
      return
  } catch {
    return
  }
  let H = F2.default.create(Y.href, { errorCorrectionLevel: "M" }).modules,
    X = Math.floor(W / (H.size + 8))
  if (X < 1) return
  let G = (H.size + 8) * X
  ;(($.fillStyle = "#ffffff"), $.fillRect(Q, q, G, G), ($.fillStyle = "#090a0b"))
  for (let M = 0; M < H.size; M++)
    for (let _ = 0; _ < H.size; _++)
      if (H.get(M, _)) $.fillRect(Q + (_ + 4) * X, q + (M + 4) * X, X, X)
  return Y
}
function qQ($, J, Q) {
  ;(h8($, J, Q),
    L1($, J, Q, 398),
    N$($, Q, 440, 662),
    L1($, J, Q, 1149),
    N$($, Q, 1186, 278),
    d0($, J, 93, 1202, 252))
  let q = J.name.trim().split(/\s+/),
    W = q.length > 1 ? q.pop() || "" : ""
  ;(K($, q.join(" ").toUpperCase(), 365, 1266, 67, Z.sans, Q.ink, 333),
    K($, W.toUpperCase(), 365, 1335, 67, Z.sans, Q.ink, 333),
    K($, J.organization || "", 368, 1395, 30, Z.sans, Q.ink, 325))
}
function YQ($, J, Q) {
  ;(h8($, J, Q),
    L1($, J, Q, 398),
    N$($, Q, 440, 234),
    K($, "LA PERSONA", 106, 485, 17, A, Q.accent, 590),
    K($, J.name.toUpperCase(), 102, 565, 65, Z.sans, Q.ink, 588),
    K(
      $,
      `${J.metadata?.roleLabel || J.role} / ${J.organization || ""}`,
      106,
      624,
      28,
      A,
      Q.ink,
      590,
    ),
    L1($, J, Q, 735),
    N$($, Q, 777, 403))
  let q = d0($, J, 102, 817, 304)
  ;(K($, "EL ENCUENTRO", 437, 843, 17, A, Q.accent, 258),
    K($, "iA Hackathon", 435, 905, 31, Z.sans, Q.ink, 261),
    K($, J.metadata?.location || "", 438, 959, 23, A, Q.ink, 257),
    K($, J.metadata?.eventDate || "", 438, 1030, 25, A, Q.ink, 257),
    K($, q?.hostname.replace(/^www\./, "") || "", 105, 1143, 20, A, Q.ink, 590),
    N$($, Q, 1244, 220),
    K($, "ROAD TO", 104, 1323, 56, Z.sans, Q.ink, 586),
    K($, "START HACK", 104, 1384, 56, Z.sans, Q.ink, 586),
    K($, "EDICIÓN INSPIRADA", 108, 1430, 16, A, `${Q.ink}80`, 450),
    ($.fillStyle = Q.accent),
    $.fillRect(669, 1416, 24, 5))
}
function WQ($, J, Q, q) {
  let W = q.title.length > 1,
    Y = W
      ? { x: 298, y: 405, width: 688, height: 904 }
      : { x: 100, y: 542, width: 830, height: 784 },
    { canvas: H, ctx: X } = c$()
  ;(f0(X, J, Q, { ...q, portrait: "mono" }, Y.x, Y.y, Y.width, Y.height),
    (X.globalCompositeOperation = "multiply"),
    (X.fillStyle = "#c58bae"),
    X.fillRect(Y.x, Y.y, Y.width, Y.height),
    (X.globalCompositeOperation = "destination-in"))
  let G = X.createLinearGradient(Y.x, 0, Y.x + Y.width, 0)
  ;(G.addColorStop(0, "#00000000"),
    G.addColorStop(W ? 0.25 : 0.12, "#000000"),
    G.addColorStop(0.84, "#000000"),
    G.addColorStop(1, "#00000000"),
    (X.fillStyle = G),
    X.fillRect(Y.x, Y.y, Y.width, Y.height))
  let M = X.createLinearGradient(0, Y.y, 0, Y.y + Y.height)
  ;(M.addColorStop(0, "#00000000"),
    M.addColorStop(0.13, "#000000"),
    M.addColorStop(0.75, "#000000"),
    M.addColorStop(1, "#00000000"),
    (X.fillStyle = M),
    X.fillRect(Y.x, Y.y, Y.width, Y.height),
    $.drawImage(H, 0, 0))
  let _ = Math.min(J.width, (J.height * Y.width) / Y.height) / Q.crop.zoom,
    O = (_ * Y.height) / Y.width,
    U = (J.width - _) * Q.crop.x,
    R = (J.height - O) * Q.crop.y,
    N = Math.min(J.width, Math.max(0, J.width * Q.face.x)),
    D = Math.min(J.height, Math.max(0, J.height * Q.face.y)),
    I = Math.min(J.width, J.width * Q.face.radius * 1.65),
    T = (I * 94) / 349,
    v = Math.max(0, Math.min(J.width - I, N - I / 2)),
    h = Math.max(0, Math.min(J.height - T, D - T / 2)),
    k = W ? 251 : 214
  ;($.save(),
    ($.filter = "grayscale(1) contrast(1.14)"),
    $.drawImage(J, v, h, I, T, 94, k, 349, 94),
    ($.filter = "none"),
    ($.globalCompositeOperation = "multiply"),
    ($.fillStyle = "#cf8eb5"),
    $.fillRect(94, k, 349, 94),
    $.restore())
  let x = Y.x + ((N - U) / _) * Y.width,
    n = Y.y + ((D - R) / O) * Y.height,
    i = ((J.width * Q.face.radius) / _) * Y.width,
    J0 = x - i / 2,
    E$ = n - i * 0.28
  ;(($.strokeStyle = "#c98dae"),
    ($.lineWidth = 1.4),
    $.strokeRect(94, k, 349, 94),
    $.strokeRect(J0, E$, i, i * 1.05),
    $.beginPath(),
    $.moveTo(443, k),
    $.lineTo(J0 + i, E$),
    $.moveTo(443, k + 94),
    $.lineTo(J0, E$),
    $.stroke())
  for (let [r$, j0, d, L0] of [
    [0.02, 0.76, 76, 0.3],
    [0.14, 0.83, 94, 0.3],
    [0.01, 0.94, 63, 0.5],
    [0.86, 0.74, 74, 0.23],
    [0.9, 0.89, 65, 0.16],
    [0.85, 0.16, 60, 0.16],
  ])
    (($.fillStyle = "#b7809e"),
      ($.globalAlpha = L0),
      $.fillRect(Y.x + Y.width * r$, Y.y + Y.height * j0, d, d))
  $.globalAlpha = 1
}
function g8($, J) {
  ;($.save(),
    ($.font = `italic 36px ${Z.serif}`),
    ($.fillStyle = J.ink),
    $.fillText("ss", 485, 154),
    ($.fillStyle = J.accent),
    $.fillRect(526, 135, 15, 10),
    $.restore())
}
function HQ($, J, Q) {
  let q = Q.title.length > 1
  ;(g8($, Q),
    ($.fillStyle = "#c58aae"),
    $.fillRect(94, q ? 213 : 176, 240, 35),
    ($.font = `700 20px ${A}`),
    ($.fillStyle = Q.base),
    Z0($, "SHE SHIPS", 105, q ? 238 : 201, 216))
  let W = J.name.trim().split(/\s+/),
    Y = W.length > 1 ? W.pop() || "" : ""
  ;(K($, W.join(" ").toUpperCase(), 86, q ? 466 : 416, 121, Z.display, Q.ink, q ? 420 : 490),
    K($, Y.toUpperCase(), 86, q ? 578 : 528, 121, Z.display, Q.ink, q ? 420 : 490))
  let H = q ? 94 : 637,
    X = q ? 652 : 412
  ;(($.font = `400 22px ${A}`),
    ($.fillStyle = Q.accent),
    Z0($, (J.metadata?.roleLabel || J.role).toUpperCase(), H, X, 225),
    Z0($, (J.organization || "").toUpperCase(), H, X + 48, 225),
    K($, "SHE SHIPS", H, X + 96, 18, A, Q.accent, 225),
    ($.textAlign = "right"),
    K($, "BUILD BOLDLY.", 920, 264, 17, A, "#91a78a", 265),
    K($, "SHIP TOGETHER.", 920, 294, 17, A, "#91a78a", 265),
    ($.textAlign = "left"),
    ($.fillStyle = Q.base),
    $.fillRect(596, 1265, 320, 65),
    ($.fillStyle = Q.ink),
    ($.font = `400 27px ${A}`),
    Z0($, (J.metadata?.roleLabel || J.role).toUpperCase(), 622, 1308, 260),
    K($, J.metadata?.location || "", 94, 1415, 19, A, "#91a78a", 730),
    K($, "SHE SHIPS / INSPIRED EDITION", 94, 1470, 15, A, "#7b8079", 750),
    ($.textAlign = "right"),
    K($, `Nº ${String(J.number).padStart(3, "0")}`, 924, 1470, 16, A, Q.accent, 145))
}
function XQ($, J, Q) {
  ;(g8($, Q),
    ($.fillStyle = "#c58aae"),
    $.fillRect(94, 214, 240, 35),
    ($.font = `700 20px ${A}`),
    ($.fillStyle = Q.base),
    Z0($, "SHE SHIPS", 105, 239, 216),
    K($, J.name.toUpperCase(), 87, 362, 112, Z.display, Q.ink, 830),
    K($, "LA PERSONA", 94, 469, 19, A, Q.accent),
    K($, J.metadata?.roleLabel || J.role, 91, 533, 47, Z.display, Q.ink, 400),
    K($, J.organization || "", 544, 533, 47, Z.display, Q.ink, 380),
    t($, "#78987150", 581, 94, 830),
    K($, "EL ENCUENTRO", 94, 660, 19, A, Q.accent),
    K($, J.metadata?.location || "", 92, 723, 43, Z.display, Q.ink, 830),
    K($, J.metadata?.eventDate || "", 94, 770, 23, A, "#b781a3"))
  let q = d0($, J, 108, 865, 330)
  ;(($.strokeStyle = "#c98dae"),
    ($.lineWidth = 1.4),
    $.strokeRect(94, 851, 358, 358),
    $.beginPath(),
    $.moveTo(334, 249),
    $.lineTo(902, 260),
    $.lineTo(902, 819),
    $.lineTo(452, 851),
    $.stroke(),
    K($, "KEEP", 540, 966, 87, Z.display, Q.ink, 360),
    K($, "SHIPPING.", 540, 1054, 87, Z.display, Q.ink, 360),
    K($, q?.hostname || "", 541, 1127, 23, A, Q.accent, 360),
    ($.fillStyle = "#b7809e55"),
    $.fillRect(833, 1140, 72, 72),
    $.fillRect(760, 1212, 73, 73),
    t($, "#78987150", 1291, 94, 830),
    K($, "BUILD BOLDLY. SHIP TOGETHER.", 94, 1360, 29, Z.display, Q.ink, 830),
    K($, `ID ${String(J.number).padStart(3, "0")} / EDICIÓN INSPIRADA`, 94, 1433, 19, A, Q.accent))
}
function S2($, J) {
  let Q = document.createElement("canvas")
  ;((Q.width = 384), (Q.height = 576))
  let q = Q.getContext("2d")
  if (!q) return
  let W = q.createImageData(Q.width, Q.height),
    Y = S1(J)
  for (let H = 0; H < W.data.length; H += 4) {
    let X = Y() > 0.5 ? 230 : 0
    ;((W.data[H] = X),
      (W.data[H + 1] = X),
      (W.data[H + 2] = X),
      (W.data[H + 3] = 5 + Math.floor(Y() * 21)))
  }
  ;(q.putImageData(W, 0, 0),
    $.save(),
    ($.imageSmoothingEnabled = !1),
    $.drawImage(Q, 0, 0, 1024, 1536),
    $.restore())
}
function I2($, J) {
  let Q = document.createElement("canvas")
  ;((Q.width = 192), (Q.height = 288))
  let q = Q.getContext("2d")
  if (!q) return
  let W = q.createImageData(192, 288),
    Y = o$(J.signature).values[0] * 1.7,
    H = [
      [0.96, 0.39, 0.99],
      [0.71, 0.49, 0.98],
      [0.57, 0.96, 0.98],
      [0.64, 0.96, 0.96],
    ],
    X = [0.975, 0.94, 0.955]
  for (let G = 0; G < 288; G++) {
    let M = (0.5 - G / 288) * 2.26,
      _ = Math.sin(M * 2.4 + Y) * 0.28 + Math.sin(M * 1.15) * 0.13
    for (let O = 0; O < 192; O++) {
      let U = (O / 192 - 0.5) * 1.49 * 0.9 + _,
        R = [
          Math.exp(-(((U + 0.03) / 0.22) ** 2)) * 0.92,
          Math.exp(-(((U - 0.13) / 0.15) ** 2)) * 0.54,
          Math.exp(-(((U - 0.35) / 0.13) ** 2)) * 0.72,
          Math.exp(-(((U + 0.31) / 0.14) ** 2)) * 0.48,
        ]
      for (let N = 0; N < 3; N++) {
        let D = X[N]
        for (let I = 0; I < 4; I++) D = D * (1 - R[I]) + H[I][N] * R[I]
        W.data[(G * 192 + O) * 4 + N] = Math.round(D * 255)
      }
      W.data[(G * 192 + O) * 4 + 3] = 255
    }
  }
  ;(q.putImageData(W, 0, 0), $.drawImage(Q, 0, 0, 1024, 1536))
}
function m8($, J) {
  ;(K($, "THE GTM", 82, 270, 123, '"Andes Brand", sans-serif', J.ink, 860),
    K($, "HACKATHON", 82, 369, 102, '"Andes Brand", sans-serif', J.ink, 860),
    $.save(),
    ($.letterSpacing = "3px"),
    K($, "48 HOURS OF REAL EXECUTION", 90, 425, 21, A, J.ink, 843),
    $.restore())
  for (let [Q, q] of [
    [39, -Math.PI / 2],
    [985, Math.PI / 2],
  ])
    ($.save(),
      $.translate(Q, q < 0 ? 1230 : 463),
      $.rotate(q),
      ($.letterSpacing = "4px"),
      K($, "REAL CHALLENGES. REAL RESULTS.", 0, 0, 17, A, "#693861", 784),
      $.restore())
}
function GQ($, J, Q) {
  ;(m8($, Q),
    D1($, Q.ink, 158, 494, 708, 696),
    ($.fillStyle = Q.ink),
    $.fillRect(81, 1345, 116, 89),
    K($, String(J.number).padStart(3, "0"), 101, 1403, 30, A, "#f8eff3", 90),
    K($, J.name.toUpperCase(), 81, 1292, 91, Z.display, Q.ink, 866),
    K($, (J.metadata?.roleLabel || J.role).toUpperCase(), 230, 1388, 30, A, Q.ink, 692),
    K($, J.organization || "", 231, 1430, 23, A, Q.ink, 692),
    t($, "#100d2059", 1470, 82, 859),
    K($, "LATAMBUILDS / GO TO MARKET", 86, 1510, 17, A, Q.ink, 859))
}
function MQ($, J, Q) {
  ;(m8($, Q), K($, J.name.toUpperCase(), 82, 553, 89, Z.display, Q.ink, 861))
  for (let [W, Y, H, X] of [
    ["01", "ROL", J.metadata?.roleLabel || J.role, 646],
    ["02", "EQUIPO", J.organization || "", 743],
    ["03", "EDICIÓN", J.eventName, 840],
  ])
    (($.fillStyle = Q.ink),
      $.fillRect(86, X - 43, 70, 62),
      K($, W, 101, X, 27, A, "#f8eff3", 50),
      K($, Y, 185, X - 12, 16, A, Q.ink, 170),
      K($, H.toUpperCase(), 397, X + 1, 27, A, Q.ink, 533),
      t($, "#100d2059", X + 29, 184, 743))
  ;(($.fillStyle = "#ffffff"), $.fillRect(76, 958, 388, 388))
  let q = d0($, J, 92, 974, 360)
  ;(K($, "BUILD.", 508, 1058, 72, Z.display, Q.ink, 422),
    K($, "GO TO", 508, 1156, 72, Z.display, Q.ink, 422),
    K($, "MARKET.", 508, 1254, 72, Z.display, Q.ink, 422),
    K($, q?.hostname || "", 86, 1405, 20, A, Q.ink, 840),
    t($, "#100d2059", 1457, 82, 859),
    K($, "REAL CHALLENGES. REAL RESULTS.", 86, 1505, 18, A, Q.ink, 850))
}
function l($, J, Q, q, W, Y, H = "#141414") {
  ;(($.fillStyle = H), ($.font = `400 ${W}px "Next Craft Pixel", monospace`))
  let X = $.measureText(J).width
  if (X > Y) $.font = `400 ${(W * Y) / X}px "Next Craft Pixel", monospace`
  $.fillText(J, Q, q)
}
function n0($, J, Q, q, W, Y = "#d5d5d5") {
  ;(($.fillStyle = "#262626"),
    $.fillRect(J, Q, q, W),
    ($.fillStyle = "#ffffff"),
    $.fillRect(J, Q, q - 4, W - 4),
    ($.fillStyle = "#808080"),
    $.fillRect(J + 4, Q + 4, q - 4, W - 4),
    ($.fillStyle = Y),
    $.fillRect(J + 4, Q + 4, q - 9, W - 9))
}
function x$($, J, Q, q, W, Y) {
  ;(n0($, J, Q, q, W, "#dedede"),
    ($.fillStyle = "#1807c7"),
    $.fillRect(J + 8, Q + 8, q - 19, 50),
    l($, Y, J + 20, Q + 43, 23, q - 150, "#ffffff"))
  for (let [H, X] of [
    [108, !1],
    [59, !0],
  ]) {
    let G = J + q - H
    if (
      (n0($, G, Q + 13, 43, 40), ($.strokeStyle = "#101010"), ($.lineWidth = 4), $.beginPath(), X)
    )
      ($.moveTo(G + 10, Q + 22),
        $.lineTo(G + 30, Q + 43),
        $.moveTo(G + 30, Q + 22),
        $.lineTo(G + 10, Q + 43))
    else ($.moveTo(G + 9, Q + 43), $.lineTo(G + 31, Q + 43))
    $.stroke()
  }
}
function P2($, J) {
  let Q = S1(J),
    q = $.createLinearGradient(0, 0, 0, 1410)
  ;(q.addColorStop(0, "#28518b"),
    q.addColorStop(0.72, "#5797d0"),
    q.addColorStop(1, "#b4d2dc"),
    ($.fillStyle = q),
    $.fillRect(0, 0, 1024, 1536))
  for (let Y = 0; Y < 14; Y++) {
    let H = Q() * 1300 - 140,
      X = Q() * 1230
    for (let G = 0; G < 9; G++) {
      let M = H + G * 29,
        _ = X + Q() * 50,
        O = 48 + Q() * 61,
        U = $.createRadialGradient(M, _, O * 0.25, M, _, O)
      ;(U.addColorStop(0, "#f5eee4c9"),
        U.addColorStop(0.55, "#f5eee496"),
        U.addColorStop(1, "#f5eee400"),
        ($.fillStyle = U),
        $.fillRect(M - O, _ - O, O * 2, O * 2))
    }
  }
  let W = $.createLinearGradient(0, 1185, 0, 1536)
  ;(W.addColorStop(0, "#668919"),
    W.addColorStop(0.4, "#79a310"),
    W.addColorStop(1, "#3c560d"),
    ($.fillStyle = W),
    $.beginPath(),
    $.moveTo(0, 1210),
    $.bezierCurveTo(360, 1180, 656, 1295, 1024, 1235),
    $.lineTo(1024, 1536),
    $.lineTo(0, 1536),
    $.closePath(),
    $.fill(),
    $.save(),
    $.clip())
  for (let Y = 0; Y < 3800; Y++)
    (($.fillStyle = Q() > 0.5 ? "#d1d64736" : "#152a1638"),
      $.fillRect(Q() * 1024, 1180 + Q() * 356, 1 + Q() * 2, 2 + Q() * 7))
  $.restore()
  for (let Y of [134, 333])
    (($.fillStyle = "#1b1b1b"),
      $.fillRect(Y, 177, 59, 30),
      $.fillRect(Y, 196, 121, 85),
      ($.fillStyle = "#fff5b3"),
      $.fillRect(Y + 4, 182, 48, 21),
      $.fillRect(Y + 4, 201, 112, 73),
      ($.fillStyle = "#d9a241"),
      $.fillRect(Y + 9, 207, 107, 67),
      ($.fillStyle = "#ffe17d"),
      $.fillRect(Y + 14, 211, 96, 61))
  ;(n0($, 559, 193, 80, 90, "#d4d4cf"), $.save(), $.translate(599, 240), ($.fillStyle = "#238536"))
  for (let Y = 0; Y < 3; Y++)
    ($.rotate((Math.PI * 2) / 3),
      $.beginPath(),
      $.moveTo(-19, -13),
      $.lineTo(4, -26),
      $.lineTo(14, -8),
      $.lineTo(2, -11),
      $.lineTo(-1, -16),
      $.lineTo(-14, -8),
      $.closePath(),
      $.fill())
  ;($.restore(), ($.fillStyle = "#ffffff"))
  for (let Y = 0; Y < 4; Y++)
    ($.save(),
      $.translate(560 + Y * 22, 180 + (Y % 2) * 10),
      $.rotate(Y * 0.22 - 0.4),
      $.fillRect(0, 0, 25, 42),
      $.restore())
  ;(n0($, 754, 163, 109, 90),
    ($.fillStyle = "#141414"),
    $.fillRect(767, 175, 78, 58),
    ($.fillStyle = "#099ab5"),
    $.fillRect(775, 183, 62, 42),
    n0($, 790, 191, 35, 27, "#ffffff"),
    n0($, 743, 257, 137, 27),
    ($.fillStyle = "#1b802c"),
    $.fillRect(754, 265, 11, 8))
}
function VQ($, J, Q, q, W) {
  ;(P2($, Q.signature?.seed ?? Q.number), x$($, 76, 310, 872, 1052, "vibecode.exe"))
  for (let Y = 0; Y < 35; Y++)
    for (let H = 0; H < 39; H++)
      (($.fillStyle = (Y + H) % 2 ? "#eeeeee" : "#ffffff"),
        $.fillRect(112 + H * 20, 492 + Y * 20, 20, 20))
  f0($, J, q, W, 130, 492, 764, 700)
}
function _Q($, J) {
  ;(l($, "VAMOS AL", 122, 435, 28, 211),
    ($.fillStyle = "#ffffff"),
    $.fillRect(335, 389, 578, 109),
    l($, "VIBE CODE", 355, 471, 77, 545),
    ($.fillStyle = "#242021"),
    $.fillRect(651, 498, 262, 102),
    l($, "FEST", 672, 575, 78, 222, "#ffe000"),
    ($.fillStyle = "#ffffff"),
    $.fillRect(145, 1088, 318, 94),
    l($, `#${String(J.number).padStart(4, "0")}`, 158, 1160, 67, 295),
    l($, J.name.toUpperCase(), 118, 1246, 48, 786),
    n0($, 648, 1270, 240, 68),
    l($, "OK", 724, 1317, 38, 145),
    $.save(),
    $.translate(822, 1300),
    $.rotate(-0.25),
    $.scale(3.6, 3.6),
    ($.fillStyle = "#ffffff"),
    ($.strokeStyle = "#111111"),
    ($.lineWidth = 1.5),
    ($.lineJoin = "miter"),
    $.beginPath(),
    $.moveTo(6, 20))
  for (let [Q, q] of [
    [6, 15],
    [0, 9],
    [0, 6],
    [3, 6],
    [7, 10],
    [7, 0],
    [10, 0],
    [10, 8],
    [13, 8],
    [13, 6],
    [16, 6],
    [16, 9],
    [19, 9],
    [19, 12],
    [21, 12],
    [21, 20],
    [18, 20],
    [18, 24],
    [9, 24],
    [9, 20],
  ])
    $.lineTo(Q, q)
  ;($.closePath(),
    $.fill(),
    $.stroke(),
    $.restore(),
    x$($, 44, 1290, 358, 202, "nos vemos"),
    ($.fillStyle = "#ffffff"),
    $.fillRect(58, 1359, 325, 113),
    l($, "EN LA UTEC", 75, 1406, 29, 293),
    l($, "VIBE / BUILD", 75, 1451, 24, 293),
    l($, "CRAFTER.RUN/VIBE", 442, 1431, 27, 530, "#ffffff"),
    l($, J.metadata?.roleLabel || "Builder", 442, 1475, 21, 470, "#ffffff"))
}
function OQ($, J) {
  ;(P2($, J.signature?.seed ?? J.number),
    x$($, 76, 310, 872, 587, "perfil.exe"),
    l($, "VIBE CODE FEST", 118, 435, 43, 772),
    ($.fillStyle = "#ffffff"),
    $.fillRect(112, 474, 795, 103),
    l($, J.name.toUpperCase(), 129, 552, 59, 760))
  for (let [q, W, Y] of [
    ["ROL", J.metadata?.roleLabel || J.role, 640],
    ["EQUIPO", J.organization || "", 716],
    ["LUGAR", J.metadata?.location || "UTEC", 792],
  ])
    (l($, q, 123, Y, 25, 205, "#5a5a5a"), l($, W.toUpperCase(), 349, Y, 31, 527))
  ;(t($, "#929292", 830, 116, 786),
    l($, `#${String(J.number).padStart(4, "0")}`, 122, 872, 28, 770),
    x$($, 77, 951, 560, 505, "conectar.exe"))
  let Q = d0($, J, 167, 1045, 374)
  ;(l($, Q?.hostname || "", 114, 1430, 21, 478),
    x$($, 662, 1021, 308, 301, "vibe.txt"),
    ($.fillStyle = "#ffffff"),
    $.fillRect(678, 1093, 271, 208),
    l($, "BUILD.", 699, 1146, 30, 227),
    l($, "SHARE.", 699, 1200, 30, 227),
    l($, "REPEAT.", 699, 1254, 30, 227),
    l($, "HECHO PARA", 673, 1403, 24, 290, "#ffffff"),
    l($, "CREAR.", 673, 1447, 40, 290, "#ffffff"))
}
function UQ($, J, Q, q, W) {
  let { canvas: Y, ctx: H } = c$()
  ;(f0(H, J, q, W, 58, 350, 908, 944),
    (H.globalCompositeOperation = "multiply"),
    (H.fillStyle = W.ink),
    H.fillRect(58, 350, 908, 944),
    (H.globalCompositeOperation = "destination-in"))
  let X = H.createLinearGradient(58, 0, 966, 0)
  ;(X.addColorStop(0, "#00000000"),
    X.addColorStop(0.13, "#000000"),
    X.addColorStop(0.9, "#000000"),
    X.addColorStop(1, "#00000000"),
    (H.fillStyle = X),
    H.fillRect(58, 350, 908, 944))
  let G = H.createLinearGradient(0, 350, 0, 1294)
  ;(G.addColorStop(0, "#00000000"),
    G.addColorStop(0.12, "#000000"),
    G.addColorStop(0.94, "#000000"),
    G.addColorStop(1, "#00000000"),
    (H.fillStyle = G),
    H.fillRect(58, 350, 908, 944),
    $.drawImage(Y, 0, 0),
    S2($, Q.signature?.seed ?? Q.number))
}
function y8($, J) {
  ;(($.textAlign = "center"),
    ($.fillStyle = J.ink),
    ($.font = '400 62px "Next Craft Script", cursive'),
    $.fillText("the next craft", 426, 240),
    ($.textAlign = "left"))
}
function jQ($, J, Q) {
  ;(y8($, Q),
    ($.fillStyle = Q.ink),
    $.fillRect(750, 126, 238, 304),
    ($.textAlign = "center"),
    ($.fillStyle = Q.base),
    ($.font = '400 34px "Next Craft Pixel", monospace'),
    $.fillText(`#${String(J.number).padStart(3, "0")}`, 869, 175),
    ($.textAlign = "left"),
    d0($, J, 765, 195, 208),
    ($.textAlign = "center"),
    K($, J.name.toUpperCase(), 512, 1370, 86, '"Next Craft Mono", monospace', Q.ink, 870),
    K(
      $,
      `${J.metadata?.roleLabel || J.role} / ${J.organization || ""}`,
      512,
      1431,
      22,
      A,
      Q.ink,
      870,
    ),
    K($, "CRAFTER · OPEN2 · AI LABS · NÚCLEO", 512, 1483, 17, A, Q.ink, 870))
}
function KQ($, J, Q) {
  ;(S2($, J.signature?.seed ?? J.number),
    y8($, Q),
    ($.textAlign = "right"),
    ($.font = '400 34px "Next Craft Pixel", monospace'),
    ($.fillStyle = Q.ink),
    $.fillText(`#${String(J.number).padStart(3, "0")}`, 932, 174),
    ($.textAlign = "left"),
    K($, J.name.toUpperCase(), 88, 408, 75, '"Next Craft Mono", monospace', Q.ink, 846),
    t($, "#c4c2b959", 465, 92, 840),
    K($, "ROL", 92, 544, 21, A, Q.accent, 390),
    K($, "ORGANIZACIÓN", 546, 544, 21, A, Q.accent, 390),
    K($, J.metadata?.roleLabel || J.role, 92, 603, 32, '"Next Craft Mono", monospace', Q.ink, 390),
    K($, J.organization || "", 546, 603, 32, '"Next Craft Mono", monospace', Q.ink, 390),
    K($, "EL ENCUENTRO", 92, 712, 21, A, Q.accent, 840),
    K($, J.metadata?.location || "", 92, 767, 33, '"Next Craft Mono", monospace', Q.ink, 840),
    K($, J.metadata?.eventDate || "", 92, 817, 25, A, Q.ink, 840),
    t($, "#c4c2b959", 859, 92, 840))
  let q = d0($, J, 92, 931, 336)
  ;(K($, "HECHO PARA", 504, 1019, 40, '"Next Craft Mono", monospace', Q.ink, 427),
    K($, "CREAR.", 500, 1096, 74, '"Next Craft Mono", monospace', Q.ink, 427),
    K($, q?.hostname || "", 506, 1160, 20, A, Q.accent, 425),
    t($, "#c4c2b959", 1327, 92, 840),
    ($.textAlign = "center"),
    K($, "CRAFTER · OPEN2 · AI LABS · NÚCLEO", 512, 1406, 22, A, Q.ink, 840),
    K($, "ESTUDIO DE BADGE / EDICIÓN INSPIRADA", 512, 1471, 17, A, Q.ink, 840))
}
function BQ($, J, Q) {
  let q = J.edition
  if (!q) throw Error("Falta la edición.")
  let { canvas: W, ctx: Y } = c$(),
    H = J.signature?.seed ?? J.number
  if ((L2(Y, q, H), q.layout === "ribbon")) (I2(Y, J), f0(Y, $, Q, q, 174, 510, 676, 664))
  else if (q.layout === "archive") UQ(Y, $, J, Q, q)
  else if (q.layout === "signal") f0(Y, $, Q, q, 74, 442, 656, 658)
  else if (q.layout === "postage")
    ((Y.strokeStyle = q.accent),
      (Y.lineWidth = 1.5),
      Y.strokeRect(40, 108, 944, 1385),
      Y.strokeRect(47, 115, 930, 1371),
      (Y.fillStyle = q.base),
      Y.fillRect(142, 400, 740, 752),
      f0(Y, $, Q, q, 160, 412, 704, 704),
      D1(Y, q.accent, 157, 409, 710, 710),
      v8(Y, q, 860, 283, "2026"),
      Y.setLineDash([2, 11]),
      (Y.strokeStyle = `${q.ink}60`),
      Y.beginPath(),
      Y.moveTo(79, 1390),
      Y.lineTo(941, 1390),
      Y.stroke(),
      Y.setLineDash([]))
  else if (q.layout === "editorial") WQ(Y, $, Q, q)
  else if (q.layout === "heart")
    (Y.save(),
      Y.beginPath(),
      B2(Y, 512, 857, 544),
      Y.clip(),
      f0(Y, $, Q, q, 100, 354, 824, 810),
      Y.restore(),
      Y.beginPath(),
      B2(Y, 512, 857, 561),
      (Y.strokeStyle = q.accent),
      (Y.lineWidth = 2),
      Y.stroke())
  else if (q.layout === "window") VQ(Y, $, J, Q, q)
  else {
    let X = q.layout === "winter",
      G = q.layout === "terminal",
      M = G ? 102 : 140,
      _ = X ? 397 : 367,
      O = 1024 - M * 2
    if ((Y.save(), Y.beginPath(), X)) Y.roundRect(M, _, O, 740, [O / 2, O / 2, 0, 0])
    else Y.rect(M, _, O, 786)
    if ((Y.clip(), f0(Y, $, Q, q, M, _, O, X ? 740 : 786), Y.restore(), G)) {
      ;((Y.fillStyle = q.accent), (Y.globalAlpha = 0.08))
      for (let U = _; U < _ + 786; U += 5) Y.fillRect(M, U, O, 1)
      ;((Y.globalAlpha = 1), D1(Y, q.accent, M - 8, _ - 8, O + 16, 802))
    }
  }
  return W
}
function NQ($) {
  let J = $.edition
  if (!J) throw Error("Falta la edición.")
  let { canvas: Q, ctx: q } = c$(),
    W = Z[J.typeface],
    Y = J.title,
    H = J.layout === "editorial",
    X = J.layout === "window"
  if (J.layout === "ribbon") return (GQ(q, $, J), Q)
  if (J.layout === "signal") return (qQ(q, $, J), Q)
  if (J.layout === "archive") return (jQ(q, $, J), Q)
  if (H) return (HQ(q, $, J), Q)
  if (X) return (_Q(q, $), Q)
  K(q, J.subtitle.toUpperCase(), 84, 173, 19, A, J.accent)
  let M = Y.length > 1 ? 85 : 105,
    _ = 83
  for (let [U, R] of Y.entries())
    K(q, R, 78, 279 + _ * U, M, W, J.ink, J.layout === "postage" ? 695 : 866)
  let O = 1280
  return (
    K(q, $.name.toUpperCase(), 78, O, 95, W, J.ink),
    K(
      q,
      `↗ ${($.metadata?.roleLabel || "Builder").toUpperCase()}`,
      84,
      O + 58,
      27,
      A,
      J.accent,
      390,
    ),
    (q.textAlign = "right"),
    K(q, $.organization || "", 938, O + 58, 23, A, J.ink, 390),
    (q.textAlign = "left"),
    t(q, `${J.ink}70`, 1380),
    K(q, $.metadata?.location || "Made to build", 84, 1444, 20, A, J.ink, 700),
    (q.textAlign = "right"),
    K(q, `Nº ${String($.number).padStart(3, "0")}`, 940, 1476, 18, A, J.accent, 175),
    Q
  )
}
function EQ($) {
  let J = $.edition
  if (!J) throw Error("Falta la edición.")
  let { canvas: Q, ctx: q } = c$(),
    W = $.signature?.seed ?? $.number
  if ((L2(q, J, W), J.layout === "ribbon")) return (I2(q, $), MQ(q, $, J), Q)
  if (J.layout === "signal") return (YQ(q, $, J), Q)
  if (J.layout === "archive") return (KQ(q, $, J), Q)
  if (J.layout === "editorial") return (XQ(q, $, J), Q)
  if (J.layout === "window") return (OQ(q, $), Q)
  ;((q.fillStyle = `${J.base}e8`), q.fillRect(54, 110, 916, 1278), D2(q, J, W, !0))
  let Y = Z[J.typeface]
  ;(K(q, $.eventName.toUpperCase(), 82, 176, 40, Y, J.ink, 710),
    (q.textAlign = "right"),
    K(q, "REVERSE", 940, 173, 17, A, J.accent, 170),
    (q.textAlign = "left"),
    t(q, `${J.ink}65`, 217),
    K(q, "THE PERSON", 84, 280, 20, A, J.accent),
    K(q, $.name.toUpperCase(), 79, 380, 95, Y, J.ink),
    K(
      q,
      `${$.metadata?.roleLabel || "Builder"}  /  ${$.organization || ""}`,
      84,
      436,
      29,
      A,
      J.ink,
    ),
    t(q, `${J.ink}55`, 483),
    K(q, "THE EDITION", 84, 546, 20, A, J.accent),
    K(q, J.subtitle, 80, 622, 51, Y, J.ink),
    K(q, $.metadata?.location || "Comunidad de builders", 84, 674, 26, A, J.ink),
    t(q, `${J.ink}55`, 720))
  let H = $.publicUrl || $.metadata?.website,
    X
  try {
    let G = new URL(H ?? "")
    if (["https:", "http:"].includes(G.protocol) && !G.username && !G.password) X = G
  } catch {}
  if (X) {
    K(q, "KEEP EXPLORING", 84, 786, 20, A, J.accent)
    let G = F2.default.create(X.href, { errorCorrectionLevel: "M" }).modules,
      M = Math.min(10, Math.floor(374 / (G.size + 8))),
      _ = (G.size + 8) * M
    ;((q.fillStyle = "#ffffff"), q.fillRect(84, 823, _, _), (q.fillStyle = "#141414"))
    for (let O = 0; O < G.size; O++)
      for (let U = 0; U < G.size; U++)
        if (G.get(O, U)) q.fillRect(84 + (U + 4) * M, 823 + (O + 4) * M, M, M)
    ;(K(q, "Ideas travel.", 502, 905, 48, Y, J.ink, 410),
      K(q, "Take yours further.", 502, 969, 33, Z.serif, J.ink, 410),
      K(q, X.hostname.replace(/^www\./, ""), 502, 1040, 19, A, J.accent, 405),
      v8(q, J, 658, 1140, "BUILDER"))
  }
  return (
    t(q, `${J.ink}55`, 1260),
    K(q, "Una persona. Muchas formas de crear.", 84, 1324, 31, Y, J.ink),
    K(q, `ID ${W.toString(16).toUpperCase().padStart(8, "0")}`, 84, 1380, 20, A, J.accent),
    t(q, `${J.ink}55`, 1418),
    K(q, "BADGE STUDY / INSPIRED EDITION", 84, 1468, 17, A, J.ink, 730),
    (q.textAlign = "right"),
    K(q, `Nº ${String($.number).padStart(3, "0")}`, 940, 1468, 20, A, J.accent, 150),
    Q
  )
}
function u8($, J) {
  if ($.globalAlpha < 1) {
    let M = document.createElement("canvas")
    ;((M.width = Math.ceil(J.w)), (M.height = Math.ceil(J.h)))
    let _ = M.getContext("2d")
    if (_) (u8(_, J), $.drawImage(M, 0, 0))
    return
  }
  let { w: Q, h: q, color: W, accent: Y, density: H, seed: X, pattern: G } = J
  if (
    (($.fillStyle = W), ($.strokeStyle = Y), ($.lineWidth = J.stroke ?? 2), G === "checkerboard")
  ) {
    let M = 20 / H
    for (let _ = 0; _ < q / M; _++)
      for (let O = 0; O < Q / M; O++)
        (($.fillStyle = (_ + O) % 2 ? Y : W), $.fillRect(O * M, _ * M, M, M))
  } else if (G === "path") {
    if (J.viewBox) $.scale(Q / J.viewBox.width, q / J.viewBox.height)
    let M = new Path2D(J.path || "")
    if (!J.stroke || J.fill) $.fill(M)
    if (J.stroke) $.stroke(M)
  } else if (G === "window") {
    ;(($.fillStyle = "#262626"),
      $.fillRect(0, 0, Q, q),
      ($.fillStyle = "#ffffff"),
      $.fillRect(0, 0, Q - 4, q - 4),
      ($.fillStyle = "#808080"),
      $.fillRect(4, 4, Q - 4, q - 4),
      ($.fillStyle = W),
      $.fillRect(4, 4, Q - 9, q - 9),
      ($.fillStyle = Y),
      $.fillRect(8, 8, Q - 19, 50))
    for (let M of [108, 59]) {
      if (
        (($.fillStyle = "#d5d5d5"),
        $.fillRect(Q - M, 13, 43, 40),
        ($.strokeStyle = "#111111"),
        ($.lineWidth = 4),
        $.beginPath(),
        M === 59)
      )
        ($.moveTo(Q - M + 10, 22),
          $.lineTo(Q - M + 30, 43),
          $.moveTo(Q - M + 30, 22),
          $.lineTo(Q - M + 10, 43))
      else ($.moveTo(Q - M + 9, 43), $.lineTo(Q - M + 31, 43))
      $.stroke()
    }
  } else if (G === "cross")
    ($.beginPath(),
      $.moveTo(Q / 2, 0),
      $.lineTo(Q / 2, q),
      $.moveTo(0, q / 2),
      $.lineTo(Q, q / 2),
      $.stroke())
  else if (G === "stamp")
    for (let M of [2, 9])
      ($.beginPath(),
        $.ellipse(Q / 2, q / 2, Math.max(1, Q / 2 - M), Math.max(1, q / 2 - M), 0, 0, Math.PI * 2),
        $.stroke())
  else if (G === "signal") RQ($, Q, q, X, H)
  else if (G === "scanlines") for (let M = 0; M < q; M += 5 / H) $.fillRect(0, M, Q, 1)
  else if (G === "terrain") ($.scale(Q / 1024, 1), A2($, X, 0, q))
  else if (G === "seal") ($.translate(Q / 2, q / 2), $.scale(Q / 230, q / 190), Z8($, X, 0, 0))
  else if (($.scale(Q / 1024, q / 1536), G === "sky")) P2($, X)
  else if (G === "grain") S2($, X)
  else if (G === "chromatic-paper")
    I2($, {
      name: "",
      role: "",
      eventName: "",
      number: 1,
      portraitUrl: "",
      signature: { seed: X, version: 1 },
    })
  else {
    let M = {
      layout:
        J.variant === "plain"
          ? "archive"
          : J.variant === "technical"
            ? "signal"
            : J.variant === "editorial"
              ? "editorial"
              : J.variant === "postal"
                ? "postage"
                : "terminal",
      title: [],
      subtitle: "",
      base: W,
      ink: J.ink ?? Y,
      accent: Y,
      motif:
        G === "snow" || J.variant === "snow" ? "snow" : J.variant === "waves" ? "waves" : "grid",
      portrait: "mono",
      typeface: "mono",
    }
    if (G === "paper") L2($, { ...M, ink: J.ink ?? Y }, X)
    else D2($, M, X, J.reverse)
  }
}
function RQ($, J, Q, q, W = 1) {
  let Y = q % 2147483647 || 7,
    H = () => {
      return ((Y = (Y * 16807) % 2147483647), Y / 2147483647)
    },
    X = 1 / W
  for (let G = 0; G < J;) {
    let M = (3 + Math.round(H() * 9)) * X,
      _ = H() < 0.18 ? Math.round(Q * (0.35 + H() * 0.4)) : Q
    if (G + M > J) break
    ;($.fillRect(G, Math.round((Q - _) / 2), M, _), (G += M + (4 + Math.round(H() * 10)) * X))
  }
}
var AQ = [
    [4, 9, 35],
    [10, 17, 69],
    [34, 16, 105],
    [111, 14, 133],
    [207, 23, 88],
    [252, 63, 23],
    [255, 142, 6],
    [255, 209, 12],
    [255, 236, 77],
  ],
  FQ = [
    [7, 22, 42],
    [15, 49, 82],
    [37, 84, 118],
    [99, 150, 171],
    [223, 233, 219],
  ]
function S8($, J, Q, q) {
  let W = Math.min(J.length - 1.00001, Math.max(0, $) * (J.length - 1)),
    Y = Math.floor(W),
    H = W - Y
  for (let X = 0; X < 3; X++) Q[q + X] = J[Y][X] * (1 - H) + J[Y + 1][X] * H
}
function p8($, J) {
  if (!J || J === "original") return
  let Q = new Uint32Array(256)
  for (let G = 0; G < $.length; G += 4) {
    let M = Math.round($[G] * 0.45 + $[G + 1] * 0.45 + $[G + 2] * 0.1)
    Q[M]++
  }
  let q = $.length / 4,
    W = 0,
    Y = 255,
    H = 0
  for (let G = 0; G < 256; G++) {
    if (((H += Q[G]), H < q * 0.015)) W = G
    if (H >= q * 0.985) {
      Y = G
      break
    }
  }
  let X = Math.max(64, Y - W)
  for (let G = 0; G < $.length; G += 4) {
    let M = $[G] * 0.45 + $[G + 1] * 0.45 + $[G + 2] * 0.1,
      _ = Math.max(0, Math.min(1, (M - W) / X))
    if (J === "thermal") S8(_ ** 0.72, AQ, $, G)
    else if (J === "cyanotype") S8(_ ** 0.85, FQ, $, G)
    else if (J === "mono") {
      let O = 13 + _ ** 0.87 * 230
      ;(($[G] = O * 0.96), ($[G + 1] = O * 0.99), ($[G + 2] = O * 1.03))
    } else if (J === "vintage")
      (($[G] = 24 + $[G] * 0.74 + M * 0.14),
        ($[G + 1] = 20 + $[G + 1] * 0.69 + M * 0.12),
        ($[G + 2] = 22 + $[G + 2] * 0.57 + M * 0.09))
  }
}
function DQ($, J, Q, q, W = !1) {
  let Y = Math.min(Q / J.width, q / J.height),
    H = J.width * Y,
    X = J.height * Y
  ;($.save(),
    ($.imageSmoothingEnabled = !W),
    $.drawImage(J, (Q - H) / 2, (q - X) / 2, H, X),
    $.restore())
}
function l8($, J, Q, q, W) {
  let Y = W?.crop,
    H = Math.max(Q / J.width, q / J.height) * (Y?.zoom ?? 1),
    X = Q / H,
    G = q / H,
    M =
      W?.cropMode === "focus"
        ? Math.max(0, Math.min(J.width - X, J.width * (Y?.x ?? 0.5) - X / 2))
        : (J.width - X) * (Y?.x ?? 0.5),
    _ =
      W?.cropMode === "focus"
        ? Math.max(0, Math.min(J.height - G, J.height * (Y?.y ?? 0.5) - G / 2))
        : (J.height - G) * (Y?.y ?? 0.5)
  $.drawImage(J, M, _, X, G, 0, 0, Q, q)
}
function LQ($, J, Q) {
  let q = document.createElement("canvas")
  ;((q.width = Math.ceil(J.w)), (q.height = Math.ceil(J.h)))
  let W = q.getContext("2d")
  if (!W) return
  let Y = []
  if (["mono", "rose", "blue", "warm"].includes(J.filter)) Y.push("grayscale(1)")
  if (J.filter === "warm") Y.push("sepia(0.5)")
  if (
    (Y.push(
      `contrast(${J.contrast ?? (J.filter === "original" ? 1 : J.filter === "warm" ? 1.07 : 1.16)})`,
    ),
    J.saturation !== void 0)
  )
    Y.push(`saturate(${J.saturation})`)
  if (J.brightness !== void 0) Y.push(`brightness(${J.brightness})`)
  if (J.blur) Y.push(`blur(${J.blur}px)`)
  if (
    ((W.filter = Y.join(" ")),
    l8(W, Q, J.w, J.h, J),
    (W.filter = "none"),
    ["thermal", "silver", "cyanotype", "vintage"].includes(J.filter))
  ) {
    let X = W.getImageData(0, 0, q.width, q.height)
    ;(p8(X.data, J.filter === "silver" ? "mono" : J.filter), W.putImageData(X, 0, 0))
  }
  let H = J.tint ?? (J.filter === "rose" ? "#c58bae" : J.filter === "blue" ? "#73bac8" : void 0)
  if (H) {
    let X = W.getImageData(0, 0, q.width, q.height),
      G = new Uint8ClampedArray(q.width * q.height)
    for (let _ = 0; _ < G.length; _++) ((G[_] = X.data[_ * 4 + 3]), (X.data[_ * 4 + 3] = 255))
    ;(W.putImageData(X, 0, 0),
      (W.globalCompositeOperation = J.tintMode ?? "multiply"),
      (W.globalAlpha = J.tintOpacity ?? 1),
      (W.fillStyle = H),
      W.fillRect(0, 0, J.w, J.h),
      (W.globalAlpha = 1))
    let M = W.getImageData(0, 0, q.width, q.height)
    for (let _ = 0; _ < G.length; _++) M.data[_ * 4 + 3] = G[_]
    W.putImageData(M, 0, 0)
  }
  if (J.fade) {
    W.globalCompositeOperation = "destination-in"
    for (let X of [!0, !1]) {
      let G = X ? J.fade.x : J.fade.top,
        M = X ? (J.fade.right ?? J.fade.x) : J.fade.bottom,
        _ = W.createLinearGradient(0, 0, X ? J.w : 0, X ? 0 : J.h)
      ;(_.addColorStop(0, G ? "#00000000" : "#000000"),
        _.addColorStop(G, "#000000"),
        _.addColorStop(1 - M, "#000000"),
        _.addColorStop(1, M ? "#00000000" : "#000000"),
        (W.fillStyle = _),
        W.fillRect(0, 0, J.w, J.h))
    }
  }
  $.drawImage(q, 0, 0)
}
var I8 = {
  sans: "Arial, Inter, sans-serif",
  display: '"Andes Display", "Arial Narrow", sans-serif',
  mono: '"Andes Mono", monospace',
  serif: "Georgia, serif",
  brand: '"Andes Brand", Arial, sans-serif',
  script: '"Next Craft Script", cursive',
  pixel: '"Next Craft Pixel", monospace',
  archive: '"Next Craft Mono", monospace',
  rounded: '"Lilita One", "Arial Rounded MT Bold", sans-serif',
}
function SQ($, J) {
  let Q = String(J.number).padStart($.numberDigits ?? 3, "0"),
    q = J.metadata?.roleLabel || J.role,
    W = {
      none: $.text,
      name: J.name,
      role: q,
      organization: J.organization || "",
      number: `${$.prefix === void 0 ? "№ " : ""}${Q}`,
      event: J.eventName || J.document?.event || "",
      location: J.metadata?.location || "Meet. Build. Connect.",
      date: J.metadata?.eventDate || "",
      bio: J.metadata?.bio || "",
      roleOrganization: [q, J.organization].filter(Boolean).join(" / "),
      website: new URL(J.publicUrl || "https://crafters.chat/").hostname.replace(/^www\./, ""),
      roleCode: q.slice(0, 3).toLocaleUpperCase(),
      admissionRole: J.role === "attendee" ? "PARTICIPANTE" : q,
      signature: ((J.signature?.seed ?? 1) >>> 0).toString(16).toUpperCase().padStart(8, "0"),
      template: $.text,
    },
    Y = W[$.binding]
  if ($.binding === "template")
    Y = $.text.replace(/\{([a-zA-Z]+)\}/g, (H, X) => (X === "number" ? Q : (W[X] ?? H)))
  if ($.segment === "first") Y = Y.trim().split(/\s+/).slice(0, -1).join(" ") || Y
  if ($.segment === "last") Y = Y.trim().split(/\s+/).at(-1) || Y
  if ($.transform === "uppercase") Y = Y.toLocaleUpperCase()
  if ($.transform === "lowercase") Y = Y.toLocaleLowerCase()
  return `${$.prefix || ""}${Y}${$.suffix || ""}`
}
function P8($, J, Q) {
  let q = []
  for (let W of J.split(`
`)) {
    let Y = ""
    for (let H of W.split(/\s+/)) {
      if (Y && $.measureText(`${Y} ${H}`).width > Q) (q.push(Y), (Y = ""))
      for (let X of `${Y ? " " : ""}${H}`) {
        if (Y && $.measureText(Y + X).width > Q) (q.push(Y), (Y = ""))
        Y += X
      }
    }
    q.push(Y)
  }
  return q
}
function IQ($, J) {
  let Q = $.textBaseline
  $.textBaseline = "alphabetic"
  let { fontBoundingBoxAscent: q, fontBoundingBoxDescent: W } = $.measureText("H")
  return (($.textBaseline = Q), q > 0 && W >= 0 ? (J * q) / (q + W) : J * 0.8)
}
function PQ($) {
  return Math.ceil($.size * 0.5)
}
function CQ($, J, Q) {
  let q = SQ(J, Q),
    W = (J.strokeWidth ?? 0) / 2,
    Y = Math.max(1, J.w - W * 2)
  if (W) $.translate(W, W)
  let H = J.lineHeight ?? 1.15,
    X = J.baseline === "alphabetic" ? J.size : Math.min(J.size, J.h / H),
    G = () => {
      let U = J.fontAsset ? `"${v$(J.fontAsset)}", ${I8[J.font]}` : I8[J.font]
      if (
        (($.font = `${J.italic ? "italic " : ""}${J.weight} ${X}px ${U}`),
        "fontVariationSettings" in $)
      )
        $.fontVariationSettings = J.fontAsset ? `"wght" ${J.weight}` : "normal"
      $.letterSpacing = `${J.tracking ?? 0}px`
    }
  G()
  let M
  if (J.fit === "shrink" || J.fit === "spread") {
    M = q.split(`
`)
    let U = J.tracking ?? 0,
      R = M.reduce((D, I) => ($.measureText(I).width > $.measureText(D).width ? I : D), ""),
      N = Math.max($.measureText(R).width, 1)
    if (N > Y) {
      let D = U * [...R].length
      ;((X *= Math.max(0.05, (Y - D) / Math.max(1, N - D))), G())
    }
  } else {
    M = P8($, q, Y)
    while (X > 10 && M.length * X * H > J.h) (X--, G(), (M = P8($, q, Y)))
  }
  ;(($.fillStyle = J.color),
    ($.strokeStyle = J.strokeColor ?? J.color),
    ($.lineWidth = J.strokeWidth ?? 0),
    ($.lineJoin = "round"),
    ($.textBaseline = "alphabetic"),
    ($.textAlign = J.align))
  let _ = J.baseline === "alphabetic" ? (J.baselineOffset ?? J.size) : IQ($, X),
    O = J.align === "left" ? 0 : J.align === "center" ? Y / 2 : Y
  M.forEach((U, R) => {
    let N = R * X * H + _
    if (J.fit === "spread") {
      $.textAlign = "left"
      let D = [...U],
        I = D.map((h) => $.measureText(h).width),
        T = Math.max(0, (Y - I.reduce((h, k) => h + k, 0)) / Math.max(1, D.length - 1)),
        v = 0
      D.forEach((h, k) => {
        if (J.strokeWidth) $.strokeText(h, v, N)
        ;($.fillText(h, v, N), (v += I[k] + T))
      })
    } else {
      if ((($.fillStyle = J.color), J.strokeWidth)) $.strokeText(U, O, N)
      $.fillText(U, O, N)
      let D = $.measureText(U).width,
        I = J.align === "left" ? O : J.align === "center" ? O - D / 2 : O - D
      for (let T of J.highlights ?? []) {
        let v = U.indexOf(T.text)
        if (v < 0) continue
        ;($.save(),
          ($.fillStyle = T.color),
          ($.textAlign = "left"),
          $.fillText(T.text, I + $.measureText(U.slice(0, v)).width, N),
          $.restore())
      }
    }
  })
}
var wQ = ($, J) => $[J] * 0.299 + $[J + 1] * 0.587 + $[J + 2] * 0.114,
  TQ = ($) => [1, 3, 5].map((J) => Number.parseInt($.slice(J, J + 2), 16))
function kQ($, J, Q, q = "#2d036d") {
  if (Q === "original") return
  let [W, Y, H] = TQ(q),
    X = Math.max(4, Math.round(J / 160))
  for (let G = 0; G < $.length; G += 4) {
    if (!$[G + 3]) continue
    let M = wQ($, G) / 255,
      _ = M
    if (Q === "halftone") {
      let O = G / 4,
        U = O % J,
        R = Math.floor(O / J),
        N = (U + R) / Math.SQRT2 / X,
        D = (U - R) / Math.SQRT2 / X,
        I = N - Math.round(N),
        T = D - Math.round(D)
      _ = Math.sqrt(I * I + T * T) < Math.sqrt(1 - M) * 0.62 ? 0.06 : 0.96
    }
    if (Q === "duotone")
      (($[G] = W + (255 - W) * _), ($[G + 1] = Y + (255 - Y) * _), ($[G + 2] = H + (255 - H) * _))
    else $[G] = $[G + 1] = $[G + 2] = _ * 255
  }
}
function iY($) {
  if ($.material.recipe) {
    let q = $.material.recipe
    return {
      surface: $.material.surface,
      filter: $.front.layers.some(
        (W) => W.kind === "portrait" && W.filter === "thermal" && W.visible !== !1,
      )
        ? "thermal"
        : "original",
      finish: q.finish,
      motion: "living",
      crop: { x: 0.5, y: 0.5, zoom: 1 },
      face: $.material.focus ?? { x: 0.5, y: 0.48, radius: 0.26 },
      recipe: {
        ...q,
        surface: $.material.surface,
        material: { roughness: $.material.roughness, iridescence: $.material.iridescence },
        motion: { ...q.motion, speed: $.material.speed },
      },
    }
  }
  let J = $.front.layers.find((q) => q.kind === "effect" && q.visible !== !1),
    Q = J?.kind === "effect" ? J.colors : [$.front.background, "#c9c3dd", "#e6d3e9"]
  return {
    surface: $.material.surface,
    filter: "original",
    finish: "crystal",
    motion: "living",
    crop: { x: 0.5, y: 0.5, zoom: 1 },
    face: { x: 0.5, y: 0.5, radius: 0.25 },
    recipe: {
      promptVersion: "style-director-v1",
      model: "layered-design-v1",
      version: 1,
      name: $.name,
      description: $.description,
      surface: $.material.surface,
      finish: "crystal",
      palette: Q,
      accent: Q[1],
      portrait: { strength: 0, saturation: 1, contrast: 1 },
      texture: { pattern: "none", amount: 0, scale: 1 },
      material: { roughness: $.material.roughness, iridescence: $.material.iridescence },
      motion: { speed: $.material.speed, amplitude: 0.25 },
      heading: "sans",
      seed: 170926,
    },
  }
}
function D0($ = 1024, J = 1536) {
  let Q = document.createElement("canvas")
  ;((Q.width = $), (Q.height = J))
  let q = Q.getContext("2d")
  if (!q) throw Error("No se pudo preparar el diseño.")
  return { canvas: Q, ctx: q }
}
function zQ($, J) {
  let { w: Q, h: q, colors: W, scale: Y } = J
  if (J.effect === "chromatic-flow") {
    let X = document.createElement("canvas")
    ;((X.width = 192), (X.height = 288))
    let G = X.getContext("2d")
    if (!G) return
    let M = G.createImageData(192, 288),
      _ = (N) => [1, 3, 5].map((D) => Number.parseInt(N.slice(D, D + 2), 16) / 255),
      [O, U, R] = W.map(_)
    for (let N = 0; N < 288; N++)
      for (let D = 0; D < 192; D++) {
        let I = (0.5 - N / 288) * 2.26,
          T = Math.sin(I * 2.4) * 0.28 + Math.sin(I * 1.15) * 0.13,
          v = ((D / 192 - 0.5) * 1.49 * 0.9 + T) * Y,
          h = [
            Math.exp(-(((v + 0.03) / 0.22) ** 2)) * 0.92,
            Math.exp(-(((v - 0.35) / 0.13) ** 2)) * 0.72,
          ]
        for (let k = 0; k < 3; k++)
          M.data[(N * 192 + D) * 4 + k] =
            255 * ((O[k] * (1 - h[0]) + U[k] * h[0]) * (1 - h[1]) + R[k] * h[1])
        M.data[(N * 192 + D) * 4 + 3] = 255
      }
    ;(G.putImageData(M, 0, 0), $.drawImage(X, 0, 0, Q, q))
    return
  }
  let H = $.createLinearGradient(0, q, Q, 0)
  ;(W.forEach((X, G) => {
    H.addColorStop(G / 2, X)
  }),
    ($.fillStyle = H),
    $.fillRect(0, 0, Q, q),
    ($.strokeStyle = W[2]),
    ($.lineWidth = 1.5))
  for (let X = 0; X < 14; X++) {
    $.beginPath()
    let G = X / 14
    if (J.effect === "orbits")
      $.ellipse(
        Q / 2,
        q / 2,
        Math.max(1, Q * G * 0.6),
        Math.max(1, q * G * 0.55),
        -0.25,
        0,
        Math.PI * 2,
      )
    else if (J.effect === "grain") {
      $.globalAlpha = J.opacity * 0.22
      for (let M = 0; M < 70; M++) {
        let _ = (((X * 997 + M * 773) % 997) / 997) * Q,
          O = (((X * 503 + M * 337) % 991) / 991) * q
        ;(($.fillStyle = W[M % 3]), $.fillRect(_, O, 2, 2))
      }
    } else
      for (let M = 0; M <= 80; M++) {
        let _ = (M / 80) * Q,
          O = q * G + Math.sin((M / 80) * 6 * Y + G * 4) * q * 0.11
        if (M === 0) $.moveTo(_, O)
        else $.lineTo(_, O)
      }
    $.stroke()
  }
}
function F0($, J, Q, q, W) {
  let Y = J
  if (($.save(), $.translate(Y.x, Y.y), Y.rotation)) {
    let H = Math.abs(Y.rotation) === 90
    if (($.translate(Y.w / 2, Y.h / 2), $.rotate((Y.rotation * Math.PI) / 180), H))
      Y = { ...Y, w: Y.h, h: Y.w }
    $.translate(-Y.w / 2, -Y.h / 2)
  }
  if (($.beginPath(), Y.kind === "portrait" && Y.clip === "ellipse"))
    $.ellipse(Y.w / 2, Y.h / 2, Y.w / 2, Y.h / 2, 0, 0, Math.PI * 2)
  else if (Y.kind === "text") {
    let H = PQ(Y)
    $.rect(0, -H, Y.w, Y.h + H * 2)
  } else
    $.roundRect(
      0,
      0,
      Y.w,
      Y.h,
      Y.kind === "portrait" && Y.clip === "arch"
        ? [Y.w / 2, Y.w / 2, 0, 0]
        : "radius" in Y
          ? Math.min(Y.radius, Y.w / 2, Y.h / 2)
          : 0,
    )
  if (($.clip(), ($.globalAlpha = Y.opacity ?? 1), Y.kind === "text")) CQ($, Y, Q)
  else if (Y.kind === "effect") zQ($, Y)
  else if (Y.kind === "graphic") u8($, Y)
  else if (Y.kind === "shape") {
    let H = Y.shape === "frame" || Y.fill === !1,
      X = H ? Y.stroke / 2 : 0
    if (
      (($.fillStyle = Y.color),
      ($.strokeStyle = Y.color),
      ($.lineWidth = Y.stroke),
      $.beginPath(),
      Y.shape === "ellipse")
    )
      $.ellipse(Y.w / 2, Y.h / 2, Y.w / 2 - X, Y.h / 2 - X, 0, 0, Math.PI * 2)
    else
      $.roundRect(
        X,
        X,
        Y.w - X * 2,
        Y.h - X * 2,
        Y.shape === "arch"
          ? [Y.w / 2, Y.w / 2, 0, 0]
          : Y.shape === "pill"
            ? Math.min(Y.w, Y.h) / 2 - X
            : Y.radius,
      )
    if (Y.shape === "corners") {
      let G = Math.min(28, Y.w / 4, Y.h / 4)
      for (let [M, _, O, U] of [
        [2, 2, 1, 1],
        [Y.w - 2, 2, -1, 1],
        [2, Y.h - 2, 1, -1],
        [Y.w - 2, Y.h - 2, -1, -1],
      ])
        ($.beginPath(), $.moveTo(M + O * G, _), $.lineTo(M, _), $.lineTo(M, _ + U * G), $.stroke())
    } else if (Y.shape === "bevel")
      ($.fill(),
        ($.strokeStyle = "#ffffff"),
        ($.lineWidth = 4),
        $.beginPath(),
        $.moveTo(2, Y.h - 2),
        $.lineTo(2, 2),
        $.lineTo(Y.w - 2, 2),
        $.stroke(),
        ($.strokeStyle = "#777777"),
        $.beginPath(),
        $.moveTo(2, Y.h - 2),
        $.lineTo(Y.w - 2, Y.h - 2),
        $.lineTo(Y.w - 2, 2),
        $.stroke())
    else if (H) $.stroke()
    else if (Y.shape === "line") $.fillRect(0, (Y.h - Y.stroke) / 2, Y.w, Y.stroke)
    else $.fill()
  } else if (Y.kind === "qr") {
    let { matrix: H, cell: X } = O2(
        Y.value || Q.publicUrl || "https://crafters.chat/",
        Y.w,
        Y.maxCellSize,
      ),
      G = Y.align === "start" ? X * 4 : Math.floor((Y.w - X * H.size) / 2)
    $.fillStyle = Y.background ?? "#ffffff"
    let M = Y.align === "start" ? (H.size + 8) * X : Y.w
    ;($.fillRect(0, 0, M, M), ($.fillStyle = Y.foreground ?? "#111111"))
    for (let _ = 0; _ < H.size; _++)
      for (let O = 0; O < H.size; O++) if (H.get(_, O)) $.fillRect(G + O * X, G + _ * X, X, X)
  } else if (Y.kind === "gradient") {
    let H =
      Y.direction === "radial"
        ? $.createRadialGradient(Y.w / 2, Y.h / 2, 0, Y.w / 2, Y.h / 2, Math.max(Y.w, Y.h) / 2)
        : $.createLinearGradient(
            0,
            0,
            Y.direction === "vertical" ? 0 : Y.w,
            Y.direction === "horizontal" ? 0 : Y.h,
          )
    for (let X of Y.stops) H.addColorStop(X.at, X.color)
    ;(($.fillStyle = H), $.fillRect(0, 0, Y.w, Y.h))
  } else if (Y.kind === "portrait" && q) LQ($, Y, q)
  else if (Y.kind === "card-mark") {
    let H = W?.get(E2(Y.id))
    if (H) $.drawImage(H, 0, 0, Y.w, Y.h)
  } else if (Y.kind === "image" && Y.filter && Y.filter !== "original") {
    let { canvas: H, ctx: X } = D0(Math.max(1, Math.round(Y.w)), Math.max(1, Math.round(Y.h)))
    F0(X, { ...Y, x: 0, y: 0, rotation: 0, opacity: 1, filter: "original" }, Q, q, W)
    let G = X.getImageData(0, 0, H.width, H.height)
    ;(kQ(G.data, H.width, Y.filter, Y.tint),
      X.putImageData(G, 0, 0),
      $.drawImage(H, 0, 0, Y.w, Y.h))
  } else if (Y.kind === "image") {
    let H = W?.get(Y.asset),
      X = Q.document?.assets?.[Y.asset]
    if (H && Y.fit === "contain")
      DQ(
        $,
        H,
        Y.w,
        Y.h,
        X?.source === "petdex" ||
          ((X?.source === "image" || X?.source === "stored") && X.pixelated),
      )
    else if (H) l8($, H, Y.w, Y.h)
  }
  $.restore()
}
function d$($, J, Q, q, W) {
  let Y = $.document
  if (!Y) throw Error("Falta el documento del diseño.")
  let { width: H, height: X } = E0(Y),
    { canvas: G, ctx: M } = D0(H, X)
  if (W !== "ink") ((M.fillStyle = Y[J].background), M.fillRect(0, 0, H, X))
  let _ = b8(Y, J),
    O = new Map(_.map((U) => [U.layers[0].id, U]))
  for (let U of Y[J].layers) {
    if (U.kind === "svg") {
      let N = O.get(U.id),
        D = N ? q?.get(N.id) : void 0
      if (D && (!W || W === N?.channel)) M.drawImage(D, 0, 0, H, X)
      continue
    }
    if (U.visible === !1) continue
    let R = U.channel ?? (["text", "qr"].includes(U.kind) ? "ink" : "print")
    if (!W || W === R) F0(M, U, $, Q, q)
  }
  return G
}
function bQ($, J, Q, q) {
  return d$(J, "front", $, q, J.document?.material.recipe ? "print" : void 0)
}
function fQ($, J, Q, q) {
  return d$($, "back", Q, q)
}
function ZQ($, J) {
  let { width: Q, height: q } = E0($?.document ?? {})
  return $?.document?.material.recipe ? d$($, "front", void 0, void 0, "ink") : D0(Q, q).canvas
}
function C8($, J, Q, q, W, Y) {
  let { width: H, height: X } = J.canvas
  ;((J.ctx.globalCompositeOperation = "source-over"),
    J.ctx.clearRect(0, 0, H, X),
    F0(J.ctx, Q, q, void 0, W),
    (J.ctx.globalCompositeOperation = "source-in"),
    (J.ctx.fillStyle = Y),
    J.ctx.fillRect(0, 0, H, X),
    $.drawImage(J.canvas, 0, 0))
}
var w8 = ($) => $.kind === "image" && $.fit === "contain"
function aY($, J) {
  let Q = $.document,
    { width: q, height: W } = E0(Q ?? {}),
    { canvas: Y, ctx: H } = D0(q, W)
  if (((H.fillStyle = "#000"), H.fillRect(0, 0, q, W), !Q)) return Y
  let X = D0(q, W),
    G = (_, O) => {
      ;((X.ctx.globalCompositeOperation = "source-over"),
        X.ctx.clearRect(0, 0, q, W),
        O(X.ctx),
        (X.ctx.globalCompositeOperation = "source-in"),
        (X.ctx.fillStyle = _),
        X.ctx.fillRect(0, 0, q, W),
        H.drawImage(X.canvas, 0, 0))
    },
    M = (_, O) => (O === "raised" ? "#0000ff" : _ === "front" ? "#ff0000" : "#00ff00")
  H.globalCompositeOperation = "lighter"
  for (let _ of ["front", "back"])
    for (let O of ["foil", "raised"]) {
      if (O === "raised" && _ === "back") continue
      let U = J?.get(z8(_, O))
      if (U) G(M(_, O), (R) => R.drawImage(U, 0, 0, q, W))
      for (let R of Q[_].layers) {
        if (R.kind === "svg" || R.visible === !1 || R.finish !== O) continue
        G(M(_, O), (N) => F0(N, R, $, void 0, J))
      }
    }
  return Y
}
function tY($, J) {
  let { width: Q, height: q } = E0($.document ?? {}),
    { canvas: W, ctx: Y } = D0(Q, q)
  if (((Y.fillStyle = "#000"), Y.fillRect(0, 0, Q, q), !$.document)) return W
  let H
  if (
    ((Y.globalCompositeOperation = "lighter"),
    $.document.material.recipe && $.document.product !== "card")
  ) {
    for (let X of ["front", "back"])
      for (let G of $.document[X].layers) {
        if (G.visible === !1) continue
        let M = X === "front" ? "#ff0000" : "#00ff00"
        if (X === "back" && G.kind === "text") {
          F0(Y, { ...G, color: M, highlights: void 0 }, $)
          continue
        }
        if (G.kind === "image" && G.fit === "contain") {
          if (J?.get(G.asset)) ((H ??= D0(Q, q)), C8(Y, H, G, $, J, M))
          continue
        }
        if (
          !(X === "front" && (G.kind === "portrait" || G.kind === "image")) &&
          G.kind !== "qr" &&
          !G.protectMaterial
        )
          continue
        F0(
          Y,
          {
            ...G,
            kind: "shape",
            shape: G.kind === "portrait" ? (G.clip ?? "rectangle") : "rectangle",
            color: M,
            radius: "radius" in G ? G.radius : 0,
            opacity: 1,
            stroke: 0,
          },
          $,
        )
      }
    return W
  }
  for (let X of ["front", "back"]) {
    let G = J?.get(k8(X))
    if (G)
      ((H ??= D0(Q, q)),
        (H.ctx.globalCompositeOperation = "source-over"),
        H.ctx.clearRect(0, 0, Q, q),
        H.ctx.drawImage(G, 0, 0, Q, q),
        (H.ctx.globalCompositeOperation = "source-in"),
        (H.ctx.fillStyle = X === "front" ? "#ff0000" : "#00ff00"),
        H.ctx.fillRect(0, 0, Q, q),
        Y.drawImage(H.canvas, 0, 0))
    Y.fillStyle = X === "front" ? "#ff0000" : "#00ff00"
    for (let M of $.document[X].layers) {
      if (M.visible === !1) continue
      if (M.kind === "svg") continue
      if (M.kind === "effect") continue
      if ($.document.product === "card" && M.protectMaterial === !1) continue
      if (M.kind === "image" && !$.imageUrls?.[M.asset]) continue
      if (
        $.document.product === "card" &&
        M.kind === "image" &&
        M.x === 0 &&
        M.y === 0 &&
        M.w === Q &&
        M.h === q &&
        !M.protectMaterial
      )
        continue
      if (
        J &&
        (M.kind === "card-mark" || (M.kind === "image" && ($.document.product === "card" || w8(M))))
      )
        ((H ??= D0(Q, q)), C8(Y, H, M, $, J, X === "front" ? "#ff0000" : "#00ff00"))
      else if (w8(M));
      else if (M.kind === "text") F0(Y, { ...M, color: X === "front" ? "#ff0000" : "#00ff00" }, $)
      else if (M.kind === "shape") F0(Y, { ...M, color: X === "front" ? "#ff0000" : "#00ff00" }, $)
      else if (M.kind === "graphic" && $.document.product === "card") {
        let _ = X === "front" ? "#ff0000" : "#00ff00"
        F0(Y, { ...M, color: _, ink: _, accent: _ }, $)
      } else if (M.kind !== "graphic" && M.kind !== "gradient")
        Y.fillRect(M.x - 1, M.y - 1, M.w + 2, M.h + 2)
    }
  }
  return W
}
var N2 = ($) => $ - Math.floor($),
  K$ = ($, J) => N2(Math.sin($ * 127.1 + J * 311.7) * 43758.5453),
  n$ = ($, J, Q) => $ * (1 - Q) + J * Q
function R1($, J) {
  let Q = Math.floor($),
    q = Math.floor(J),
    W = N2($),
    Y = N2(J),
    H = W * W * (3 - 2 * W),
    X = Y * Y * (3 - 2 * Y)
  return n$(n$(K$(Q, q), K$(Q + 1, q), H), n$(K$(Q, q + 1), K$(Q + 1, q + 1), H), X) * 2 - 1
}
function vQ($, J, Q, q) {
  let W = (J % 997) / 23,
    Y = ((J >>> 10) % 991) / 23,
    H = 0,
    X = 0
  for (let G of $.layers) {
    let M = (G.angle * Math.PI) / 180,
      _ = (Q * Math.cos(M) - q * Math.sin(M)) * G.scale * G.stretch + W,
      O = ((Q * Math.sin(M) + q * Math.cos(M)) * G.scale) / Math.sqrt(G.stretch) + Y,
      U = R1(_ * 0.62 + 3.1, O * 0.62 + 3.1),
      R = R1(_ * 0.62 + 17.8, O * 0.62 + 17.8)
    ;((_ += (U + H * 0.65) * G.warp), (O += (R - H * 0.4) * G.warp))
    let N = R1(_, O)
    if (G.basis === "ribbons") N = Math.sin(_ * Math.PI + R1(_ * 0.45, O * 0.45) * 2)
    else if (G.basis === "rings") N = Math.cos(Math.hypot(_ - W, O - Y) * 4)
    else if (G.basis === "cells") {
      let D = 10,
        I = 10
      for (let T = -1; T <= 1; T++)
        for (let v = -1; v <= 1; v++) {
          let h = Math.floor(_) + v,
            k = Math.floor(O) + T,
            x = Math.hypot(h + K$(h, k) - _, k + K$(k, h + 13) - O)
          if (x < D) ((I = D), (D = x))
          else I = Math.min(I, x)
        }
      N = (I - D) * 1.6 - 0.5
    }
    ;((H = G.blend === "multiply" ? H * n$(1, N, G.weight) : H + N * G.weight), (X += G.weight))
  }
  return H / Math.max(1, X)
}
function n8($, J, Q) {
  let { field: q } = J
  if (!q) return
  let W = 128,
    Y = 192,
    H = new Float32Array((W + 1) * (Y + 1))
  for (let O = 0; O <= Y; O++)
    for (let U = 0; U <= W; U++)
      H[O * (W + 1) + U] = vQ(q, J.seed, (U / W - 0.5) * 1.49, (0.5 - O / Y) * 2.26)
  let X = document.createElement("canvas")
  ;((X.width = W), (X.height = Y))
  let G = X.getContext("2d")
  if (!G) return
  let M = G.createImageData(W, Y),
    _ = l0(J.accent)
  for (let O = 0; O < Y; O++)
    for (let U = 0; U < W; U++) {
      let R = O * (W + 1) + U,
        N = H[R],
        D = (H[R + 1] - N) * W * q.relief * 0.2,
        I = Math.exp(-(((D + 0.38) / 0.3) ** 2)),
        T = Math.min(1, Math.abs(D) * 0.7),
        v = Q
          ? Math.exp(
              -(((U / W - Q.x) / (Q.radius * 1.3)) ** 4) - ((O / Y - Q.y) / (Q.radius * 1.5)) ** 4,
            )
          : 0,
        h = (O * W + U) * 4
      for (let k = 0; k < 3; k++) {
        let x = 0.5 + 0.5 * Math.cos(N * 7 + k * 2.1)
        M.data[h + k] = n$(I > T ? 245 : _[k] * 0.28, x * 255, q.film * 0.45)
      }
      M.data[h + 3] = (I * 0.4 + T * 0.25) * q.coverage * (1 - v * 0.98) * (Q ? 170 : 80)
    }
  ;(G.putImageData(M, 0, 0), $.drawImage(X, 0, 0, 1024, 1536))
}
function hQ($, J) {
  let Q = J.palette.map(l0),
    { strength: q, saturation: W, contrast: Y } = J.portrait
  for (let H = 0; H < $.length; H += 4) {
    let X = $[H] * 0.2126 + $[H + 1] * 0.7152 + $[H + 2] * 0.0722,
      G = Math.max(0, Math.min(1.99999, ((X / 255 - 0.5) * Y + 0.5) * 2)),
      M = Math.floor(G),
      _ = G - M
    for (let O = 0; O < 3; O++) {
      let U = ((X + ($[H + O] - X) * W) / 255 - 0.5) * Y * 255 + 127.5,
        R = Q[M][O] * (1 - _) + Q[M + 1][O] * _
      $[H + O] = U * (1 - q) + R * q
    }
  }
}
function d8($, J, Q = !1) {
  let { pattern: q, amount: W, scale: Y } = J.texture
  if (q === "none" || !W) return
  let H = J.seed,
    X = () => {
      return ((H = (Math.imul(H, 1664525) + 1013904223) >>> 0), H / 4294967296)
    }
  if (
    ($.save(),
    ($.strokeStyle = J.accent),
    ($.fillStyle = J.accent),
    ($.lineWidth = 1.5 * Y),
    ($.globalAlpha = W * (Q ? 0.55 : 0.8)),
    q === "grain")
  )
    for (let G = 0; G < 6500; G++) {
      let M = (0.5 + X() * 2) * Y
      $.fillRect(X() * 1024, X() * 1536, M, M)
    }
  else if (q === "contours")
    for (let G = 0; G < 30; G++) {
      $.beginPath()
      for (let M = 0; M <= 1536; M += 8) {
        let _ = 760 + G * 14 * Y + Math.sin((M * 0.005) / Y + G * 0.12 + (J.seed % 19)) * 110
        if (M) $.lineTo(_, M)
        else $.moveTo(_, M)
      }
      $.stroke()
    }
  else {
    let G = (q === "grid" ? 48 : 5) * Y
    $.beginPath()
    for (let M = 0; M < 1536; M += G)
      ($.moveTo(0, M), $.lineTo(1024, M - (q === "brushed" ? 60 : 0)))
    if (q === "grid") for (let M = 0; M < 1024; M += G) ($.moveTo(M, 0), $.lineTo(M, 1536))
    $.stroke()
  }
  $.restore()
}
function gQ($) {
  let J = $.filter ?? "original"
  if ($.recipe) {
    let Q = $.recipe,
      W = U2([Q.palette[1]]) === "#17191d" ? 244 : 18,
      Y = Q.palette.map(
        (X) =>
          `#${l0(X)
            .map((G) =>
              Math.round(W * 0.82 + G * 0.18)
                .toString(16)
                .padStart(2, "0"),
            )
            .join("")}`,
      ),
      H = U2(Y)
    return { filter: J, colors: Y, ink: H, muted: H, accent: H, headline: E1[Q.heading] }
  }
  switch (J) {
    case "thermal":
      return {
        filter: J,
        colors: ["#101945", "#171431", "#25102e"],
        ink: "#fff0dd",
        muted: "#c5b8d8",
        accent: "#ff8050",
        headline: "Arial",
      }
    case "mono":
      return {
        filter: J,
        colors: ["#e7edf2", "#b5c1cb", "#dce4e9"],
        ink: "#172432",
        muted: "#465462",
        accent: "#223e56",
        headline: "Arial",
      }
    case "cyanotype":
      return {
        filter: J,
        colors: ["#174472", "#12365f", "#092849"],
        ink: "#f0f3dc",
        muted: "#afcfdd",
        accent: "#d2e4d4",
        headline: "monospace",
      }
    case "vintage":
      return {
        filter: J,
        colors: ["#e7d6b6", "#f0e3c8", "#c9b18b"],
        ink: "#392b20",
        muted: "#665443",
        accent: "#8f4030",
        headline: "Georgia",
      }
    default:
      return $.surface === "prism"
        ? {
            filter: J,
            colors: ["#e0e5ed", "#f2ede6", "#cecfe0"],
            ink: "#282637",
            muted: "#5c596f",
            accent: "#726079",
            headline: "Arial",
          }
        : {
            filter: J,
            colors: ["#f5efe4", "#eae6df", "#d3d7da"],
            ink: "#292e32",
            muted: "#62696e",
            accent: "#506c70",
            headline: "Arial",
          }
  }
}
function mQ($, J, Q) {
  let q = gQ(J),
    { values: W, seed: Y } = o$(Q),
    H = $.createLinearGradient(0, 0, 1024, 1536)
  if (
    (q.colors.forEach((X, G) => {
      H.addColorStop(G / 2, X)
    }),
    ($.fillStyle = H),
    $.fillRect(0, 0, 1024, 1536),
    J.recipe)
  )
    return (d8($, J.recipe), n8($, J.recipe), q)
  if (($.save(), q.filter === "thermal")) {
    for (let [X, G, M] of [
      [970, 520, 540],
      [40, 1450, 400],
    ]) {
      let _ = $.createRadialGradient(X, G, 0, X, G, M)
      ;(_.addColorStop(0, "#ffc42baa"),
        _.addColorStop(0.24, "#f94e3499"),
        _.addColorStop(0.53, "#a0216055"),
        _.addColorStop(1, "#35196600"),
        ($.fillStyle = _),
        $.fillRect(0, 0, 1024, 1536))
    }
    ;(($.strokeStyle = "#ff774c"), ($.globalAlpha = 0.23))
    for (let X = 0; X < 28; X++) {
      $.beginPath()
      for (let G = 0; G <= 1536; G += 8) {
        let M = 825 + X * 12 + Math.sin(G * 0.008 + X * 0.11 + W[2] * 4) * 100
        if (!G) $.moveTo(M, G)
        else $.lineTo(M, G)
      }
      $.stroke()
    }
  } else if (q.filter === "mono") {
    let X = $.createLinearGradient(0, 0, 1024, 430)
    for (let [G, M] of [
      [0, "#ffffff00"],
      [0.3, "#ffffff99"],
      [0.4, "#effaff00"],
      [0.7, "#354b5c33"],
      [0.88, "#ffffffaa"],
      [1, "#ffffff00"],
    ])
      X.addColorStop(G, M)
    ;(($.fillStyle = X),
      $.fillRect(0, 0, 1024, 1536),
      ($.strokeStyle = "#2e4559"),
      ($.globalAlpha = 0.07))
    for (let G = 0; G < 1536; G += 5)
      ($.beginPath(), $.moveTo(0, G), $.lineTo(1024, G - 50), $.stroke())
  } else if (q.filter === "cyanotype") {
    ;(($.strokeStyle = "#b8dce6"), ($.globalAlpha = 0.07))
    for (let X = 48; X < 1024; X += 40)
      ($.beginPath(), $.moveTo(X, 0), $.lineTo(X, 1536), $.stroke())
    for (let X = 0; X < 1536; X += 40)
      ($.beginPath(), $.moveTo(0, X), $.lineTo(1024, X), $.stroke())
    $.globalAlpha = 0.45
    for (let [X, G] of [
      [64, 184],
      [960, 184],
      [64, 1388],
      [960, 1388],
    ])
      ($.beginPath(),
        $.moveTo(X - 12, G),
        $.lineTo(X + 12, G),
        $.moveTo(X, G - 12),
        $.lineTo(X, G + 12),
        $.stroke())
    ;($.setLineDash([8, 12]), $.strokeRect(64, 184, 896, 1204))
  } else if (q.filter === "vintage") {
    let X = Y,
      G = () => {
        return ((X = (Math.imul(X, 1664525) + 1013904223) >>> 0), X / 4294967296)
      }
    $.fillStyle = "#61472f"
    for (let M = 0; M < 4500; M++)
      (($.globalAlpha = 0.03 + G() * 0.06),
        $.fillRect(G() * 1024, G() * 1536, 0.6 + G() * 2.2, 0.5 + G()))
    ;(($.globalAlpha = 0.28),
      ($.strokeStyle = "#705031"),
      $.strokeRect(62, 184, 900, 1202),
      $.strokeRect(69, 191, 886, 1188))
  } else {
    ;(($.strokeStyle = q.accent), ($.globalAlpha = 0.17))
    for (let X = 0; X < 20; X++) {
      $.beginPath()
      for (let G = 0; G <= 1536; G += 8) {
        let M = 830 + X * 17 + Math.sin(G * 0.006 + X * 0.12 + W[2] * 5) * 65
        if (!G) $.moveTo(M, G)
        else $.lineTo(M, G)
      }
      $.stroke()
    }
  }
  return ($.restore(), q)
}
function T8($) {
  if (!$) return null
  try {
    let J = new URL($)
    return ["https:", "http:"].includes(J.protocol) && !J.username && !J.password ? J.href : null
  } catch {
    return null
  }
}
function o8($, J, Q) {
  let q = [],
    W = ""
  for (let Y of J.trim().split(/\s+/)) {
    if (W && $.measureText(`${W} ${Y}`).width > Q) (q.push(W), (W = ""))
    for (let H of `${W ? " " : ""}${Y}`) {
      if (W && $.measureText(W + H).width > Q) (q.push(W.trimEnd()), (W = ""))
      W += H
    }
  }
  if (W) q.push(W)
  return q
}
function s($, J, Q, q, W, Y, H = 2, X = "Arial", G = 400) {
  $.font = `${G} ${Y}px ${X}`
  let M = o8($, J, W),
    _ = M.slice(0, H)
  if (M.length > H) {
    let O = _[H - 1]
    while (O && $.measureText(`${O}…`).width > W) O = O.slice(0, -1)
    _[H - 1] = `${O.trimEnd()}…`
  }
  return (
    _.forEach((O, U) => {
      $.fillText(O, Q, q + U * Y * 1.22)
    }),
    q + _.length * Y * 1.22
  )
}
function A1($, J, Q) {
  ;($.save(),
    ($.strokeStyle = J),
    ($.globalAlpha = 0.32),
    ($.lineWidth = 1.5),
    $.beginPath(),
    $.moveTo(92, Q),
    $.lineTo(932, Q),
    $.stroke(),
    $.restore())
}
function F1($, J, Q, q, W) {
  let { values: Y } = o$(J)
  ;($.save(), $.translate(Q, q), $.rotate(Y[0] * Math.PI), ($.lineWidth = 1.2))
  for (let H = 0; H < 7; H++) {
    $.beginPath()
    for (let X = 0; X <= 240; X++) {
      let G = (X / 240) * Math.PI * 2,
        M = W * (0.64 + H * 0.043 + Math.sin(G * (5 + Math.floor(Y[1] * 5)) + H * 0.38) * 0.12),
        _ = Math.cos(G) * M,
        O = Math.sin(G) * M
      if (!X) $.moveTo(_, O)
      else $.lineTo(_, O)
    }
    ;($.closePath(), $.stroke())
  }
  $.restore()
}
function yQ($, J, Q, q) {
  if ($.document) return fQ($, J, Q, q)
  if ($.edition) return EQ($)
  if ($.design === "andes") return QQ($)
  let W = document.createElement("canvas")
  ;((W.width = 1024), (W.height = 1536))
  let Y = W.getContext("2d")
  if (!Y) throw Error("No se pudo preparar el reverso.")
  let H = mQ(Y, J, $.signature),
    { ink: X, muted: G, accent: M } = H,
    _ = o$($.signature),
    O = $.metadata,
    U = ($.stamps ?? []).slice(0, 6)
  ;((Y.textAlign = "left"),
    (Y.textBaseline = "top"),
    (Y.letterSpacing = "0px"),
    (Y.fillStyle = X),
    s(Y, "Living Prism", 92, 128, 600, 26, 1, "Arial", 600),
    (Y.fillStyle = G),
    (Y.textAlign = "right"),
    (Y.font = "25px monospace"),
    Y.fillText(`№ ${String($.number).padStart(3, "0")}`, 932, 128),
    (Y.textAlign = "left"),
    A1(Y, M, 184))
  let R = U.length > 3 ? 88 : 110
  Y.font = `500 ${R}px ${H.headline}`
  while (o8(Y, $.name, 840).length > 2 && R > 50) ((R -= 2), (Y.font = `500 ${R}px ${H.headline}`))
  Y.fillStyle = X
  let N = s(Y, $.name, 88, 220, 844, R, 2, H.headline, 500)
  Y.fillStyle = M
  let D = [O?.roleLabel, $.organization].filter(Boolean).join(" · ")
  if (D) N = s(Y, D, 92, N + 18, 840, 33, 2)
  if (O?.bio) ((Y.fillStyle = G), (N = s(Y, O.bio, 92, N + 20, 840, 27, 2)))
  let I = Boolean(O?.eventName || O?.eventDate || O?.location),
    v = 1378 - (U.length > 3 ? 338 : U.length > 1 ? 246 : 250),
    h = I ? 100 : 0,
    k = N + 28 + h,
    x = v - 28
  if (I)
    (A1(Y, M, N + 17),
      (Y.fillStyle = X),
      s(Y, O?.eventName || "Encuentro", 92, N + 33, 840, 31, 1, H.headline, 500),
      (Y.fillStyle = G),
      s(Y, [O?.eventDate, O?.location].filter(Boolean).join(" · "), 92, N + 75, 840, 25, 1))
  let n = T8($.publicUrl),
    i = x - k,
    J0 = Math.min(520, Math.max(208, i - 54)),
    E$ = J0 + 54,
    r$ = k + Math.max(0, (i - E$) / 2)
  ;((Y.fillStyle = G),
    s(Y, n ? "ESCANEA Y CONECTA" : "TU PERFIL DIGITAL", 92, r$, 840, 23, 1, "monospace"))
  let j0 = r$ + 48,
    d = J0
  if (n) {
    let a = x8.default.create(n, { errorCorrectionLevel: "M" }).modules,
      Q0 = Math.max(1, Math.floor(J0 / (a.size + 8)))
    ;((d = Q0 * (a.size + 8)),
      (Y.fillStyle = "#ffffff"),
      Y.fillRect(92, j0, d, d),
      (Y.fillStyle = "#101014"))
    for (let F$ = 0; F$ < a.size; F$++)
      for (let q0 = 0; q0 < a.size; q0++)
        if (a.get(F$, q0)) Y.fillRect(92 + (q0 + 4) * Q0, j0 + (F$ + 4) * Q0, Q0, Q0)
  } else ((Y.strokeStyle = M), F1(Y, $.signature, 92 + d / 2, j0 + d / 2, d * 0.42))
  let L0 = 92 + d + 36,
    R$ = 932 - L0,
    c8 = d > 460 ? 44 : d > 330 ? 48 : 34
  Y.fillStyle = X
  let r8 = s(
    Y,
    n ? "Sigamos en contacto." : "Tu próximo encuentro.",
    L0,
    j0 + 6,
    R$,
    c8,
    d > 330 ? 3 : 2,
    H.headline,
    500,
  )
  Y.fillStyle = G
  let I1 = s(
    Y,
    n ? "Mi perfil, a un escaneo." : "Guarda tu badge para activar el QR.",
    L0,
    r8 + 14,
    R$,
    26,
    2,
  )
  if (O?.website) {
    let a = T8(O.website)
    if (a) {
      let Q0 = new URL(a).hostname.replace(/^www\./, "")
      ;((Y.fillStyle = M), (I1 = s(Y, Q0, L0, I1 + 22, R$, 25, d > 330 ? 2 : 1, "monospace")))
    }
  }
  if (j0 + d - I1 > 190)
    ((Y.strokeStyle = M),
      F1(Y, $.signature, L0 + R$ / 2, j0 + d - 114, 70),
      (Y.fillStyle = G),
      (Y.textAlign = "center"),
      (Y.font = "22px monospace"),
      Y.fillText(_.code, L0 + R$ / 2, j0 + d - 24),
      (Y.textAlign = "left"))
  ;(A1(Y, M, v),
    (Y.fillStyle = G),
    s(Y, U.length ? "MI COLECCIÓN" : "FIRMA PERSONAL", 92, v + 22, 630, 23, 1, "monospace"),
    (Y.textAlign = "right"),
    (Y.font = "23px monospace"),
    Y.fillText(U.length ? `${String(U.length).padStart(2, "0")} / 06` : "ÚNICA", 932, v + 22),
    (Y.textAlign = "left"))
  let A$ = v + 69
  if (U.length) {
    let a = U.length === 1 ? 1 : U.length === 2 || U.length === 4 ? 2 : 3,
      Q0 = Math.ceil(U.length / a),
      F$ = 16,
      q0 = (840 - 16 * (a - 1)) / a,
      s$ = (1378 - A$ - 16 * (Q0 - 1)) / Q0
    U.forEach((i$, C2) => {
      let o0 = 92 + (C2 % a) * (q0 + 16),
        D$ = A$ + Math.floor(C2 / a) * (s$ + 16)
      ;(Y.save(),
        (Y.globalAlpha = 0.07),
        (Y.fillStyle = M),
        Y.fillRect(o0, D$, q0, s$),
        (Y.globalAlpha = 0.3),
        (Y.strokeStyle = M),
        Y.strokeRect(o0, D$, q0, s$),
        Y.restore())
      let v0 = a === 1,
        s8 = Q0 > 1,
        a$ = v0 ? 126 : 18
      ;((Y.fillStyle = M),
        (Y.font = `${v0 ? 64 : 25}px Arial`),
        Y.fillText(
          { edition: "◇", milestone: "✳", memory: "◎" }[i$.kind],
          v0 ? o0 + 22 : o0 + q0 - 43,
          D$ + (v0 ? 31 : 15),
        ),
        (Y.fillStyle = X),
        s(
          Y,
          i$.label,
          o0 + a$,
          D$ + (v0 ? 22 : 15),
          q0 - a$ - (v0 ? 20 : 42),
          v0 ? 37 : s8 ? 24 : 27,
          2,
          H.headline,
          500,
        ),
        (Y.fillStyle = G),
        s(
          Y,
          i$.date || { edition: "Edición", milestone: "Logro", memory: "Recuerdo" }[i$.kind],
          o0 + a$,
          D$ + s$ - 36,
          q0 - a$ - 20,
          22,
          1,
        ))
    })
  } else
    ((Y.strokeStyle = M),
      F1(Y, $.signature, 154, A$ + 63, 54),
      (Y.fillStyle = X),
      s(Y, "Una pieza que solo puede ser tuya.", 252, A$ + 14, 680, 32, 2, H.headline, 500),
      (Y.fillStyle = G),
      s(Y, _.code, 252, A$ + 97, 680, 24, 1, "monospace"))
  return (
    A1(Y, M, 1412),
    (Y.fillStyle = G),
    s(Y, _.code, 92, 1434, 500, 22, 1, "monospace"),
    (Y.textAlign = "right"),
    (Y.font = "22px monospace"),
    Y.fillText("LIVING PRISM / PERSONAL ID", 932, 1434),
    W
  )
}
var QW = {
  surface: "prism",
  filter: "original",
  finish: "crystal",
  motion: "living",
  crop: { x: 0.5, y: 0.5, zoom: 1 },
  face: { x: 0.5, y: 0.45, radius: 0.25 },
}
function U$($, J, Q, q) {
  return Number.isFinite($) ? Math.max(J, Math.min(Q, $)) : q
}
function qW($) {
  return {
    ...($.recipe ? { recipe: $.recipe } : {}),
    surface: ["prism", "satin", "chrome"].includes($.surface ?? "") ? $.surface : "prism",
    filter: ["original", "thermal", "mono", "cyanotype", "vintage"].includes($.filter ?? "")
      ? $.filter
      : "original",
    finish: ["crystal", "opal", "obsidian"].includes($.finish) ? $.finish : "crystal",
    motion: ["living", "fluid", "paused"].includes($.motion) ? $.motion : "living",
    crop: {
      x: U$($.crop.x, 0, 1, 0.5),
      y: U$($.crop.y, 0, 1, 0.5),
      zoom: U$($.crop.zoom, 1, 2.5, 1),
    },
    face: {
      x: U$($.face.x, 0, 1, 0.5),
      y: U$($.face.y, 0, 1, 0.45),
      radius: U$($.face.radius, 0.1, 0.5, 0.25),
    },
  }
}
function uQ($, J, Q) {
  let W = Math.min($, J * 0.6666666666666666) / Q.zoom,
    Y = W / 0.6666666666666666
  return { x: ($ - W) * Q.x, y: (J - Y) * Q.y, width: W, height: Y }
}
function pQ($, J) {
  ;(($.width = 1080), ($.height = 1440))
  let Q = $.getContext("2d")
  if (!Q) throw Error("Could not draw the laminated sleeve.")
  let q = 205,
    W = 540,
    Y = 852
  Q.clearRect(0, 0, 1080, 1440)
  let H = (_, O, U) => {
    ;(Q.beginPath(), Q.roundRect(W - (_ * q) / 2, Y - (O * q) / 2, _ * q, O * q, U * q))
  }
  ;(Q.save(),
    (Q.shadowColor = "#14201d25"),
    (Q.shadowBlur = 25),
    (Q.shadowOffsetX = 20),
    (Q.shadowOffsetY = 20),
    (Q.fillStyle = "#f8f8f6"),
    Q.fillRect(W - 1.2 * q, Y - 1.46 * q, 2.4 * q, 3.52 * q),
    Q.restore(),
    Q.drawImage(
      J,
      W - (2.3366666666666664 * q) / 2,
      Y - 1.4525 * q,
      2.3366666666666664 * q,
      3.505 * q,
    ))
  let X = Q.createLinearGradient(W - 1.4 * q, 0, W + 1.4 * q, 0)
  ;(X.addColorStop(0, "#53625e70"),
    X.addColorStop(0.008, "#ffffff"),
    X.addColorStop(0.017, "#afb8b199"),
    X.addColorStop(0.1, "#ffffff55"),
    X.addColorStop(0.5, "#87988e50"),
    X.addColorStop(0.98, "#ffffff"),
    X.addColorStop(1, "#6f7c7677"),
    (Q.strokeStyle = X),
    (Q.lineWidth = 2.7),
    H(2.72, 4.36, 0.19),
    Q.stroke(),
    H(2.58, 4.2, 0.15),
    Q.stroke())
  for (let _ of [-1, 1])
    (Q.beginPath(), Q.arc(W + _ * 0.88 * q, Y - 1.89 * q, 0.109 * q, 0, Math.PI * 2), Q.stroke())
  ;(Q.beginPath(),
    Q.roundRect(W - 0.33 * q, Y - 1.945 * q, 0.66 * q, 0.13 * q, 0.064 * q),
    Q.stroke())
  for (let _ = 0; _ < 4; _++)
    (Q.beginPath(),
      Q.moveTo(W - 1.275 * q, Y - (1.55 + _ * 0.032) * q),
      Q.lineTo(W + 1.275 * q, Y - (1.55 + _ * 0.032) * q),
      Q.stroke())
  let G = Q.createLinearGradient(W - 250, Y - 450, W + 260, Y + 450)
  ;(G.addColorStop(0, "#ffffff00"),
    G.addColorStop(0.55, "#ffffff00"),
    G.addColorStop(0.64, "#ffffff35"),
    G.addColorStop(0.69, "#ffffff08"),
    G.addColorStop(1, "#ffffff00"),
    (Q.fillStyle = G),
    H(2.72, 4.36, 0.19),
    Q.fill())
  let M = Q.createLinearGradient(W - 20, 0, W + 20, 0)
  ;(M.addColorStop(0, "#76817b"),
    M.addColorStop(0.32, "#fafdfa"),
    M.addColorStop(0.48, "#929c94"),
    M.addColorStop(0.74, "#ffffff"),
    M.addColorStop(1, "#6e7972"),
    (Q.strokeStyle = M),
    (Q.lineWidth = 7),
    Q.beginPath(),
    Q.ellipse(W, Y - 2.1 * q, 7, 55, 0, 0, Math.PI * 2),
    Q.stroke(),
    Q.beginPath(),
    Q.roundRect(W - 22, Y - 2.74 * q, 44, 53, 16),
    Q.stroke(),
    (Q.fillStyle = M),
    Q.fillRect(W - 8, Y - 2.5 * q, 16, 32),
    (Q.strokeStyle = "#30382d"),
    (Q.lineWidth = 34),
    (Q.lineJoin = "round"),
    Q.beginPath(),
    Q.moveTo(W - 230, -30),
    Q.lineTo(W, Y - 2.87 * q),
    Q.lineTo(W + 230, -30),
    Q.stroke(),
    (Q.fillStyle = "#30382d"),
    Q.fillRect(W - 17, Y - 2.87 * q, 34, 58),
    (Q.strokeStyle = "#8a917e"),
    (Q.lineWidth = 1),
    Q.setLineDash([3, 3]))
  for (let _ of [9, 16])
    (Q.beginPath(),
      Q.moveTo(W - 14, Y - 2.87 * q + _),
      Q.lineTo(W + 14, Y - 2.87 * q + _),
      Q.stroke())
  Q.setLineDash([])
}
function lQ($, J, Q = !1, q, W) {
  if (q?.document) return bQ($, q, J, W)
  if (q?.design === "andes") return $Q($, q, J)
  if (q?.edition) return BQ($, q, J)
  let Y = document.createElement("canvas")
  ;((Y.width = 1024), (Y.height = 1536))
  let H = Y.getContext("2d")
  if (!H) throw Error("No se pudo preparar el retrato.")
  ;((H.fillStyle = "#172942"), H.fillRect(0, 0, 1024, 1536))
  let X = uQ($.width, $.height, J.crop)
  if (
    (H.drawImage($, X.x, X.y, X.width, X.height, 0, 0, 1024, 1536),
    J.recipe || (J.filter && J.filter !== "original"))
  ) {
    let _ = H.getImageData(0, 0, 1024, 1536)
    if (J.recipe) hQ(_.data, J.recipe)
    else p8(_.data, J.filter)
    H.putImageData(_, 0, 0)
  }
  if (J.recipe) d8(H, J.recipe, !0)
  if (J.recipe && Q) n8(H, J.recipe, J.face)
  let G = J.filter === "thermal",
    M = H.createLinearGradient(0, 1040, 0, 1536)
  if (
    (M.addColorStop(0, G ? "#050d3100" : "#111c2a00"),
    M.addColorStop(0.5, G ? "#050d3188" : "#111c2a88"),
    M.addColorStop(1, G ? "#050d31dd" : "#111c2ade"),
    (H.fillStyle = M),
    H.fillRect(0, 1040, 1024, 496),
    J.surface && J.surface !== "prism")
  ) {
    ;(H.save(),
      (H.globalCompositeOperation = "screen"),
      (H.lineWidth = 1.2),
      (H.strokeStyle = G ? "#ce48892d" : "#97acbe25"))
    for (let _ of [-1, 1])
      for (let O = 0; O < 5; O++) {
        H.beginPath()
        for (let U = 160; U < 1300; U += 4) {
          let R =
            512 +
            _ *
              (358 +
                O * 31 +
                Math.sin(U * 0.009 + O * 0.75) * 24 +
                Math.sin(U * 0.019 + O * 0.31) * 12)
          if (U === 160) H.moveTo(R, U)
          else H.lineTo(R, U)
        }
        H.stroke()
      }
    H.restore()
  }
  return Y
}
function j$($, J, Q, q, W = "Arial") {
  $.font = `500 ${Q}px ${W}`
  let Y = $.measureText(J).width
  $.font = `500 ${Math.min(Q, (Q * q) / Math.max(1, Y))}px ${W}`
}
function xQ($) {
  let J = $.trim().toLocaleUpperCase().split(/\s+/)
  if ($.length <= 19 || J.length === 1) return [J.join(" ")]
  let Q = 1,
    q = Number.POSITIVE_INFINITY
  for (let W = 1; W < J.length; W++) {
    let Y = Math.abs(J.slice(0, W).join(" ").length - J.slice(W).join(" ").length)
    if (Y < q) ((q = Y), (Q = W))
  }
  return [J.slice(0, Q).join(" "), J.slice(Q).join(" ")]
}
function nQ($, J) {
  if ($.document) return ZQ($, J)
  if ($.design === "andes") return JQ($)
  if ($.edition) return NQ($)
  let Q = document.createElement("canvas")
  ;((Q.width = 1024), (Q.height = 1536))
  let q = Q.getContext("2d")
  if (!q) throw Error("No se pudo preparar la tipografía.")
  let W = q.createLinearGradient(65, 0, 960, 0)
  for (let [G, M] of [
    [0, "#e0dcef"],
    [0.25, "#ecf1ea"],
    [0.5, "#cdddee"],
    [0.75, "#e5d5e9"],
    [1, "#d9e9ec"],
  ])
    W.addColorStop(G, M)
  let Y = J?.surface && J.surface !== "prism",
    H = J?.filter === "thermal"
  if (((q.fillStyle = Y ? "#e8eaf0" : W), (q.textAlign = "center"), (q.letterSpacing = "2px"), !Y))
    (j$(q, $.eventName, 25, 820), q.fillText($.eventName, 512, 135))
  ;(q.save(),
    (q.strokeStyle = Y ? "#d7e2ef" : "#dfdaed"),
    (q.globalAlpha = 0.7),
    F1(q, $.signature, 901, 214, 35),
    q.restore())
  let X = xQ($.name)
  if (
    (X.forEach((G, M) => {
      ;(j$(
        q,
        G,
        X.length === 1 ? (Y ? 112 : 118) : 80,
        Y ? 850 : 860,
        J?.recipe ? E1[J.recipe.heading] : "Arial",
      ),
        q.fillText(G, 512, X.length === 1 ? 1298 : 1215 + M * 92))
    }),
    (q.fillStyle = J?.recipe ? J.recipe.palette[2] : H ? "#ff704c" : Y ? "#bfcbd8" : W),
    (q.letterSpacing = Y ? "15px" : "6px"),
    j$(q, ($.metadata?.roleLabel || "Living Prism").toLocaleUpperCase(), 31, 850),
    q.fillText(($.metadata?.roleLabel || "Living Prism").toLocaleUpperCase(), 512, 1380),
    (q.letterSpacing = "1px"),
    (q.fillStyle = Y ? "#b8bdcd" : W),
    j$(q, $.organization ?? "", Y ? 22 : 26, 830),
    q.fillText($.organization ?? "", 512, 1427),
    Y)
  ) {
    ;((q.globalAlpha = 0.65),
      (q.textAlign = "left"),
      j$(q, $.eventName, 16, 700),
      q.fillText($.eventName, 120, 1480),
      (q.strokeStyle = H ? "#f7647788" : "#a3b9d49e"),
      (q.lineWidth = 1.5))
    for (let G of [64, 960])
      for (let M of [90, 1450])
        (q.beginPath(),
          q.moveTo(G - 24, M),
          q.lineTo(G + 24, M),
          q.moveTo(G, M - 24),
          q.lineTo(G, M + 24),
          q.stroke())
  }
  if (
    ((q.textAlign = "right"),
    j$(q, `№ ${String($.number).padStart(3, "0")}`, 23, 240),
    q.fillText(`№ ${String($.number).padStart(3, "0")}`, 920, 1480),
    (q.fillStyle = /^#[0-9a-f]{6}$/i.test($.accentColor ?? "")
      ? ($.accentColor ?? "#cee6f0")
      : "#cee6f0"),
    !Y)
  )
    q.fillRect(105, 1470, 66, 3)
  return Q
}
async function dQ($, J) {
  let Q = await fetch($, {
    signal: J ? AbortSignal.any([J, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
  })
  if (!Q.ok) throw Error("No se pudo cargar el retrato.")
  return createImageBitmap(await Q.blob())
}
function WW($, J) {
  return new Promise((Q, q) => {
    let W = () => q(new DOMException("Aborted", "AbortError"))
    if (J?.aborted) return W()
    J?.addEventListener("abort", W, { once: !0 })
    try {
      $.toBlob((Y) => {
        if ((J?.removeEventListener("abort", W), J?.aborted)) W()
        else if (Y) Q(Y)
        else q(Error("No se pudo exportar el badge."))
      }, "image/png")
    } catch (Y) {
      ;(J?.removeEventListener("abort", W), q(Y))
    }
  })
}
async function HW($, J, Q, q, W = "front") {
  let Y = W === "front" || J.document ? await dQ(J.portraitUrl, q) : void 0,
    H
  try {
    if (((H = await a7(J, q)), q?.aborted)) throw new DOMException("Aborted", "AbortError")
    if (["laminated", "acrylic"].includes(o7(J.document) ?? "")) {
      pQ($, d$(J, W, Y, H))
      return
    }
    if (J.document?.product === "card") {
      ;(($.width = 1200), ($.height = 756))
      let O = $.getContext("2d")
      if (!O) throw Error("Could not prepare the card.")
      ;(O.clearRect(0, 0, $.width, $.height),
        O.save(),
        O.beginPath(),
        O.roundRect(0, 0, 1200, 756, 48),
        O.clip(),
        O.drawImage(d$(J, W, Y, H), 0, 0),
        O.restore())
      return
    }
    ;(($.width = 1080), ($.height = 1440))
    let X = $.getContext("2d")
    if (!X) throw Error("No se pudo preparar la imagen.")
    let G = Q.surface && Q.surface !== "prism",
      M = Q.surface === "chrome",
      _ = Q.filter === "thermal"
    if (
      ((X.fillStyle =
        J.design === "andes" || J.edition
          ? "#050406"
          : !G && Q.finish === "obsidian"
            ? "#0e0f12"
            : !G && Q.finish === "opal"
              ? "#ece8f0"
              : "#efeee9"),
      X.fillRect(0, 0, 1080, 1440),
      X.save(),
      (X.shadowColor = "#15222d45"),
      (X.shadowBlur = 55),
      (X.shadowOffsetY = 25),
      (X.fillStyle = G ? (_ && !M ? "#d65770" : "#a1aab5") : "#819dab"),
      X.beginPath(),
      X.roundRect(158, 112, 764, 1160, 48),
      X.fill(),
      X.restore(),
      X.save(),
      X.beginPath(),
      X.roundRect(166, 120, 748, 1144, 40),
      X.clip(),
      Y && W === "front")
    ) {
      X.drawImage(lQ(Y, Q, !0, J, H), 166, 120, 748, 1144)
      let O = X.createLinearGradient(166, 120, 914, 1264)
      if (
        (O.addColorStop(0, M ? "#edf6ffaa" : G ? "#ffffff08" : "#b7e1f078"),
        O.addColorStop(0.3, M ? "#d2e3ff30" : "#f1e0fc08"),
        O.addColorStop(0.6, M ? "#08132255" : "#91b5d708"),
        O.addColorStop(0.78, M ? "#e9f4ff88" : "#ffffff00"),
        O.addColorStop(1, M ? "#8c9aad22" : "#dae5d912"),
        X.save(),
        Q.recipe)
      )
        X.globalAlpha = 1 - Q.recipe.material.roughness * 0.8
      if (((X.fillStyle = O), !J.document)) X.fillRect(166, 120, 748, 1144)
      if ((X.restore(), M && !J.document)) {
        let U = X.createLinearGradient(0, 860, 0, 1130)
        ;(U.addColorStop(0, "#0a122000"),
          U.addColorStop(1, "#0a1220dd"),
          (X.fillStyle = U),
          X.fillRect(166, 860, 748, 404))
      }
      X.drawImage(nQ(J, Q), 166, 120, 748, 1144)
    } else X.drawImage(yQ(J, Q, Y, H), 166, 120, 748, 1144)
    if ((X.restore(), Q.recipe)) {
      let O = X.createLinearGradient(164, 118, 916, 1266)
      ;(Q.recipe.palette.forEach((U, R) => {
        O.addColorStop(R / 2, U)
      }),
        (X.strokeStyle = O),
        (X.lineWidth = 3 + Q.recipe.material.iridescence * 6),
        X.beginPath(),
        X.roundRect(160, 114, 760, 1156, 44),
        X.stroke())
    }
    ;((X.strokeStyle = G && _ && !M ? "#fc7046aa" : "#e2f5fb99"),
      (X.lineWidth = 3),
      X.beginPath(),
      X.roundRect(164, 118, 752, 1148, 44),
      X.stroke(),
      (X.fillStyle = G ? "#03060d" : "#dfe6e5"),
      X.beginPath(),
      X.roundRect(460, 150, 160, 15, 10),
      X.fill())
  } finally {
    ;(Y?.close(), t7(H))
  }
}
export {
  V as da,
  N5 as ea,
  E5 as fa,
  E0 as ga,
  R5 as ha,
  I5 as ia,
  P5 as ja,
  G9 as ka,
  O9 as la,
  y5 as ma,
  p5 as na,
  lY as oa,
  o7 as pa,
  oY as qa,
  a7 as ra,
  t7 as sa,
  iY as ta,
  d$ as ua,
  aY as va,
  tY as wa,
  yQ as xa,
  QW as ya,
  qW as za,
  lQ as Aa,
  nQ as Ba,
  dQ as Ca,
  WW as Da,
  HW as Ea,
}
