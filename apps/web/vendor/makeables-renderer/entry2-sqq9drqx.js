import { Va as xJ, Wa as c1 } from "./entry2-73q8pw6v.js"
class OZ extends Error {
  code
  severity
  fix
  where
  cause
  detail
  constructor(Z) {
    super(Z.message, { cause: Z.cause })
    ;((this.name = "VGPUError"),
      (this.code = Z.code),
      (this.severity = Z.severity ?? "error"),
      (this.fix = Z.fix),
      (this.where = Z.where),
      (this.cause = Z.cause),
      (this.detail = Z.detail))
  }
}
class h extends OZ {
  constructor(Z) {
    super({ ...Z, severity: "error" })
    this.name = "ValidationError"
  }
}
function p1(Z) {
  return new OZ({
    code: "VGPU-FEATURE-UNSUPPORTED",
    message: `Adapter does not support requested feature(s): ${Z.map(($) => `"${$}"`).join(", ")}.`,
    fix: "Remove the unsupported name(s) from init({ requiredFeatures: [...] }) or run on an adapter that supports them; gate optional code paths on device.features after init.",
    where: "init",
  })
}
function f0(Z, $) {
  if (!Z) return
  let J = ($ ?? []).filter((X) => !Z.has(X))
  if (J.length) throw p1(J)
}
var kJ = {
  map_read: 1,
  map_write: 2,
  copy_src: 4,
  copy_dst: 8,
  index: 16,
  vertex: 32,
  uniform: 64,
  storage: 128,
  indirect: 256,
  query_resolve: 512,
}
function r(Z) {
  let $ = globalThis.GPUBufferUsage
  return Z.reduce((J, X) => J | fJ(X, $), 0)
}
function fJ(Z, $) {
  let J = Z.toUpperCase()
  return $?.[J] ?? kJ[Z]
}
function b0() {
  return globalThis.GPUMapMode?.READ ?? 1
}
var bJ = { copy_src: 1, copy_dst: 2, texture_binding: 4, storage_binding: 8, render_attachment: 16 }
function d1(Z) {
  let $ = globalThis.GPUTextureUsage
  return Z.reduce((J, X) => J | yJ(X, $), 0)
}
function yJ(Z, $) {
  let J = Z.toUpperCase()
  return $?.[J] ?? bJ[Z]
}
function sZ(Z) {
  return "__vgpuMockBytes" in Z
}
function y0(Z) {
  return "__vgpuMockBytes" in Z
}
var vJ = 1
function a(Z) {
  return Object.freeze({ kind: Z, id: vJ++ })
}
class l {
  callbacks = new Set()
  destroyed = !1
  onDestroy(Z, $) {
    if (this.destroyed)
      return (
        $(Z),
        () => {
          return
        }
      )
    return (
      this.callbacks.add($),
      () => {
        this.callbacks.delete($)
      }
    )
  }
  emit(Z) {
    if (this.destroyed) return !1
    this.destroyed = !0
    let $ = [...this.callbacks]
    this.callbacks.clear()
    for (let J of $) J(Z)
    return !0
  }
}
class g {
  device
  gpu
  options
  ownership
  destroySignal = new l()
  identity = a("buffer")
  destroyed = !1
  constructor(Z, $, J, X = "owned") {
    ;((this.device = Z),
      (this.gpu = $),
      (this.options = J),
      (this.ownership = X),
      Object.defineProperty(this, "assertUsable", { value: (Y) => this.#Z(Y) }))
  }
  get resourceIdentity() {
    return this.identity
  }
  onDestroy(Z) {
    return this.destroySignal.onDestroy(this, Z)
  }
  #Z(Z = "Buffer") {
    if (this.destroyed)
      throw new h({
        code: "VGPU-BUFFER-DISPOSED",
        message: "Buffer is destroyed.",
        where: Z,
        fix: "Wrap or create a live GPUBuffer before using it.",
      })
    this.device.assertUsable(Z)
  }
  write(Z, $ = 0) {
    if ((this.#Z("Buffer.write"), this.ownership === "external"))
      this.validateExternalOperation("write", $, Z.byteLength, "copy_dst")
    try {
      this.device.queue.writeBuffer(this.gpu, $, Z)
    } catch (J) {
      if (this.ownership !== "external") throw J
      throw rZ("Buffer.write", "The external GPUBuffer rejected the write operation.", J)
    }
  }
  async read(Z, $ = 0) {
    if ((this.#Z("Buffer.read"), this.ownership === "external"))
      this.validateExternalOperation("read", $, Z, "copy_src")
    try {
      let J = await this.device.readback.read(this.gpu, Z, $)
      return (this.#Z("Buffer.read"), J)
    } catch (J) {
      if (J instanceof h || this.ownership !== "external") throw J
      throw rZ("Buffer.read", "The external GPUBuffer rejected the read operation.", J)
    }
  }
  destroy() {
    if (this.destroyed) return
    if (
      ((this.destroyed = !0),
      this.destroySignal.emit(this),
      this.ownership === "owned" && !sZ(this.gpu))
    )
      this.gpu.destroy()
  }
  dispose() {
    this.destroy()
  }
  validateExternalOperation(Z, $, J, X) {
    if (!(
      Number.isSafeInteger($) &&
      $ >= 0 &&
      $ % 4 === 0 &&
      Number.isSafeInteger(J) &&
      J >= 0 &&
      J % 4 === 0 &&
      $ <= this.options.size &&
      J <= this.options.size - $
    ))
      throw rZ(
        `Buffer.${Z}`,
        "External buffer offsets and lengths must be non-negative, 4-byte aligned, and within the buffer size.",
      )
    if ((this.gpu.usage & r([X])) === 0)
      throw rZ(`Buffer.${Z}`, `External buffer is missing ${X.toUpperCase()} usage.`)
  }
}
function rZ(Z, $, J) {
  return new h({
    code: "VGPU-EXTERNAL-BUFFER-VALIDATION",
    message: $,
    where: Z,
    cause: J,
    fix: "Use a buffer with the required usage flags and an aligned in-range operation.",
  })
}
function v0(Z) {
  if (cJ(Z)) throw uJ()
  let $ = { version: 1, mappings: [] },
    J = {
      version: 1,
      modules: [{ path: "<runtime>", text: Z }],
      diagnostics: [],
      sourceMap: $,
      cacheKey: gJ(Z),
    }
  return {
    kind: "wgsl",
    wgsl: Z,
    source: { text: Z, path: "<runtime>", imports: [] },
    ast: J,
    sourceMap: $,
    diagnostics: [],
    cacheKey: J.cacheKey,
    entryPoints: mJ(Z),
    stats: {
      lines: Z.split(/\r?\n/).length,
      bytes: new TextEncoder().encode(Z).byteLength,
      bindGroups: 0,
    },
  }
}
function gJ(Z) {
  let $ = 2166136261
  for (let J = 0; J < Z.length; J++) $ = Math.imul($ ^ Z.charCodeAt(J), 16777619)
  return { default: `vgpu-wgsl-1:${($ >>> 0).toString(16).padStart(8, "0")}` }
}
function mJ(Z) {
  let $ = [],
    J = /@(vertex|fragment|compute)\s+fn\s+([A-Za-z_][A-Za-z0-9_]*)/g
  for (let X of Z.matchAll(J)) $.push(X[2])
  return $
}
function cJ(Z) {
  let $ = Z.replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .trimStart()
  return $.startsWith("import ") || $.startsWith("import{")
}
function uJ() {
  let Z = Error(
    "Runtime WGSL strings cannot contain import statements. Use a build-time loader or @vgpu/wgsl/runtime.",
  )
  return (
    (Z.name = "VGPUWGSLRuntimeImportError"),
    (Z.code = "VGPU-WGSL-RUNTIME-IMPORT"),
    (Z.severity = "error"),
    (Z.source = "wgsl"),
    Z
  )
}
var l1 = new Set([
    "alias",
    "break",
    "case",
    "const",
    "const_assert",
    "continue",
    "continuing",
    "default",
    "diagnostic",
    "discard",
    "else",
    "enable",
    "false",
    "fn",
    "for",
    "if",
    "let",
    "loop",
    "override",
    "requires",
    "return",
    "struct",
    "switch",
    "true",
    "var",
    "while",
  ]),
  o1 = new Set(["import", "export", "from", "as"]),
  aZ = new Set([...l1, ...o1]),
  i1 = new Set([
    "NULL",
    "Self",
    "abstract",
    "active",
    "alignas",
    "alignof",
    "as",
    "asm",
    "asm_fragment",
    "async",
    "attribute",
    "auto",
    "await",
    "become",
    "cast",
    "catch",
    "class",
    "co_await",
    "co_return",
    "co_yield",
    "coherent",
    "column_major",
    "common",
    "compile",
    "compile_fragment",
    "concept",
    "const_cast",
    "consteval",
    "constexpr",
    "constinit",
    "crate",
    "debugger",
    "decltype",
    "delete",
    "demote",
    "demote_to_helper",
    "do",
    "dynamic_cast",
    "enum",
    "explicit",
    "export",
    "extends",
    "extern",
    "external",
    "fallthrough",
    "filter",
    "final",
    "finally",
    "friend",
    "from",
    "fxgroup",
    "get",
    "goto",
    "groupshared",
    "highp",
    "impl",
    "implements",
    "import",
    "inline",
    "instanceof",
    "interface",
    "layout",
    "lowp",
    "macro",
    "macro_rules",
    "match",
    "mediump",
    "meta",
    "mod",
    "module",
    "move",
    "mut",
    "mutable",
    "namespace",
    "new",
    "nil",
    "noexcept",
    "noinline",
    "nointerpolation",
    "non_coherent",
    "noncoherent",
    "noperspective",
    "null",
    "nullptr",
    "of",
    "operator",
    "package",
    "packoffset",
    "partition",
    "pass",
    "patch",
    "pixelfragment",
    "precise",
    "precision",
    "premerge",
    "priv",
    "protected",
    "pub",
    "public",
    "readonly",
    "ref",
    "regardless",
    "register",
    "reinterpret_cast",
    "require",
    "resource",
    "restrict",
    "self",
    "set",
    "shared",
    "sizeof",
    "smooth",
    "snorm",
    "static",
    "static_assert",
    "static_cast",
    "std",
    "subroutine",
    "super",
    "target",
    "template",
    "this",
    "thread_local",
    "throw",
    "trait",
    "try",
    "type",
    "typedef",
    "typeid",
    "typename",
    "typeof",
    "union",
    "unless",
    "unorm",
    "unsafe",
    "unsized",
    "use",
    "using",
    "varying",
    "virtual",
    "volatile",
    "wgsl",
    "where",
    "with",
    "writeonly",
    "yield",
  ]),
  n1 = new Set(["binding_array"])
var s1 = r(["copy_dst", "map_read"])
class g0 {
  device
  constructor(Z) {
    this.device = Z
  }
  async read(Z, $, J) {
    if (sZ(Z)) return Z.__vgpuMockBytes.slice(J, J + $).buffer
    let X = this.device.createBuffer({ size: $, usage: s1 })
    try {
      let Y = this.device.createCommandEncoder()
      ;(Y.copyBufferToBuffer(Z, J, X, 0, $),
        this.device.queue.submit([Y.finish()]),
        await X.mapAsync(b0()))
      let Q = X.getMappedRange().slice(0)
      return (r1(X), Q)
    } finally {
      a1(X)
    }
  }
  async readTexture(Z, $, J) {
    let [X, Y] = $,
      Q = kZ(J, "Readback.readTexture"),
      H = Q.bytesPerPixel,
      W = pJ(X * H, 256),
      q = W * Y,
      K = this.device.createBuffer({ size: q, usage: s1 }),
      _
    try {
      let N = this.device.createCommandEncoder()
      ;(N.copyTextureToBuffer(
        { texture: Z },
        { buffer: K, bytesPerRow: W, rowsPerImage: Y },
        { width: X, height: Y },
      ),
        this.device.queue.submit([N.finish()]),
        await K.mapAsync(b0()))
      let F = new Uint8Array(K.getMappedRange())
      _ = new Uint8Array(X * Y * H)
      for (let M = 0; M < Y; M++) {
        let D = M * W,
          T = M * X * H
        _.set(F.subarray(D, D + X * H), T)
      }
      r1(K)
    } finally {
      a1(K)
    }
    if (Q.swizzle === "bgra-to-rgba") $8(_)
    return _
  }
  destroy() {}
}
function r1(Z) {
  try {
    Z.unmap()
  } catch {}
}
function a1(Z) {
  try {
    Z.destroy()
  } catch {}
}
function pJ(Z, $) {
  return Math.ceil(Z / $) * $
}
var t1 = {
  r8unorm: { bytesPerPixel: 1, components: 1, componentType: "unorm8" },
  rg8unorm: { bytesPerPixel: 2, components: 2, componentType: "unorm8" },
  rgba8unorm: { bytesPerPixel: 4, components: 4, componentType: "unorm8" },
  "rgba8unorm-srgb": { bytesPerPixel: 4, components: 4, componentType: "unorm8" },
  bgra8unorm: { bytesPerPixel: 4, components: 4, componentType: "unorm8", swizzle: "bgra-to-rgba" },
  "bgra8unorm-srgb": {
    bytesPerPixel: 4,
    components: 4,
    componentType: "unorm8",
    swizzle: "bgra-to-rgba",
  },
  r16float: { bytesPerPixel: 2, components: 1, componentType: "float16" },
  rg16float: { bytesPerPixel: 4, components: 2, componentType: "float16" },
  rgba16float: { bytesPerPixel: 8, components: 4, componentType: "float16" },
  r32float: { bytesPerPixel: 4, components: 1, componentType: "float32" },
  rg32float: { bytesPerPixel: 8, components: 2, componentType: "float32" },
  rgba32float: { bytesPerPixel: 16, components: 4, componentType: "float32" },
}
function kZ(Z, $) {
  let J = t1[Z]
  if (J) return J
  throw new h({
    code: "VGPU-CORE-UNSUPPORTED-FORMAT",
    message: `Texture.read does not support format ${Z}. Supported formats: ${Object.keys(t1).join(", ")}.`,
    where: $,
  })
}
function e1(Z, $, J = "Texture.readFloats") {
  let X = kZ($, J),
    Y = X.bytesPerPixel / X.components,
    Q = Math.floor(Z.byteLength / Y),
    H = new Float32Array(Q),
    W = new DataView(Z.buffer, Z.byteOffset, Z.byteLength)
  for (let q = 0; q < Q; q++)
    if (X.componentType === "unorm8") H[q] = W.getUint8(q) / 255
    else if (X.componentType === "float16") H[q] = dJ(W.getUint16(q * 2, !0))
    else H[q] = W.getFloat32(q * 4, !0)
  return H
}
function dJ(Z) {
  let $ = Z & 32768 ? -1 : 1,
    J = (Z >> 10) & 31,
    X = Z & 1023
  if (J === 0) return $ * X * 0.00000005960464477539063
  if (J === 31) return X === 0 ? $ * Number.POSITIVE_INFINITY : Number.NaN
  return $ * (X + 1024) * 2 ** (J - 25)
}
function Z8(Z, $, J) {
  let X = Z.slice(0, $[0] * $[1] * J.bytesPerPixel)
  if (J.swizzle === "bgra-to-rgba") $8(X)
  return X
}
function $8(Z) {
  for (let $ = 0; $ < Z.length; $ += 4) {
    let J = Z[$]
    ;((Z[$] = Z[$ + 2]), (Z[$ + 2] = J))
  }
}
function J8(Z) {
  return { size: Z, usage: r(["copy_src", "copy_dst"]) }
}
class m0 {
  gpu
  guard
  constructor(
    Z,
    $ = () => {
      return
    },
  ) {
    ;((this.gpu = Z), (this.guard = $))
  }
  writeBuffer(Z, $, J) {
    ;(this.guard("Queue.writeBuffer"), this.gpu.writeBuffer(Z, $, J))
  }
  async flush() {
    ;(this.guard("Queue.flush"), await this.gpu.onSubmittedWorkDone?.(), this.guard("Queue.flush"))
  }
}
class c0 {
  gpu
  resolved
  constructor(Z, $) {
    ;((this.gpu = Z), (this.resolved = $))
  }
  dispose() {}
  get kind() {
    return this.resolved.kind
  }
  get source() {
    return this.resolved.source
  }
  get code() {
    return this.resolved.wgsl
  }
  get entryPoints() {
    return this.resolved.entryPoints
  }
  get stats() {
    return this.resolved.stats
  }
}
var lJ = Symbol.for("vgpu/Texture"),
  oJ = Symbol.for("vgpu/Texture/resizeLock")
class c {
  device
  ownership;
  [lJ] = !0
  destroySignal = new l()
  identity = a("texture")
  currentGpu
  currentOptions
  defaultView = null
  resizeLock
  destroyed = !1
  constructor(Z, $, J, X = "owned") {
    ;((this.device = Z),
      (this.ownership = X),
      (this.currentGpu = $),
      (this.currentOptions = J),
      Object.defineProperty(this, oJ, {
        value: (Y) => {
          this.resizeLock = Y
        },
      }))
  }
  get gpu() {
    return this.currentGpu
  }
  get options() {
    return this.currentOptions
  }
  get size() {
    return this.options.size
  }
  get format() {
    return this.options.format
  }
  get usage() {
    return this.options.usage
  }
  get mipLevelCount() {
    return this.options.mipLevelCount ?? 1
  }
  get sampleCount() {
    return this.options.sampleCount ?? 1
  }
  get dimension() {
    return this.options.dimension ?? "2d"
  }
  get viewFormats() {
    return this.options.viewFormats ?? []
  }
  get label() {
    return this.options.label
  }
  get resourceIdentity() {
    return this.identity
  }
  onDestroy(Z) {
    return this.destroySignal.onDestroy(this, Z)
  }
  get view() {
    return (this.assertAlive(), (this.defaultView ??= this.createView()), this.defaultView)
  }
  createView(Z) {
    return (this.assertAlive("Texture.createView"), this.gpu.createView(Z))
  }
  resize(Z) {
    if ((this.assertAlive(), this.ownership === "external"))
      throw new h({
        code: "VGPU-CORE-EXTERNAL-TEXTURE",
        message: "Texture wraps an externally owned GPUTexture and cannot be resized.",
        where: "Texture.resize",
      })
    if (this.resizeLock)
      throw new h({
        code: "VGPU-CORE-TEXTURE-RESIZE-LOCKED",
        message: this.resizeLock,
        where: "Texture.resize",
      })
    let $ = this.options.size[2] ?? 1,
      J = Z[2] ?? $
    if (this.options.size[0] === Z[0] && this.options.size[1] === Z[1] && $ === J) return !1
    let X = Z[2] === void 0 && this.options.size[2] === void 0 ? [Z[0], Z[1]] : [Z[0], Z[1], J],
      Y = { ...this.options, size: X },
      Q = this.gpu
    return (
      (this.currentGpu = this.device.gpu.createTexture(u0(Y))),
      (this.currentOptions = Y),
      (this.defaultView = null),
      Q.destroy(),
      !0
    )
  }
  async read() {
    this.assertAlive("Texture.read")
    let Z = kZ(this.options.format, "Texture.read")
    if (y0(this.gpu)) return Z8(this.gpu.__vgpuMockBytes, this.options.size, Z)
    let $ = await this.device.readback.readTexture(this.gpu, this.options.size, this.options.format)
    return (this.assertAlive("Texture.read"), $)
  }
  async readFloats() {
    return (
      kZ(this.options.format, "Texture.readFloats"),
      e1(await this.read(), this.options.format)
    )
  }
  destroy() {
    if (this.destroyed) return
    if (
      ((this.destroyed = !0),
      (this.defaultView = null),
      this.destroySignal.emit(this),
      this.ownership === "external")
    )
      return
    if (!y0(this.gpu)) this.gpu.destroy()
  }
  dispose() {
    this.destroy()
  }
  assertAlive(Z = "Texture") {
    if (this.destroyed)
      throw new h({
        code: "VGPU-CORE-TEXTURE-DESTROYED",
        message: "Texture is destroyed",
        where: Z,
      })
    this.device.assertUsable?.(Z)
  }
}
function u0(Z) {
  let $ = {
    label: Z.label,
    size: { width: Z.size[0], height: Z.size[1], depthOrArrayLayers: Z.size[2] ?? 1 },
    format: Z.format,
    usage: d1(Z.usage),
  }
  if (Z.mipLevelCount !== void 0) $.mipLevelCount = Z.mipLevelCount
  if (Z.sampleCount !== void 0) $.sampleCount = Z.sampleCount
  if (Z.dimension !== void 0) $.dimension = Z.dimension
  if (Z.viewFormats !== void 0) $.viewFormats = [...Z.viewFormats]
  return $
}
class tZ {
  gpu
  adapterInfo
  queue
  readback
  isCompatibilityMode
  scopes = []
  ownership
  state = "alive"
  lossInfo
  observeLoss = !0
  constructor(Z, $ = null, J = "owned", X = {}) {
    ;((this.gpu = Z),
      (this.adapterInfo = $),
      Object.defineProperty(this, "assertUsable", { value: (H) => this.#Z(H) }),
      (this.ownership = typeof J === "string" ? J : "owned"))
    let Y = typeof J === "string" ? X : J
    ;((this.isCompatibilityMode = Y.isCompatibilityMode ?? !1),
      (this.queue = new m0(Z.queue, (H) => this.#Z(H))),
      (this.readback = new g0(Z)))
    let Q = Z.lost
    if (Q && typeof Q.then === "function")
      Promise.resolve(Q).then(
        (H) => {
          if (!this.observeLoss || this.state !== "alive") return
          ;((this.lossInfo = H), (this.state = "lost"))
        },
        () => {
          return
        },
      )
  }
  get limits() {
    return (this.#Z("Device.limits"), this.gpu.limits)
  }
  get features() {
    return (this.#Z("Device.features"), this.gpu.features)
  }
  createShader(Z) {
    this.#Z("Device.createShader")
    let $ = typeof Z === "string" ? v0(Z) : Z
    return new c0(this.gpu.createShaderModule({ code: $.wgsl }), $)
  }
  createTexture(Z) {
    return (this.#Z("Device.createTexture"), new c(this, this.gpu.createTexture(u0(Z)), Z))
  }
  createBuffer(Z) {
    this.#Z("Device.createBuffer")
    let $ = iJ(Z)
    if ($) this.captureError($)
    let J = $ ? J8(Math.max(4, Z.size || 4)) : nJ(Z)
    return new g(this, this.gpu.createBuffer(J), Z)
  }
  wrapBuffer(Z) {
    if ((this.#Z("Device.wrapBuffer"), !rJ(Z)))
      throw new h({
        code: "VGPU-EXTERNAL-BUFFER-INVALID",
        message: "Device.wrapBuffer requires a GPUBuffer with finite size and usage properties.",
        where: "Device.wrapBuffer",
        fix: "Pass a live GPUBuffer created for this GPUDevice.",
      })
    let $ = { size: Z.size, usage: tJ(Z.usage), ...(Z.label ? { label: Z.label } : {}) }
    return new g(this, Z, $, "external")
  }
  pushErrorScope(Z) {
    ;(this.#Z("Device.pushErrorScope"), this.scopes.push([]), this.gpu.pushErrorScope?.(Z))
  }
  async popErrorScope() {
    this.#Z("Device.popErrorScope")
    let Z = this.scopes.pop(),
      $ = await this.gpu.popErrorScope?.()
    return (this.#Z("Device.popErrorScope"), Z?.[0] ?? sJ($) ?? null)
  }
  #Z(Z) {
    if (this.state === "alive") return
    if (this.state === "disposed")
      throw new h({
        code: "VGPU-DEVICE-DISPOSED",
        message: "The GPU device wrapper has been disposed.",
        where: Z,
        fix: "Create a new Gpu instance before performing more work.",
      })
    let $ = this.lossInfo?.reason,
      J = this.lossInfo?.message
    throw new h({
      code: "VGPU-DEVICE-LOST",
      message: `The GPU device was lost${$ ? ` (${$})` : ""}${J ? `: ${J}` : "."}`,
      where: Z,
      cause: this.lossInfo,
    })
  }
  destroy() {
    if (this.state === "disposed") return
    let Z = this.state === "lost"
    if (
      ((this.state = "disposed"),
      (this.observeLoss = !1),
      (this.scopes.length = 0),
      this.readback.destroy(),
      this.ownership === "owned" && !Z)
    )
      this.gpu.destroy()
  }
  dispose() {
    this.destroy()
  }
  captureError(Z) {
    let $ = this.scopes.at(-1)
    if ($) $.push(Z)
    else throw Z
  }
}
function iJ(Z) {
  if (!Number.isFinite(Z.size) || Z.size <= 0) return X8("Buffer size must be greater than zero.")
  if (Z.usage.length === 0) return X8("Buffer usage must not be empty.")
  return null
}
function X8(Z) {
  return new h({ code: "VGPU-CORE-INVALID-USAGE", message: Z, where: "Device.createBuffer" })
}
function nJ(Z) {
  return { label: Z.label, size: Z.size, usage: r(Z.usage) }
}
function sJ(Z) {
  if (!Z) return null
  return new h({
    code: "VGPU-CORE-VALIDATION",
    message: Z.message,
    where: "GPUDevice.popErrorScope",
    cause: Z,
  })
}
function rJ(Z) {
  if ((typeof Z !== "object" && typeof Z !== "function") || Z === null) return !1
  let $ = Z
  return (
    Number.isSafeInteger($.size) &&
    ($.size ?? -1) >= 0 &&
    Number.isSafeInteger($.usage) &&
    ($.usage ?? -1) >= 0 &&
    typeof $.destroy === "function"
  )
}
var aJ = [
  "map_read",
  "map_write",
  "copy_src",
  "copy_dst",
  "index",
  "vertex",
  "uniform",
  "storage",
  "indirect",
  "query_resolve",
]
function tJ(Z) {
  return aJ.filter(($) => (Z & r([$])) !== 0)
}
var Y8 = new WeakMap(),
  eJ = new WeakMap()
function p0(Z, $) {
  return (Y8.set(Z, Z9($)), Z)
}
function $Z(Z) {
  return Y8.get(Z)
}
function eZ(Z) {
  return eJ.get(Z)
}
function Z9(Z) {
  return { entries: Z.entries.map(($) => ({ ...$ })) }
}
class z extends OZ {}
function Q8(Z, $, J, X, Y, Q) {
  let H = $ === "vertex" ? "Vertex" : "Fragment",
    W = $ === "vertex" ? "VERTEX" : "FRAGMENT",
    q = `maxStorageBuffersIn${H}Stage`
  return new z({
    code: `VGPU-LIMIT-STORAGE-${W}`,
    message: `${H} entry '${J}' in '${Z}' uses ${X} storage buffer(s), but device limit ${q} is ${Y}.`,
    fix:
      $ === "vertex"
        ? `Request init({ requiredLimits: { ${q}: ${X} } }) if the adapter supports it, or move vertex data to geometry(gpu, ...) vertex streams.`
        : `Request init({ requiredLimits: { ${q}: ${X} } }) if the adapter supports it, or reduce fragment storage buffers.`,
    where: `${Z}.pipelineLayout`,
    detail: {
      stage: $,
      entryPoint: J,
      count: X,
      limit: Y,
      bindings: Q.map(({ name: K, group: _, binding: N }) => ({ name: K, group: _, binding: N })),
    },
  })
}
function H8(Z, $, J, X, Y) {
  return new z({
    code: "VGPU-SET-TEXTURE-FILTERABILITY",
    message: `${X} (${J}) cannot satisfy filtering texture '${$.name}' @group(${$.group}) @binding(${$.binding}).`,
    fix: "Use a filterable format; request float32-filterable for rgba32float when supported; or use textureLoad without a sampler.",
    where: `${Z}.set`,
    detail: {
      format: J,
      group: $.group,
      binding: $.binding,
      bindingName: $.name,
      resourceName: X,
      samplerName: Y?.name,
      samplerGroup: Y?.group,
      samplerBinding: Y?.binding,
    },
  })
}
function W8(Z, $) {
  let J = Y9(Z, $)
  return new z({
    code: "VGPU-R1-BINDING-NEVER-SET",
    message: `Unset \`${$.name}\` @group(${$.group}) @binding(${$.binding}) in '${Z}'. Fix: ${J}; or ${Z}.group(${$.group}, bindGroup).`,
    where: `${Z}.draw`,
  })
}
function d0(Z, $) {
  let J =
      $ === "lib" ? "lib-owned by its first JS set()" : "user-owned by its first resource set()",
    X =
      $ === "lib"
        ? `Fix: pass a resource from the start: wave.set({ ${Z}: new Uniform(gpu.device, { size: 4 }) }).`
        : `Fix: pass JS values from the first set(): wave.set({ ${Z}: jsValue }).`
  return new z({
    code: "VGPU-R1-OWNERSHIP-FLIP",
    message: `\`${Z}\` is ${J}; ownership cannot change. ${X}`,
    where: "set",
  })
}
function q8(Z, $) {
  return new z({
    code: "VGPU-R4-GROUP-CLAIMED",
    message: `group ${$} of '${Z}' is claimed; set() cannot update it.`,
    fix: `Call set() first, or build from ${Z}.layout(${$}); pass dynamic offsets to p.draw().`,
    where: `${Z}.set`,
  })
}
function K8(Z, $, J, X) {
  return new z({
    code: "VGPU-R4-GROUP-INCOMPATIBLE",
    message: `claimed group ${$} in '${Z}' is incompatible: ${J}.`,
    fix: `Build from ${Z}.layout(${$}, { dynamicOffsets? }) then call ${Z}.group(${$}, bindGroup).`,
    where: `${Z}.group`,
    cause: X,
  })
}
function o(Z, $, J) {
  return new z({
    code: "VGPU-R4-GROUP-VALIDATION",
    message: `WebGPU rejected claimed group ${$} in '${Z}'.`,
    fix: `Build from ${Z}.layout(${$}); pass offsets via p.draw(draw, { offsets: { ${$}: [...] } }).`,
    where: `${Z}.draw`,
    cause: J,
    detail: { drawLabel: Z, group: $ },
  })
}
function l0(Z, $) {
  return new z({
    code: "VGPU-BLEND-INVALID",
    message: `Invalid blend '${String($)}' in '${Z}'.`,
    fix: 'Use "alpha", "additive", "premultiplied", or { color, alpha? } components.',
    where: "draw",
  })
}
function o0(Z, $) {
  return new z({
    code: "VGPU-BLEND-CONSTANT-INVALID",
    message: `Invalid blendConstant in '${Z}': ${$}`,
    fix: 'Use [r, g, b, a] finite numbers with a blend whose color or alpha uses "constant"/"one-minus-constant"; omit it to keep the pass default (0, 0, 0, 0).',
    where: "draw",
  })
}
function i0(Z, $) {
  return new z({
    code: "VGPU-WRITEMASK-INVALID",
    message: `Invalid writeMask ${$} in '${Z}'.`,
    fix: "Use an array of r/g/b/a; omit it for all channels.",
    where: "draw",
  })
}
function Z0(Z, $, J = "draw") {
  return new z({
    code: "VGPU-COLORS-INVALID",
    message: `Invalid colors in '${Z}': ${$}`,
    fix: "Use one { blend?, writeMask? } or null entry per color attachment of the target, aligned by index; omit colors to apply the top-level blend/writeMask to every attachment.",
    where: J,
  })
}
function _8(Z, $) {
  return new z({
    code: "VGPU-CULL-INVALID",
    message: `Invalid cull '${String($)}' in '${Z}'.`,
    fix: 'Use "none", "front", or "back"; omit it for no culling.',
    where: "draw",
  })
}
function B8(Z, $) {
  return new z({
    code: "VGPU-FRONTFACE-INVALID",
    message: `Invalid frontFace '${String($)}' in '${Z}'.`,
    fix: 'Use "ccw" or "cw"; omit it for counter-clockwise.',
    where: "draw",
  })
}
function n0(Z, $) {
  return new z({
    code: "VGPU-UNCLIPPED-DEPTH-INVALID",
    message: `Invalid unclippedDepth in '${Z}': ${$}`,
    fix: 'Use a boolean. unclippedDepth: true needs the "depth-clip-control" device feature — request it with init({ requiredFeatures: ["depth-clip-control"] }) on an adapter that supports it. Omit the option to keep depth clipping.',
    where: "draw",
  })
}
function i(Z, $) {
  return new z({
    code: "VGPU-DEPTH-INVALID",
    message: `Invalid depth in '${Z}': ${$}`,
    fix: 'Use false or { write?, compare?, bias?, biasSlopeScale?, biasClamp? }; omit it for { write: true, compare: "less-equal" }.',
    where: "draw",
  })
}
function FZ(Z, $, J = "draw") {
  return new z({
    code: "VGPU-STENCIL-INVALID",
    message: `Invalid stencil in '${Z}': ${$}`,
    fix: `Use { front?, back?, readMask?, writeMask?, ref? } with GPUCompareFunction/GPUStencilOperation faces and u32 masks, against a target whose depth format has a stencil aspect (depth: "depth24plus-stencil8"); omit it for WebGPU's pass-through defaults.`,
    where: J,
  })
}
function fZ(Z, $, J = "draw") {
  return new z({
    code: "VGPU-MULTISAMPLE-INVALID",
    message: `Invalid multisample in '${Z}': ${$}`,
    fix: "Use { alphaToCoverage?, mask? }: alphaToCoverage needs a target created with msaa: true, and mask must be an integer in [0, 0xFFFFFFFF] (bits above the target's sampleCount are ignored). Omit multisample for full-coverage defaults.",
    where: J,
  })
}
function bZ(Z, $, J = "draw") {
  return new z({
    code: "VGPU-CONSTANTS-INVALID",
    message: `Invalid constants in '${Z}': ${$}`,
    fix: "Key WGSL `override` constants by name, or by the decimal string of N when the declaration has @id(N); values are finite numbers or booleans, converted to the override's WGSL type (bool/i32/u32/f32/f16). Every override without a default value must be provided. Omit constants to keep the WGSL defaults.",
    where: J,
  })
}
function VZ(Z, $, J = "draw") {
  return new z({
    code: "VGPU-ENTRY-INVALID",
    message: `Invalid entry in '${Z}': ${$}`,
    fix: "Name an entry point declared in the shader with the matching stage — { vertex?, fragment? } strings for draw, one @compute name string for compute. Omit entry (or a field) to use the first entry point of that stage.",
    where: J,
  })
}
function JZ(Z, $, J) {
  return new z({
    code: "VGPU-INDIRECT-INVALID",
    message: `Invalid indirect in '${Z}': ${$}`,
    fix: "Pass a storage buffer created with storage(gpu, bytes, { indirect: true }) — bare, or as { buffer, offset? } with a 4-aligned byte offset — sized so the GPU-read arguments fit: 16 bytes for drawIndirect, 20 for drawIndexedIndirect, 12 for dispatchWorkgroupsIndirect. Omit indirect to use CPU-side counts.",
    where: J,
  })
}
function N8() {
  return new z({
    code: "VGPU-PASS-PRESERVE-MSAA",
    message: "clear:false cannot preserve MSAA; use a non-MSAA target.",
    fix: "Use non-MSAA for accumulation.",
    where: "Frame.pass",
  })
}
function s0(
  Z,
  $ = "expected a number in [0, 1].",
  J = 'Use 1 (default), or 0 with depth: { compare: "greater" } for reversed-Z.',
) {
  return new z({
    code: "VGPU-PASS-CLEARDEPTH-INVALID",
    message: `clearDepth received ${String(Z)}; ${$}`,
    fix: J,
    where: "Frame.pass",
  })
}
function n(Z) {
  return new z({
    code: "VGPU-PASS-VIEWPORT-INVALID",
    message: `Invalid viewport: ${Z}`,
    fix: "Use { x?, y?, width, height, minDepth?, maxDepth? } finite numbers within device limits; omit it for the full target.",
    where: "Frame.pass",
  })
}
function $0(Z) {
  return new z({
    code: "VGPU-PASS-SCISSOR-INVALID",
    message: `Invalid scissor: ${Z}`,
    fix: "Use [x, y, width, height] non-negative integers with x + width and y + height within the target's current pixel size; omit it for the full target.",
    where: "Frame.pass",
  })
}
function F8() {
  return new z({
    code: "VGPU-PASS-PRESERVE-CLEARDEPTH",
    message: "clear:false preserves depth; clearDepth cannot apply.",
    fix: "Remove clearDepth, or let the pass clear.",
    where: "Frame.pass",
  })
}
function r0(Z) {
  return new z({
    code: "VGPU-PASS-CLEARSTENCIL-INVALID",
    message: `clearStencil ${Z}`,
    fix: `Use an integer in [0, 0xFFFFFFFF] on a target whose depth format has a stencil aspect, e.g. depth: "depth24plus-stencil8"; the value is masked to the stencil aspect's bit width.`,
    where: "Frame.pass",
  })
}
function A8() {
  return new z({
    code: "VGPU-PASS-PRESERVE-CLEARSTENCIL",
    message: "clear:false preserves stencil; clearStencil cannot apply.",
    fix: "Remove clearStencil, or let the pass clear.",
    where: "Frame.pass",
  })
}
function XZ(Z, $, J = "Frame.pass") {
  return new z({
    code: "VGPU-PASS-DEPTH-READONLY",
    message: `depthReadOnly ${Z}`,
    fix: $,
    where: J,
  })
}
function z8() {
  return new z({
    code: "VGPU-PASS-DEPTH-READONLY-MSAA",
    message: `depthReadOnly cannot read an MSAA target's depth: multisampled depth is stored with storeOp "discard", so a read-only pass tests against discarded contents.`,
    fix: "Use a non-MSAA target for read-only depth, or drop depthReadOnly and let the pass own its depth.",
    where: "Frame.pass",
  })
}
function M8(Z, $, J = "timer") {
  return new z({ code: "VGPU-TIMER-INVALID", message: `Invalid timer use: ${Z}`, fix: $, where: J })
}
function T8(Z, $, J = "visibility") {
  return new z({
    code: "VGPU-VIS-INVALID",
    message: `Invalid visibility use: ${Z}`,
    fix: $,
    where: J,
  })
}
function D8() {
  return new z({
    code: "VGPU-QUERY-NO-VISIBILITY",
    message:
      "occlusion() needs the pass to be opened with a visibility instance; the render pass has no occlusionQuerySet to write into.",
    fix: "Open the pass with f.pass({ target, visibility: vis }, ...) using the visibility(gpu) instance that created the query handle.",
    where: "FramePass.occlusion",
  })
}
function R8() {
  return new z({
    code: "VGPU-QUERY-NESTED",
    message:
      "occlusion() cannot nest inside an active occlusion() body; WebGPU allows one active occlusion query per pass at a time.",
    fix: "Encode each occlusion scope sequentially: p.occlusion(a, ...); p.occlusion(b, ...).",
    where: "FramePass.occlusion",
  })
}
function yZ(Z = "Frame.pass") {
  return new z({
    code: "VGPU-TARGET-REQUIRED",
    message:
      "Target required. Fix: pass surface(gpu, canvas) or target(gpu, { size }) as { target }.",
    where: Z,
  })
}
function $9(Z, $, J, X) {
  return new z({ code: Z, message: `${Z}: ${J}`, fix: X, where: $ })
}
function J0(Z, $) {
  return $9(
    "VGPU-MESH-RANGE-INVALID",
    Z,
    $,
    "Use index ranges for indexed geometries, vertex ranges otherwise, within geometry counts.",
  )
}
function C8(Z) {
  return new z({
    code: "VGPU-PIPELINE-LAYOUT-GAP",
    message: `Pipeline bind group ${Z} is missing.`,
    fix: "Use consecutive @group() indices starting at 0.",
    where: "pipeline layout",
  })
}
function PZ(Z, $, J) {
  return new z({
    code: "VGPU-COMPILE-FAILED",
    message: "WebGPU pipeline compilation failed.",
    fix: "Check WGSL, vertex layouts, and target signature.",
    where: Z,
    cause: $,
    detail: J ? { signature: J } : void 0,
  })
}
function a0(Z) {
  return new z({
    code: "VGPU-COMPILE-DISPOSED",
    message: "GPU disposed during pipeline compilation.",
    where: Z,
  })
}
function vZ(Z, $) {
  return new z({
    code: "VGPU-COMPILE-SIGNATURE-INVALID",
    message: `Invalid TargetSignature: ${$}`,
    fix: "Pass { colors, depth?, sampleCount?:1|4 } or a Target.",
    where: Z,
  })
}
function j8(Z) {
  return new z({
    code: "VGPU-TARGET-DEPTH-STENCIL-ONLY",
    message: `depth received '${Z}'; stencil-only depth targets are not supported yet.`,
    fix: 'Use a format with a depth aspect such as "depth24plus" or "depth24plus-stencil8".',
    where: "target",
  })
}
function t0() {
  return new z({
    code: "VGPU-TARGET-SIZE-REQUIRED",
    message:
      "Target size required. Fix: target(gpu, { size: [w,h] }); update surface-derived targets in onResize.",
    where: "target",
  })
}
function X0(Z) {
  return new z({
    code: "VGPU-SURFACE-NOT-IN-FRAME",
    message: "Surface targets are only available inside frame(gpu).",
    fix: "surface passes must run inside frame(gpu, ...); precompile against an offscreen target(gpu, ...) instead",
    where: Z,
  })
}
function O8() {
  return new z({
    code: "VGPU-SURFACE-CONTEXT",
    message:
      "Canvas WebGPU context failed. Fix: check navigator.gpu and remove any existing 2d/webgl context.",
    where: "surface",
  })
}
function V8(Z) {
  return new z({
    code: "VGPU-SURFACE-DUPLICATE",
    message: `Canvas already has surface${Z ? ` '${Z}'` : ""}. Fix: reuse or dispose it.`,
    where: "surface",
  })
}
function P8(Z) {
  return new z({
    code: "VGPU-SURFACE-DISPOSED",
    message: `Surface '${Z ?? "surface"}' is disposed. Fix: call surface(gpu, canvas).`,
    where: "surface",
  })
}
function G8() {
  return new z({
    code: "VGPU-SURFACE-AUTORESIZE-UNSUPPORTED",
    message:
      "autoResize needs clientWidth. Fix: call surface.resize([w,h]) for OffscreenCanvas; onResize still fires.",
    where: "surface",
  })
}
function L8(Z) {
  return new z({
    code: "VGPU-SURFACE-RESIZE-REENTRANT",
    message: `Cannot resize this surface${Z ? ` '${Z}'` : ""} in onResize. Fix: resize derived targets only.`,
    where: "surface.resize",
  })
}
function I8(Z) {
  return new z({
    code: "VGPU-CLEAR-COLOR-INVALID",
    message: `Invalid ${Z}: expected four finite numbers.`,
    fix: "Assign [r, g, b, a] or a GPUColor object ({ r, g, b, a }).",
    where: Z,
  })
}
function Y0() {
  return new z({
    code: "VGPU-FRAME-REENTRANT",
    message: "Nested frame(gpu) is invalid. Fix: queue work for the next frame.",
    where: "frame",
  })
}
function e0(Z) {
  return new z({
    code: "VGPU-FRAME-CANCELED",
    message:
      "the frame was canceled; its command encoder was dropped and nothing more can be encoded or submitted on it.",
    fix: "Open a new frame(gpu) for further work; cancel() is the last operation on a frame.",
    where: Z,
  })
}
function U8(Z) {
  return new z({
    code: "VGPU-FRAME-PASS-ACTIVE",
    message: "the frame cannot be canceled while a pass callback is active.",
    fix: "Return from the frame.pass(...) callback first, then call frame.cancel(); this keeps pass descriptor resources alive until the pass is closed.",
    where: Z,
  })
}
function S8(Z) {
  return new z({
    code: "VGPU-FRAME-SUBMITTED",
    message: "the frame was already submitted; submitted GPU work cannot be canceled.",
    fix: "Call cancel() only on a frame you decided not to submit; the frame you did submit needs no cleanup.",
    where: Z,
  })
}
function s(Z, $, J) {
  return new z({
    code: "VGPU-R1-BINDING-INCOMPATIBLE-RESOURCE",
    message: `binding \`${Z.name}\` @group(${Z.group}) @binding(${Z.binding}) needs ${$}.`,
    fix: J,
    where: "set",
  })
}
function S(Z, $, J) {
  return new z({ code: "VGPU-RING1-UNSUPPORTED", message: $, fix: J, where: Z })
}
function gZ(Z) {
  if (J9(Z) && Z.version !== 1)
    return new z({
      code: "VGPU-SHADER-SOURCE-INVALID",
      message: `VGPU-SHADER-SOURCE-INVALID: unsupported ShaderSource v${String(Z.version)}; expected v1. Fix: update vgpu or regenerate it.`,
      where: "shader source",
    })
  return new z({
    code: "VGPU-SHADER-SOURCE-INVALID",
    message: `VGPU-SHADER-SOURCE-INVALID: expected WGSL or { version, wgsl }, got ${X9(Z)}. Fix: configure @vgpu/wgsl loader-vite or loader-webpack.`,
    where: "shader source",
  })
}
function J9(Z) {
  return typeof Z === "object" && Z !== null && "version" in Z
}
function X9(Z) {
  if (typeof Z !== "object" || Z === null) return typeof Z
  try {
    let $ = JSON.stringify(Z)
    return $.length > 80 ? `${$.slice(0, 77)}...` : $
  } catch {
    return "object"
  }
}
function Y9(Z, $) {
  switch ($.kind) {
    case "sampler":
      return `${Z}.set({${$.name}:sampler(gpu)})`
    case "texture":
      return `${Z}.set({${$.name}:scene.color})`
    case "buffer":
      return $.addressSpace === "uniform"
        ? `${Z}.set({${$.name}:{ /* values */ }})`
        : `${Z}.set({${$.name}:buffer})`
    default:
      return `${Z}.set({${$.name}:resource})`
  }
}
var Q9 = "rgba8unorm",
  GZ = Object.freeze([0, 0, 0, 1])
function LZ(Z, $) {
  let J = Z,
    X = Array.isArray(Z) ? Z : [J?.r, J?.g, J?.b, J?.a]
  if (X.length !== 4 || !X.every((Y) => typeof Y === "number" && Number.isFinite(Y))) throw I8($)
  return mZ(Z)
}
function mZ(Z) {
  let $ = Z
  return Array.isArray(Z) ? [Z[0], Z[1], Z[2], Z[3]] : { r: $.r, g: $.g, b: $.b, a: $.a }
}
function cZ(Z) {
  return Z.colors ?? [{ format: Z.format ?? Q9 }]
}
function Z1(Z) {
  return Z.depth === !0 ? "depth24plus" : Z.depth || void 0
}
function $1(Z) {
  let $ = Z.msaa
  if ($ === !0 || $ === 4) return 4
  if ($ === void 0 || $ === !1) return 1
  let J = t0()
  throw (
    (J.code = "VGPU-TARGET-MSAA-INVALID"),
    (J.message = `msaa received ${$}; WebGPU 1|4; use true`),
    J
  )
}
function E8(Z, $) {
  if (!Z?.size) throw t0()
  let J = Z1(Z)
  if (J === "stencil8") throw j8(J)
  if ($1(Z) !== 4) return
  for (let X of cZ(Z)) H9(X.format, $)
}
function H9(Z, $) {
  if (!($.isCompatibilityMode && Z === "rgba16float")) return
  throw S(
    "target",
    "Dawn compatibility mode does not support rgba16float+msaa.",
    "Use rgba8unorm for MSAA here, or disable msaa.",
  )
}
function w8(Z, $, J, X) {
  let Y = {
    view: ($ ?? Z).createView(),
    resolveTarget: $ ? Z.createView() : void 0,
    loadOp: X ? "load" : "clear",
    storeOp: $ ? "discard" : "store",
  }
  if (!X) Y.clearValue = J1(J)
  return Y
}
function x8(Z, $, J, X, Y) {
  if (Y) {
    let H = { view: Z.createView(), depthReadOnly: !0 }
    if (AZ(Z.format)) H.stencilReadOnly = !0
    return H
  }
  let Q = {
    view: Z.createView(),
    depthLoadOp: $ ? "load" : "clear",
    depthStoreOp: Z.sampleCount > 1 ? "discard" : "store",
  }
  if (!$) Q.depthClearValue = J ?? 1
  if (Z.format && AZ(Z.format)) {
    if (
      ((Q.stencilLoadOp = $ ? "load" : "clear"),
      (Q.stencilStoreOp = Z.sampleCount > 1 ? "discard" : "store"),
      !$)
    )
      Q.stencilClearValue = X ?? 0
  }
  return Q
}
function AZ(Z) {
  return !!Z && Z.includes("stencil")
}
function J1(Z) {
  return Array.isArray(Z) ? { r: Z[0], g: Z[1], b: Z[2], a: Z[3] } : Z
}
function Q0(Z, $) {
  return Z[0] === $[0] && Z[1] === $[1]
}
function YZ(Z) {
  return typeof Z === "object" && Z !== null && typeof Z.renderPassDescriptor === "function"
}
var h8 = ["scheduler", "resource", "service"]
function QZ(Z) {
  return { name: Z }
}
var k8 = new WeakMap()
function f8(Z) {
  let $ = k8.get(Z)
  if (!$)
    throw new z({
      code: "VGPU-GPU-FOREIGN",
      message: "This object was not created by init(); it has no vgpu kernel.",
      fix: "Pass the gpu returned by init() from vgpu, vgpu/node or vgpu/mock.",
      where: "gpu",
    })
  return $
}
class b8 {
  device
  #Z = new Map()
  #$ = new Map(h8.map((Z) => [Z, new Set()]))
  #J = new Set()
  #X = new Set()
  #Q = new Set()
  #Y = !1
  constructor(Z) {
    this.device = Z
  }
  get disposed() {
    return this.#Y
  }
  service(Z, $) {
    let J = this.#Z.get(Z)
    if (J !== void 0) return J
    let X = $(this)
    return (this.#Z.set(Z, X), X)
  }
  peekService(Z) {
    return this.#Z.get(Z)
  }
  own(Z, $) {
    let J = this.#$.get(Z)
    return (
      J.add($),
      () => {
        J.delete($)
      }
    )
  }
  addErrorListener(Z) {
    return (
      this.#J.add(Z),
      () => {
        this.#J.delete(Z)
      }
    )
  }
  reportError(Z) {
    if (this.#Y) return Promise.resolve()
    let $ = Promise.resolve().then(() => {
      let J = [...this.#J]
      if (!J.length) {
        console.error(Z)
        return
      }
      for (let X of J)
        try {
          X(Z)
        } catch (Y) {
          console.error(Y)
        }
    })
    return this.trackDelivery($)
  }
  trackDelivery(Z) {
    let $ = Promise.resolve(Z).then(
      () => {
        return
      },
      (J) => {
        console.error(J)
      },
    )
    return (this.#X.add($), $.finally(() => this.#X.delete($)), $)
  }
  registerSettledSource(Z) {
    return (
      this.#Q.add(Z),
      () => {
        this.#Q.delete(Z)
      }
    )
  }
  async settled() {
    let Z = [...this.#X, ...[...this.#Q].flatMap(($) => $())]
    await Promise.allSettled(Z)
  }
  dispose() {
    if (this.#Y) return
    this.#Y = !0
    for (let Z of h8) {
      let $ = this.#$.get(Z)
      for (let J of [...$]) J()
      $.clear()
    }
    ;(this.#Z.clear(), this.#Q.clear(), this.#J.clear(), this.device.dispose())
  }
}
function W9(Z) {
  let $ = new b8(Z),
    J = {
      device: Z,
      gpu: Z.gpu,
      get disposed() {
        return $.disposed
      },
      onError: (X) => $.addErrorListener(X),
      settled: () => $.settled(),
      dispose: () => {
        $.dispose()
      },
    }
  return (k8.set(J, $), J)
}
async function X1(Z, $ = {}, J) {
  return W9(await q9(Z, $, J))
}
async function q9(Z, $, J) {
  if ($.adapter || J) return ($.adapter ?? J()).requestDevice($)
  if (Z === "browser") return K9($)
  throw S("init", `init(${Z}) requires adapterFactory.`)
}
async function K9(Z) {
  let J = await globalThis.navigator.gpu?.requestAdapter({ powerPreference: Z.powerPreference })
  if (!J) throw S("init", "navigator.gpu.requestAdapter() returned null.")
  f0(J.features, Z.requiredFeatures)
  let X = await J.requestDevice({
    requiredFeatures: Z.requiredFeatures,
    requiredLimits: Z.requiredLimits,
  })
  return new tZ(X, J.info ?? null)
}
var _9 = QZ("frame-state")
function H0(Z) {
  return Z.service(_9, B9)
}
function B9() {
  let Z = new Set(),
    $ = y8(),
    J = !1,
    X = !1,
    Y = {
      time: 0,
      deltaTime: 0,
      frameCount: 0,
      advanceBy(Q) {
        ;((Y.deltaTime = Q), (Y.time += Q), (X = !0))
      },
      tick() {
        if (J) throw Y0()
        J = !0
        try {
          let Q = y8()
          if (X) X = !1
          else ((Y.deltaTime = Math.max(0, (Q - $) / 1000)), (Y.time += Y.deltaTime))
          ;(($ = Q), (Y.frameCount += 1))
          for (let H of [...Z]) H()
        } finally {
          J = !1
        }
      },
      onAdvance(Q) {
        return (
          Z.add(Q),
          () => {
            Z.delete(Q)
          }
        )
      },
    }
  return Y
}
function y8() {
  return globalThis.performance?.now?.() ?? Date.now()
}
function u(Z, $) {
  let J = f8(Z)
  if (J.disposed) throw N9($)
  return J
}
function N9(Z) {
  return new z({
    code: "VGPU-GPU-DISPOSED",
    message: `${Z}() ran after gpu.dispose(); the device and everything it owned are gone.`,
    fix: "Create resources before disposing the gpu, or init() a new one.",
    where: Z,
  })
}
function F9(Z, $, J = {}) {
  let X = u(Z, "surface"),
    Y = z9(X),
    Q = Y.get($)
  if (Q && !Q.disposed) throw V8(Q.label)
  let H = new Q1(X.device, $, J, (K) => {
      if (Y.get(K.canvas) === K) Y.delete(K.canvas)
      ;(W(), q())
    }),
    W = H0(X).onAdvance(() => H.applyAutoResize()),
    q = X.own("resource", () => H.dispose())
  return (Y.set($, H), H)
}
var A9 = QZ("surfaces")
function z9(Z) {
  return Z.service(A9, () => new Map())
}
var uZ = 0,
  Y1 = 0
function m8() {
  return uZ > 0
}
function c8() {
  return Y1 > 0
}
function u8() {
  Y1 += 1
}
function p8() {
  Y1 -= 1
}
function K0(Z) {
  return Z instanceof Q1
}
class Q1 {
  device
  canvas
  options
  unregister
  resourceIdentity = a("render-target")
  label
  context
  autoResize
  layoutBacked
  format
  #Z = new l()
  #$ = new Set()
  #J = new Set()
  #X
  #Q
  #Y = !1
  #H = !1
  constructor(Z, $, J, X) {
    ;((this.device = Z),
      (this.canvas = $),
      (this.options = J),
      (this.unregister = X),
      (this.label = J.label),
      (this.#Q = J.clearColor === void 0 ? GZ : LZ(J.clearColor, "surface.clearColor")))
    let Y = $.getContext("webgpu")
    if (!Y) throw O8()
    if (
      ((this.context = Y), (this.layoutBacked = M9($)), J.autoResize === !0 && !this.layoutBacked)
    )
      throw G8()
    ;((this.autoResize = J.autoResize ?? (J.size ? !1 : this.layoutBacked)),
      (this.#X = g8(J.dpr)),
      (this.format = J.format ?? D9()))
    let Q = T9($, J, this.layoutBacked, this.#X)
    if (J.size || this.layoutBacked) v8($, Q)
    Y.configure({
      device: Z.gpu,
      format: this.format,
      alphaMode: J.alphaMode ?? "premultiplied",
      colorSpace: J.colorSpace ?? "srgb",
      usage: R9(),
    })
  }
  get gpu() {
    return this.context
  }
  get size() {
    return (this.#W(), W0(this.canvas))
  }
  get texelSize() {
    let Z = this.size
    return [1 / Z[0], 1 / Z[1]]
  }
  get color() {
    return (
      this.#W(),
      new c(
        this.device,
        this.context.getCurrentTexture(),
        {
          size: this.size,
          format: this.format,
          usage: ["render_attachment", "texture_binding", "copy_src"],
          label: this.options.label ? `${this.options.label}.color` : "surface.color",
        },
        "external",
      )
    )
  }
  get colors() {
    return [this.color]
  }
  get depth() {
    this.#W()
    return
  }
  get sampleCount() {
    return (this.#W(), 1)
  }
  get dpr() {
    return this.#X
  }
  get clearColor() {
    return mZ(this.#Q)
  }
  set clearColor(Z) {
    this.#Q = LZ(Z, "surface.clearColor")
  }
  get disposed() {
    return this.#Y
  }
  resize(Z) {
    if ((this.#W(), this.#H)) throw L8(this.options.label)
    this.#q(q0(Z), this.#X, !0)
  }
  applyAutoResize() {
    if (this.#Y || !this.autoResize || !this.layoutBacked) return
    let Z = g8(this.options.dpr),
      $ = d8(this.canvas, Z)
    this.#q($, Z, !0)
  }
  onResize(Z) {
    ;(this.#W(), this.#$.add(Z), (this.#H = !0), (uZ += 1))
    try {
      Z(this.#B())
    } finally {
      ;((uZ -= 1), (this.#H = !1))
    }
    return () => {
      this.#$.delete(Z)
    }
  }
  async read() {
    return (this.#W(), this.color.read())
  }
  async readFloats() {
    return (this.#W(), this.color.readFloats())
  }
  onDestroy(Z) {
    return (this.#W(), this.#Z.onDestroy(this, Z))
  }
  onTexturesRecreated(Z) {
    return (
      this.#W(),
      this.#J.add(Z),
      () => {
        this.#J.delete(Z)
      }
    )
  }
  renderPassDescriptor(Z = {}) {
    let { clear: $ = [0, 0, 0, 1], preserve: J } = Z
    this.#W()
    let X = {
      view: this.context.getCurrentTexture().createView(),
      loadOp: J ? "load" : "clear",
      storeOp: "store",
    }
    if (!J) X.clearValue = J1($)
    return { colorAttachments: [X] }
  }
  dispose() {
    if (this.#Y) return
    this.#Y = !0
    try {
      this.context.unconfigure?.()
    } catch {}
    ;(this.unregister(this), this.#$.clear(), this.#J.clear(), this.#Z.emit(this))
  }
  #q(Z, $, J) {
    let X = !Q0(W0(this.canvas), Z)
    if (((this.#X = $), !X)) return
    if ((v8(this.canvas, Z), this.#K(), J)) this.#_()
  }
  #K() {
    for (let Z of [...this.#J]) Z()
  }
  #_() {
    ;((this.#H = !0), (uZ += 1))
    try {
      let Z = this.#B()
      for (let $ of [...this.#$]) $(Z)
    } finally {
      ;((uZ -= 1), (this.#H = !1))
    }
  }
  #B() {
    let Z = W0(this.canvas)
    return { width: Z[0], height: Z[1], dpr: this.#X, surface: this }
  }
  #W() {
    if (this.#Y) throw P8(this.options.label)
  }
}
function M9(Z) {
  return typeof Z.clientWidth === "number"
}
function T9(Z, $, J, X) {
  if ($.size) return q0($.size)
  if (J) return d8(Z, X)
  return q0(W0(Z))
}
function d8(Z, $) {
  let J = Z
  return q0([Math.round(J.clientWidth * $), Math.round(J.clientHeight * $)])
}
function W0(Z) {
  let $ = Z
  return [$.width, $.height]
}
function v8(Z, $) {
  let J = Z
  ;((J.width = $[0]), (J.height = $[1]))
}
function q0(Z) {
  return [Math.max(1, Math.floor(Z[0])), Math.max(1, Math.floor(Z[1]))]
}
function g8(Z) {
  let $ = globalThis.devicePixelRatio ?? 1
  if (Array.isArray(Z)) return Math.min(Z[1], Math.max(Z[0], $))
  if (typeof Z === "number") return Z
  return $
}
function D9() {
  return globalThis.navigator?.gpu?.getPreferredCanvasFormat?.() ?? "bgra8unorm"
}
function R9() {
  let Z = globalThis.GPUTextureUsage
  return Z ? Z.RENDER_ATTACHMENT | Z.TEXTURE_BINDING | Z.COPY_SRC : void 0
}
function B0() {
  let Z = new Map()
  return {
    getOrCreate($, J, X, Y) {
      let Q = X.map(_0),
        H = `${$}:${J}:${Q.join("|")}`,
        W = Z.get(H)
      if (W) return W.bindGroup
      let q = Y()
      return (Z.set(H, { identities: Q, bindGroup: q }), q)
    },
    evictIdentity($) {
      let J = _0($)
      for (let [X, Y] of Z) if (Y.identities.includes(J)) Z.delete(X)
    },
    clearDraw($) {
      let J = `${$}:`
      for (let X of Z.keys()) if (X.startsWith(J)) Z.delete(X)
    },
    dispose() {
      Z.clear()
    },
  }
}
function _0(Z) {
  if (typeof Z === "string" || typeof Z === "number") return String(Z)
  return `${Z.kind}:${Z.id}`
}
var C9 = 1,
  j9 = 1,
  O9 = new WeakMap(),
  V9 = new WeakMap()
function n8(Z) {
  if (YZ(Z))
    return {
      colors: Z.colors.map(($) => $.format),
      depth: Z.depth?.format,
      sampleCount: Z.sampleCount,
    }
  if (typeof Z !== "object" || Z === null) return { colors: [] }
  return {
    colors: Array.isArray(Z.colors) ? [...Z.colors] : (Z.colors ?? []),
    depth: Z.depth,
    sampleCount: Z.sampleCount ?? 1,
  }
}
function W1(Z) {
  return `${Z.colors.join(",")}:${Z.depth ?? "none"}:${Z.sampleCount ?? 1}`
}
function s8(Z, $) {
  if (!Array.isArray(Z.colors) || Z.colors.length === 0)
    throw vZ($, "colors must be a non-empty array.")
  let J = Z.colors.find((Y) => typeof Y !== "string" || Y.length === 0)
  if (J !== void 0)
    throw vZ($, `colors must contain only GPUTextureFormat strings; received ${String(J)}.`)
  if (Z.depth !== void 0 && (typeof Z.depth !== "string" || Z.depth.length === 0))
    throw vZ($, "depth must be a GPUTextureFormat string.")
  let X = Z.sampleCount ?? 1
  if (X !== 1 && X !== 4) throw vZ($, `sampleCount must be 1 or 4; received ${String(X)}.`)
}
function r8(Z) {
  let $ = `${i8(O9, Z.module, () => C9++)}|${i8(V9, Z.pipelineLayout, () => j9++)}|${I9(Z.vertexBufferLayouts ?? [])}|${W1(Z.signature)}`,
    J =
      Z.topology || Z.stripIndexFormat
        ? `${$}|${Z.topology ?? "triangle-list"}|${Z.stripIndexFormat ?? "none"}`
        : $,
    X = Z.cullMode || Z.frontFace ? `${J}|${Z.cullMode ?? "none"}|${Z.frontFace ?? "ccw"}` : J,
    Y = Z.unclippedDepth ? `${X}|unclipped` : X,
    Q = Z.depthKey ? `${Y}|${Z.depthKey}` : Y,
    H = Z.stencilKey ? `${Q}|${Z.stencilKey}` : Q,
    W = Z.multisampleKey ? `${H}|${Z.multisampleKey}` : H,
    q = Z.constantsKey ? `${W}|${Z.constantsKey}` : W,
    K = Z.entryKey ? `${q}|${Z.entryKey}` : q
  return Z.fragmentKey ? `${K}|${Z.fragmentKey}` : K
}
function q1(Z, $, J, X, Y) {
  if (X === void 0) return $.find((H) => H.stage === J)
  if (typeof X !== "string")
    throw VZ(Z, `${J} received ${H1(X)}; expected an entry point name string.`, Y)
  let Q = $.find((H) => H.name === X)
  if (!Q)
    throw VZ(Z, `"${X}" matches no entry point in the shader; available entry points: ${l8($)}.`, Y)
  if (Q.stage !== J)
    throw VZ(
      Z,
      `"${X}" is a @${Q.stage} entry point, not @${J}; available entry points: ${l8($)}.`,
      Y,
    )
  return Q
}
function l8(Z) {
  if (!Z.length) return "none"
  return Z.map(($) => `"${$.name}" (@${$.stage})`).join(", ")
}
function a8(Z, $, J, X) {
  if ($ !== void 0 && (typeof $ !== "object" || $ === null || Array.isArray($)))
    throw bZ(Z, `received ${H1($)}; expected { overrideNameOrId: number | boolean }.`, X)
  let Y = new Map(J.map((H) => [o8(H), H])),
    Q = {}
  for (let [H, W] of Object.entries($ ?? {})) {
    if (!Y.has(H))
      throw bZ(Z, `"${H}" matches no override in the shader; available overrides: ${P9(J)}.`, X)
    if (typeof W === "boolean") {
      Q[H] = W ? 1 : 0
      continue
    }
    if (typeof W !== "number" || !Number.isFinite(W))
      throw bZ(
        Z,
        `"${H}" received ${H1(W)}; use a finite number or a boolean (WebGPU converts the value to the override's WGSL type, and NaN/Infinity fail that conversion).`,
        X,
      )
    Q[H] = W
  }
  for (let H of J) {
    let W = o8(H)
    if (H.defaultValue === void 0 && !(W in Q))
      throw bZ(
        Z,
        `override '${H.name}' has no default value and must be provided; add constants: { "${W}": value }.`,
        X,
      )
  }
  if (Object.keys(Q).length === 0) return {}
  return { constants: Q, constantsKey: G9(Q) }
}
function o8(Z) {
  return Z.id !== void 0 ? String(Z.id) : Z.name
}
function P9(Z) {
  if (!Z.length) return "none"
  return Z.map(($) => ($.id !== void 0 ? `"${$.id}" (@id of ${$.name})` : `"${$.name}"`)).join(", ")
}
function G9(Z) {
  return `cn~${Object.entries(Z)
    .sort(([$], [J]) => ($ < J ? -1 : $ > J ? 1 : 0))
    .map(([$, J]) => `${$}=${J}`)
    .join("~")}`
}
function H1(Z) {
  if (typeof Z === "string") return `"${Z}"`
  try {
    return JSON.stringify(Z) ?? String(Z)
  } catch {
    return String(Z)
  }
}
function N0(Z) {
  let $ = new Map()
  return {
    get(J, X) {
      let Y = $.get(J)
      if (!Y) ((Y = Z.gpu.createShaderModule({ label: X, code: J })), $.set(J, Y))
      return Y
    },
    dispose() {
      $.clear()
    },
  }
}
function F0(Z) {
  let $ = new Map()
  return {
    get(J) {
      let X = U9(J),
        Y = $.get(X)
      if (!Y) ((Y = Z.gpu.createPipelineLayout({ bindGroupLayouts: S9(J) })), $.set(X, Y))
      return Y
    },
    dispose() {
      $.clear()
    },
  }
}
function A0(Z, $ = {}) {
  return new t8(Z, $)
}
class t8 {
  device
  #Z = new Map()
  #$ = new Set()
  #J
  #X
  #Q = !1
  constructor(Z, $) {
    ;((this.device = Z),
      (this.#J =
        $.errorSink ??
        (() => {
          return
        })),
      (this.#X = $.registerSettledSource?.(() => [...this.#$])))
  }
  getReady(Z) {
    return this.#Z.get(Z)?.pipeline
  }
  getSync(Z, $, J) {
    this.#K(J.where)
    let X = this.#Z.get(Z)
    if (X?.pipeline) return X.pipeline
    let Y = X ?? {}
    if (!X) this.#Z.set(Z, Y)
    let Q = this.#Y(Z, Y, $, J)
    if (!Q) {
      if (!Y.pending) this.#Z.delete(Z)
      return
    }
    return ((Y.pipeline = Q), Y.pending?.resolve(Q), (Y.pending = void 0), Q)
  }
  getAsync(Z, $, J) {
    this.#K(J.where)
    let X = this.#Z.get(Z)
    if (X?.pipeline) return Promise.resolve(X.pipeline)
    if (X?.pending) return X.pending.promise
    let Y = {},
      Q = L9()
    ;((Y.pending = Q), this.#Z.set(Z, Y))
    let H
    try {
      H = $()
    } catch (W) {
      let q = PZ(J.where, W, J.signature)
      return (Q.reject(q), this.#Z.delete(Z), Q.promise)
    }
    return (
      this.#_(H),
      H.then(
        (W) => {
          if (this.#Z.get(Z) !== Y || Y.pipeline || Y.pending !== Q) return
          ;((Y.pipeline = W), (Y.pending = void 0), Q.resolve(W))
        },
        (W) => {
          if (this.#Z.get(Z) !== Y || Y.pipeline || Y.pending !== Q) return
          ;((Y.pending = void 0), this.#Z.delete(Z), Q.reject(PZ(J.where, W, J.signature)))
        },
      ),
      Q.promise
    )
  }
  dispose() {
    if (this.#Q) return
    this.#Q = !0
    let Z = a0("gpu.dispose")
    for (let $ of this.#Z.values()) $.pending?.reject(Z)
    ;(this.#Z.clear(), this.#$.clear(), this.#X?.())
  }
  #Y(Z, $, J, X) {
    let Y = this.device.gpu,
      Q = typeof Y.pushErrorScope === "function" && typeof Y.popErrorScope === "function"
    if (Q) Y.pushErrorScope("validation")
    try {
      let H = J()
      if (Q) this.#H(Z, $, X)
      return H
    } catch (H) {
      if (Q) this.#q()
      let W = PZ(X.where, H, X.signature)
      this.#J(W)
      return
    }
  }
  #H(Z, $, J) {
    let X = this.device.gpu.popErrorScope().then(
      (Y) => {
        if (!Y) return
        let Q = PZ(J.where, Y, J.signature)
        if (this.#Z.get(Z) === $) this.#Z.delete(Z)
        return this.#J(Q)
      },
      (Y) => {
        let Q = PZ(J.where, Y, J.signature)
        if (this.#Z.get(Z) === $) this.#Z.delete(Z)
        return this.#J(Q)
      },
    )
    this.#_(X)
  }
  #q() {
    let Z = this.device.gpu.popErrorScope?.()
    if (Z)
      Z.catch(() => {
        return
      })
  }
  #K(Z) {
    if (!this.#Q) return
    throw a0(Z)
  }
  #_(Z) {
    ;(this.#$.add(Z),
      Z.catch(() => {
        return
      }).then(
        () => this.#$.delete(Z),
        () => this.#$.delete(Z),
      ))
  }
}
function L9() {
  let Z,
    $,
    J = new Promise((X, Y) => {
      ;((Z = X), ($ = Y))
    })
  return (
    J.catch(() => {
      return
    }),
    { promise: J, resolve: Z, reject: $ }
  )
}
function i8(Z, $, J) {
  let X = Z.get($)
  if (!X) ((X = J()), Z.set($, X))
  return X
}
function I9(Z) {
  return JSON.stringify(
    Z.map(($) => ({
      arrayStride: $.arrayStride,
      stepMode: $.stepMode ?? "vertex",
      attributes: [...$.attributes].map((J) => ({
        shaderLocation: J.shaderLocation,
        offset: J.offset,
        format: J.format,
      })),
    })),
  )
}
function U9(Z) {
  return JSON.stringify([...Z.entries()].map(([$, J]) => ({ group: $, entries: w9(J) })))
}
function S9(Z) {
  let $ = Math.max(-1, ...Z.keys()),
    J = []
  for (let X = 0; X <= $; X++) J.push(E9(Z, X))
  return J
}
function E9(Z, $) {
  let J = Z.get($)
  if (!J) throw C8($)
  return J
}
function w9(Z) {
  return ($Z(Z)?.entries ?? []).map(($) => ({
    binding: $.binding,
    visibility: $.visibility,
    buffer: $.buffer ? { ...$.buffer } : void 0,
    sampler: $.sampler ? { ...$.sampler } : void 0,
    texture: $.texture ? { ...$.texture } : void 0,
    storageTexture: $.storageTexture ? { ...$.storageTexture } : void 0,
    externalTexture: $.externalTexture ? { ...$.externalTexture } : void 0,
  }))
}
var x9 = QZ("render-service")
function z0(Z) {
  return Z.service(x9, h9)
}
function h9(Z) {
  let $ = Z.device,
    J = B0(),
    X = A0($, {
      errorSink: (W) => Z.reportError(W),
      registerSettledSource: (W) => Z.registerSettledSource(W),
    }),
    Y = N0($),
    Q = F0($),
    H = e8($)
  return (
    Z.own("service", () => {
      ;(X.dispose(), Y.dispose(), Q.dispose(), J.dispose())
    }),
    { binds: J, pipelines: X, shaderModules: Y, pipelineLayouts: Q, sampler: (W) => H.sampler(W) }
  )
}
function k9(Z, $) {
  return z0(u(Z, "sampler")).sampler($)
}
var Z$ = 1
function e8(Z) {
  let $ = new Map(),
    J = new WeakMap()
  return {
    sampler(X = {}) {
      let Y = K1(X),
        Q = $.get(Y)
      if (!Q) ((Q = Z.gpu.createSampler(X)), $.set(Y, Q), J.set(Q, { kind: "sampler", id: Z$++ }))
      return Q
    },
    identity(X) {
      let Y = J.get(X)
      if (!Y) ((Y = { kind: "sampler", id: Z$++ }), J.set(X, Y))
      return Y
    },
  }
}
function K1(Z) {
  if (Z === null || typeof Z !== "object") return JSON.stringify(Z)
  if (Array.isArray(Z)) return `[${Z.map(K1).join(",")}]`
  let $ = Z
  return `{${Object.keys($)
    .sort()
    .map((J) => `${JSON.stringify(J)}:${K1($[J])}`)
    .join(",")}}`
}
class _1 extends Error {
  code
  line
  column
  severity
  metadata
  relatedDiagnostics
  fix
  where
  cause
  constructor(Z, $, J = 1, X = 1, Y = "error") {
    super($)
    ;((this.name = "VGPUError"),
      (this.code = Z),
      (this.line = J),
      (this.column = X),
      (this.severity = Y))
  }
}
function $$(Z, $, J = {}) {
  let X = new _1(Z, $, J.line ?? 1, J.column ?? 1, J.severity ?? "error")
  if (J.fix !== void 0) X.fix = J.fix
  if (J.where !== void 0) X.where = J.where
  if (J.cause !== void 0) X.cause = J.cause
  if (J.metadata !== void 0) X.metadata = J.metadata
  return X
}
function O(Z, $, J = 1, X = 1) {
  return new _1(Z, $, J, X)
}
var f9 = new Set(["fn", "struct", "const", "alias", "var", "override"])
function J$(Z) {
  let $ = [],
    J = [],
    X = [],
    Y = 0,
    Q = !1,
    H = 0
  while (Y < Z.length) {
    let W = Z[Y]
    if (W.text === "{") {
      ;(H++, Y++)
      continue
    }
    if (W.text === "}") {
      ;((H = Math.max(0, H - 1)), Y++)
      continue
    }
    if (F1(W)) {
      Y++
      continue
    }
    if (H > 0) {
      Y++
      continue
    }
    if (W.text === "import") {
      if (Q) throw O("VGPU-WGSL-IMP-ORDER", "Imports must precede declarations", W.line, W.column)
      let [N, F] = b9(Z, Y)
      ;($.push(N), (Y = F))
      continue
    }
    if (W.text === "export" && Z[Y + 1]?.text === "{")
      throw O(
        "VGPU-WGSL-EXP-REEXPORT-CYCLE",
        "Re-export cycles are not supported",
        W.line,
        W.column,
      )
    if (W.text === "@" && Z[Y + 2]?.text === "export" && Z[Y + 3]?.text === "@")
      throw O("VGPU-WGSL-EXP-NOTDECL", "Repeated export attributes", W.line, W.column)
    let q = W.text === "export" || (W.text === "@" && Z[Y + 2]?.text === "export"),
      K = q ? y9(Z, W.text === "export" ? Y + 1 : Y + 3) : Y,
      _ = Z[K]
    if (_ && f9.has(_.text)) {
      let N = v9(Z, K)
      if ((J.push({ name: N, localName: N, kind: _.text }), q))
        X.push({ name: N, localName: N, kind: _.text })
      ;((Q = !0), (Y = K + 1))
      continue
    }
    Y++
  }
  return { imports: $, exports: X, locals: J }
}
function b9(Z, $) {
  let J = $ + 1,
    X = []
  if (Z[J]?.text === "{") {
    J++
    while (Z[J] && Z[J].text !== "}") {
      if (F1(Z[J])) {
        J++
        continue
      }
      let H = N1(Z[J]),
        W = H
      if ((J++, Z[J]?.text === "as")) ((W = N1(Z[J + 1])), (J += 2))
      if ((X.push({ imported: H, local: W }), Z[J]?.text === ",")) J++
    }
    ;(J++, B1(Z[J], "from"), J++)
  } else if (Z[J]?.text === "*")
    (B1(Z[J + 1], "as"),
      X.push({ imported: "*", local: N1(Z[J + 2]), namespace: !0 }),
      (J += 3),
      B1(Z[J], "from"),
      J++)
  else if (Z[J]?.kind === "string")
    throw O(
      "VGPU-WGSL-IMP-SIDEEFFECT",
      "Side-effect imports are not supported",
      Z[J].line,
      Z[J].column,
    )
  else
    throw O("VGPU-WGSL-IMP-DEFAULT", "Default imports are not supported", Z[J]?.line, Z[J]?.column)
  let Y = Z[J]
  if (Y?.kind !== "string")
    throw O("VGPU-WGSL-RES-NOTFOUND", "Import path must be a string", Y?.line, Y?.column)
  let Q = Y.text.slice(1, -1)
  if ((J++, Z[J]?.text === ";")) J++
  return [{ from: Q, bindings: X, start: Z[$].start, end: Z[J - 1].end }, J]
}
function y9(Z, $) {
  $ = M0(Z, $)
  while (Z[$]?.text === "@") {
    let J = M0(Z, $ + 1)
    if ((($ = M0(Z, J + 1)), Z[$]?.text === "(")) {
      let X = 0
      do {
        if (Z[$]?.text === "(") X++
        else if (Z[$]?.text === ")") X--
        $++
      } while (Z[$] && X > 0)
      $ = M0(Z, $)
    }
  }
  return $
}
function M0(Z, $) {
  while (Z[$] && F1(Z[$])) $++
  return $
}
function v9(Z, $) {
  let J = $ + 1
  if (Z[$]?.text === "var" && Z[J]?.text === "<") while (Z[J] && Z[J].text !== ">") J++
  for (; J < Z.length; J++) if (Z[J].kind === "ident") return Z[J].text
  throw O("VGPU-WGSL-EXP-NOTDECL", "Exported declaration has no name", Z[$]?.line, Z[$]?.column)
}
function B1(Z, $) {
  if (Z?.text !== $) throw O("VGPU-WGSL-IMP-DEFAULT", `Expected ${$}`, Z?.line, Z?.column)
}
function N1(Z) {
  if (Z?.kind !== "ident")
    throw O("VGPU-WGSL-IMP-DEFAULT", "Expected identifier", Z?.line, Z?.column)
  return Z.text
}
function F1(Z) {
  return Z.kind === "lineComment" || Z.kind === "blockComment"
}
function X$(Z, $) {
  if ($ === "uniform" || $ === "storage") return "buffer"
  if (Z.kind === "sampler") return "sampler"
  if (Z.kind === "texture")
    return Z.textureKind === "texture_external" ? "externalTexture" : "texture"
  return "unknown"
}
function Y$(Z, $, J, X, Y) {
  if (Z === "buffer") return g9($, J, Y)
  if (X.kind === "sampler") return m9(X)
  if (X.kind !== "texture") return
  if (X.textureKind === "texture_external") return { kind: "externalTexture", externalTexture: {} }
  if (X.textureKind.startsWith("texture_storage_")) return c9(X)
  return u9(X)
}
function g9(Z, $, J) {
  return {
    kind: "buffer",
    buffer: {
      type: Z === "uniform" ? "uniform" : $ === "read" ? "read-only-storage" : "storage",
      hasDynamicOffset: !1,
      minBindingSize: J?.size,
    },
  }
}
function m9(Z) {
  return { kind: "sampler", sampler: { type: Z.comparison ? "comparison" : "filtering" } }
}
function c9(Z) {
  return {
    kind: "storageTexture",
    storageTexture: {
      access: d9(Z.access),
      format: Z.texelFormat ?? "rgba8unorm",
      viewDimension: Q$(Z.dimension),
    },
  }
}
function u9(Z) {
  return {
    kind: "texture",
    texture: {
      sampleType: p9(Z),
      viewDimension: Q$(Z.dimension),
      multisampled: Z.dimension === "multisampled_2d" || Z.dimension === "depth_multisampled_2d",
    },
  }
}
function p9(Z) {
  if (Z.textureKind.startsWith("texture_depth_")) return "depth"
  let $ = Z.sampleType
  if ($?.kind === "scalar" && $.name === "i32") return "sint"
  if ($?.kind === "scalar" && $.name === "u32") return "uint"
  return "unfilterable-float"
}
function Q$(Z) {
  switch (Z) {
    case "1d":
      return "1d"
    case "2d_array":
    case "depth_2d_array":
      return "2d-array"
    case "cube":
    case "depth_cube":
      return "cube"
    case "cube_array":
    case "depth_cube_array":
      return "cube-array"
    case "3d":
      return "3d"
    default:
      return "2d"
  }
}
function d9(Z) {
  if (Z === "read") return "read-only"
  if (Z === "read_write") return "read-write"
  return "write-only"
}
var l9 = new Set([
    "array",
    "atomic",
    "bool",
    "f16",
    "f32",
    "i32",
    "mat2x2",
    "mat2x3",
    "mat2x4",
    "mat3x2",
    "mat3x3",
    "mat3x4",
    "mat4x2",
    "mat4x3",
    "mat4x4",
    "ptr",
    "sampler",
    "sampler_comparison",
    "texture_1d",
    "texture_2d",
    "texture_2d_array",
    "texture_3d",
    "texture_cube",
    "texture_cube_array",
    "texture_depth_2d",
    "texture_depth_2d_array",
    "texture_depth_cube",
    "texture_depth_cube_array",
    "texture_depth_multisampled_2d",
    "texture_external",
    "texture_multisampled_2d",
    "texture_storage_1d",
    "texture_storage_2d",
    "texture_storage_2d_array",
    "texture_storage_3d",
    "u32",
    "vec2",
    "vec2f",
    "vec2h",
    "vec2i",
    "vec2u",
    "vec3",
    "vec3f",
    "vec3h",
    "vec3i",
    "vec3u",
    "vec4",
    "vec4f",
    "vec4h",
    "vec4i",
    "vec4u",
  ]),
  o9 = new Set([
    "abs",
    "acos",
    "acosh",
    "all",
    "any",
    "arrayLength",
    "asin",
    "asinh",
    "atan",
    "atan2",
    "atanh",
    "ceil",
    "clamp",
    "cos",
    "cosh",
    "countLeadingZeros",
    "countOneBits",
    "countTrailingZeros",
    "cross",
    "degrees",
    "determinant",
    "distance",
    "dot",
    "dot4I8Packed",
    "dot4U8Packed",
    "dpdx",
    "dpdxCoarse",
    "dpdxFine",
    "dpdy",
    "dpdyCoarse",
    "dpdyFine",
    "exp",
    "exp2",
    "extractBits",
    "faceForward",
    "firstLeadingBit",
    "firstTrailingBit",
    "floor",
    "fma",
    "fract",
    "frexp",
    "fwidth",
    "fwidthCoarse",
    "fwidthFine",
    "insertBits",
    "inverseSqrt",
    "ldexp",
    "length",
    "log",
    "log2",
    "max",
    "min",
    "mix",
    "modf",
    "normalize",
    "pack2x16float",
    "pack2x16snorm",
    "pack2x16unorm",
    "pack4x8snorm",
    "pack4x8unorm",
    "pack4xI8",
    "pack4xU8",
    "pack4xI8Clamp",
    "pack4xU8Clamp",
    "pow",
    "quantizeToF16",
    "radians",
    "reflect",
    "refract",
    "reverseBits",
    "round",
    "saturate",
    "select",
    "sign",
    "sin",
    "sinh",
    "smoothstep",
    "sqrt",
    "step",
    "storageBarrier",
    "tan",
    "tanh",
    "textureBarrier",
    "textureDimensions",
    "textureGather",
    "textureGatherCompare",
    "textureLoad",
    "textureNumLayers",
    "textureNumLevels",
    "textureNumSamples",
    "textureSample",
    "textureSampleBaseClampToEdge",
    "textureSampleBias",
    "textureSampleCompare",
    "textureSampleCompareLevel",
    "textureSampleGrad",
    "textureSampleLevel",
    "textureStore",
    "transpose",
    "trunc",
    "unpack2x16float",
    "unpack2x16snorm",
    "unpack2x16unorm",
    "unpack4x8snorm",
    "unpack4x8unorm",
    "unpack4xI8",
    "unpack4xU8",
    "workgroupBarrier",
  ]),
  i9 = new Set([
    "frag_depth",
    "front_facing",
    "global_invocation_id",
    "instance_index",
    "local_invocation_id",
    "local_invocation_index",
    "num_workgroups",
    "position",
    "sample_index",
    "sample_mask",
    "subgroup_invocation_id",
    "subgroup_size",
    "vertex_index",
    "workgroup_id",
  ]),
  n9 = new Set([
    "align",
    "binding",
    "blend_src",
    "builtin",
    "compute",
    "diagnostic",
    "fragment",
    "group",
    "id",
    "interpolate",
    "invariant",
    "location",
    "must_use",
    "size",
    "vertex",
    "workgroup_size",
  ]),
  s9 = new Set(["function", "private", "storage", "uniform", "workgroup"]),
  r9 = new Set(["read", "read_write", "write"]),
  a9 = new Set([
    "bgra8unorm",
    "r32float",
    "r32sint",
    "r32uint",
    "rg32float",
    "rg32sint",
    "rg32uint",
    "rgba16float",
    "rgba16sint",
    "rgba16uint",
    "rgba32float",
    "rgba32sint",
    "rgba32uint",
    "rgba8sint",
    "rgba8snorm",
    "rgba8uint",
    "rgba8unorm",
  ]),
  BY = new Set([...aZ, ...i1, ...n1, ...l9, ...o9, ...i9, ...n9, ...s9, ...r9, ...a9])
var t9 = "VGPU-WGSL-IDENT-NONASCII",
  e9 = "https://github.com/vercel-labs/vgpu/issues/294"
function W$(Z, $) {
  let J = [],
    X = 0,
    Y = 1,
    Q = 1,
    H = (q, K, _, N, F) =>
      J.push({ kind: q, text: Z.slice(K, _), start: K, end: _, line: N, column: F }),
    W = () => {
      if (
        Z[X] ===
        `
`
      )
        (Y++, (Q = 1))
      else Q++
      X++
    }
  while (X < Z.length) {
    let q = Z[X]
    if (/\s/.test(q)) {
      W()
      continue
    }
    let K = X,
      _ = Y,
      N = Q
    if (q === "/" && Z[X + 1] === "/") {
      while (
        X < Z.length &&
        Z[X] !==
          `
`
      )
        W()
      H("lineComment", K, X, _, N)
      continue
    }
    if (q === "/" && Z[X + 1] === "*") {
      let F = 0
      while (X < Z.length) {
        if (Z[X] === "/" && Z[X + 1] === "*") {
          ;(F++, W(), W())
          continue
        }
        if (Z[X] === "*" && Z[X + 1] === "/") {
          if ((F--, W(), W(), F === 0)) {
            H("blockComment", K, X, _, N)
            break
          }
          continue
        }
        W()
      }
      if (F !== 0) throw O("VGPU-WGSL-LEX-UNTERM-COMMENT", "Unterminated block comment", _, N)
      continue
    }
    if (q === '"' || q === "'") {
      let F = q
      W()
      while (X < Z.length && Z[X] !== F) {
        if (
          Z[X] ===
          `
`
        )
          throw O("VGPU-WGSL-LEX-UNTERM-STRING", "Unterminated string", _, N)
        if (Z[X] === "\\") W()
        W()
      }
      if (X >= Z.length) throw O("VGPU-WGSL-LEX-UNTERM-STRING", "Unterminated string", _, N)
      ;(W(), H("string", K, X, _, N))
      continue
    }
    if (/[A-Za-z_]/.test(q)) {
      while (X < Z.length && /[A-Za-z0-9_]/.test(Z[X])) W()
      let F = Z.slice(K, X)
      H(aZ.has(F) ? "keyword" : "ident", K, X, _, N)
      continue
    }
    if (/[0-9]/.test(q) || (q === "." && /[0-9]/.test(Z[X + 1] ?? ""))) {
      if (q === ".") W()
      while (X < Z.length) {
        let F = Z[X]
        if (/[A-Za-z0-9_.]/.test(F)) {
          W()
          continue
        }
        if ((F === "+" || F === "-") && $6(Z[X - 1]) && /[0-9]/.test(Z[X + 1] ?? "")) {
          W()
          continue
        }
        break
      }
      H("number", K, X, _, N)
      continue
    }
    if (q.charCodeAt(0) > 127) throw Z6(Z, X, Y, Q, $)
    ;(W(), H("punct", K, X, _, N))
  }
  return J
}
function Z6(Z, $, J, X, Y) {
  let Q = $
  while (Q > 0 && H$(Z[Q - 1])) Q--
  let H = $ + 1
  while (H < Z.length && H$(Z[H])) H++
  let W = Z.slice(Q, H),
    q = X - ($ - Q),
    K = Y === void 0 ? "" : ` in ${Y}`,
    _ = $$(
      t9,
      `Non-ASCII identifier '${W}'${K} at line ${J} column ${q}; vgpu's WGSL pipeline supports ASCII identifiers only`,
      {
        fix: `Rename '${W}' using ASCII letters, digits and '_'. Unicode (XID) identifiers are tracked in ${e9}`,
        line: J,
        column: q,
      },
    )
  return ((_.range = { file: Y, start: { line: J, column: q } }), _)
}
function H$(Z) {
  return Z.charCodeAt(0) > 127 || /[A-Za-z0-9_]/.test(Z)
}
function $6(Z) {
  return Z === "e" || Z === "E" || Z === "p" || Z === "P"
}
var m = (1n << 64n) - 1n,
  zZ = 11400714785074694791n,
  dZ = 14029467366897019727n,
  q$ = 1609587929392839161n,
  _$ = 9650029242287828579n,
  K$ = 2870177450012600261n
function B$(Z, $ = 0n) {
  let J = new TextEncoder().encode(Z),
    X = 0,
    Y
  if (J.length >= 32) {
    let Q = $ + zZ + dZ,
      H = $ + dZ,
      W = $,
      q = $ - zZ,
      K = J.length - 32
    do
      ((Q = IZ(Q, pZ(J, X))),
        (X += 8),
        (H = IZ(H, pZ(J, X))),
        (X += 8),
        (W = IZ(W, pZ(J, X))),
        (X += 8),
        (q = IZ(q, pZ(J, X))),
        (X += 8))
    while (X <= K)
    ;((Y = HZ(Q, 1n) + HZ(H, 7n) + HZ(W, 12n) + HZ(q, 18n)),
      (Y = T0(Y, Q)),
      (Y = T0(Y, H)),
      (Y = T0(Y, W)),
      (Y = T0(Y, q)))
  } else Y = $ + K$
  Y = (Y + BigInt(J.length)) & m
  while (X + 8 <= J.length) ((Y ^= IZ(0n, pZ(J, X))), (Y = (HZ(Y, 27n) * zZ + _$) & m), (X += 8))
  if (X + 4 <= J.length) ((Y ^= (J6(J, X) * zZ) & m), (Y = (HZ(Y, 23n) * dZ + q$) & m), (X += 4))
  while (X < J.length) ((Y ^= (BigInt(J[X]) * K$) & m), (Y = (HZ(Y, 11n) * zZ) & m), X++)
  return (
    (Y ^= Y >> 33n),
    (Y = (Y * dZ) & m),
    (Y ^= Y >> 29n),
    (Y = (Y * q$) & m),
    (Y ^= Y >> 32n),
    Y.toString(16).padStart(16, "0")
  )
}
function IZ(Z, $) {
  return (HZ((Z + $ * dZ) & m, 31n) * zZ) & m
}
function T0(Z, $) {
  return ((Z ^= IZ(0n, $)), (Z * zZ + _$) & m)
}
function HZ(Z, $) {
  return ((Z << $) | (Z >> (64n - $))) & m
}
function pZ(Z, $) {
  let J = 0n
  for (let X = 7; X >= 0; X--) J = (J << 8n) + BigInt(Z[$ + X])
  return J
}
function J6(Z, $) {
  return (
    BigInt(Z[$]) | (BigInt(Z[$ + 1]) << 8n) | (BigInt(Z[$ + 2]) << 16n) | (BigInt(Z[$ + 3]) << 24n)
  )
}
function X6(Z) {
  return B$(Z)
}
function Y6(Z) {
  return X6(Z).slice(0, 8)
}
function N$(Z, $) {
  return `_vgsl_${Y6(Z)}__${$}`
}
function f(Z, $) {
  let J = Z.find((Q) => Q.name === $)
  if (!J) return
  let X = J.args.map((Q) => Q.text).join(""),
    Y = Number(X.replace(/[ui]$/, ""))
  return Number.isFinite(Y) ? Y : void 0
}
function UZ(Z) {
  let $ = [[]],
    J = 0,
    X = 0
  for (let Y of Z) {
    if (Y.text === "<") J++
    else if (Y.text === ">") J = Math.max(0, J - 1)
    else if (Y.text === "(") X++
    else if (Y.text === ")") X = Math.max(0, X - 1)
    if (Y.text === "," && J === 0 && X === 0) {
      $.push([])
      continue
    }
    $[$.length - 1].push(Y)
  }
  return $.map(A1).filter((Y) => Y.length > 0)
}
function A1(Z) {
  let $ = 0,
    J = Z.length
  while ($ < J && Z[$].text === ",") $++
  while (J > $ && Z[J - 1].text === ",") J--
  return Z.slice($, J)
}
function F$(Z) {
  if (Z === void 0) return
  if (!z1(Z)) return
  return Number(Z.replace(/[ui]$/, ""))
}
function z1(Z) {
  return /^(0|[1-9][0-9]*)([ui])?$/.test(Z)
}
function D0(Z) {
  if (Z === "read" || Z === "write" || Z === "read_write") return Z
  return
}
function A$(Z) {
  return ["f32", "f16", "i32", "u32", "bool"].find(($) => $ === Z)
}
function z$(Z) {
  return { kind: "scalar", name: Z === "f" ? "f32" : Z === "h" ? "f16" : Z === "i" ? "i32" : "u32" }
}
function M1(Z) {
  return Z === "f16" ? 2 : 4
}
function WZ(Z, $) {
  return Math.ceil($ / Z) * Z
}
function p(Z) {
  let $ = A1(Z)
  if ($.length === 0) throw O("VGPU-WGSL-REFLECT-TYPE", "Expected WGSL type")
  let J = $.map((Q) => Q.text).join(""),
    X = Q6(J)
  if (X) return X
  if ($[1]?.text === "<") {
    let Q = $[0].text,
      H = UZ($.slice(2, -1)),
      W = H6(Q, H)
    if (W) return W
  }
  let Y = W6(J)
  if (Y) return Y
  return q6(J)
}
function Q6(Z) {
  let $ = A$(Z)
  if ($) return { kind: "scalar", name: $ }
  let J = Z.match(/^vec([234])([fiuh])$/)
  if (J) return { kind: "vector", width: Number(J[1]), element: z$(J[2]) }
  let X = Z.match(/^mat([234])x([234])([fh])$/)
  if (X) {
    let Y = X[3] === "h" ? { kind: "scalar", name: "f16" } : { kind: "scalar", name: "f32" }
    return { kind: "matrix", columns: Number(X[1]), rows: Number(X[2]), element: Y }
  }
  return
}
function H6(Z, $) {
  if (Z === "array") {
    let J = $[1]?.map((Y) => Y.text).join(""),
      X = J === void 0 ? void 0 : F$(J)
    return { kind: "array", element: p($[0] ?? []), count: X, countExpression: J }
  }
  if (Z === "atomic") return { kind: "atomic", element: p($[0] ?? []) }
  if (Z === "vec2" || Z === "vec3" || Z === "vec4")
    return { kind: "vector", width: Number(Z.slice(3)), element: p($[0] ?? []) }
  if (/^mat[234]x[234]$/.test(Z))
    return { kind: "matrix", columns: Number(Z[3]), rows: Number(Z[5]), element: p($[0] ?? []) }
  if (Z === "ptr")
    return {
      kind: "ptr",
      addressSpace: $[0]?.map((J) => J.text).join("") ?? "",
      element: p($[1] ?? []),
      access: $[2]?.map((J) => J.text).join(""),
    }
  if (Z === "sampler") return { kind: "sampler", comparison: !1 }
  if (Z.startsWith("texture_storage_"))
    return {
      kind: "texture",
      textureKind: Z,
      dimension: Z.slice(16),
      texelFormat: $[0]?.map((J) => J.text).join(""),
      access: D0($[1]?.map((J) => J.text).join("")),
    }
  if (Z.startsWith("texture_"))
    return {
      kind: "texture",
      textureKind: Z,
      dimension: Z.slice(8),
      sampleType: $[0] ? p($[0]) : void 0,
    }
  return
}
function W6(Z) {
  if (Z === "sampler" || Z === "sampler_comparison")
    return { kind: "sampler", comparison: Z === "sampler_comparison" }
  if (Z === "texture_external") return { kind: "texture", textureKind: Z }
  if (Z.startsWith("texture_depth_"))
    return { kind: "texture", textureKind: Z, dimension: Z.slice(8) }
  if (Z.startsWith("texture_")) return { kind: "texture", textureKind: Z, dimension: Z.slice(8) }
  return
}
function q6(Z) {
  return { kind: "identifier", name: Z }
}
function t(Z) {
  if (Z?.kind !== "ident" && Z?.kind !== "keyword")
    throw O("VGPU-WGSL-REFLECT-PARSE", "Expected identifier", Z?.line, Z?.column)
  return Z.text
}
function e(Z, $, J) {
  for (let X = $; X < Z.length; X++) if (Z[X].text === J) return X
  throw O("VGPU-WGSL-REFLECT-PARSE", `Expected ${J}`, Z[$]?.line, Z[$]?.column)
}
function M$(Z, $, J, X) {
  for (let Y = $; Y < J; Y++) if (Z[Y].text === X) return Y
  return
}
function lZ(Z, $, J) {
  let X = 0
  for (let Y = $; Y < Z.length; Y++) {
    if (Z[Y].text === "{" || Z[Y].text === "(") X++
    if (Z[Y].text === "}" || Z[Y].text === ")") X = Math.max(0, X - 1)
    if (X === 0 && Z[Y].text === J) return Y
  }
  return Z.length
}
function R0(Z, $) {
  let J = Z[$].text,
    X = J === "(" ? ")" : J === "{" ? "}" : ">",
    Y = 0
  for (let Q = $; Q < Z.length; Q++) {
    if (Z[Q].text === J) Y++
    if (Z[Q].text === X) {
      if ((Y--, Y === 0)) return Q
    }
  }
  throw O("VGPU-WGSL-REFLECT-PARSE", `Unclosed ${J}`, Z[$]?.line, Z[$]?.column)
}
function C0(Z, $) {
  let J = [],
    X = $
  while (Z[X]?.text === "@") {
    let Y = Z[X],
      Q = t(Z[X + 1])
    X += 2
    let H = []
    if (Z[X]?.text === "(") {
      let W = R0(Z, X)
      ;((H = Z.slice(X + 1, W)), (X = W + 1))
    }
    J.push({ name: Q, args: H, token: Y })
  }
  return [J, X]
}
function MZ(Z) {
  switch (Z.kind) {
    case "scalar":
      return Z.name
    case "identifier":
      return Z.name
    case "vector":
      return `vec${Z.width}<${MZ(Z.element)}>`
    case "matrix":
      return `mat${Z.columns}x${Z.rows}<${MZ(Z.element)}>`
    case "array":
      return `array<${MZ(Z.element)}${Z.count === void 0 ? "" : `,${Z.count}`}>`
    default:
      return Z.kind
  }
}
function T$(Z) {
  let $ = Z.find((X) => X.name === "workgroup_size")
  if (!$) return
  let J = UZ($.args).map((X) => Number(X.map((Y) => Y.text).join("")))
  return [J[0] ?? 1, J[1] ?? 1, J[2] ?? 1]
}
function D$(Z, $) {
  if (Z[$]?.text !== "<") return { after: $ }
  let J = e(Z, $, ">"),
    X = UZ(Z.slice($ + 1, J)).map((Y) => Y.map((Q) => Q.text).join(""))
  return { addressSpace: X[0], access: D0(X[1]), after: J + 1 }
}
function R$(Z) {
  let $ = [],
    J = [],
    X = [],
    Y = [],
    Q = [],
    H = [],
    W = Z.tokens.filter((_) => _.kind !== "lineComment" && _.kind !== "blockComment"),
    q = 0,
    K = 0
  while (q < W.length) {
    let _ = W[q]
    if (_.text === "{") {
      ;(K++, q++)
      continue
    }
    if (_.text === "}") {
      ;((K = Math.max(0, K - 1)), q++)
      continue
    }
    if (K > 0) {
      q++
      continue
    }
    let N = q,
      [F, M] = C0(W, q)
    if (((q = M), W[q]?.text === "export")) q++
    let D = W[q]?.text
    if (D === "enable") {
      if (W[q + 1]?.kind === "ident") H.push(W[q + 1].text)
      q = lZ(W, q, ";") + 1
      continue
    }
    if (D === "struct") {
      let T = K6(Z, W, q, F)
      if (T.item) $.push(T.item)
      q = T.next
      continue
    }
    if (D === "alias") {
      let T = _6(Z, W, q, F)
      if (T.item) J.push(T.item)
      q = T.next
      continue
    }
    if (D === "var") {
      let T = B6(Z, W, q, F)
      if (T.item) X.push(T.item)
      q = T.next
      continue
    }
    if (D === "fn") {
      let T = N6(Z, W, q, F)
      if (T.item) Y.push(T.item)
      q = T.next
      continue
    }
    if (D === "override") {
      let T = A6(W, q, F)
      if (T.item) Q.push(T.item)
      q = T.next
      continue
    }
    q = Math.max(N + 1, q + 1)
  }
  return { structs: $, aliases: J, vars: X, entries: Y, overrides: Q, features: H }
}
function K6(Z, $, J, X) {
  let Y = t($[J + 1]),
    Q = e($, J + 2, "{"),
    H = R0($, Q)
  return {
    item: {
      name: Y,
      originalName: Y,
      mangledName: T1(Z, Y, "struct"),
      members: z6($.slice(Q + 1, H)),
      path: Z.path,
    },
    next: H + 1,
  }
}
function _6(Z, $, J, X) {
  let Y = t($[J + 1]),
    Q = e($, J + 2, "="),
    H = lZ($, Q + 1, ";")
  return {
    item: {
      name: Y,
      originalName: Y,
      mangledName: T1(Z, Y, "alias"),
      target: p($.slice(Q + 1, H)),
      path: Z.path,
    },
    next: H + 1,
  }
}
function B6(Z, $, J, X) {
  let { addressSpace: Y, access: Q, after: H } = D$($, J + 1),
    W = t($[H]),
    q = e($, H + 1, ":"),
    K = lZ($, q + 1, ";")
  return {
    item: {
      path: Z.path,
      name: W,
      mangledName: M6(X) ? W : T1(Z, W, "var"),
      attrs: X,
      addressSpace: Y,
      access: Q,
      type: p($.slice(q + 1, K)),
    },
    next: K + 1,
  }
}
function N6(Z, $, J, X) {
  let Y = t($[J + 1]),
    Q = X.find((q) => q.name === "vertex" || q.name === "fragment" || q.name === "compute")?.name
  if (!Q) return { item: void 0, next: J + 1 }
  let H = e($, J + 2, "("),
    W = R0($, H)
  return {
    item: {
      name: Y,
      mangledName: Y,
      stage: Q,
      workgroupSize: T$(X),
      path: Z.path,
      params: F6($.slice(H + 1, W)),
    },
    next: W + 1,
  }
}
function F6(Z) {
  let $ = [],
    J = 0
  while (J < Z.length) {
    let [X, Y] = C0(Z, J)
    if (((J = Y), !Z[J] || Z[J].text === ",")) {
      J++
      continue
    }
    let Q = t(Z[J]),
      H = e(Z, J + 1, ":"),
      W = H + 1,
      q = 0
    while (W < Z.length) {
      if (Z[W].text === "<") q++
      if (Z[W].text === ">") q = Math.max(0, q - 1)
      if (q === 0 && Z[W].text === ",") break
      W++
    }
    ;($.push({ name: Q, attrs: X, type: p(Z.slice(H + 1, W)) }), (J = W + 1))
  }
  return $
}
function A6(Z, $, J) {
  let X = t(Z[$ + 1]),
    Y = lZ(Z, $ + 1, ";"),
    Q = M$(Z, $ + 2, Y, "=")
  return {
    item: {
      name: X,
      mangledName: X,
      id: f(J, "id"),
      defaultValue:
        Q === void 0
          ? void 0
          : Z.slice(Q + 1, Y)
              .map((H) => H.text)
              .join(""),
    },
    next: Y + 1,
  }
}
function z6(Z) {
  let $ = [],
    J = 0
  while (J < Z.length) {
    let [X, Y] = C0(Z, J)
    if (((J = Y), !Z[J] || Z[J].text === "," || Z[J].text === ";")) {
      J++
      continue
    }
    let Q = t(Z[J]),
      H = e(Z, J + 1, ":"),
      W = H + 1,
      q = 0
    while (W < Z.length) {
      if (Z[W].text === "<") q++
      if (Z[W].text === ">") q = Math.max(0, q - 1)
      if (q === 0 && (Z[W].text === "," || Z[W].text === ";")) break
      W++
    }
    ;($.push({
      name: Q,
      attrs: X,
      type: p(Z.slice(H + 1, W)),
      align: f(X, "align"),
      size: f(X, "size"),
    }),
      (J = W + 1))
  }
  return $
}
function T1(Z, $, J) {
  return J === "override" ? $ : N$(Z.path, $)
}
function M6(Z) {
  return f(Z, "group") !== void 0 || f(Z, "binding") !== void 0
}
var T6 = "literal length required for auto layout; use draw.group(n, bg) manual binding",
  D6 =
    "VGPUError: `bool` is not host-shareable in uniform/storage. Fix: use `u32` (0 | 1) → struct Params { enabled: u32 }",
  C$ = "use a manual group claim (`draw.group(n, bg)`)"
function j$(Z = 1, $ = 1) {
  return O("VGPU-WGSL-REFLECT-ARRAY-LENGTH", T6, Z, $)
}
function D1(Z = 1, $ = 1) {
  return O("VGPU-WGSL-REFLECT-BOOL-HOST-SHAREABLE", D6, Z, $)
}
function SZ(Z, $, J = 1, X = 1) {
  return O("VGPU-WGSL-REFLECT-UNKNOWN-TYPE", `type '${Z}' is unknown in ${$}; ${C$}`, J, X)
}
function R1(Z, $, J = 1, X = 1) {
  return O(
    "VGPU-WGSL-REFLECT-NS-TYPE",
    `type '${Z}' is a namespace-member import; use a named import or manual @group(1+) binding`,
    J,
    X,
  )
}
function C1(Z, $ = 1, J = 1) {
  return O("VGPU-WGSL-REFLECT-NON-HOST-SHAREABLE", `Type ${Z} is not host-shareable; ${C$}`, $, J)
}
var TZ = "naga-standard"
function O$(Z, $, J) {
  let X = new Map()
  for (let H of $) {
    let W = new Map()
    for (let q of [...H.structs, ...H.aliases])
      W.set(q.originalName, {
        path: q.path,
        name: q.originalName,
        mangledName: q.mangledName,
        kind: "members" in q ? "struct" : "alias",
      })
    X.set(H.structs[0]?.path ?? H.aliases[0]?.path ?? H.vars[0]?.path ?? "", W)
  }
  let Y = new Map(Z.map((H) => [H.path, X.get(H.path) ?? new Map()])),
    Q = new Map()
  for (let H of Z) {
    let W = new Map(Y.get(H.path))
    for (let q of H.parsed.imports) R6(H, q, W, Z, Y, J)
    Q.set(H.path, W)
  }
  return Q
}
function R6(Z, $, J, X, Y, Q) {
  let H = C6($, Z.path, X, Q),
    W = Y.get(H)
  for (let q of $.bindings) {
    if (q.namespace) {
      J.set(q.local, { path: H, name: q.local, mangledName: q.local, kind: "namespace" })
      continue
    }
    let K = W?.get(q.imported)
    if (K) J.set(q.local, K)
  }
}
function V$(Z, $) {
  let J = new Map(),
    X = new Map(),
    Y = new Map(),
    Q = { structs: J, aliases: X, byMangled: Y }
  for (let H of Z) {
    for (let W of H.structs) {
      let q = {
        name: W.name,
        mangledName: W.mangledName,
        members: W.members.map((K) => ({
          name: K.name,
          type: qZ(K.type, W.path, $, Q),
          align: K.align,
          size: K.size,
        })),
      }
      ;(J.set(W.mangledName, q), Y.set(W.mangledName, q))
    }
    for (let W of H.aliases) {
      let q = { name: W.name, mangledName: W.mangledName, target: qZ(W.target, W.path, $, Q) }
      ;(X.set(W.mangledName, q), Y.set(W.mangledName, q))
    }
  }
  return { structs: J, aliases: X, byMangled: Y }
}
function qZ(Z, $, J, X) {
  switch (Z.kind) {
    case "identifier": {
      let Y = Z.name.indexOf(".")
      if (Y > 0) {
        let H = Z.name.slice(0, Y)
        if (J.get($)?.get(H)?.kind === "namespace") throw R1(Z.name, $)
      }
      let Q = J.get($)?.get(Z.name)
      if (Q?.kind === "namespace") throw R1(Z.name, $)
      if (!Q) throw SZ(Z.name, $)
      return { kind: "identifier", name: Q.name, mangledName: Q.mangledName }
    }
    case "array":
    case "atomic":
    case "vector":
    case "matrix":
    case "ptr":
      return { ...Z, element: qZ(Z.element, $, J, X) }
    case "texture":
      return { ...Z, sampleType: Z.sampleType ? qZ(Z.sampleType, $, J, X) : void 0 }
    default:
      return Z
  }
}
function KZ(Z, $) {
  if (!$ || Z.kind !== "identifier") return Z
  let J = $.aliases.get(Z.mangledName ?? Z.name)
  return J ? KZ(J.target, $) : Z
}
function j0(Z, $) {
  let J = KZ(Z, $)
  switch (J.kind) {
    case "array":
    case "atomic":
    case "vector":
    case "matrix":
    case "ptr":
      return { ...J, element: j0(J.element, $) }
    case "texture":
      return { ...J, sampleType: J.sampleType ? j0(J.sampleType, $) : void 0 }
    default:
      return J
  }
}
function C6(Z, $, J, X) {
  let Y = j6(Z, $, X)
  if (Y !== void 0 && J.some((K) => K.path === Y)) return Y
  let Q = Z.from,
    H = $.slice(0, $.lastIndexOf("/") + 1),
    W = Q.startsWith("/") ? Q : O6(`${H}${Q}`)
  return [Q, W].find((K) => J.some((_) => _.path === K)) ?? Y ?? W
}
function j6(Z, $, J) {
  if (!J) return
  try {
    return J($, Z)
  } catch {
    return
  }
}
function O6(Z) {
  let $ = Z.startsWith("/"),
    J = []
  for (let X of Z.split("/")) {
    if (!X || X === ".") continue
    if (X === "..") J.pop()
    else J.push(X)
  }
  return `${$ ? "/" : ""}${J.join("/")}`
}
function EZ(Z, $, J = MZ(Z), X = J, Y) {
  let Q = Y ? j0(Z, Y) : Z
  return V6(Q, $, J, X, Y)
}
function V6(Z, $, J, X, Y) {
  switch (Z.kind) {
    case "scalar":
      return P6(Z, $, J, X)
    case "atomic":
      return G6(Z, $, J, X)
    case "vector":
      return L6(Z, $, J, X, Y)
    case "matrix":
      return I6(Z, $, J, X, Y)
    case "array":
      return U6(Z, $, J, X, Y)
    case "identifier":
      return E6(Z, $, J, X, Y)
    default:
      throw C1(MZ(Z))
  }
}
function P6(Z, $, J, X) {
  let Y = M1(Z.name)
  if (Z.name === "bool") throw D1()
  return { name: J, mangledName: X, addressSpace: $, layoutMode: TZ, type: Z, align: Y, size: Y }
}
function G6(Z, $, J, X) {
  return { name: J, mangledName: X, addressSpace: $, layoutMode: TZ, type: Z, align: 4, size: 4 }
}
function L6(Z, $, J, X, Y) {
  let H = EZ(Z.element, $, J, X, Y).size ?? 4,
    W = Z.width === 2 ? H * 2 : H * 4
  return {
    name: J,
    mangledName: X,
    addressSpace: $,
    layoutMode: TZ,
    type: Z,
    align: W,
    size: H * Z.width,
  }
}
function I6(Z, $, J, X, Y) {
  let Q = { kind: "vector", width: Z.rows, element: Z.element },
    H = EZ(Q, $, `${J}[]`, `${X}[]`, Y),
    W = WZ(H.align, H.size ?? 0)
  return {
    name: J,
    mangledName: X,
    addressSpace: $,
    layoutMode: TZ,
    type: Z,
    align: H.align,
    size: W * Z.columns,
    stride: W,
    element: H,
  }
}
function U6(Z, $, J, X, Y) {
  S6(Z.countExpression)
  let Q = EZ(Z.element, $, `${J}[]`, `${X}[]`, Y),
    H = WZ(oZ(Z.element, $, Y), Q.size ?? 0)
  return {
    name: J,
    mangledName: X,
    addressSpace: $,
    layoutMode: TZ,
    type: Z,
    align: oZ(Z, $, Y),
    size: Z.count === void 0 ? void 0 : H * Z.count,
    stride: H,
    element: Q,
    runtimeSized: Z.count === void 0,
  }
}
function S6(Z) {
  if (Z !== void 0 && !z1(Z)) throw j$()
}
function E6(Z, $, J, X, Y) {
  if (!Y) throw SZ(Z.name, "<unknown>")
  let Q = Y.structs.get(Z.mangledName ?? Z.name)
  if (!Q) throw SZ(Z.name, "<unknown>")
  let H = [],
    W = 0,
    q = 1
  for (let _ of Q.members) {
    let N = w6(_, $, W, Y)
    ;(H.push(N.member),
      (W = x6($, _.type, N.offset, N.member.size ?? 0, Y)),
      (q = Math.max(q, N.member.align)))
  }
  let K = k6($, q)
  return {
    name: J,
    mangledName: X,
    addressSpace: $,
    layoutMode: TZ,
    type: Z,
    align: K,
    size: WZ(K, W),
    members: H,
  }
}
function w6(Z, $, J, X) {
  let Y = EZ(Z.type, $, Z.name, Z.name, X),
    Q = Math.max(oZ(Z.type, $, X), Z.align ?? 1),
    H = Math.max(Y.size ?? 0, Z.size ?? 0),
    W = WZ(Q, J)
  return {
    member: {
      name: Z.name,
      offset: W,
      align: Q,
      size: H,
      type: Z.type,
      layout: Y,
      explicitAlign: Z.align,
      explicitSize: Z.size,
    },
    offset: W,
  }
}
function x6(Z, $, J, X, Y) {
  return J + (Z === "uniform" && h6($, Y) ? WZ(16, X) : X)
}
function h6(Z, $) {
  let J = KZ(Z, $)
  return J.kind === "identifier" && $.structs.has(J.mangledName ?? J.name)
}
function k6(Z, $) {
  return Z === "uniform" ? WZ(16, $) : $
}
function oZ(Z, $, J) {
  let X = J ? KZ(Z, J) : Z,
    Y = O0(X, $, J)
  return $ === "uniform" && f6(X, J) ? WZ(16, Y) : Y
}
function f6(Z, $) {
  return (
    Z.kind === "array" || (Z.kind === "identifier" && !!$?.structs.get(Z.mangledName ?? Z.name))
  )
}
function O0(Z, $, J) {
  let X = J ? KZ(Z, J) : Z
  switch (X.kind) {
    case "scalar":
      return b6(X.name)
    case "atomic":
      return 4
    case "vector":
      return X.width === 2 ? O0(X.element, $, J) * 2 : O0(X.element, $, J) * 4
    case "matrix":
      return O0({ kind: "vector", width: X.rows, element: X.element }, $, J)
    case "array":
      return oZ(X.element, $, J)
    case "identifier":
      return y6(X, $, J)
    default:
      throw C1(MZ(X))
  }
}
function b6(Z) {
  if (Z === "bool") throw D1()
  return M1(Z)
}
function y6(Z, $, J) {
  let X = J?.structs.get(Z.mangledName ?? Z.name)
  if (!X) throw SZ(Z.name, "<unknown>")
  return Math.max(1, ...X.members.map((Y) => Math.max(oZ(Y.type, $, J), Y.align ?? 1)))
}
var v6 = /^_vgsl_[0-9a-f]{8,16}__[A-Za-z_][A-Za-z0-9_]*$/,
  g6 = new Set(["fn", "struct", "const", "alias", "var", "override"])
function V0(Z) {
  return new P$(Z).analyze()
}
class P$ {
  tokens
  scopes = []
  declarations = []
  references = []
  functions = []
  preserved = new Map()
  symbolsByScope = new Map()
  moduleFallbackReasons = []
  pendingSymbols = []
  moduleScopeId
  constructor(Z) {
    ;((this.tokens = Z), (this.moduleScopeId = this.createScope("module", void 0, void 0, 0)))
  }
  analyze() {
    this.collectTopLevel()
    for (let Z of this.functions) this.walkFunction(Z)
    return {
      tokens: this.tokens,
      scopes: this.scopes,
      declarations: this.declarations,
      references: this.references,
      functions: this.functions,
      preservedTokens: [...this.preserved.entries()].map(([Z, $]) => ({
        tokenIndex: Z,
        reason: $,
      })),
      fallback: {
        wholeModule: this.moduleFallbackReasons.length > 0,
        reasons: this.moduleFallbackReasons,
      },
    }
  }
  collectTopLevel() {
    let Z = 0
    for (let $ = 0; $ < this.tokens.length; $++) {
      let J = this.tokens[$]
      if (ZZ(J)) continue
      if (J.text === "{") {
        Z++
        continue
      }
      if (J.text === "}") {
        if ((Z--, Z < 0)) (this.moduleFallback("unmatched top-level closing brace", $), (Z = 0))
        continue
      }
      if (Z !== 0) continue
      if (J.text === "@") {
        $ = this.preserveAttribute($)
        continue
      }
      if (
        J.text === "enable" ||
        J.text === "requires" ||
        J.text === "diagnostic" ||
        J.text === "const_assert"
      ) {
        $ = this.preserveStatement($, "directive")
        continue
      }
      if (J.text === "export") continue
      if (J.text === "struct") {
        $ = this.collectStruct($)
        continue
      }
      if (J.text === "fn") {
        $ = this.collectFunction($)
        continue
      }
      if (J.text === "const" || J.text === "alias" || J.text === "var" || J.text === "override") {
        $ = this.preserveGlobalDeclaration($)
        continue
      }
      if (J.kind === "keyword" && !g6.has(J.text))
        this.moduleFallback(`unexpected top-level keyword '${J.text}'`, $)
    }
    if (Z !== 0) this.moduleFallback("unclosed top-level brace", this.tokens.length - 1)
    this.scopes[this.moduleScopeId].endToken = Math.max(0, this.tokens.length - 1)
  }
  collectStruct(Z) {
    let $ = this.nextSig(Z)
    if ($ === void 0 || this.tokens[$]?.kind !== "ident")
      return (this.moduleFallback("struct without name", Z), Z)
    this.preserveToken($, "global")
    let J = this.nextSig($)
    if (J === void 0 || this.tokens[J]?.text !== "{")
      return (this.moduleFallback("struct without body", Z), $)
    let X = this.findMatching(J, "{", "}")
    if (X === void 0) return (this.moduleFallback("unclosed struct body", J), J)
    for (let Y = J; Y <= X; Y++)
      if (this.tokens[Y]?.kind === "ident") this.preserveToken(Y, "struct")
    return X
  }
  collectFunction(Z) {
    let $ = this.nextSig(Z)
    if ($ === void 0 || this.tokens[$]?.kind !== "ident")
      return (this.moduleFallback("function without name", Z), Z)
    let J = this.tokens[$].text,
      X = v6.test(J) && !this.hasEntryAttributeBefore(Z),
      Y = this.addDeclaration(J, "function", $, this.moduleScopeId, void 0, X)
    if (!X) this.preserveToken($, "global")
    let Q = this.nextSig($)
    if (Q === void 0 || this.tokens[Q]?.text !== "(")
      return (this.moduleFallback("function without parameter list", $), $)
    let H = this.findMatching(Q, "(", ")")
    if (H === void 0) return (this.moduleFallback("unclosed function parameter list", Q), Q)
    let W = this.findNextText(H + 1, "{")
    if (W === void 0) return (this.moduleFallback("function without body", H), H)
    this.preserveFunctionSignatureTail(H + 1, W)
    let q = this.findMatching(W, "{", "}")
    if (q === void 0) return (this.moduleFallback("unclosed function body", W), W)
    let K = this.createScope("function", this.moduleScopeId, this.functions.length, Q)
    return (
      this.functions.push({
        id: this.functions.length,
        name: J,
        nameTokenIndex: $,
        scopeId: K,
        bodyStartToken: W,
        bodyEndToken: q,
        skipped: !1,
        fallbackReasons: [],
      }),
      this.collectParams(Q, H, K, this.functions.length - 1),
      (this.scopes[K].endToken = q),
      q
    )
  }
  collectParams(Z, $, J, X) {
    for (let Y = Z + 1; Y < $; Y++) {
      let Q = this.tokens[Y]
      if (ZZ(Q)) continue
      if (Q.text === "@") {
        Y = this.preserveAttribute(Y)
        continue
      }
      if (
        Q.kind === "ident" &&
        this.nextSig(Y) !== void 0 &&
        this.tokens[this.nextSig(Y)]?.text === ":"
      ) {
        this.addDeclaration(Q.text, "param", Y, J, X, !0)
        let H = this.nextSig(Y)
        Y = this.preserveTypeFrom(H + 1, [",", ")"], $)
      }
    }
  }
  preserveFunctionSignatureTail(Z, $) {
    for (let J = Z; J < $; J++) {
      let X = this.tokens[J]
      if (ZZ(X)) continue
      if (X.text === "@") {
        J = this.preserveAttribute(J)
        continue
      }
      if (X.kind === "ident") this.preserveToken(J, "type")
    }
  }
  preserveGlobalDeclaration(Z) {
    let $ = Z + 1
    if (this.tokens[Z]?.text === "var") {
      let Y = this.nextSig(Z)
      if (Y !== void 0 && this.tokens[Y]?.text === "<") {
        let Q = this.findMatching(Y, "<", ">")
        if (Q === void 0) return (this.moduleFallback("unparseable top-level var template", Y), Y)
        ;(this.preserveRange(Y, Q, "type"), ($ = Q + 1))
      }
    }
    let J = this.findNextIdent($)
    if (J !== void 0)
      (this.preserveToken(J, "global"),
        this.addDeclaration(this.tokens[J].text, "global", J, this.moduleScopeId, void 0, !1))
    let X = this.findStatementEnd(Z)
    for (let Y = Z; Y <= X; Y++)
      if (this.tokens[Y]?.kind === "ident") this.preserveToken(Y, "global")
    return X
  }
  walkFunction(Z) {
    let $ = [this.moduleScopeId, Z.scopeId],
      J = [],
      X = (H, W) => {
        let q = this.createScope(H, $[$.length - 1], Z.id, W)
        return ($.push(q), q)
      },
      Y = (H) => {
        if ($.length <= 2) {
          this.functionFallback(Z, "scope frame underflow", H)
          return
        }
        let W = $.pop()
        return ((this.scopes[W].endToken = H), W)
      }
    X("block", Z.bodyStartToken)
    let Q = 1
    for (let H = Z.bodyStartToken + 1; H < Z.bodyEndToken; H++) {
      this.activatePendingSymbols(H)
      let W = this.tokens[H]
      if (ZZ(W)) continue
      if (W.text === "@") {
        H = this.preserveAttribute(H)
        continue
      }
      if (W.text === ".") {
        let K = this.nextSig(H)
        if (K !== void 0 && this.tokens[K]?.kind === "ident") this.preserveToken(K, "member")
        continue
      }
      if (W.text === "enable" || W.text === "requires" || W.text === "diagnostic") {
        H = this.preserveStatement(H, "directive")
        continue
      }
      if (W.text === "for") {
        let K = X("for-init", H),
          _ = this.nextSig(H)
        if (_ === void 0 || this.tokens[_]?.text !== "(")
          this.functionFallback(Z, "for without parenthesized header", H)
        J.push({ scopeId: K, headerDepth: 0, awaitingBody: !1 })
        continue
      }
      let q = J[J.length - 1]
      if (q && q.bodyDepth === void 0) {
        if (W.text === "(") q.headerDepth++
        if (W.text === ")") {
          if ((q.headerDepth--, q.headerDepth <= 0)) q.awaitingBody = !0
        }
      }
      if (W.text === "{") {
        Q++
        let K = m6(J, (_) => _.awaitingBody && _.bodyDepth === void 0)
        if (K) K.bodyDepth = Q
        X("block", H)
        continue
      }
      if (W.text === "}") {
        let K = Q
        ;(Y(H), Q--)
        while (J.length > 0 && J[J.length - 1].bodyDepth === K) (Y(H), J.pop())
        if (Q < 0) this.functionFallback(Z, "unmatched closing brace", H)
        continue
      }
      if (W.text === ":") {
        H = this.preserveTypeFrom(H + 1, ["=", ";", ",", ")", "{"], Z.bodyEndToken)
        continue
      }
      if (W.text === "-" && this.tokens[this.nextSig(H) ?? -1]?.text === ">") {
        H = this.preserveTypeFrom((this.nextSig(H) ?? H) + 1, ["{"], Z.bodyEndToken)
        continue
      }
      if (W.text === "let" || W.text === "const" || W.text === "var") {
        H = this.collectLocalDeclaration(H, $[$.length - 1], Z)
        continue
      }
      if (W.kind === "ident" && !this.preserved.has(H)) {
        let K = this.resolve(W.text, $)
        if (K !== void 0)
          this.references.push({
            name: W.text,
            tokenIndex: H,
            declarationId: K,
            scopeId: $[$.length - 1],
            functionId: Z.id,
          })
        else this.preserveToken(H, "unknown")
      }
    }
    while ($.length > 2) Y(Z.bodyEndToken)
  }
  collectLocalDeclaration(Z, $, J) {
    let X = this.tokens[Z].text,
      Y = Z + 1
    if (X === "var") {
      let W = this.nextSig(Z)
      if (W !== void 0 && this.tokens[W]?.text === "<") {
        let q = this.findMatching(W, "<", ">")
        if (q === void 0) return (this.functionFallback(J, "unparseable var template", W), W)
        ;(this.preserveRange(W, q, "type"), (Y = q + 1))
      }
    }
    let Q = this.findNextIdent(Y)
    if (Q === void 0 || Q >= J.bodyEndToken)
      return (this.functionFallback(J, `${X} without identifier`, Z), Z)
    this.addDeclaration(this.tokens[Q].text, X, Q, $, J.id, !0, this.findStatementEnd(Z))
    let H = this.nextSig(Q)
    if (H !== void 0 && this.tokens[H]?.text === ":")
      return this.preserveTypeFrom(H + 1, ["=", ";", ",", ")"], J.bodyEndToken)
    return Q
  }
  addDeclaration(Z, $, J, X, Y, Q, H) {
    let W = this.declarations.length
    if (
      (this.declarations.push({
        id: W,
        name: Z,
        kind: $,
        tokenIndex: J,
        scopeId: X,
        functionId: Y,
        safeToRename: Q,
      }),
      H !== void 0)
    )
      this.pendingSymbols.push({ name: Z, id: W, scopeId: X, activateAfter: H })
    else this.activateSymbol(Z, W, X)
    return W
  }
  activatePendingSymbols(Z) {
    for (let $ = this.pendingSymbols.length - 1; $ >= 0; $--) {
      let J = this.pendingSymbols[$]
      if (J.activateAfter >= Z) continue
      ;(this.activateSymbol(J.name, J.id, J.scopeId), this.pendingSymbols.splice($, 1))
    }
  }
  activateSymbol(Z, $, J) {
    let X = this.symbolsByScope.get(J)
    if (!X) ((X = new Map()), this.symbolsByScope.set(J, X))
    if (!X.has(Z)) X.set(Z, $)
  }
  resolve(Z, $) {
    for (let J = $.length - 1; J >= 0; J--) {
      let X = this.symbolsByScope.get($[J])?.get(Z)
      if (X !== void 0) return X
    }
    return
  }
  preserveAttribute(Z) {
    this.preserveToken(Z, "attribute")
    let $ = this.nextSig(Z)
    if ($ === void 0) return Z
    this.preserveToken($, "attribute")
    let J = this.nextSig($)
    if (J === void 0 || this.tokens[J]?.text !== "(") return $
    let X = this.findMatching(J, "(", ")")
    if (X === void 0) return (this.preserveRange(J, J, "attribute"), J)
    return (this.preserveRange(J, X, "attribute"), X)
  }
  preserveTypeFrom(Z, $, J) {
    let X = 0,
      Y = 0,
      Q = 0,
      H = Z - 1
    for (let W = Z; W < J; W++) {
      let q = this.tokens[W]
      if (ZZ(q)) continue
      if (X === 0 && Y === 0 && Q === 0 && $.includes(q.text)) return Math.max(Z - 1, W - 1)
      if (q.text === "<") X++
      else if (q.text === ">") X = Math.max(0, X - 1)
      else if (q.text === "(") Y++
      else if (q.text === ")") {
        if (Y === 0 && $.includes(")")) return Math.max(Z - 1, W - 1)
        Y = Math.max(0, Y - 1)
      } else if (q.text === "[") Q++
      else if (q.text === "]") Q = Math.max(0, Q - 1)
      if (q.kind === "ident") this.preserveToken(W, "type")
      H = W
    }
    return H
  }
  preserveStatement(Z, $) {
    let J = this.findStatementEnd(Z)
    return (this.preserveRange(Z, J, $), J)
  }
  preserveRange(Z, $, J) {
    for (let X = Z; X <= $; X++)
      if (
        this.tokens[X] &&
        this.tokens[X].kind !== "lineComment" &&
        this.tokens[X].kind !== "blockComment"
      )
        this.preserveToken(X, J)
  }
  preserveToken(Z, $) {
    if (!this.preserved.has(Z)) this.preserved.set(Z, $)
  }
  createScope(Z, $, J, X) {
    let Y = this.scopes.length
    return (this.scopes.push({ id: Y, kind: Z, parentId: $, functionId: J, startToken: X }), Y)
  }
  nextSig(Z) {
    for (let $ = Z + 1; $ < this.tokens.length; $++) if (!ZZ(this.tokens[$])) return $
    return
  }
  findNextIdent(Z) {
    for (let $ = Z; $ < this.tokens.length; $++) {
      let J = this.tokens[$]
      if (ZZ(J)) continue
      if (J.kind === "ident") return $
      if (J.text !== "@") return
    }
    return
  }
  findNextText(Z, $) {
    for (let J = Z; J < this.tokens.length; J++)
      if (!ZZ(this.tokens[J]) && this.tokens[J].text === $) return J
    return
  }
  findStatementEnd(Z) {
    let $ = 0
    for (let J = Z; J < this.tokens.length; J++) {
      let X = this.tokens[J].text
      if (X === "(") $++
      else if (X === ")") $ = Math.max(0, $ - 1)
      else if ($ === 0 && (X === ";" || X === "{" || X === "}")) return J
    }
    return this.tokens.length - 1
  }
  findMatching(Z, $, J) {
    let X = 0
    for (let Y = Z; Y < this.tokens.length; Y++) {
      let Q = this.tokens[Y].text
      if (Q === $) X++
      if (Q === J) {
        if ((X--, X === 0)) return Y
      }
    }
    return
  }
  hasEntryAttributeBefore(Z) {
    for (let $ = Z - 1; $ >= 0; $--) {
      let J = this.tokens[$]
      if (ZZ(J)) continue
      if (J.text === ")" || J.kind === "ident" || J.text === "@") {
        let X = J.text
        if (X === "compute" || X === "vertex" || X === "fragment") return !0
        continue
      }
      break
    }
    return !1
  }
  moduleFallback(Z, $) {
    this.moduleFallbackReasons.push(`${Z} at token ${$}`)
  }
  functionFallback(Z, $, J) {
    ;((Z.skipped = !0), Z.fallbackReasons.push(`${$} at token ${J}`))
  }
}
function m6(Z, $) {
  for (let J = Z.length - 1; J >= 0; J--) if ($(Z[J])) return Z[J]
  return
}
function ZZ(Z) {
  return Z.kind === "lineComment" || Z.kind === "blockComment"
}
var c6 = new Set([
    "textureSample",
    "textureSampleBias",
    "textureSampleLevel",
    "textureSampleGrad",
    "textureGather",
    "textureSampleBaseClampToEdge",
  ]),
  u6 = new Set(["textureSampleCompare", "textureSampleCompareLevel", "textureGatherCompare"])
function G$(Z, $, J) {
  let X = new Map()
  for (let Y = 0; Y < Z.length; Y++) {
    let Q = Z[Y],
      H = $[Y],
      W = V0(Q.tokens),
      q = new Map()
    for (let _ of H.vars) {
      let N = f(_.attrs, "group"),
        F = f(_.attrs, "binding"),
        M = W.declarations.find((D) => D.kind === "global" && D.name === _.name)
      if (N !== void 0 && F !== void 0 && M) q.set(M.id, { group: N, binding: F })
    }
    let K = new Map()
    for (let _ of W.declarations) {
      if (_.kind !== "function") continue
      let N = W.functions.find((F) => F.nameTokenIndex === _.tokenIndex)
      if (N) K.set(_.id, N.id)
    }
    for (let _ of H.entries) {
      let N = W.functions.find((T) => T.name === _.name),
        F = [],
        M = W.fallback.wholeModule || !N
      if (!M && N) M = !L$(N.id, new Map(), new Set(), W, q, K, F)
      let D = N ? i6(N.id, W, q, K) : J.map(j1)
      X.set(_, M ? n6(J, D) : s6(F))
    }
  }
  return X
}
function L$(Z, $, J, X, Y, Q, H) {
  let W = X.functions[Z]
  if (!W || W.skipped) return !1
  let q = `${Z}|${[...$].map(([N, F]) => `${N}:${F.group}:${F.binding}`).join(",")}`
  if (J.has(q)) return !0
  J.add(q)
  let K = X.references.filter((N) => N.functionId === Z),
    _ = new Map(K.map((N) => [N.tokenIndex, N]))
  for (let N = W.bodyStartToken + 1; N < W.bodyEndToken; N++) {
    let F = X.tokens[N]?.text,
      M = c6.has(F ?? "") ? "filtering" : u6.has(F ?? "") ? "comparison" : void 0,
      D = _.get(N),
      T = D && Q.get(D.declarationId)
    if (!M && T === void 0) continue
    let V = o6(X, N)
    if (V === void 0 || X.tokens[V]?.text !== "(") continue
    let L = l6(X, V)
    if (!L) return !1
    let I = L.map(([x, k]) => p6(x, k, X, Y, $))
    if (M) {
      let x = F === "textureGather" && !d6(L[0], X, Y, $) ? 1 : 0,
        k = I[x],
        G = I[x + 1]
      if (!k || !G) return !1
      H.push({ texture: k, sampler: G, mode: M })
    } else {
      let x = X.declarations
          .filter((G) => G.kind === "param" && G.functionId === T)
          .sort((G, w) => G.tokenIndex - w.tokenIndex),
        k = new Map()
      for (let G = 0; G < x.length; G++) if (I[G]) k.set(x[G].id, I[G])
      if (!L$(T, k, J, X, Y, Q, H)) return !1
    }
  }
  return !0
}
function p6(Z, $, J, X, Y) {
  for (let Q of J.references) {
    if (Q.tokenIndex < Z || Q.tokenIndex > $) continue
    let H = X.get(Q.declarationId) ?? Y.get(Q.declarationId)
    if (H) return H
  }
  return
}
function d6(Z, $, J, X) {
  let Y = $.references.find((Q) => Q.tokenIndex >= Z[0] && Q.tokenIndex <= Z[1])
  return Y?.tokenIndex === Z[0] ? (J.get(Y.declarationId) ?? X.get(Y.declarationId)) : void 0
}
function l6(Z, $) {
  let J = [],
    X = 1,
    Y = 0,
    Q = 0,
    H = 0,
    W = $ + 1
  for (let q = $ + 1; q < Z.tokens.length; q++) {
    let K = Z.tokens[q].text
    if (K === "(") X++
    else if (K === ")") {
      if ((X--, X === 0)) return (J.push([W, q - 1]), J)
    } else if (K === "[") Y++
    else if (K === "]") Y--
    else if (K === "{") Q++
    else if (K === "}") Q--
    else if (K === "<") H++
    else if (K === ">") H--
    else if (K === "," && X === 1 && Y === 0 && Q === 0 && H === 0)
      (J.push([W, q - 1]), (W = q + 1))
  }
  return
}
function o6(Z, $) {
  for (let J = $ + 1; J < Z.tokens.length; J++)
    if (Z.tokens[J].kind !== "lineComment" && Z.tokens[J].kind !== "blockComment") return J
  return
}
function i6(Z, $, J, X) {
  let Y = [Z],
    Q = new Set(),
    H = new Map()
  while (Y.length) {
    let W = Y.pop()
    if (Q.has(W)) continue
    Q.add(W)
    for (let q of $.references) {
      if (q.functionId !== W) continue
      let K = J.get(q.declarationId)
      if (K) H.set(`${K.group}:${K.binding}`, K)
      let _ = X.get(q.declarationId)
      if (_ !== void 0) Y.push(_)
    }
  }
  return [...H.values()]
}
function n6(Z, $) {
  let J = new Set($.map((H) => `${H.group}:${H.binding}`)),
    X = Z.filter((H) => J.has(`${H.group}:${H.binding}`)),
    Y = X.filter(
      (H) =>
        H.bindingLayout?.kind === "texture" &&
        H.bindingLayout.texture.sampleType === "unfilterable-float" &&
        !H.bindingLayout.texture.multisampled,
    ),
    Q = X.filter(
      (H) => H.bindingLayout?.kind === "sampler" && H.bindingLayout.sampler.type === "filtering",
    )
  return Y.flatMap((H) => Q.map((W) => ({ texture: j1(H), sampler: j1(W), mode: "filtering" })))
}
function j1(Z) {
  return { group: Z.group, binding: Z.binding }
}
function s6(Z) {
  let $ = new Set()
  return Z.filter((J) => {
    let X = `${J.texture.group}:${J.texture.binding}:${J.sampler.group}:${J.sampler.binding}:${J.mode}`
    if ($.has(X)) return !1
    return ($.add(X), !0)
  })
}
function U$(Z, $) {
  let J = Z.map(R$),
    X = O$(Z, J, $),
    Y = V$(J, X),
    Q = [],
    H = []
  for (let K of J)
    for (let _ of K.vars) {
      let N = f(_.attrs, "group"),
        F = f(_.attrs, "binding")
      if (N === void 0 || F === void 0) continue
      let M = qZ(_.type, _.path, X, Y),
        D = X$(M, _.addressSpace),
        T =
          _.addressSpace === "uniform" || _.addressSpace === "storage"
            ? EZ(M, _.addressSpace, _.name, _.mangledName, Y)
            : void 0
      if (T) H.push(T)
      Q.push({
        group: N,
        binding: F,
        name: _.name,
        mangledName: _.mangledName,
        type: M,
        kind: D,
        addressSpace: _.addressSpace,
        access: _.access,
        struct: M.kind === "identifier" ? Y.structs.get(M.mangledName ?? M.name) : void 0,
        layout: T,
        bindingLayout: Y$(D, _.addressSpace, _.access, M, T),
      })
    }
  Q.sort((K, _) => K.group - _.group || K.binding - _.binding)
  let W = r6(Z, J, Q),
    q = G$(Z, J, Q)
  return {
    bindings: Q,
    entryPoints: J.flatMap((K) =>
      K.entries.map((_) =>
        a6(
          _,
          J.flatMap((N) => N.structs),
          X,
          Y,
          W.get(_) ?? Q,
          q.get(_) ?? [],
        ),
      ),
    ),
    overrides: J.flatMap((K) => K.overrides),
    featuresRequired: [...new Set(J.flatMap((K) => K.features))],
    aliases: [...Y.aliases.values()],
    structs: [...Y.structs.values()],
    hostShareableLayouts: H,
  }
}
function r6(Z, $, J) {
  let X = new Map()
  for (let Y = 0; Y < Z.length; Y++) {
    let Q = Z[Y],
      H = $[Y],
      W = V0(Q.tokens),
      q = W.fallback.wholeModule,
      K = new Map()
    for (let N of W.declarations) {
      if (N.kind !== "function") continue
      let F = W.functions.find((M) => M.nameTokenIndex === N.tokenIndex)
      if (F) K.set(N.id, F.id)
    }
    let _ = new Map()
    for (let N of H.vars) {
      let F = f(N.attrs, "group"),
        M = f(N.attrs, "binding")
      if (F === void 0 || M === void 0) continue
      let D = W.declarations.find((T) => T.kind === "global" && T.name === N.name)
      if (D) _.set(D.id, { group: F, binding: M })
    }
    for (let N of H.entries) {
      let F = W.functions.find((V) => V.name === N.name)
      if (q || !F) {
        X.set(N, J)
        continue
      }
      let M = [F.id],
        D = new Set(),
        T = new Map()
      while (M.length) {
        let V = M.pop()
        if (D.has(V)) continue
        if ((D.add(V), !W.functions[V])) continue
        for (let L of W.references) {
          if (L.functionId !== V) continue
          let I = _.get(L.declarationId)
          if (I) T.set(`${I.group}:${I.binding}`, I)
          let x = K.get(L.declarationId)
          if (x !== void 0) M.push(x)
        }
      }
      X.set(
        N,
        [...T.values()].sort((V, L) => V.group - L.group || V.binding - L.binding),
      )
    }
  }
  return X
}
function a6(Z, $, J, X, Y, Q) {
  return {
    name: Z.name,
    mangledName: Z.mangledName,
    stage: Z.stage,
    ...(Z.workgroupSize ? { workgroupSize: Z.workgroupSize } : {}),
    bindings: Y.map(({ group: H, binding: W }) => ({ group: H, binding: W })),
    samplingPairs: Q,
    ...(Z.stage === "vertex" ? { inputs: t6(Z, $, J, X) } : {}),
  }
}
function t6(Z, $, J, X) {
  let Y = []
  for (let Q of Z.params) {
    if (I$(Q.attrs, "builtin")) continue
    let H = qZ(Q.type, Z.path, J, X),
      W = f(Q.attrs, "location")
    if (W !== void 0) {
      Y.push({ name: Q.name, location: W, type: H })
      continue
    }
    let q = KZ(H, X)
    if (q.kind !== "identifier") continue
    let K = $.find((N) => N.mangledName === (q.mangledName ?? q.name)),
      _ = X.structs.get(q.mangledName ?? q.name)
    if (!K) continue
    for (let N = 0; N < K.members.length; N++) {
      let F = K.members[N]
      if (I$(F.attrs, "builtin")) continue
      let M = f(F.attrs, "location")
      if (M === void 0) continue
      Y.push({ name: F.name, location: M, type: _?.members[N]?.type ?? qZ(F.type, K.path, J, X) })
    }
  }
  return Y
}
function I$(Z, $) {
  return Z.some((J) => J.name === $)
}
function P0(Z, $ = "<runtime>") {
  let J = W$(Z, $),
    X = J$(J)
  if (X.imports.length > 0)
    throw O(
      "VGPU-WGSL-REFLECT-SOURCE-IMPORT",
      "reflectSource() accepts a single raw WGSL string; use resolveShader() for WGSL import graphs.",
    )
  return U$([{ path: $, source: Z, tokens: J, parsed: X }])
}
function DZ(Z, $, J) {
  let X = Z[$]
  if (!X)
    throw new z({
      code: "VGPU-REFLECT-ENTRY-METADATA-MISSING",
      message: `Entry point '${Z.name}' has no reflected ${$}.`,
      fix: "Pass the reflection from reflectSource()/resolveShader().",
      where: J,
    })
  return X
}
var G0 = new WeakMap()
function RZ(Z, $) {
  if (!Z.gpu.pushErrorScope || !Z.gpu.popErrorScope) return
  Z.gpu.pushErrorScope("validation")
  let J = G0.get(Z.gpu)
  if (J) J.push($)
  else G0.set(Z.gpu, [$])
}
function v(Z) {
  let $ = G0.get(Z.gpu)
  if (!$?.length || !Z.gpu.popErrorScope) return
  let J = $.pop()
  if (!$.length) G0.delete(Z.gpu)
  return { context: J, error: Z.gpu.popErrorScope() }
}
function O1(Z) {
  let $ = [],
    J = v(Z)
  while (J) ($.push(J), (J = v(Z)))
  return $
}
function S$(Z) {
  let $ = v(Z)
  if ($) V1($)
}
function L0(Z) {
  for (let $ of O1(Z)) V1($)
}
function b(Z) {
  for (let $ of Z) V1($)
}
function iZ(Z) {
  return Z.gpu.queue.onSubmittedWorkDone?.() ?? Promise.resolve()
}
function I0(Z, $ = [], J = {}) {
  return Z7(Z, $, J.errorSink ?? $7)
}
function wZ(Z, $) {
  return { context: Z.context, error: e6(Z.error, $.error) }
}
async function e6(Z, $) {
  let J = await Promise.allSettled([Z, $])
  for (let Y of J) if (Y.status === "fulfilled" && Y.value) return Y.value
  let X = J.find((Y) => Y.status === "rejected")
  if (X?.status === "rejected") throw X.reason
  return null
}
async function Z7(Z, $, J) {
  await iZ(Z)
  for (let X of $)
    try {
      let Y = await X.error
      if (Y) await J(o(X.context.label, X.context.group, Y))
    } catch (Y) {
      await J(o(X.context.label, X.context.group, Y))
    }
}
function V1(Z) {
  Z.error.catch(() => {
    return
  })
}
function $7(Z) {
  console.error(Z)
}
function U0(Z, $, J, X) {
  try {
    $.end()
  } catch (Y) {
    let Q = O1(Z)
    ;(b(J), b(Q), (J.length = 0))
    let H = Q[0]?.context ?? X
    if (H) throw o(H.label, H.group, Y)
    throw Y
  }
}
function E(Z, $) {
  Z.assertUsable($)
}
function P1(Z, $) {
  Z.assertUsable($)
}
var G1 = Symbol("vgpu.bindingResource")
function E$(Z) {
  return typeof (typeof Z === "object" && Z !== null ? Z[G1] : void 0) === "function" ? Z : void 0
}
var S0 = Symbol("vgpu.geometry.layoutResolver")
var J7 = 1,
  w$ = new WeakMap()
function h$(Z) {
  if (Z === null) return !0
  if (typeof Z !== "object") return !0
  if (ArrayBuffer.isView(Z) || Z instanceof ArrayBuffer || Array.isArray(Z)) return !0
  if (Z instanceof g || Z instanceof c) return !1
  return !f$(Z)
}
function E0(Z) {
  if (
    typeof Z !== "object" ||
    Z === null ||
    Array.isArray(Z) ||
    ArrayBuffer.isView(Z) ||
    Z instanceof ArrayBuffer
  )
    return !1
  if (Z instanceof g || Z instanceof c) return !1
  return !f$(Z)
}
function L1(Z, $, J) {
  switch (Z.bindingLayout?.kind) {
    case "buffer":
      return X7(Z, $, J)
    case "texture":
      return Y7(Z, $, J)
    case "sampler":
      return Q7(Z, $)
    case "storageTexture":
      throw s(Z, "storage texture", "Pass a storage-compatible texture.")
    case "externalTexture":
      throw s(Z, "external texture", "Pass a compatible GPUExternalTexture.")
    default:
      throw s(Z, "reflected resource", "Fix shader reflection bindingLayout.")
  }
}
function X7(Z, $, J) {
  let X = E$($)
  if (X) return X[G1](Z, J.sourceHint)
  if ($ instanceof g)
    return (
      P1($, `${J.sourceHint}.set`),
      W7(Z, $.options.usage),
      {
        resource: { buffer: $.gpu },
        identity: $.resourceIdentity,
        unsubscribe: (Y) => $.onDestroy(Y),
      }
    )
  if (K7($))
    return (
      P1($.buffer, `${J.sourceHint}.set`),
      {
        resource: { buffer: $.gpu, offset: 0, size: $.size },
        identity: $.buffer.resourceIdentity,
        unsubscribe: (Y) => $.buffer.onDestroy(Y),
      }
    )
  if (y$($)) return { resource: $, identity: nZ($.buffer) }
  if (I1($)) return { resource: { buffer: $ }, identity: nZ($) }
  throw s(
    Z,
    "buffer",
    `Pass a compatible Buffer/Uniform: ${Z.name}.set({ ${Z.name}: gpu.device.createBuffer(...) }).`,
  )
}
function Y7(Z, $, J) {
  let X = k$($)
  if (X) {
    let Y = X.color
    x$(Z, Y, J)
    let Q = X.onTexturesRecreated?.bind(X)
    return {
      resource: Y.createView(),
      identity: Y.resourceIdentity,
      unsubscribe: (H) => X.onDestroy(H),
      onRecreate: Q ? (H) => Q(H) : void 0,
    }
  }
  if ($ instanceof c)
    return (
      q7(Z, $.usage),
      x$(Z, $, J),
      { resource: $.createView(), identity: $.resourceIdentity, unsubscribe: (Y) => $.onDestroy(Y) }
    )
  if (b$($)) return { resource: $.createView(), identity: $.resourceIdentity ?? nZ($) }
  if (typeof $ === "object" && $ !== null) return { resource: $, identity: nZ($) }
  throw s(
    Z,
    "texture/target",
    `Pass a Texture or Target: ${Z.name}.set({ ${Z.name}: scene.color }) or set({ ${Z.name}: scene }).`,
  )
}
function Q7(Z, $) {
  if (H7($)) return { resource: $, identity: nZ($) }
  throw s(Z, "sampler", `Use the cached sampler: set({ ${Z.name}: sampler(gpu) }).`)
}
function H7(Z) {
  if (typeof Z !== "object" || Z === null) return !1
  if (Z instanceof g || Z instanceof c) return !1
  return !I1(Z) && !y$(Z) && !b$(Z) && !k$(Z)
}
function W7(Z, $) {
  let J = Z.bindingLayout?.kind === "buffer" ? Z.bindingLayout.buffer.type : void 0
  if (J === "uniform" && !$.includes("uniform"))
    throw s(Z, "uniform buffer", "Create with usage: ['uniform','copy_dst'].")
  if ((J === "storage" || J === "read-only-storage") && !$.includes("storage"))
    throw s(Z, "storage buffer", "Create with usage: ['storage','copy_dst'].")
}
function q7(Z, $) {
  if (!$.includes("texture_binding") && !$.includes("render_attachment"))
    throw s(Z, "sampled texture", "Use texture_binding usage or a sampleable Target.")
}
function x$(Z, $, J) {
  if (!J.filterableTexture || J.float32Filterable) return
  if ($.format === "r32float" || $.format === "rg32float" || $.format === "rgba32float")
    throw H8(J.sourceHint, Z, $.format, $.label ?? "texture", J.pairedSampler)
}
function k$(Z) {
  if (typeof Z !== "object" || Z === null) return
  let $ = Z
  if (!$.resourceIdentity || !$.color || typeof $.onDestroy !== "function") return
  return $
}
function f$(Z) {
  let $ = Z
  return "gpu" in $ || "bindGroup" in $ || "createView" in $ || "resourceIdentity" in $
}
function nZ(Z) {
  if (typeof Z !== "object" || Z === null) return `value:${String(Z)}`
  let $ = w$.get(Z)
  if (!$) (($ = { kind: "external", id: J7++ }), w$.set(Z, $))
  return $
}
function K7(Z) {
  return (
    typeof Z === "object" &&
    Z !== null &&
    "gpu" in Z &&
    "size" in Z &&
    "buffer" in Z &&
    Z.buffer instanceof g
  )
}
function b$(Z) {
  return typeof Z === "object" && Z !== null && typeof Z.createView === "function"
}
function y$(Z) {
  return typeof Z === "object" && Z !== null && "buffer" in Z && I1(Z.buffer)
}
function I1(Z) {
  return (
    typeof Z === "object" &&
    Z !== null &&
    "size" in Z &&
    "usage" in Z &&
    typeof Z.destroy === "function"
  )
}
function v$(Z, $) {
  _7(Z)
  let J = new ArrayBuffer(Z.size)
  return (U1(new DataView(J), Z, 0, $), J)
}
function _7(Z) {
  if (Z.size === void 0)
    throw S("set", `No se puede inferir byteLength para layout runtime-sized '${Z.name}'.`)
}
function U1(Z, $, J, X) {
  if ($.members) return B7(Z, $.members, J, X)
  N7(Z, $, J, X)
}
function B7(Z, $, J, X) {
  let Y = X
  for (let Q of $) U1(Z, Q.layout, J + Q.offset, Y?.[Q.name])
}
function N7(Z, $, J, X) {
  switch ($.type.kind) {
    case "scalar":
      return S1(Z, J, $.type.name, X)
    case "vector":
      return F7(Z, J, $.type, X)
    case "matrix":
      return A7(Z, $, J, X)
    case "array":
      return z7(Z, $, J, X)
    default:
      throw S("set", `No hay writer para layout ${$.type.kind}.`)
  }
}
function S1(Z, $, J, X) {
  if (J === "f32") Z.setFloat32($, Number(X ?? 0), !0)
  else if (J === "i32") Z.setInt32($, Number(X ?? 0), !0)
  else if (J === "u32" || J === "bool")
    Z.setUint32($, J === "bool" ? (X ? 1 : 0) : Number(X ?? 0), !0)
  else Z.setUint16($, M7(Number(X ?? 0)), !0)
}
function F7(Z, $, J, X) {
  let Y = X,
    Q = g$(J.element)
  for (let H = 0; H < J.width; H++) S1(Z, $ + H * Q, E1(J.element), Y?.[H] ?? 0)
}
function A7(Z, $, J, X) {
  let Y = $.type,
    Q = X,
    H = g$(Y.element),
    W = $.stride ?? 16
  for (let q = 0; q < Y.columns; q++)
    for (let K = 0; K < Y.rows; K++)
      S1(Z, J + q * W + K * H, E1(Y.element), Q?.[q * Y.rows + K] ?? 0)
}
function z7(Z, $, J, X) {
  let Y = X,
    Q = $.stride ?? $.element?.size ?? 0
  if (!$.element) throw S("set", "Array layout sin element layout.")
  for (let H = 0; H < (Y?.length ?? 0); H++) U1(Z, $.element, J + H * Q, Y[H])
}
function g$(Z) {
  return E1(Z) === "f16" ? 2 : 4
}
function E1(Z) {
  if (Z.kind !== "scalar") throw S("set", `Expected scalar, got ${Z.kind}`)
  return Z.name
}
function M7(Z) {
  let $ = new Float32Array(1),
    J = new Uint32Array($.buffer)
  $[0] = Z
  let X = J[0],
    Y = (X >> 16) & 32768,
    Q = X & 8388607,
    H = (X >> 23) & 255
  if (H === 255) return Y | (Q ? 32256 : 31744)
  let W = H - 127 + 15
  if (W >= 31) return Y | 31744
  if (W <= 0) return W < -10 ? Y : Y | ((Q | 8388608) >> (1 - W + 13))
  return Y | (W << 10) | (Q >> 13)
}
var m$ = new WeakMap()
function c$(Z, $) {
  let J = new Map(),
    X = new Set()
  for (let Q of $) {
    let H = Q.stage === "vertex" ? 1 : Q.stage === "fragment" ? 2 : 4
    for (let W of DZ(Q, "bindings", "visibility")) {
      let q = `${W.group}:${W.binding}`
      J.set(q, (J.get(q) ?? 0) | H)
    }
    for (let W of DZ(Q, "samplingPairs", "visibility"))
      if (W.mode === "filtering") X.add(`${W.texture.group}:${W.texture.binding}`)
  }
  let Y = (Q) => J.get(`${Q.group}:${Q.binding}`) ?? 0
  return (Object.defineProperty(Y, "filterable", { value: X }), Y)
}
function w1(Z, $, J = h1) {
  return Z.flatMap((X) => {
    if (X.group !== $) return []
    let Y = J(X)
    return Y === 0
      ? []
      : [
          {
            binding: X.binding,
            visibility: Y,
            ...D7(X, J.filterable?.has(`${X.group}:${X.binding}`) ?? !1),
          },
        ]
  })
}
function u$(Z, $, J, X = h1) {
  let Y = new Map(),
    Q = J.bindings.filter((W) => X(W) !== 0).map((W) => W.group),
    H = Math.max(-1, ...Q)
  for (let W = 0; W <= H; W++) Y.set(W, T7(Z, $, J, W, X))
  return Y
}
function T7(Z, $, J, X, Y = h1) {
  return x1(Z, `${$}.group${X}.bgl`, w1(J.bindings, X, Y))
}
function x1(Z, $, J) {
  let X = m$.get(Z.gpu)
  if (!X) ((X = new Map()), m$.set(Z.gpu, X))
  let Y = JSON.stringify(J),
    Q = X.get(Y)
  if (Q) return Q
  let H = p0(Z.gpu.createBindGroupLayout({ label: $, entries: J }), { entries: J })
  return (X.set(Y, H), H)
}
function D7(Z, $) {
  let J = Z.bindingLayout
  if (!J) throw S("bindGroupLayout", `Binding '${Z.name}' does not have a reflected bindingLayout.`)
  if (
    $ &&
    J.kind === "texture" &&
    J.texture.sampleType === "unfilterable-float" &&
    !J.texture.multisampled
  )
    return { texture: { ...J.texture, sampleType: "float" } }
  return R7(J)
}
function R7(Z) {
  switch (Z.kind) {
    case "buffer":
      return { buffer: { ...Z.buffer } }
    case "sampler":
      return { sampler: { ...Z.sampler } }
    case "texture":
      return { texture: { ...Z.texture } }
    case "storageTexture":
      return { storageTexture: { ...Z.storageTexture } }
    case "externalTexture":
      return { externalTexture: {} }
  }
}
function h1(Z) {
  let $ = globalThis.GPUShaderStage,
    J = $?.VERTEX ?? 1,
    X = $?.FRAGMENT ?? 2,
    Y = $?.COMPUTE ?? 4
  return Z.kind === "buffer" ? J | X | Y : X | Y
}
function i$(Z) {
  let $ = C7(Z.reflection),
    J = [...Z.bindGroupLayouts.keys()].sort((B, A) => B - A),
    X = new Map()
  function Y(B) {
    let A = []
    for (let [R, j] of Object.entries(B)) A.push(...H(R, j))
    return A
  }
  function Q(B) {
    let A = Z.bindGroupLayouts.get(B.info.group)
    return !!A && !!$Z(A)?.entries.some((R) => R.binding === B.info.binding)
  }
  function H(B, A) {
    let R = $.get(B)
    if (R) return W(R, B, A)
    let j = j7(B, $, Z.label)
    if (!j) throw S(`${Z.label}.set`, `Binding '${B}' does not exist in '${Z.label}'.`)
    return q(j, B, A)
  }
  function W(B, A, R) {
    G(B.info.group)
    let j = p$(B.info, R)
    d$(B, A, j)
    let P = w0(B.identity)
    if (j === "lib") K(B, G7(B.libValue, R))
    else N(B, R)
    return Q(B) ? k1(B, P) : []
  }
  function q(B, A, R) {
    G(B.info.group)
    let j = p$(B.info, R)
    if ((d$(B, A, j), O7(B, A, j), j !== "lib"))
      throw S(
        `${Z.label}.set`,
        `Member '${A}' needs a JS value; set resource '${B.info.name}' instead.`,
      )
    let P = w0(B.identity)
    return (K(B, { ...L7(B.libValue), [A]: R }), Q(B) ? k1(B, P) : [])
  }
  function K(B, A) {
    let R = y(B)
    B.libValue = A
    let j = v$(R, A)
    if (!B.buffer) w(B, R.size)
    ;((B.bytes = j), B.buffer.write(j, 0))
  }
  function _(B) {
    let A = $Z(Z.bindGroupLayouts.get(B.group))?.entries.find((P) => P.binding === B.binding),
      R = Z.reflection.entryPoints
        .flatMap((P) => DZ(P, "samplingPairs", Z.label))
        .find(
          (P) =>
            P.mode === "filtering" &&
            P.texture.group === B.group &&
            P.texture.binding === B.binding,
        ),
      j =
        R &&
        Z.reflection.bindings.find(
          (P) => P.group === R.sampler.group && P.binding === R.sampler.binding,
        )
    return {
      sourceHint: Z.label,
      filterableTexture: A?.texture?.sampleType === "float",
      float32Filterable: Z.device.features.has("float32-filterable"),
      pairedSampler: j,
    }
  }
  function N(B, A) {
    let R = L1(B.info, A, _(B.info))
    ;(B.unsubscribe?.(),
      B.unsubscribeRecreate?.(),
      (B.resource = R.resource),
      (B.identity = R.identity),
      (B.unsubscribe = R.unsubscribe?.(() => {
        if (B.identity) Z.cache.evictIdentity(B.identity)
      })),
      (B.unsubscribeRecreate = R.onRecreate?.(() => F(B, A))))
  }
  function F(B, A) {
    let R = w0(B.identity)
    if (B.identity) Z.cache.evictIdentity(B.identity)
    let j = L1(B.info, A, _(B.info))
    if (
      (B.unsubscribe?.(),
      B.unsubscribeRecreate?.(),
      (B.resource = j.resource),
      (B.identity = j.identity),
      (B.unsubscribe = j.unsubscribe?.(() => {
        if (B.identity) Z.cache.evictIdentity(B.identity)
      })),
      (B.unsubscribeRecreate = j.onRecreate?.(() => F(B, A))),
      Q(B))
    )
      for (let P of k1(B, R)) Z.onIdentityChange?.(P)
  }
  function M(B, A, R) {
    ;(D(B), V7(Z.label, B, A, R))
    let j = X.has(B) ? `claimed-group:${B}` : void 0
    return (X.set(B, A), j)
  }
  function D(B) {
    let A = Z.bindGroupLayouts.get(B)
    if (!A) throw S(`${Z.label}.layout`, `@group(${B}) does not exist in '${Z.label}'.`)
    return A
  }
  function T() {
    return J.map(V)
  }
  function V(B) {
    let A = X.get(B)
    if (A) return { group: B, bindGroup: A, offsets: [], claimValidation: L(A, B) }
    let R = new Set($Z(D(B))?.entries.map((jZ) => jZ.binding)),
      j = Z.reflection.bindings.filter((jZ) => jZ.group === B && R.has(jZ.binding)),
      P = I(j),
      h0 = x(j),
      k0 = Z.cache.getOrCreate(Z.drawId, B, h0, () =>
        Z.device.gpu.createBindGroup({ label: `${Z.label}.group${B}`, layout: D(B), entries: P }),
      )
    return { group: B, bindGroup: k0, offsets: [] }
  }
  function L(B, A) {
    return eZ(B) ? void 0 : { label: Z.label, group: A }
  }
  function I(B) {
    return B.map((A) => {
      let R = k(A)
      return { binding: A.binding, resource: R.resource }
    })
  }
  function x(B) {
    return B.map((A) => k(A).identity)
  }
  function k(B) {
    let A = $.get(B.name)
    if (!A?.resource || !A.identity) throw W8(Z.label, B)
    return A
  }
  function G(B) {
    if (X.has(B)) throw q8(Z.label, B)
  }
  function w(B, A) {
    ;((B.buffer = Z.device.createBuffer({
      size: A,
      usage: ["uniform", "copy_dst"],
      label: `${Z.label}.${B.info.name}`,
    })),
      (B.resource = { buffer: B.buffer.gpu, offset: 0, size: A }),
      (B.identity = B.buffer.resourceIdentity),
      (B.unsubscribe = B.buffer.onDestroy(() => Z.cache.evictIdentity(B.buffer.resourceIdentity))))
  }
  function y(B) {
    if (B.info.kind !== "buffer" || !B.info.layout?.size)
      throw S(`${Z.label}.set`, `Binding '${B.info.name}' needs a compatible resource, not JS.`)
    return B.info.layout
  }
  return {
    get groups() {
      return J
    },
    set: Y,
    claimGroup: M,
    layout: D,
    bindGroups: T,
    bindingState(B) {
      let A = $.get(B)
      if (!A?.ownership || !A.resource || !A.identity) return
      return { info: A.info, ownership: A.ownership, resource: A.resource, identity: A.identity }
    },
  }
}
function C7(Z) {
  return new Map(Z.bindings.map(($) => [$.name, { info: $, memberOwnership: new Map() }]))
}
function j7(Z, $, J) {
  let X
  for (let Y of $.values()) {
    if (!Y.info.layout?.members?.some((Q) => Q.name === Z)) continue
    if (X)
      throw S(`${J}.set`, `Binding member '${Z}' is ambiguous in '${J}'; set the complete binding.`)
    X = Y
  }
  return X
}
function p$(Z, $) {
  return Z.bindingLayout?.kind === "buffer" && h$($) ? "lib" : "user"
}
function d$(Z, $, J) {
  if (Z.ownership && Z.ownership !== J) throw d0($, Z.ownership)
  Z.ownership ??= J
}
function O7(Z, $, J) {
  let X = Z.memberOwnership.get($)
  if (X && X !== J) throw d0($, X)
  Z.memberOwnership.set($, J)
}
function V7(Z, $, J, X) {
  let Y = eZ(J)
  if (!Y) return
  let Q = $Z(X)
  if (!Q) return
  let H = P7(Q.entries, Y.layout.entries)
  if (H) throw K8(Z, $, H)
}
function P7(Z, $) {
  if (Z.length !== $.length) return `expected ${Z.length} bindings and received ${$.length}`
  let J = l$(Z),
    X = l$($)
  for (let [Y, Q] of J) {
    let H = X.get(Y)
    if (!H) return `missing @binding(${Y})`
    if (o$(Q) !== o$(H)) return `@binding(${Y}) does not match the reflected layout`
  }
  return
}
function l$(Z) {
  return new Map(Z.map(($) => [$.binding, $]))
}
function o$(Z) {
  return JSON.stringify({
    binding: Z.binding,
    visibility: Z.visibility,
    buffer: Z.buffer,
    sampler: Z.sampler,
    texture: Z.texture,
    storageTexture: Z.storageTexture,
    externalTexture: Z.externalTexture ? {} : void 0,
  })
}
function k1(Z, $) {
  let J = w0(Z.identity)
  if (!J || $ === J) return []
  return [
    {
      group: Z.info.group,
      binding: Z.info.binding,
      bindingName: Z.info.name,
      bindingKind: Z.info.kind,
      previousIdentity: $,
      newIdentity: J,
    },
  ]
}
function w0(Z) {
  return Z === void 0 ? void 0 : _0(Z)
}
function G7(Z, $) {
  return E0(Z) && E0($) ? { ...Z, ...$ } : $
}
function L7(Z) {
  return E0(Z) ? Z : {}
}
var I7 = {
  drawIndirect: {
    bytes: 16,
    args: "4 u32 values: vertexCount, instanceCount, firstVertex, firstInstance",
  },
  drawIndexedIndirect: {
    bytes: 20,
    args: "5 32-bit values: indexCount, instanceCount, firstIndex, baseVertex (signed), firstInstance",
  },
  dispatchWorkgroupsIndirect: {
    bytes: 12,
    args: "3 u32 values: workgroupCountX, workgroupCountY, workgroupCountZ",
  },
}
function r$(Z, $, J, X) {
  let Y = typeof J === "object" && J !== null ? J.buffer : void 0,
    Q = n$(J) ? J : n$(Y) ? Y : void 0
  if (!Q) throw JZ(Z, `received ${s$(J)}; expected a StorageBuffer or { buffer, offset? }.`, $)
  let H = Q === J ? 0 : (J.offset ?? 0)
  if (typeof H !== "number" || !Number.isInteger(H) || H < 0)
    throw JZ(Z, `offset must be an integer >= 0; received ${s$(H)}.`, $)
  if (H % 4 !== 0)
    throw JZ(
      Z,
      `offset must be a multiple of 4 (WebGPU requires "indirectOffset is a multiple of 4"); received ${H}.`,
      $,
    )
  if (!Q.buffer.options.usage.includes("indirect"))
    throw JZ(
      Z,
      `the buffer lacks the "indirect" usage (WebGPU requires "indirectBuffer.usage contains INDIRECT"); create it with storage(gpu, ${Q.size}, { indirect: true }).`,
      $,
    )
  let { bytes: W, args: q } = I7[X]
  if (H + W > Q.size)
    throw JZ(
      Z,
      `${X} reads ${W} bytes (${q}) at offset ${H}, but offset + ${W} = ${H + W} exceeds the buffer size ${Q.size}.`,
      $,
    )
  return { buffer: Q.gpu, offset: H }
}
function n$(Z) {
  return typeof Z === "object" && Z !== null && "gpu" in Z && "size" in Z && Z.buffer instanceof g
}
function s$(Z) {
  if (typeof Z === "string") return `"${Z}"`
  try {
    return JSON.stringify(Z) ?? String(Z)
  } catch {
    return String(Z)
  }
}
var xZ = Symbol("vgpu.frame.drawable")
function a$(Z) {
  return Z?.[xZ]
}
var U7 = Symbol("vgpu.frame.bundle")
function t$(Z) {
  return Z?.[U7]
}
var f1 = Symbol("vgpu.frame.passAttachment")
function e$(Z) {
  return typeof Z?.[f1] === "function" ? Z : void 0
}
function ZJ(Z) {
  if (typeof Z === "string") return Z
  if (!S7(Z)) throw gZ(Z)
  if (!("version" in Z)) throw gZ(Z)
  if (Z.version !== 1) throw gZ(Z)
  let J = Z.wgsl
  if (typeof J !== "string") throw gZ(Z)
  return J
}
function S7(Z) {
  return typeof Z === "object" && Z !== null
}
var E7 = 1,
  zJ = new WeakMap()
class y1 {
  source
  label
  #Z = new Map()
  constructor(Z, $, J, X = B0(), Y, Q = A0(Z), H = N0(Z), W = F0(Z), q, K) {
    ;((this.source = $), E(Z, "Draw.constructor"), (this.label = J.label ?? "draw"))
    let _ = E7++,
      N = P0($, `${this.label}.wgsl`),
      F = g7(this.label, J.entry),
      M = q1(this.label, N.entryPoints, "vertex", F.vertex, "draw"),
      D = q1(this.label, N.entryPoints, "fragment", F.fragment, "draw"),
      T = m7(N, M, D),
      V = [M, D].filter((hZ) => !!hZ),
      L = c$(N.bindings, V)
    w7(Z, this.label, N.bindings, V, L)
    let I = J.geometry,
      x = M ? DZ(M, "inputs", this.label) : [],
      k = I && S0 in I ? I[S0](x, `${this.label}.geometry`) : I?.vertexBufferLayouts,
      G = new Map(u$(Z, this.label, N, L)),
      w = W.get(G),
      y = H.get($, `${this.label}.shader`),
      B = JX(),
      A = k7(this.label, J),
      R = b7(this.label, J, A),
      j = c7(Z, this.label, J),
      P = l7(Z, this.label, J),
      h0 = s7(this.label, J),
      k0 = a7(this.label, J),
      jZ = a8(this.label, J.constants, N.overrides, "draw"),
      hJ = i$({
        device: Z,
        label: this.label,
        drawId: _,
        reflection: N,
        bindGroupLayouts: G,
        cache: X,
        onIdentityChange: (hZ) =>
          B.markStale({ kind: "binding-identity", drawLabel: this.label, ...hZ }),
      })
    if (
      (zJ.set(this, {
        id: _,
        device: Z,
        opts: J,
        vertexBufferLayouts: k,
        cache: X,
        defaultTarget: Y,
        reflection: N,
        visibility: L,
        vertexEntry: M?.name ?? "vs_main",
        fragmentEntry: D?.name ?? "fs_main",
        entryKey: T,
        setCore: hJ,
        bindGroupLayouts: G,
        pipelineLayout: w,
        shaderModule: y,
        pipelineStore: Q,
        pipelineLayouts: W,
        errorSink: q,
        trackSettled: K,
        resolvedPipelineKeys: new Set(),
        recordedIn: B,
        ...A,
        ...R,
        ...j,
        ...P,
        ...h0,
        ...k0,
        ...jZ,
      }),
      J.set)
    )
      this.set(J.set)
    for (let hZ of J.targets ?? []) this.compileSync(hZ)
  }
  get gpu() {
    let Z = C(this)
    for (let $ of Z.resolvedPipelineKeys) {
      let J = Z.pipelineStore.getReady($)
      if (J) return J
    }
    return
  }
  get targets() {
    return C(this).opts.targets
  }
  get [xZ]() {
    return this
  }
  writesDepth() {
    return ZX(this)
  }
  stencilWritingOps() {
    return $X(this)
  }
  set(Z) {
    let $ = C(this)
    E($.device, `${this.label}.set`)
    for (let J of $.setCore.set(Z))
      $.recordedIn.markStale({ kind: "binding-identity", drawLabel: this.label, ...J })
    return this
  }
  group(Z, $) {
    let J = C(this)
    E(J.device, `${this.label}.group`)
    let X = this.#Z.get(Z) ?? this.layout(Z),
      Y = J.setCore.claimGroup(Z, $, X)
    return (
      J.recordedIn.markStale({
        kind: "group-claim",
        drawLabel: this.label,
        group: Z,
        previousIdentity: Y,
        newIdentity: `claimed-group:${Z}`,
      }),
      this
    )
  }
  layout(Z, $ = {}) {
    if ((E(C(this).device, `${this.label}.layout`), !$.dynamicOffsets))
      return C(this).setCore.layout(Z)
    return this.#$(Z)
  }
  #$(Z) {
    let $ = C(this)
    $.setCore.layout(Z)
    let J = this.#Z.get(Z)
    if (J) return J
    let X = YX(this, Z),
      Y = x1($.device, `${this.label}.group${Z}.dynamic.bgl`, X)
    return (
      this.#Z.set(Z, Y),
      $.bindGroupLayouts.set(Z, Y),
      ($.pipelineLayout = $.pipelineLayouts.get($.bindGroupLayouts)),
      Y
    )
  }
  draw(Z = {}) {
    E(C(this).device, `${this.label}.draw`)
    let $ = YZ(Z) ? { target: Z } : Z,
      J = C(this),
      X = $.target ?? J.defaultTarget
    if (!X) throw yZ(`${this.label}.draw`)
    AJ(X, `${this.label}.draw`)
    let Y = J.device.gpu.createCommandEncoder(),
      Q = Y.beginRenderPass(X.renderPassDescriptor()),
      H = []
    try {
      this.encode(Q, X, $, (_) => H.push(_))
    } catch (_) {
      ;(b(H), L0(J.device))
      try {
        Q.end()
      } catch {}
      throw _
    }
    U0(J.device, Q, H, H[0]?.context)
    let W,
      q = H[0]?.context
    if (q) RZ(J.device, q)
    try {
      W = Y.finish()
    } catch (_) {
      let N = q ? v(J.device) : void 0
      if ((b(H), N)) b([N])
      let F = N?.context ?? q
      if (F) {
        FJ(J, F.label, F.group, _)
        return
      }
      throw _
    }
    if (q) {
      let _ = v(J.device)
      if (_) H[0] = H[0] ? wZ(_, H[0]) : _
    }
    let K = H[0]?.context
    if (K) RZ(J.device, K)
    try {
      J.device.gpu.queue.submit([W])
    } catch (_) {
      let N = K ? v(J.device) : void 0
      if ((b(H), N)) b([N])
      let F = N?.context ?? K
      if (F) {
        FJ(J, F.label, F.group, _)
        return
      }
      throw _
    }
    if (K) {
      let _ = v(J.device)
      if (_) H[0] = H[0] ? wZ(_, H[0]) : _
    }
    if (H.length) {
      let _ = I0(J.device, H, { errorSink: J.errorSink })
      J.trackSettled?.(_)
    }
  }
  encode(Z, $, J = {}, X) {
    E(C(this).device, `${this.label}.encode`)
    let Y = this.pipelineFor($, !0)
    if (!Y) return
    Z.setPipeline(Y)
    let Q = C(this)
    if (Q.blendConstant) Z.setBlendConstant(Q.blendConstant)
    if (Q.stencilRef !== void 0) Z.setStencilReference(Q.stencilRef)
    for (let H of Q.setCore.bindGroups()) this.#J(Z, H, J, X)
    this.#H(Z, J)
  }
  #J(Z, $, J, X) {
    let Y = XX(J.offsets, $.group, $.offsets)
    if (!$.claimValidation || !X) {
      Z.setBindGroup($.group, $.bindGroup, Y)
      return
    }
    RZ(C(this).device, $.claimValidation)
    try {
      Z.setBindGroup($.group, $.bindGroup, Y)
    } catch (H) {
      throw (S$(C(this).device), o($.claimValidation.label, $.claimValidation.group, H))
    }
    let Q = v(C(this).device)
    if (Q) X(Q)
  }
  compile(Z) {
    E(C(this).device, `${this.label}.compile`)
    let { key: $, signature: J, signatureKey: X } = this.#X(Z, `${this.label}.compile`)
    return C(this)
      .pipelineStore.getAsync($, () => this.#_(J), { where: `${this.label}.compile`, signature: X })
      .then(() => {
        return (
          E(C(this).device, `${this.label}.compile`),
          C(this).resolvedPipelineKeys.add($),
          this
        )
      })
  }
  compileSync(Z) {
    E(C(this).device, `${this.label}.compileSync`)
    let { key: $, signature: J, signatureKey: X } = this.#X(Z, `${this.label}.compileSync`)
    if (
      C(this).pipelineStore.getSync($, () => this.#K(J), {
        where: `${this.label}.compileSync`,
        signature: X,
      })
    )
      C(this).resolvedPipelineKeys.add($)
    return this
  }
  pipelineFor(Z, $ = !1) {
    E(C(this).device, `${this.label}.pipelineFor`)
    let { key: J, signature: X, signatureKey: Y } = this.#X(Z, `${this.label}.pipelineFor`, $),
      Q = C(this).pipelineStore.getSync(J, () => this.#K(X), {
        where: `${this.label}.pipelineFor`,
        signature: Y,
      })
    if (Q) C(this).resolvedPipelineKeys.add(J)
    return Q
  }
  pipelineForAsync(Z) {
    E(C(this).device, `${this.label}.pipelineForAsync`)
    let { key: $, signature: J, signatureKey: X } = this.#X(Z, `${this.label}.pipelineForAsync`)
    return C(this)
      .pipelineStore.getAsync($, () => this.#_(J), {
        where: `${this.label}.pipelineForAsync`,
        signature: X,
      })
      .then((Q) => {
        return (
          E(C(this).device, `${this.label}.pipelineForAsync`),
          C(this).resolvedPipelineKeys.add($),
          Q
        )
      })
  }
  #X(Z, $, J = !1) {
    let X = this.#Q(Z, $, J),
      Y = W1(X)
    return { signature: X, signatureKey: Y, key: this.#Y(X) }
  }
  #Q(Z, $, J = !1) {
    let X = C(this),
      Y = Z ?? X.defaultTarget
    if (!Y) throw yZ($)
    if (!J) AJ(Y, $)
    let Q = n8(Y)
    if ((s8(Q, $), X.colorStates && X.colorStates.length !== Q.colors.length))
      throw Z0(
        this.label,
        `expected one entry per color attachment; colors has ${X.colorStates.length}, but the target signature has ${Q.colors.length}.`,
        $,
      )
    if (X.multisampleState?.alphaToCoverageEnabled && (Q.sampleCount ?? 1) <= 1)
      throw fZ(
        this.label,
        `alphaToCoverage requires a multisampled target, but the target signature has sampleCount ${Q.sampleCount ?? 1}; create the target with msaa: true.`,
        $,
      )
    if ((X.stencilState || X.stencilRef !== void 0) && !AZ(Q.depth))
      throw FZ(
        this.label,
        `stencil requires a depth format with a stencil aspect, but the target signature has ${Q.depth ? `"${Q.depth}"` : "no depth"}; create the target with depth: "depth24plus-stencil8".`,
        $,
      )
    return Q
  }
  #Y(Z) {
    let $ = C(this),
      J = $.opts.geometry
    return r8({
      module: $.shaderModule,
      pipelineLayout: $.pipelineLayout,
      vertexBufferLayouts: $.vertexBufferLayouts,
      signature: Z,
      fragmentKey: $.fragmentKey,
      topology: J?.topology,
      stripIndexFormat: MJ(J),
      cullMode: $.cullMode,
      frontFace: $.frontFace,
      unclippedDepth: $.unclippedDepth,
      depthKey: $.depthKey,
      stencilKey: $.stencilKey,
      multisampleKey: $.multisampleKey,
      constantsKey: $.constantsKey,
      entryKey: $.entryKey,
    })
  }
  #H(Z, $ = {}) {
    let J = C(this).opts.geometry
    if (J?.vertexBuffers) J.vertexBuffers.forEach((Y, Q) => Z.setVertexBuffer(Q, Y))
    if ($.indirect !== void 0) return this.#q(Z, J, $)
    let X = h7(this.label, J, C(this).opts, $)
    if (!J?.indexBuffer)
      return Z.draw(X.vertexCount, X.instanceCount, X.firstVertex, X.firstInstance)
    ;(Z.setIndexBuffer(J.indexBuffer, J.indexFormat ?? "uint32"),
      Z.drawIndexed(X.indexCount, X.instanceCount, X.firstIndex, X.baseVertex, X.firstInstance))
  }
  #q(Z, $, J) {
    let X = `${this.label}.draw`,
      Y = x7.find((q) => J[q] !== void 0)
    if (Y !== void 0)
      throw JZ(
        this.label,
        `indirect cannot be combined with ${Y} in the same call; the GPU reads the draw arguments from the buffer, so the CPU-side value would be ignored.`,
        X,
      )
    let Q = !!$?.indexBuffer,
      { buffer: H, offset: W } = r$(
        this.label,
        X,
        J.indirect,
        Q ? "drawIndexedIndirect" : "drawIndirect",
      )
    if (!Q) return Z.drawIndirect(H, W)
    ;(Z.setIndexBuffer($.indexBuffer, $.indexFormat ?? "uint32"), Z.drawIndexedIndirect(H, W))
  }
  #K(Z) {
    let $ = C(this)
    return $.device.gpu.createRenderPipeline({
      label: `${this.label}.pipeline`,
      layout: $.pipelineLayout,
      vertex: {
        module: $.shaderModule,
        entryPoint: $.vertexEntry,
        buffers: [...($.vertexBufferLayouts ?? [])],
        ...($.constants ? { constants: $.constants } : {}),
      },
      fragment: {
        module: $.shaderModule,
        entryPoint: $.fragmentEntry,
        targets: $J(Z, $),
        ...($.constants ? { constants: $.constants } : {}),
      },
      primitive: JJ($.opts.geometry, $.cullMode, $.frontFace, $.unclippedDepth),
      depthStencil: qJ(Z, $),
      multisample: BJ(Z, $),
    })
  }
  #_(Z) {
    let $ = C(this)
    return $.device.gpu.createRenderPipelineAsync({
      label: `${this.label}.pipeline`,
      layout: $.pipelineLayout,
      vertex: {
        module: $.shaderModule,
        entryPoint: $.vertexEntry,
        buffers: [...($.vertexBufferLayouts ?? [])],
        ...($.constants ? { constants: $.constants } : {}),
      },
      fragment: {
        module: $.shaderModule,
        entryPoint: $.fragmentEntry,
        targets: $J(Z, $),
        ...($.constants ? { constants: $.constants } : {}),
      },
      primitive: JJ($.opts.geometry, $.cullMode, $.frontFace, $.unclippedDepth),
      depthStencil: qJ(Z, $),
      multisample: BJ(Z, $),
    })
  }
}
function w7(Z, $, J, X, Y) {
  let Q = Z.limits
  for (let [H, W, q] of [
    ["vertex", 1, "maxStorageBuffersInVertexStage"],
    ["fragment", 2, "maxStorageBuffersInFragmentStage"],
  ]) {
    let K = X.find((F) => F.stage === H)
    if (!K) continue
    let _ = J.filter(
        (F) =>
          F.bindingLayout?.kind === "buffer" &&
          F.bindingLayout.buffer.type !== "uniform" &&
          Y(F) & W,
      ),
      N = Q[q] ?? Q.maxStorageBuffersPerShaderStage
    if (N !== void 0 && _.length > N) throw Q8($, H, K.name, _.length, N, _)
  }
}
var x7 = [
  "vertices",
  "indices",
  "instances",
  "firstVertex",
  "firstIndex",
  "baseVertex",
  "firstInstance",
]
function $J(Z, $) {
  return Z.colors.map((J, X) => {
    let Y = $.colorStates?.[X],
      Q = Y?.blendState ?? $.blendState,
      H = Y?.writeMask ?? $.writeMask,
      W = { format: J }
    if (Q) W.blend = Q
    if (H !== void 0) W.writeMask = H
    return W
  })
}
function h7(Z, $, J, X) {
  ;(BZ(Z, "DrawOptions.instances", J.instances),
    BZ(Z, "DrawOptions.vertices", J.vertices),
    BZ(Z, "DrawOptions.firstInstance", J.firstInstance),
    BZ(Z, "DrawCallOptions.instances", X.instances),
    _Z(Z, "DrawCallOptions.vertices", X.vertices),
    _Z(Z, "DrawCallOptions.indices", X.indices),
    _Z(Z, "DrawCallOptions.firstVertex", X.firstVertex),
    _Z(Z, "DrawCallOptions.firstIndex", X.firstIndex),
    _Z(Z, "DrawCallOptions.baseVertex", X.baseVertex),
    BZ(Z, "DrawCallOptions.firstInstance", X.firstInstance),
    BZ(Z, "GeometryLike.vertexCount", $?.vertexCount),
    BZ(Z, "GeometryLike.indexCount", $?.indexCount),
    BZ(Z, "GeometryLike.instanceCount", $?.instanceCount),
    _Z(Z, "GeometryLike.firstVertex", $?.firstVertex),
    _Z(Z, "GeometryLike.firstIndex", $?.firstIndex),
    _Z(Z, "GeometryLike.baseVertex", $?.baseVertex))
  let Y = !!$?.indexBuffer,
    H = $?.geometry ?? ($ && S0 in $ ? $ : void 0),
    W = X.firstVertex ?? $?.firstVertex ?? 0,
    q = X.vertices ?? $?.vertexCount ?? J.vertices ?? 3,
    K = X.firstIndex ?? $?.firstIndex ?? 0,
    _ = X.indices ?? $?.indexCount ?? 0,
    N = X.baseVertex ?? $?.baseVertex ?? 0
  if (Y) XJ(Z, "index", K, _, H?.indexCount)
  else if (X.indices !== void 0 || X.firstIndex !== void 0 || X.baseVertex !== void 0)
    throw J0(`${Z}.draw`, "Index range needs an indexed geometry.")
  if (!Y) XJ(Z, "vertex", W, q, H?.vertexCount)
  return {
    instanceCount: X.instances ?? J.instances ?? $?.instanceCount ?? 1,
    firstInstance: X.firstInstance ?? J.firstInstance ?? 0,
    vertexCount: q,
    firstVertex: W,
    indexCount: _,
    firstIndex: K,
    baseVertex: N,
  }
}
function MJ(Z) {
  let $ = Z?.topology ?? "triangle-list"
  return Z?.stripIndexFormat ?? ($.endsWith("strip") ? Z?.indexFormat : void 0)
}
function JJ(Z, $, J, X) {
  let Y = Z?.topology ?? "triangle-list",
    Q = MJ(Z),
    H = Q ? { topology: Y, stripIndexFormat: Q } : { topology: Y }
  if ($ !== void 0) H.cullMode = $
  if (J !== void 0) H.frontFace = J
  if (X) H.unclippedDepth = !0
  return H
}
function XJ(Z, $, J, X, Y) {
  if (Y === void 0 || J + X <= Y) return
  throw J0(`${Z}.draw`, `${$} range [${J}, ${J + X}) exceeds parent geometry ${$} count ${Y}.`)
}
function _Z(Z, $, J) {
  if (J === void 0 || (Number.isInteger(J) && J >= 0)) return
  throw J0(`${Z}.draw`, `${$} must be an integer >= 0; received ${String(J)}.`)
}
function BZ(Z, $, J) {
  if (J === void 0) return
  if (Number.isInteger(J) && J >= 0) return
  throw new z({
    code: "VGPU-R1-DRAW-COUNT",
    message: `${$} of '${Z}' must be an integer >= 0; received ${String(J)}. Use 0 only when you want to issue a valid draw with no vertices/instances.`,
    where: `${Z}.draw`,
  })
}
function k7(Z, $) {
  let J = $.blend === void 0 ? void 0 : TJ(Z, $.blend),
    X = $.writeMask === void 0 ? void 0 : CJ(Z, $.writeMask),
    Y = $.colors === void 0 ? void 0 : f7(Z, $.colors),
    Q = Y ? `${NJ(J, X)}@${Y.map(e7).join("@")}` : J || X !== void 0 ? NJ(J, X) : void 0
  return { blendState: J, writeMask: X, colorStates: Y, fragmentKey: Q }
}
function f7(Z, $) {
  if (!Array.isArray($)) throw Z0(Z, `colors must be an array; received ${U($)}.`)
  return $.map((J, X) => {
    if (J === null || J === void 0) return null
    if (typeof J !== "object" || Array.isArray(J))
      throw Z0(Z, `colors[${X}] must be null or { blend?, writeMask? }; received ${U(J)}.`)
    let Y = J.blend === void 0 ? void 0 : TJ(`${Z}.colors[${X}]`, J.blend),
      Q = J.writeMask === void 0 ? void 0 : CJ(`${Z}.colors[${X}]`, J.writeMask)
    if (!Y && Q === void 0) return null
    return { blendState: Y, writeMask: Q }
  })
}
function TJ(Z, $) {
  if ($ === "alpha")
    return x0(
      { src: "src-alpha", dst: "one-minus-src-alpha" },
      { src: "one", dst: "one-minus-src-alpha" },
    )
  if ($ === "premultiplied")
    return x0(
      { src: "one", dst: "one-minus-src-alpha" },
      { src: "one", dst: "one-minus-src-alpha" },
    )
  if ($ === "additive") return x0({ src: "one", dst: "one" }, { src: "one", dst: "one" })
  if (typeof $ !== "object" || $ === null || !YJ($.color)) throw l0(Z, $)
  let { color: J, alpha: X } = $
  if (X !== void 0 && !YJ(X)) throw l0(Z, $)
  return x0(J, X ?? J)
}
function YJ(Z) {
  return (
    typeof Z === "object" && Z !== null && typeof Z.src === "string" && typeof Z.dst === "string"
  )
}
function x0(Z, $) {
  return { color: QJ(Z), alpha: QJ($) }
}
function QJ(Z) {
  return { srcFactor: Z.src, dstFactor: Z.dst, operation: Z.op ?? "add" }
}
function b7(Z, $, J) {
  if ($.blendConstant === void 0) return {}
  let X = $.blendConstant
  if (
    !Array.isArray(X) ||
    X.length !== 4 ||
    X.some((Y) => typeof Y !== "number" || !Number.isFinite(Y))
  )
    throw o0(Z, `received ${U(X)}; expected [r, g, b, a] finite numbers.`)
  if (!y7(J).some((Y) => Y && v7(Y)))
    throw o0(
      Z,
      `no color target's effective blend uses a "constant"/"one-minus-constant" factor (colors[i].blend replaces the top-level blend for that target), so blendConstant would have no effect.`,
    )
  return { blendConstant: { r: X[0], g: X[1], b: X[2], a: X[3] } }
}
function y7(Z) {
  if (!Z.colorStates) return [Z.blendState]
  return Z.colorStates.map(($) => $?.blendState ?? Z.blendState)
}
function v7(Z) {
  return [Z.color.srcFactor, Z.color.dstFactor, Z.alpha.srcFactor, Z.alpha.dstFactor].some(
    ($) => $ === "constant" || $ === "one-minus-constant",
  )
}
function g7(Z, $) {
  if ($ === void 0) return {}
  if (typeof $ !== "object" || $ === null || Array.isArray($))
    throw VZ(Z, `received ${U($)}; expected { vertex?, fragment? } entry point names.`)
  return $
}
function m7(Z, $, J) {
  let X = Z.entryPoints.find((Q) => Q.stage === "vertex"),
    Y = Z.entryPoints.find((Q) => Q.stage === "fragment")
  if ($ === X && J === Y) return
  return `en~${$?.name ?? ""}~${J?.name ?? ""}`
}
function c7(Z, $, J) {
  let X = J.cull === void 0 ? void 0 : p7($, J.cull),
    Y = J.frontFace === void 0 ? void 0 : d7($, J.frontFace),
    Q = J.unclippedDepth === void 0 ? void 0 : u7(Z, $, J.unclippedDepth)
  return { cullMode: X, frontFace: Y, unclippedDepth: Q }
}
function u7(Z, $, J) {
  if (typeof J !== "boolean") throw n0($, `received ${U(J)}; expected a boolean.`)
  if (!J) return
  if (!Z.features.has("depth-clip-control"))
    throw n0(
      $,
      'the device lacks the "depth-clip-control" feature; request it at init: init({ requiredFeatures: ["depth-clip-control"] }) on an adapter that supports it.',
    )
  return !0
}
function p7(Z, $) {
  if ($ === "none" || $ === "front" || $ === "back") return $
  throw _8(Z, $)
}
function d7(Z, $) {
  if ($ === "ccw" || $ === "cw") return $
  throw B8(Z, $)
}
var DJ = { depthWriteEnabled: !0, depthCompare: "less-equal" },
  RJ = ["never", "less", "equal", "less-equal", "greater", "not-equal", "greater-equal", "always"],
  HJ = -2147483648,
  WJ = 2147483647
function qJ(Z, $) {
  if (!Z.depth) return
  return { format: Z.depth, ...($.depthState ?? DJ), ...($.stencilState ?? {}) }
}
function l7(Z, $, J) {
  if (J.depth === void 0) return {}
  let X = o7(Z, $, J.depth, J.geometry?.topology ?? "triangle-list")
  return { depthState: X, depthKey: i7(X) }
}
function o7(Z, $, J, X) {
  if (J === !1) return { depthWriteEnabled: !1, depthCompare: "always" }
  if (typeof J !== "object" || J === null) throw i($, `received ${U(J)}.`)
  if (J.write !== void 0 && typeof J.write !== "boolean")
    throw i($, `write must be a boolean; received ${U(J.write)}.`)
  if (J.compare !== void 0 && !RJ.includes(J.compare))
    throw i($, `compare must be a GPUCompareFunction; received ${U(J.compare)}.`)
  if (J.bias !== void 0 && !Number.isInteger(J.bias))
    throw i($, `bias must be an integer (WebGPU depthBias is i32); received ${U(J.bias)}.`)
  if (J.bias !== void 0 && (J.bias < HJ || J.bias > WJ))
    throw i(
      $,
      `bias must fit in the i32 range [${HJ}, ${WJ}] (WebGPU depthBias is i32); received ${U(J.bias)}.`,
    )
  if (J.biasSlopeScale !== void 0 && !Number.isFinite(J.biasSlopeScale))
    throw i($, `biasSlopeScale must be a finite number; received ${U(J.biasSlopeScale)}.`)
  if (J.biasClamp !== void 0 && !Number.isFinite(J.biasClamp))
    throw i($, `biasClamp must be a finite number; received ${U(J.biasClamp)}.`)
  let Y = J.bias ?? 0,
    Q = J.biasSlopeScale ?? 0,
    H = J.biasClamp ?? 0
  if ((Y !== 0 || Q !== 0 || H !== 0) && !X.startsWith("triangle"))
    throw i($, `bias, biasSlopeScale, and biasClamp must be 0 for "${X}" topology.`)
  if (H !== 0 && Z.isCompatibilityMode)
    throw i($, `biasClamp must be 0 on a compatibility-mode device; received ${U(J.biasClamp)}.`)
  return {
    depthWriteEnabled: J.write ?? !0,
    depthCompare: J.compare ?? "less-equal",
    ...(Y !== 0 ? { depthBias: Y } : {}),
    ...(Q !== 0 ? { depthBiasSlopeScale: Q } : {}),
    ...(H !== 0 ? { depthBiasClamp: H } : {}),
  }
}
function i7(Z) {
  return `${Z.depthWriteEnabled ? 1 : 0}~${Z.depthCompare}~${Z.depthBias ?? 0}~${Z.depthBiasSlopeScale ?? 0}~${Z.depthBiasClamp ?? 0}`
}
var n7 = [
  "keep",
  "zero",
  "replace",
  "invert",
  "increment-clamp",
  "decrement-clamp",
  "increment-wrap",
  "decrement-wrap",
]
function s7(Z, $) {
  if ($.stencil === void 0) return {}
  let J = $.stencil
  if (typeof J !== "object" || J === null || Array.isArray(J))
    throw FZ(Z, `received ${U(J)}; expected { front?, back?, readMask?, writeMask?, ref? }.`)
  let X = J.front === void 0 ? void 0 : KJ(Z, "front", J.front),
    Y = J.back === void 0 ? void 0 : KJ(Z, "back", J.back)
  ;(b1(Z, "readMask", J.readMask), b1(Z, "writeMask", J.writeMask), b1(Z, "ref", J.ref))
  let Q = {
      ...(X ? { stencilFront: X } : {}),
      ...((Y ?? X) ? { stencilBack: Y ?? { ...X } } : {}),
      ...(J.readMask !== void 0 ? { stencilReadMask: J.readMask } : {}),
      ...(J.writeMask !== void 0 ? { stencilWriteMask: J.writeMask } : {}),
    },
    H =
      Q.stencilFront !== void 0 ||
      Q.stencilBack !== void 0 ||
      Q.stencilReadMask !== void 0 ||
      Q.stencilWriteMask !== void 0
  if (!H && J.ref === void 0) return {}
  return {
    ...(H ? { stencilState: Q, stencilKey: r7(Q) } : {}),
    ...(J.ref !== void 0 ? { stencilRef: J.ref } : {}),
  }
}
function KJ(Z, $, J) {
  if (typeof J !== "object" || J === null || Array.isArray(J))
    throw FZ(Z, `${$} must be a { compare?, fail?, depthFail?, pass? } object; received ${U(J)}.`)
  if (J.compare !== void 0 && !RJ.includes(J.compare))
    throw FZ(Z, `${$}.compare must be a GPUCompareFunction; received ${U(J.compare)}.`)
  for (let [X, Y] of [
    ["fail", J.fail],
    ["depthFail", J.depthFail],
    ["pass", J.pass],
  ])
    if (Y !== void 0 && !n7.includes(Y))
      throw FZ(Z, `${$}.${X} must be a GPUStencilOperation; received ${U(Y)}.`)
  return {
    compare: J.compare ?? "always",
    failOp: J.fail ?? "keep",
    depthFailOp: J.depthFail ?? "keep",
    passOp: J.pass ?? "keep",
  }
}
function b1(Z, $, J) {
  if (J === void 0) return
  if (typeof J !== "number" || !Number.isInteger(J) || J < 0 || J > 4294967295)
    throw FZ(
      Z,
      `${$} must be an integer in [0, 0xFFFFFFFF] (WebGPU GPUStencilValue is u32); received ${U(J)}.`,
    )
}
function r7(Z) {
  return `st~${_J(Z.stencilFront)}~${_J(Z.stencilBack)}~${Z.stencilReadMask ?? 4294967295}~${Z.stencilWriteMask ?? 4294967295}`
}
function _J(Z) {
  if (!Z) return "default"
  return `${Z.compare},${Z.failOp},${Z.depthFailOp},${Z.passOp}`
}
function BJ(Z, $) {
  return { count: Z.sampleCount ?? 1, ...($.multisampleState ?? {}) }
}
function a7(Z, $) {
  if ($.multisample === void 0) return {}
  let J = $.multisample
  if (typeof J !== "object" || J === null || Array.isArray(J))
    throw fZ(Z, `received ${U(J)}; expected { alphaToCoverage?, mask? }.`)
  if (J.alphaToCoverage !== void 0 && typeof J.alphaToCoverage !== "boolean")
    throw fZ(Z, `alphaToCoverage must be a boolean; received ${U(J.alphaToCoverage)}.`)
  if (
    J.mask !== void 0 &&
    (typeof J.mask !== "number" || !Number.isInteger(J.mask) || J.mask < 0 || J.mask > 4294967295)
  )
    throw fZ(
      Z,
      `mask must be an integer in [0, 0xFFFFFFFF] (WebGPU GPUSampleMask is u32); received ${U(J.mask)}.`,
    )
  let X = {
    ...(J.alphaToCoverage !== void 0 ? { alphaToCoverageEnabled: J.alphaToCoverage } : {}),
    ...(J.mask !== void 0 ? { mask: J.mask } : {}),
  }
  if (X.alphaToCoverageEnabled === void 0 && X.mask === void 0) return {}
  return { multisampleState: X, multisampleKey: t7(X) }
}
function t7(Z) {
  return `ms~${Z.alphaToCoverageEnabled ? 1 : 0}~${Z.mask ?? 4294967295}`
}
function CJ(Z, $) {
  if (!Array.isArray($)) throw i0(Z, U($))
  let J = 0
  for (let X of $)
    if (X === "r") J |= 1
    else if (X === "g") J |= 2
    else if (X === "b") J |= 4
    else if (X === "a") J |= 8
    else throw i0(Z, U(X))
  return J
}
function NJ(Z, $) {
  return `${jJ(Z)};${$ ?? 15}`
}
function jJ(Z) {
  if (!Z) return "none;none"
  let { color: $, alpha: J } = Z
  return `${$.srcFactor},${$.dstFactor},${$.operation};${J.srcFactor},${J.dstFactor},${J.operation}`
}
function e7(Z) {
  if (!Z) return "inherit"
  return `${Z.blendState ? jJ(Z.blendState) : "inherit"};${Z.writeMask ?? "inherit"}`
}
function U(Z) {
  if (typeof Z === "string") return `"${Z}"`
  try {
    return JSON.stringify(Z) ?? String(Z)
  } catch {
    return String(Z)
  }
}
function ZX(Z) {
  return (C(Z).depthState ?? DJ).depthWriteEnabled
}
function $X(Z) {
  let $ = C(Z),
    J = $.stencilState
  if (!J || J.stencilWriteMask === 0) return []
  let X = $.cullMode ?? "none",
    Y = [],
    Q = (H, W) => {
      if (!W) return
      for (let [q, K] of [
        ["fail", W.failOp],
        ["depthFail", W.depthFailOp],
        ["pass", W.passOp],
      ])
        if (K !== void 0 && K !== "keep") Y.push(`${H}.${q}: "${K}"`)
    }
  if (X !== "front") Q("front", J.stencilFront)
  if (X !== "back") Q("back", J.stencilBack)
  return Y
}
function OJ(Z, $, J, X = {}, Y) {
  Z.encode($, J, X, Y)
}
function C(Z) {
  let $ = zJ.get(Z)
  if (!$) throw TypeError("Invalid Draw instance")
  return $
}
function FJ(Z, $, J, X) {
  let Y = (async () => {
    ;(await iZ(Z.device), E(Z.device, `${$}.validation`))
    let Q = o($, J, X)
    if (Z.errorSink) await Z.errorSink(Q)
    else console.error(Q)
  })()
  return (Z.trackSettled?.(Y), Y)
}
function JX() {
  let Z = new Set()
  return {
    add($) {
      Z.add($)
    },
    delete($) {
      Z.delete($)
    },
    list() {
      return [...Z]
    },
    markStale($) {
      for (let J of Z) J.markStale($)
    },
  }
}
function XX(Z, $, J) {
  if (!Z) return J
  if (Array.isArray(Z)) return Z
  return Z[$] ?? J
}
function YX(Z, $) {
  let J = C(Z)
  return w1(J.reflection.bindings, $, J.visibility).map(QX)
}
function QX(Z) {
  if (!Z.buffer) return Z
  return { ...Z, buffer: { ...Z.buffer, hasDynamicOffset: !0 } }
}
function AJ(Z, $) {
  if (K0(Z) && !c8()) throw X0($)
}
function v1(Z, $, J = {}) {
  if ("geometry" in J)
    throw S(
      "effect",
      "effect() never accepts vertex buffers; use draw(gpu, { shader, geometry: geometry(gpu, descriptor) }).",
    )
  let X = u(Z, "effect"),
    Y = z0(X)
  return new PJ(
    X.device,
    ZJ($),
    J,
    Y.binds,
    void 0,
    Y.pipelines,
    Y.shaderModules,
    Y.pipelineLayouts,
    (Q) => X.reportError(Q),
    (Q) => {
      X.trackDelivery(Q)
    },
  )
}
var VJ = new WeakMap()
class PJ {
  get gpu() {
    return CZ(this).gpu
  }
  constructor(Z, $, J = {}, X, Y, Q, H, W, q, K) {
    let _ = HX($),
      N = new y1(
        Z,
        _,
        {
          shader: _,
          set: J.set,
          label: J.label ?? "effect",
          blend: J.blend,
          writeMask: J.writeMask,
        },
        X,
        Y,
        Q,
        H,
        W,
        q,
        K,
      )
    VJ.set(this, N)
  }
  set(Z) {
    return (CZ(this).set(Z), this)
  }
  draw(Z = {}) {
    CZ(this).draw(YZ(Z) ? { target: Z } : Z)
  }
  compile(Z) {
    return CZ(this)
      .compile(Z)
      .then(() => this)
  }
  compileSync(Z) {
    return (CZ(this).compileSync(Z), this)
  }
  encode(Z, $, J = {}, X) {
    OJ(CZ(this), Z, $, J, X)
  }
  get [xZ]() {
    return CZ(this)[xZ]
  }
}
function CZ(Z) {
  let $ = VJ.get(Z)
  if (!$) throw TypeError("Invalid Effect instance")
  return $
}
function HX(Z) {
  if (WX(Z)) return Z
  return `
struct VgpuFullscreenVertexOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
};
@vertex fn vgpu_fullscreen_vs(@builtin(vertex_index) vi: u32) -> VgpuFullscreenVertexOut {
  var pos = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var uv = array<vec2f, 3>(vec2f(0.0, 1.0), vec2f(2.0, 1.0), vec2f(0.0, -1.0));
  var out: VgpuFullscreenVertexOut;
  out.position = vec4f(pos[vi], 0.0, 1.0);
  out.uv = uv[vi];
  return out;
}
${Z}`
}
function WX(Z) {
  return P0(Z, "effect.wgsl").entryPoints.some(($) => $.stage === "vertex")
}
function g1(Z, $) {
  return LJ(u(Z, "frame")).frame($)
}
function qX(Z, $, J = {}) {
  return LJ(u(Z, "frameLoop")).loop($, J)
}
var GJ,
  KX = QZ("frame-runner")
function LJ(Z) {
  return Z.service(KX, ($) => {
    let J = H0($)
    return new SJ(
      () => {
        let X = () => {},
          Y = new IJ(
            $.device,
            void 0,
            (Q) => $.reportError(Q),
            (Q) => {
              $.trackDelivery(Q)
            },
            () => X(),
          )
        return ((X = $.own("scheduler", () => Y.cancel())), Y)
      },
      () => J.tick(),
      (X) => $.own("scheduler", () => X.stop()),
    )
  })
}
class IJ {
  device
  defaultTarget
  errorSink
  trackSettled
  releaseLifecycle
  done = Promise.resolve()
  #Z
  #$ = []
  #J = new Set()
  #X = new Set()
  #Q = !1
  #Y = !1
  #H = !1
  static {
    GJ = (Z) => !(#Q in Z) || (!Z.#Q && !Z.#Y)
  }
  constructor(Z, $, J, X, Y) {
    ;((this.device = Z),
      (this.defaultTarget = $),
      (this.errorSink = J),
      (this.trackSettled = X),
      (this.releaseLifecycle = Y),
      E(Z, "Frame.constructor"),
      (this.#Z = Z.gpu.createCommandEncoder({ label: "vgpu.frame" })))
  }
  pass(Z, $) {
    if (this.#Y) throw e0("Frame.pass")
    E(this.device, "Frame.pass")
    let J = YZ(Z),
      X = typeof $ === "function" ? $ : (D) => D.draw($),
      Y = J ? Z : (Z.target ?? this.defaultTarget)
    if (!Y) throw yZ("Frame.pass")
    if (K0(Y) && this.#Q) throw X0("Frame.pass")
    let Q = J ? void 0 : Z.clear,
      H = Q === !1
    if (H && Y.sampleCount === 4) throw N8()
    let W = J ? void 0 : Z.clearDepth
    if (W !== void 0) {
      if (typeof W !== "number" || !(W >= 0 && W <= 1)) throw s0(W)
      if (H) throw F8()
      if (!Y.depth)
        throw s0(
          W,
          "but the target has no depth attachment, so clearDepth would have no effect.",
          "Create the target with depth: true (or a depth format), or drop clearDepth.",
        )
    }
    let q = J ? void 0 : Z.clearStencil
    if (q !== void 0) {
      if (typeof q !== "number" || !Number.isInteger(q) || q < 0 || q > 4294967295)
        throw r0(
          `received ${String(q)}; expected an integer in [0, 0xFFFFFFFF] (WebGPU GPUStencilValue).`,
        )
      if (H) throw A8()
      let D = Y.depth?.format
      if (!AZ(D))
        throw r0(
          `received ${String(q)}, but the target's depth format ${D ? `"${D}"` : "(none)"} has no stencil aspect, so clearStencil would have no effect.`,
        )
    }
    let K = J ? void 0 : Z.depthReadOnly
    if (K !== void 0 && typeof K !== "boolean")
      throw XZ(
        `received ${NZ(K)}; expected a boolean.`,
        "Pass depthReadOnly: true to open the pass with a read-only depth attachment, or omit it.",
      )
    if (K) {
      if (!Y.depth)
        throw XZ(
          "is set, but the target has no depth attachment, so there is nothing to make read-only.",
          "Create the target with depth: true (or a depth format), or drop depthReadOnly.",
        )
      if (Y.sampleCount === 4) throw z8()
      if (W !== void 0)
        throw XZ(
          "cannot be combined with clearDepth; a read-only depth aspect omits its load/store ops and is never cleared.",
          "Remove clearDepth, or drop depthReadOnly.",
        )
      if (q !== void 0)
        throw XZ(
          "cannot be combined with clearStencil; a read-only stencil aspect omits its load/store ops and is never cleared.",
          "Remove clearStencil, or drop depthReadOnly.",
        )
    }
    let _ = J ? void 0 : zX(Z.viewport, this.device.gpu.limits, Y.size),
      N = J ? void 0 : MX(Z.scissor, Y.size),
      F = [],
      M
    try {
      let D = J || Z.timer === void 0 ? void 0 : this.#W(Z.timer, Y, F, FX),
        V = (J || Z.visibility === void 0 ? void 0 : this.#W(Z.visibility, Y, F, AX))?.occlusion,
        L = Y.renderPassDescriptor({
          clear: Q === void 0 || Q === !0 || Q === !1 ? (Y.clearColor ?? GZ) : Q,
          preserve: H,
          clearDepth: W,
          clearStencil: q,
          depthReadOnly: K,
        })
      if (D?.timestampWrites) L = { ...L, timestampWrites: D.timestampWrites }
      if (V) L = { ...L, occlusionQuerySet: V.querySet }
      if (((M = this.#Z.beginRenderPass(L)), _))
        M.setViewport(_.x, _.y, _.width, _.height, _.minDepth, _.maxDepth)
      if (N) M.setScissorRect(N[0], N[1], N[2], N[3])
      this.#H = !0
      try {
        X(
          new UJ(M, Y, this.#$, K === !0, V, this, (I) => {
            if ((E(this.device, I), this.#Y)) throw e0(I)
          }),
        )
      } finally {
        this.#H = !1
      }
    } catch (D) {
      ;(this.#_(F), b(this.#$), (this.#$.length = 0), L0(this.device))
      try {
        M?.end()
      } catch {}
      throw D
    }
    U0(this.device, M, this.#$)
  }
  submit() {
    if (this.#Q || this.#Y) return
    ;(E(this.device, "Frame.submit"), (this.#Q = !0), this.releaseLifecycle?.())
    for (let X of this.#B()) X.finalizeFrame(this, this.#Z)
    let Z,
      $ = this.#$[0]?.context
    if ($) RZ(this.device, $)
    try {
      Z = this.#Z.finish()
    } catch (X) {
      this.#q(this.#K())
      let Y = $ ? v(this.device) : void 0
      if ((b(this.#$), Y)) b([Y])
      let Q = Y?.context ?? $
      if (!Q) throw X
      this.done = this.#F(this.#N(Q.label, Q.group, X))
      return
    }
    if ($) {
      let X = v(this.device)
      if (X) this.#$[0] = this.#$[0] ? wZ(X, this.#$[0]) : X
    }
    let J = this.#$[0]?.context
    if (J) RZ(this.device, J)
    try {
      this.device.gpu.queue.submit([Z])
    } catch (X) {
      this.#q(this.#K())
      let Y = J ? v(this.device) : void 0
      if ((b(this.#$), Y)) b([Y])
      let Q = Y?.context ?? J
      if (!Q) throw X
      this.done = this.#F(this.#N(Q.label, Q.group, X))
      return
    }
    if (J) {
      let X = v(this.device)
      if (X) this.#$[0] = this.#$[0] ? wZ(X, this.#$[0]) : X
    }
    for (let X of this.#B()) X.frameSubmitted(this)
    ;(this.#q(this.#X),
      (this.done = this.#F(I0(this.device, this.#$, { errorSink: this.errorSink }))))
  }
  cancel() {
    if (this.#Y) return
    if (this.#Q) throw S8("Frame.cancel")
    if (this.#H) throw U8("Frame.cancel")
    ;((this.#Y = !0),
      this.releaseLifecycle?.(),
      this.#q(this.#K()),
      this.#J.clear(),
      this.#X.clear(),
      b(this.#$),
      (this.#$.length = 0))
  }
  #q(Z) {
    for (let $ of [...Z]) $.frameAbandoned(this)
  }
  #K() {
    return [...this.#J, ...this.#X]
  }
  #_(Z) {
    for (let $ of [...Z]) (this.#J.delete($), this.#X.add($))
  }
  #B() {
    return [...this.#J].filter((Z) => !this.#X.has(Z))
  }
  #W(Z, $, J, X) {
    let Y = e$(Z)
    if (!Y) throw X(Z)
    let Q
    try {
      Q = Y[f1]({ frame: this, device: this.device, target: $ })
    } catch (H) {
      throw (this.#_(this.#J), H)
    }
    return (this.#J.add(Q.owner), J.push(Q.owner), Q)
  }
  async #N(Z, $, J) {
    ;(await iZ(this.device), E(this.device, "Frame.validation"))
    let X = o(Z, $, J)
    if (this.errorSink) await this.errorSink(X)
    else console.error(X)
  }
  #F(Z) {
    return (this.trackSettled?.(Z), Z)
  }
}
class UJ {
  encoder
  target
  validations
  depthReadOnly
  occlusionSource
  frame
  assertFrameOpen
  #Z = !1
  constructor(Z, $, J, X = !1, Y, Q, H) {
    ;((this.encoder = Z),
      (this.target = $),
      (this.validations = J),
      (this.depthReadOnly = X),
      (this.occlusionSource = Y),
      (this.frame = Q),
      (this.assertFrameOpen = H))
  }
  draw(Z, $ = {}) {
    this.assertFrameOpen?.("FramePass.draw")
    let J = BX(Z)
    if (this.depthReadOnly) _X(J, this.target)
    J.encode(this.encoder, this.target, $, (X) => this.validations.push(X))
  }
  occlusion(Z, $) {
    if ((this.assertFrameOpen?.("FramePass.occlusion"), !this.occlusionSource)) throw D8()
    if (this.#Z) throw R8()
    let J = this.occlusionSource.beginQuery(Z, this.frame)
    ;(this.encoder.beginOcclusionQuery(J), (this.#Z = !0))
    try {
      if (typeof $ === "function") $()
      else this.draw($)
    } finally {
      ;((this.#Z = !1), this.encoder.endOcclusionQuery())
    }
  }
  bundles(...Z) {
    if ((this.assertFrameOpen?.("FramePass.bundles"), this.depthReadOnly))
      throw XZ(
        "pass cannot replay bundles: bundle records bundles with writable depth/stencil, and WebGPU only executes read-only-recorded bundles in a read-only pass.",
        "Encode the draws directly with pass.draw(...) inside the depthReadOnly pass.",
        "FramePass.bundles",
      )
    let $ = Z.map((J) => t$(J) ?? NX())
    for (let J of $) J.assertReplayable(this.target)
    this.encoder.executeBundles($.map((J) => J.gpu))
  }
}
function _X(Z, $) {
  if (Z.writesDepth())
    throw XZ(
      `pass cannot encode draw '${Z.label}': its depth state writes depth (the default is write: true). Give the draw depth: { write: false } (or depth: false to disable depth testing).`,
      "Use depth: { write: false } on the draw, or open the pass without depthReadOnly.",
      "FramePass.draw",
    )
  if (AZ($.depth?.format)) {
    let J = Z.stencilWritingOps()
    if (J.length)
      throw XZ(
        `pass cannot encode draw '${Z.label}': its stencil ops can write (${J.join(", ")}), and the pass's stencil aspect is read-only too.`,
        'Use "keep" for those ops or stencil writeMask: 0, or open the pass without depthReadOnly.',
        "FramePass.draw",
      )
  }
}
function BX(Z) {
  let $ = a$(Z)
  if (!$)
    throw TypeError(
      "Invalid Effect instance: pass.draw() expects a Draw or an Effect created by this library.",
    )
  return $
}
function NX() {
  throw new z({
    code: "VGPU-R3-BUNDLE-INVALID",
    message: "p.bundles() expected bundles created by bundle(gpu, { target }, cb).",
    where: "FramePass.bundles",
  })
}
function FX(Z) {
  return M8(
    `FramePassOptions.timer received ${NZ(Z)}; expected a TimerSpan from timer.span(name).`,
    'Create const passTimer = timer(gpu) once, then pass passTimer.span("name") per pass.',
    "Frame.pass",
  )
}
function AX(Z) {
  return T8(
    `FramePassOptions.visibility received ${NZ(Z)}; expected a Visibility from visibility(gpu).`,
    "Create const vis = visibility(gpu) once, then pass { target, visibility: vis } per pass.",
    "Frame.pass",
  )
}
function zX(Z, $, J) {
  if (Z === void 0) return
  if (typeof Z !== "object" || Z === null || Array.isArray(Z))
    throw n(`received ${NZ(Z)}; expected { x?, y?, width, height, minDepth?, maxDepth? }.`)
  let { x: X = 0, y: Y = 0, width: Q, height: H, minDepth: W = 0, maxDepth: q = 1 } = Z
  for (let [F, M] of [
    ["x", X],
    ["y", Y],
    ["width", Q],
    ["height", H],
    ["minDepth", W],
    ["maxDepth", q],
  ])
    if (typeof M !== "number" || !Number.isFinite(M))
      throw n(`${F} received ${NZ(M)}; expected a finite number.`)
  let K = $.maxTextureDimension2D,
    _ = K * 2,
    N = `target is ${J[0]}x${J[1]}px, device maxTextureDimension2D is ${K}`
  if (!(Q >= 0 && Q <= K)) throw n(`width ${Q} is outside [0, ${K}] (${N}).`)
  if (!(H >= 0 && H <= K)) throw n(`height ${H} is outside [0, ${K}] (${N}).`)
  if (!(X >= -_ && X + Q <= _ - 1))
    throw n(`x ${X} with width ${Q} is outside [${-_}, ${_ - 1}] (${N}).`)
  if (!(Y >= -_ && Y + H <= _ - 1))
    throw n(`y ${Y} with height ${H} is outside [${-_}, ${_ - 1}] (${N}).`)
  if (!(W >= 0 && W <= 1)) throw n(`minDepth ${W} is outside [0, 1].`)
  if (!(q >= 0 && q <= 1)) throw n(`maxDepth ${q} is outside [0, 1].`)
  if (!(W <= q)) throw n(`minDepth ${W} exceeds maxDepth ${q}.`)
  return { x: X, y: Y, width: Q, height: H, minDepth: W, maxDepth: q }
}
function MX(Z, $) {
  if (Z === void 0) return
  if (!Array.isArray(Z) || Z.length !== 4)
    throw $0(`received ${NZ(Z)}; expected [x, y, width, height].`)
  let [J, X, Y, Q] = Z
  for (let [q, K] of [
    ["x", J],
    ["y", X],
    ["width", Y],
    ["height", Q],
  ])
    if (typeof K !== "number" || !Number.isInteger(K) || K < 0)
      throw $0(`${q} received ${NZ(K)}; expected a non-negative integer.`)
  let [H, W] = $
  if (J + Y > H || X + Q > W)
    throw $0(
      `[${J}, ${X}, ${Y}, ${Q}] exceeds the target's current size ${H}x${W}px (x + width <= ${H}, y + height <= ${W}).`,
    )
  return [J, X, Y, Q]
}
function NZ(Z) {
  if (typeof Z === "string") return `'${Z}'`
  if (Array.isArray(Z)) return `[${Z.map(($) => NZ($)).join(", ")}]`
  if (typeof Z === "object" && Z !== null) return "an object"
  return String(Z)
}
function TX(Z) {
  let $ = Z?.code
  return $ === "VGPU-DEVICE-DISPOSED" || $ === "VGPU-DEVICE-LOST"
}
class SJ {
  createFrame
  advance
  trackLoop
  #Z = !1
  constructor(Z, $, J) {
    ;((this.createFrame = Z), (this.advance = $), (this.trackLoop = J))
  }
  frame(Z) {
    if (this.#Z || m8()) throw Y0()
    ;((this.#Z = !0), u8())
    try {
      this.advance()
      let $ = this.createFrame()
      if (Z) {
        try {
          Z($)
        } catch (J) {
          if (GJ($))
            try {
              $.cancel()
            } catch {}
          throw J
        }
        try {
          $.submit()
        } catch (J) {
          if (!TX(J)) throw J
        }
      }
      return $
    } finally {
      ;(p8(), (this.#Z = !1))
    }
  }
  loop(Z, $ = {}) {
    let J = !1,
      X = globalThis.requestAnimationFrame ?? ((F) => setTimeout(() => F(performance.now()), 16)),
      Y = globalThis.cancelAnimationFrame ?? ((F) => clearTimeout(F)),
      Q = $.fps && $.fps > 0 ? 1000 / $.fps : 0,
      H,
      W = 0,
      q,
      K = () => {
        ;((J = !0), Y(W), q?.(), (q = void 0))
      },
      _ = (F) => {
        if (J) return
        if (DX(F, H, Q)) {
          H = F
          try {
            this.frame(Z)
          } catch (M) {
            throw (K(), M)
          }
        }
        if (!J) W = X(_)
      }
    W = X(_)
    let N = { stop: K }
    return ((q = this.trackLoop?.(N)), N)
  }
}
function DX(Z, $, J) {
  if ($ === void 0) return !0
  if (J <= 0) return !0
  return Z - $ >= J
}
function m1(Z, $) {
  return new EJ(u(Z, "target").device, $)
}
class EJ {
  device
  options
  resourceIdentity = a("render-target")
  #Z = new l()
  #$ = new Set()
  #J
  #X
  #Q
  #Y
  #H
  constructor(Z, $) {
    ;((this.device = Z),
      (this.options = $),
      E8($, Z),
      (this.#H = $.clearColor === void 0 ? GZ : LZ($.clearColor, "target.clearColor")),
      (this.#J = $.size),
      (this.#X = this.#B()),
      (this.#Q = this.sampleCount === 4 ? this.#W() : void 0),
      (this.#Y = this.#N()))
  }
  get gpu() {
    return this.color.gpu
  }
  get size() {
    return this.#J
  }
  get texelSize() {
    return [1 / this.#J[0], 1 / this.#J[1]]
  }
  get color() {
    return this.#X[0]
  }
  get colors() {
    return this.#X
  }
  get depth() {
    return this.#Y
  }
  get format() {
    return cZ(this.options)[0]?.format ?? "rgba8unorm"
  }
  get clearColor() {
    return mZ(this.#H)
  }
  set clearColor(Z) {
    this.#H = LZ(Z, "target.clearColor")
  }
  get sampleCount() {
    return $1(this.options)
  }
  resize(Z) {
    if (Q0(this.#J, Z)) return
    this.#q(Z)
  }
  async read() {
    return this.color.read()
  }
  async readFloats() {
    return this.color.readFloats()
  }
  onDestroy(Z) {
    return this.#Z.onDestroy(this, Z)
  }
  onTexturesRecreated(Z) {
    return (
      this.#$.add(Z),
      () => {
        this.#$.delete(Z)
      }
    )
  }
  destroy() {
    ;(this.#Z.emit(this), this.#$.clear(), this.#_())
  }
  renderPassDescriptor(Z = {}) {
    let {
      clear: $ = [0, 0, 0, 1],
      preserve: J,
      clearDepth: X,
      clearStencil: Y,
      depthReadOnly: Q,
    } = Z
    return {
      colorAttachments: this.#X.map((H, W) => w8(H, this.#Q?.[W], $, J)),
      depthStencilAttachment: this.#Y ? x8(this.#Y, J, X, Y, Q) : void 0,
    }
  }
  #q(Z) {
    ;(this.#_(),
      (this.#J = [Z[0], Z[1]]),
      (this.#X = this.#B()),
      (this.#Q = this.sampleCount === 4 ? this.#W() : void 0),
      (this.#Y = this.#N()),
      this.#K())
  }
  #K() {
    for (let Z of [...this.#$]) Z()
  }
  #_() {
    for (let Z of this.#X) Z.destroy()
    for (let Z of this.#Q ?? []) Z.destroy()
    this.#Y?.destroy()
  }
  #B() {
    return cZ(this.options).map((Z, $) =>
      this.device.createTexture({
        size: this.#J,
        format: Z.format,
        usage: ["render_attachment", "texture_binding", "copy_src"],
        sampleCount: 1,
        label: this.options.label ? `${this.options.label}.color${$}.resolve` : void 0,
      }),
    )
  }
  #W() {
    return cZ(this.options).map((Z, $) =>
      this.device.createTexture({
        size: this.#J,
        format: Z.format,
        usage: ["render_attachment"],
        sampleCount: 4,
        label: this.options.label ? `${this.options.label}.color${$}` : void 0,
      }),
    )
  }
  #N() {
    let Z = Z1(this.options)
    return Z
      ? this.device.createTexture({
          size: this.#J,
          format: Z,
          usage: ["render_attachment", "texture_binding"],
          sampleCount: this.sampleCount,
          label: this.options.label ? `${this.options.label}.depth` : void 0,
        })
      : void 0
  }
}
function wJ(Z) {
  return X1("browser", Z)
}
function RX(Z) {
  let $ = Array.from({ length: 4 }, (J, X) => {
    let Y = Z?.layers[X]
    return Y
      ? [
          [
            ["noise", "cells", "ribbons", "rings"].indexOf(Y.basis),
            Y.scale,
            Y.stretch,
            (Y.angle * Math.PI) / 180,
          ],
          [Y.warp, Y.drift, Y.weight, Y.blend === "multiply" ? 1 : 0],
        ]
      : [
          [0, 1, 1, 0],
          [0, 0, 0, 0],
        ]
  })
  return {
    layer0: $[0][0],
    flow0: $[0][1],
    layer1: $[1][0],
    flow1: $[1][1],
    layer2: $[2][0],
    flow2: $[2][1],
    layer3: $[3][0],
    flow3: $[3][1],
  }
}
function l4(Z) {
  return Z ? [Z.relief, Z.refraction, Z.film, Z.coverage] : [0, 0, 0, 0]
}
var u1 = `// vgsl-module: /Users/raillyhugo/Programming/crafter-station/makeables-main-cli/packages/renderer/src/material-field.wgsl
struct _vgsl_60e60f64__Field {
  time: f32,
  pointer: vec2f,
  seed: vec4f,
  layer0: vec4f,
  flow0: vec4f,
  layer1: vec4f,
  flow1: vec4f,
  layer2: vec4f,
  flow2: vec4f,
  layer3: vec4f,
  flow3: vec4f,
}

@group(0) @binding(0) var<uniform> field: _vgsl_60e60f64__Field;

fn _vgsl_60e60f64__layerAt(point: vec2f, shape: vec4f, flow: vec4f, previous: f32) -> f32 {
  if (flow.z <= 0.0) { return previous; }
  let a = shape.w;
  var p = vec2f(point.x * cos(a) - point.y * sin(a), point.x * sin(a) + point.y * cos(a));
  p *= shape.y * vec2f(shape.z, 1.0 / sqrt(shape.z));
  let drift = field.time * flow.y;
  p += field.seed.xy * 43.0 + vec2f(sin(drift * 0.7), cos(drift * 0.53)) * 0.7;
  let warp = vec2f(_vgsl_1f9c24bb__perlin2d(p * 0.62 + 3.1), _vgsl_1f9c24bb__perlin2d(p * 0.62 + 17.8));
  p += (warp + vec2f(previous * 0.65, -previous * 0.4)) * flow.x;
  var value = 0.0;
  if (shape.x < 0.5) {
    value = _vgsl_1f9c24bb__fbmPerlin2d(p, 2, 2.03, 0.38) * 1.6;
  } else if (shape.x < 1.5) {
    let cell = _vgsl_dee6c5a7__voronoi2d(p);
    value = (cell.f2 - cell.f1) * 1.6 - 0.5;
  } else if (shape.x < 2.5) {
    value = sin(p.x * 3.14159 + _vgsl_1f9c24bb__perlin2d(p * 0.45) * 2.0);
  } else {
    value = cos(length(p - field.seed.xy * 43.0) * 4.0);
  }
  return mix(previous + value * flow.z, previous * mix(1.0, value, flow.z), flow.w);
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  var p = vec2f((uv.x - 0.5) * 1.49, (0.5 - uv.y) * 2.26);
  let cursor = field.pointer * vec2f(0.745, -1.13);
  let offset = p - cursor;
  p += offset * exp(-dot(offset, offset) * 3.0) * length(field.pointer) * 0.22;
  var h = _vgsl_60e60f64__layerAt(p, field.layer0, field.flow0, 0.0);
  h = _vgsl_60e60f64__layerAt(p, field.layer1, field.flow1, h);
  h = _vgsl_60e60f64__layerAt(p, field.layer2, field.flow2, h);
  h = _vgsl_60e60f64__layerAt(p, field.layer3, field.flow3, h);
  let weight = max(1.0, field.flow0.z + field.flow1.z + field.flow2.z + field.flow3.z);
  h /= weight;
  return vec4f(h, dpdx(h) * (384.0 / 1.49), -dpdy(h) * (576.0 / 2.26), 1.0);
}

// vgsl-module: /Users/raillyhugo/Programming/crafter-station/makeables-main-cli/node_modules/.pnpm/@vgpu+wgsl-std@0.4.1/node_modules/@vgpu/wgsl-std/src/noise/perlin/index.wgsl
// Improved Perlin noise (Perlin 2002: quintic fade + cube-edge gradient set) in 2D/3D, plus the
// amplitude-normalized FBM that wraps each one.
//
// Numeric contract -- the published field *is* the API here, so treat every constant below as
// frozen (locked by tests/perlin.test.ts):
//   * range is a guaranteed open (-1, 1), never clipped. The trilinear/quintic blend is a convex
//     combination of the corner dot products, so |value| <= max_i |g_i . d_i|; the raw suprema are
//     1/sqrt(2) = 0.7071067812 (2D, attained at f = (0.5, 0.5)) and 1.0363538112 (3D), and the
//     normalizers below are strictly *below* 1/sup, so the bound is a proof rather than an
//     observation. Do not "fix" them toward the folkloric 2.2x of webgl-noise's cnoise: that
//     value provably exceeds 1 and forces every consumer to clamp.
//   * typical amplitude is much smaller than the bound (sigma ~= 0.305 in 2D, 0.260 in 3D):
//     consumers should \`remap\`, not \`saturate\`.
//   * exactly 0 at every integer lattice point (all corner offsets are zero vectors there, and
//     fade(0) = 0), which is the highest-value regression signal for a fade or corner-offset bug.
//
// Determinism contract, inherited from ../internal/gradient.wgsl: no lookup tables, no
// sin/cos/sqrt/inverseSqrt/pow, integer pcg hashing only -- so *which* gradient a cell gets is
// bit-identical on every backend and reproducible by the f32-exact TS reference in
// tests/perlin.test.ts.
//
// Reference (algorithm only, no code copied): Ken Perlin, "Improving Noise", SIGGRAPH 2002.
          

// 1 / 0.7071067812 = 1.41421356..., truncated *downward* so the range stays strictly inside
// (-1, 1): max |perlin2d| = 0.99996.
const _vgsl_1f9c24bb__perlinNormalize2: f32 = 1.4142;
// 1 / 1.0363538112 = 0.96491..., with ~1% margin against residual error in the numeric sup search:
// max |perlin3d| = 0.99956.


 fn _vgsl_1f9c24bb__perlin2d(position: vec2f) -> f32 {
  let base = floor(position);
  // vec2i(floor(p)) -- never vec2i(p): truncation toward zero would collapse the cells on both
  // sides of the origin into one, which is a visible seam for negative coordinates.
  let cell = vec2i(base);
  let f = position - base;
  let u = _vgsl_0387f0ef__noiseFade2(f);
  let d00 = _vgsl_0387f0ef__gradDot2(_vgsl_0387f0ef__gradIndex2(cell), f);
  let d10 = _vgsl_0387f0ef__gradDot2(_vgsl_0387f0ef__gradIndex2(cell + vec2i(1, 0)), f - vec2f(1.0, 0.0));
  let d01 = _vgsl_0387f0ef__gradDot2(_vgsl_0387f0ef__gradIndex2(cell + vec2i(0, 1)), f - vec2f(0.0, 1.0));
  let d11 = _vgsl_0387f0ef__gradDot2(_vgsl_0387f0ef__gradIndex2(cell + vec2i(1, 1)), f - vec2f(1.0, 1.0));
  return _vgsl_1f9c24bb__perlinNormalize2 * mix(mix(d00, d10, u.x), mix(d01, d11, u.x), u.y);
}

 

// Fractal Brownian motion, amplitude-normalized: \`sum / weight\` with \`weight\` the sum of the
// amplitudes. That division is what keeps the (-1, 1) guarantee alive across octaves, because
// |sum| <= weight by construction.
//
// Both clamps are silent and deliberate:
//   * \`octaves\` in [1, 16] bounds the loop -- a dynamic count coming from a uniform could
//     otherwise hang the GPU;
//   * \`gain\` in [0, 1] keeps \`weight\` equal to the sum of |amplitude|, which the range proof needs
//     (a negative gain would cancel terms in \`weight\` while still adding magnitude to \`sum\`).
// \`weight >= 1\` always (the first amplitude is 1), so the division is never by zero.
//
// Free invariant, asserted by the tests: fbmPerlin2d(p, 1, lacunarity, gain) == perlin2d(p) exactly.
 fn _vgsl_1f9c24bb__fbmPerlin2d(position: vec2f, octaves: i32, lacunarity: f32, gain: f32) -> f32 {
  let count = clamp(octaves, 1, 16);
  let decay = clamp(gain, 0.0, 1.0);
  var sum = 0.0;
  var amplitude = 1.0;
  var weight = 0.0;
  var sample = position;
  for (var i = 0; i < count; i = i + 1) {
    sum = sum + amplitude * _vgsl_1f9c24bb__perlin2d(sample);
    weight = weight + amplitude;
    sample = sample * lacunarity;
    amplitude = amplitude * decay;
  }
  return sum / weight;
}

// Cost model: one perlin3d is 8 pcg3d hashes, so a 6-octave call is 48 -- prefer fbmPerlin2d when
// the third axis only carries animation.
 

// vgsl-module: /Users/raillyhugo/Programming/crafter-station/makeables-main-cli/node_modules/.pnpm/@vgpu+wgsl-std@0.4.1/node_modules/@vgpu/wgsl-std/src/noise/internal/gradient.wgsl
// Shared, table-free gradient core for the gradient-noise families (perlin/, simplex/).
//
// Private module: it is intentionally absent from this package's \`package.json\` exports, so the
// only way in is a relative import from a sibling noise module
// (\`import { gradDot3 } from "../internal/gradient.wgsl";\`). The declarations still carry \`export\`
// because the resolver keys its import graph off that literal token
// (packages/wgsl/src/runtime/parser.ts) -- \`export\` here means "importable by a relative sibling",
// not "public API".
//
// Determinism contract (locked by tests/noise-gradient.test.ts):
//   * no \`array<...>\` anywhere: permutation/gradient tables cost shader text in every consumer and
//     backends expand or spill them anyway, buying nothing over a few \`select\`s.
//   * no \`sin\`/\`cos\`/\`sqrt\`/\`inverseSqrt\`/\`pow\` anywhere: their accuracy is implementation-defined
//     (WGSL allows several ulp), so an angle-based gradient would drift per driver and make golden
//     tests flaky. Everything below is \`+ - * select\` plus the exactly specified u32 hash ops, so
//     *which* gradient a cell gets is bit-identical on every backend.
//
// References (algorithms, no code copied): Perlin 2002 "Improving Noise" (quintic fade, 12
// cube-edge gradients), Perlin 2001 / Gustavson "Simplex noise demystified".
      

// 1 / sqrt(2), spelled as a literal because \`sqrt\` is banned above.
 const _vgsl_0387f0ef__noiseInvSqrt2: f32 = 0.7071067811865476;

// Gradient selector: pcg2d/pcg3d over the bit pattern of the integer cell (same idiom as
// voronoi2d/voronoi3d), giving a 2^32-cell period instead of the folklore period-289 float hash.
 fn _vgsl_0387f0ef__gradIndex2(cell: vec2i) -> u32 { return _vgsl_ec00b043__pcg2d(bitcast<vec2u>(cell)).x & 7u; }

// 12 gradients out of 32 bits: bias is 4/2^32 ~= 1e-9.
 

// 8 unit gradients. index 0..3 -> (1,0) (-1,0) (0,1) (0,-1);  4..7 -> (+-1,+-1)/sqrt(2).
// Unit length keeps the 2D field's amplitude bound closed-form (raw sup |perlin2d| = 1/sqrt(2)).
 fn _vgsl_0387f0ef__gradDot2(index: u32, d: vec2f) -> f32 {
  let axis = select(d.x, d.y, (index & 2u) != 0u);
  let axisDot = select(axis, -axis, (index & 1u) != 0u);
  let sx = select(d.x, -d.x, (index & 1u) != 0u);
  let sy = select(d.y, -d.y, (index & 2u) != 0u);
  return select(axisDot, _vgsl_0387f0ef__noiseInvSqrt2 * (sx + sy), index >= 4u);
}

// Perlin's 12 cube-edge gradients (+-1,+-1,0) (+-1,0,+-1) (0,+-1,+-1), length sqrt(2): the dot
// product costs one add plus two negations, no multiplies.
// index/4 selects the component pair: 0 -> (x,y), 1 -> (x,z), 2 -> (y,z); bits 0/1 are the signs.
 

// Quintic fade 6t^5 - 15t^4 + 10t^3 (Perlin 2002): zero first *and* second derivative at the cell
// boundaries, so lattice seams stay invisible in derivatives (normals) too.
 fn _vgsl_0387f0ef__noiseFade2(t: vec2f) -> vec2f { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
 

// vgsl-module: /Users/raillyhugo/Programming/crafter-station/makeables-main-cli/node_modules/.pnpm/@vgpu+wgsl-std@0.4.1/node_modules/@vgpu/wgsl-std/src/hash/index.wgsl
// Wellons lowbias32: https://github.com/skeeto/hash-prospector
 

 fn _vgsl_ec00b043__pcg2d(value: vec2u) -> vec2u {
  // 2D multi-output variant cross-mixes with the LCG multiplier instead of pcg3d's y*z pattern.
  var hashed = value * 1664525u + 1013904223u;
  hashed.x = hashed.x + hashed.y * 1664525u;
  hashed.y = hashed.y + hashed.x * 1664525u;
  hashed = hashed ^ (hashed >> vec2u(16u));
  hashed.x = hashed.x + hashed.y * 1664525u;
  hashed.y = hashed.y + hashed.x * 1664525u;
  hashed = hashed ^ (hashed >> vec2u(16u));
  return hashed;
}

 

 fn _vgsl_ec00b043__unitFloat(hash: u32) -> f32 {
  return f32(hash >> 8u) * (1.0 / 16777216.0);
}

 

 

 

// vgsl-module: /Users/raillyhugo/Programming/crafter-station/makeables-main-cli/node_modules/.pnpm/@vgpu+wgsl-std@0.4.1/node_modules/@vgpu/wgsl-std/src/noise/index.wgsl
struct _vgsl_dee6c5a7__VoronoiSample2 {
  f1: f32,
  f2: f32,
  cell: vec2i,
}

 

 fn _vgsl_dee6c5a7__voronoi2d(position: vec2f) -> _vgsl_dee6c5a7__VoronoiSample2 {
  let baseCell = vec2i(floor(position));
  var nearestDistance = 1.0e20;
  var secondDistance = 1.0e20;
  var nearestCell = baseCell;

  for (var y = -1; y <= 1; y = y + 1) {
    for (var x = -1; x <= 1; x = x + 1) {
      let cell = baseCell + vec2i(x, y);
      let hashed = _vgsl_ec00b043__pcg2d(bitcast<vec2u>(cell));
      let feature = vec2f(f32(cell.x), f32(cell.y)) + vec2f(_vgsl_ec00b043__unitFloat(hashed.x), _vgsl_ec00b043__unitFloat(hashed.y));
      let distance = length(feature - position);

      if (distance < nearestDistance) {
        secondDistance = nearestDistance;
        nearestDistance = distance;
        nearestCell = cell;
      } else if (distance < secondDistance) {
        secondDistance = distance;
      }
    }
  }

  return _vgsl_dee6c5a7__VoronoiSample2(nearestDistance, secondDistance, nearestCell);
}

 
`,
  d = class extends Error {}
function CX(Z) {
  if (Z.length < 8 || Z.length % 4 !== 0) throw new d("No pudimos leer la muestra del material.")
  let $ = 1,
    J = -1,
    X = 0
  for (let Y = 0; Y < Z.length; Y += 4) {
    for (let Q = 0; Q < 4; Q++)
      if (!Number.isFinite(Z[Y + Q])) throw new d("La fórmula produjo valores inválidos.")
    if ((($ = Math.min($, Z[Y])), (J = Math.max(J, Z[Y])), Math.abs(Z[Y]) >= 0.995)) X++
  }
  if (J - $ < 0.025 || X / (Z.length / 4) > 0.9)
    throw new d("El material salió plano o saturado. Prueba otra exploración.")
  return J - $
}
function jX(Z) {
  if (Z.length !== 4 || Z.some((J) => !Number.isFinite(J) || J < 0))
    throw new d("No pudimos medir este material.")
  let $ = Z.slice(1).sort((J, X) => J - X)[1]
  if ($ > 30)
    throw new d("Este material es demasiado pesado para tu GPU. Prueba una forma más simple.")
  return $
}
function OX(Z) {
  let $ = c1(Z)
  if ($) throw new d($)
  let J = /fn (\w*perlin2d)\(/.exec(u1)?.[1],
    X = /fn (\w*voronoi2d)\(/.exec(u1)?.[1]
  if (!J || !X) throw Error("No pudimos cargar las funciones del material.")
  return `${u1.replace(/@fragment fn fs_main[\s\S]*?\n\}/, "")}
fn noise2(p: vec2f) -> f32 { return ${J}(p); }
fn cells2(p: vec2f) -> f32 { let c = ${X}(p); return c.f2 - c.f1; }
fn invented(p: vec2f, t: f32, pointer: vec2f, seed: vec4f) -> f32 {
${Z}
}
@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let p = vec2f((uv.x - 0.5) * 1.49, (0.5 - uv.y) * 2.26);
  let h = clamp(invented(p, field.time, field.pointer, field.seed), -1.0, 1.0);
  let dx = clamp(dpdx(h) * (384.0 / 1.49), -16.0, 16.0);
  let dy = clamp(-dpdy(h) * (576.0 / 2.26), -16.0, 16.0);
  return vec4f(h, dx, dy, 1.0);
}`
}
async function o4(Z, $) {
  if (!Z.shader) throw new d("Falta la fórmula del material.")
  let J = OX(Z.shader.code),
    X,
    Y = !1,
    Q,
    H = new AbortController(),
    W = $ ? AbortSignal.any([$, H.signal]) : H.signal,
    q = setTimeout(() => H.abort(), 1e4),
    K
  try {
    return await Promise.race([
      (async () => {
        W.throwIfAborted()
        let _ = await wJ()
        if (Y || W.aborted) throw (_.dispose(), W.throwIfAborted(), Error("Validación cerrada."))
        X = _
        let N
        Q = X.onError((w) => {
          N = w
        })
        let F = m1(X, { size: [384, 576], format: "rgba16float", label: "lab-admission" }),
          M = v1(X, J, {
            set: {
              field: {
                time: 0,
                pointer: [0, 0],
                seed: xJ({ seed: Z.seed, version: 1 }).values,
                ...RX(Z.field),
              },
            },
          })
        ;(await M.compile(F), W.throwIfAborted())
        let D = [],
          T,
          V = 0
        for (let [w, y, B] of [
          [0, 0, 0],
          [1.7, 0.8, -0.7],
          [19.3, -1, 1],
          [83.1, 0.3, 0.5],
        ]) {
          ;(W.throwIfAborted(), M.set({ field: { time: w, pointer: [y, B] } }))
          let A = performance.now()
          ;(g1(X, (j) => j.pass(F, M)),
            await X.gpu.queue.onSubmittedWorkDone(),
            W.throwIfAborted(),
            D.push(performance.now() - A))
          let R = await F.readFloats()
          if ((await X.settled(), W.throwIfAborted(), N)) throw N
          ;((V = Math.max(V, CX(R))), (T ??= R))
        }
        let L = jX(D)
        W.throwIfAborted()
        let I = document.createElement("canvas")
        ;((I.width = 384), (I.height = 576))
        let x = I.getContext("2d")
        if (!x || !T) throw new d("No pudimos preparar la muestra del material.")
        let k = x.createImageData(384, 576),
          G = Z.palette.map((w) => [1, 3, 5].map((y) => Number.parseInt(w.slice(y, y + 2), 16)))
        for (let w = 0; w < T.length; w += 4) {
          let y = Math.max(0, Math.min(1, T[w] * 0.5 + 0.5)),
            B = y < 0.5 ? G[0] : G[1],
            A = y < 0.5 ? G[1] : G[2],
            R = y < 0.5 ? y * 2 : y * 2 - 1,
            j = 0.6 + 0.4 / Math.sqrt(1 + T[w + 1] ** 2 + T[w + 2] ** 2)
          for (let P = 0; P < 3; P++) k.data[w + P] = (B[P] * (1 - R) + A[P] * R) * j
          k.data[w + 3] = 255
        }
        return (x.putImageData(k, 0, 0), { preview: I.toDataURL(), milliseconds: L, spread: V })
      })(),
      new Promise((_, N) => {
        if (
          ((K = () =>
            N(
              new d(
                $?.aborted
                  ? "Exploración cancelada."
                  : "La prueba de GPU tardó demasiado. Puedes volver a intentarlo.",
              ),
            )),
          W.addEventListener("abort", K, { once: !0 }),
          W.aborted)
        )
          K()
      }),
    ])
  } catch (_) {
    if (_ instanceof d) throw _
    if ($?.aborted) throw new DOMException("Exploración cancelada.", "AbortError")
    throw new d(
      "No pudimos validar este material en tu GPU. Prueba otra exploración o usa el compositor.",
    )
  } finally {
    if (((Y = !0), clearTimeout(q), K)) W.removeEventListener("abort", K)
    ;(Q?.(), X?.dispose())
  }
}
export {
  F9 as Fa,
  k9 as Ga,
  v1 as Ha,
  g1 as Ia,
  qX as Ja,
  m1 as Ka,
  wJ as La,
  RX as Ma,
  l4 as Na,
  u1 as Oa,
  OX as Pa,
  o4 as Qa,
}
