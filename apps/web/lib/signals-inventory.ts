import type { SignalAsset, SignalAssetKind, UpsertSignalAssetRequest } from "@crafter/contracts"

export const assetKinds = [
  "tool",
  "account",
  "social",
] as const satisfies readonly SignalAssetKind[]
export const assetStatuses = ["alive", "unknown", "dead"] as const
export const assetVisibilities = ["core", "crew", "public"] as const

export type AssetDraft = {
  slug: string
  kind: SignalAssetKind
  name: string
  url: string
  status: SignalAsset["status"]
  visibility: SignalAsset["visibility"]
  owner: string
  access: string[]
  perk: string
  notes: string
  secretRef: string
}

export type AssetFieldError = "required" | "slug" | "url" | "secret"
export type AssetErrors = Partial<Record<keyof AssetDraft, AssetFieldError>>

/**
 * The API refuses these too. Checking while someone types means a pasted password never leaves
 * the browser; `signals-inventory.test.ts` keeps both sides agreeing.
 */
export function looksLikeSecret(value: string) {
  return (
    /(password|contraseña|clave|passwd|pwd)\s*[:=]/i.test(value) ||
    /\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}/.test(value) ||
    /\bgh[pousr]_[A-Za-z0-9]{20,}/.test(value)
  )
}

/** A slug from a display name, for new rows. */
export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 120)
    .replace(/^-+|-+$/g, "")
}

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    // "https://crafter.run@evil.example" reads like one site and opens another.
    return url.username || url.password ? null : url.href
  } catch {
    return null
  }
}

export function draftFromAsset(asset: SignalAsset | null, kind: SignalAssetKind): AssetDraft {
  return {
    slug: asset?.slug ?? "",
    kind: asset?.kind ?? kind,
    name: asset?.name ?? "",
    url: asset?.url ?? "",
    status: asset?.status ?? "alive",
    visibility: asset?.visibility ?? "core",
    owner: asset?.owner ?? "",
    access: asset?.access ?? [],
    perk: asset?.perk ?? "",
    notes: asset?.notes ?? "",
    secretRef: asset?.secretRef ?? "",
  }
}

export function draftErrors(draft: AssetDraft): AssetErrors {
  const errors: AssetErrors = {}
  if (!draft.name.trim()) errors.name = "required"
  if (draft.slug.length < 2 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug)) errors.slug = "slug"
  if (draft.url.trim() && !safeHttpUrl(draft.url)) errors.url = "url"
  for (const field of ["perk", "notes", "secretRef"] as const)
    if (looksLikeSecret(draft[field])) errors[field] = "secret"
  return errors
}

const orNull = (value: string) => value.trim() || null

export function draftToRequest(draft: AssetDraft): UpsertSignalAssetRequest {
  return {
    slug: draft.slug,
    kind: draft.kind,
    name: draft.name.trim(),
    url: orNull(draft.url),
    status: draft.status,
    visibility: draft.visibility,
    owner: orNull(draft.owner),
    access: [...new Set(draft.access)],
    perk: orNull(draft.perk),
    notes: orNull(draft.notes),
    secretRef: orNull(draft.secretRef),
  }
}
