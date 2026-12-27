import type { AssetKind, AssetStatus, AssetVisibility } from "@/lib/core-inventory-input"
import type { Locale } from "@/lib/i18n"

const es = {
  inventory: "Inventario",
  title: "Todo lo que tenemos.",
  description:
    "Herramientas, cuentas y redes del equipo: quién es dueño, quién tiene acceso y si sigue viva. Nunca contraseñas, solo dónde están.",
  count: (n: number) => (n === 1 ? "1 asset" : `${n} assets`),
  debt: (n: number) => (n === 1 ? "1 sin verificar" : `${n} sin verificar`),
  all: "Todo",
  kinds: { tool: "Herramienta", account: "Cuenta", social: "Red" } satisfies Record<
    AssetKind,
    string
  >,
  kindFilters: { tool: "Herramientas", account: "Cuentas", social: "Redes" } satisfies Record<
    AssetKind,
    string
  >,
  statuses: { alive: "Viva", dead: "Muerta", unknown: "Sin saber" } satisfies Record<
    AssetStatus,
    string
  >,
  visibilities: { public: "Pública", crew: "Crew", core: "Core" } satisfies Record<
    AssetVisibility,
    string
  >,
  add: "Agregar",
  empty: "Todavía no hay nada en el inventario.",
  unavailable: "No pudimos leer el inventario ahora. Prueba de nuevo en un rato.",
  columns: {
    name: "Nombre",
    kind: "Tipo",
    owner: "Dueño",
    verified: "Verificado",
    visibility: "Visible para",
  },
  never: "Nunca",
  noOwner: "Sin dueño",
  secretSaved: "ref",
  fields: {
    name: "Nombre",
    slug: "Slug",
    kind: "Tipo",
    url: "URL",
    status: "Estado",
    visibility: "Visible para",
    owner: "Dueño",
    access: "Acceso",
    secretRef: "Dónde está la contraseña",
    secretRefHint:
      "Solo la referencia al gestor, por ejemplo bitwarden:Crafter/correo. Nunca la contraseña.",
    perk: "Perk",
    perkHint: "Si el equipo obtiene un beneficio de esto, descríbelo.",
    notes: "Notas",
  },
  newTitle: "Nuevo asset",
  save: "Guardar",
  saving: "Guardando…",
  verify: "Verificar",
  verifyHint: "Confirma que revisaste que sigue así hoy.",
  verifiedBy: (who: string, when: string) => `Verificado por ${who}, ${when}`,
  errors: {
    forbidden: "Solo el core puede editar el inventario.",
    invalid: "Revisa los campos marcados.",
    taken: "Ya existe un asset con ese slug.",
    failed: "No se pudo guardar. Prueba de nuevo.",
  },
  fieldErrors: {
    member: "Tiene que ser alguien activo del equipo.",
    secret:
      "Esto parece una contraseña o una key. Guárdala en el gestor y escribe aquí solo la referencia.",
    slug: "Solo minúsculas, números y guiones.",
    url: "No es una URL válida.",
    required: "Es obligatorio.",
  } as Record<string, string>,
  close: "Cerrar",
}

const en: typeof es = {
  inventory: "Inventory",
  title: "Everything we have.",
  description:
    "The team's tools, accounts and social profiles: who owns each, who has access, and whether it is still alive. Never passwords, only where they are.",
  count: (n) => (n === 1 ? "1 asset" : `${n} assets`),
  debt: (n) => `${n} unverified`,
  all: "All",
  kinds: { tool: "Tool", account: "Account", social: "Social" },
  kindFilters: { tool: "Tools", account: "Accounts", social: "Social" },
  statuses: { alive: "Alive", dead: "Dead", unknown: "Unknown" },
  visibilities: { public: "Public", crew: "Crew", core: "Core" },
  add: "Add",
  empty: "Nothing in the inventory yet.",
  unavailable: "We couldn't read the inventory right now. Try again in a while.",
  columns: {
    name: "Name",
    kind: "Kind",
    owner: "Owner",
    verified: "Verified",
    visibility: "Visible to",
  },
  never: "Never",
  noOwner: "No owner",
  secretSaved: "ref",
  fields: {
    name: "Name",
    slug: "Slug",
    kind: "Kind",
    url: "URL",
    status: "Status",
    visibility: "Visible to",
    owner: "Owner",
    access: "Access",
    secretRef: "Where the password is",
    secretRefHint:
      "Only the password manager reference, for example bitwarden:Crafter/email. Never the password.",
    perk: "Perk",
    perkHint: "If the team gets a benefit from this, describe it.",
    notes: "Notes",
  },
  newTitle: "New asset",
  save: "Save",
  saving: "Saving…",
  verify: "Verify",
  verifyHint: "Confirms you checked it is still like this today.",
  verifiedBy: (who, when) => `Verified by ${who}, ${when}`,
  errors: {
    forbidden: "Only the core can edit the inventory.",
    invalid: "Check the highlighted fields.",
    taken: "An asset with that slug already exists.",
    failed: "Couldn't save. Try again.",
  },
  fieldErrors: {
    member: "Must be an active team member.",
    secret:
      "This looks like a password or a key. Store it in the password manager and write only the reference here.",
    slug: "Lowercase letters, numbers and dashes only.",
    url: "Not a valid URL.",
    required: "Required.",
  },
  close: "Close",
}

export const inventoryCopy: Record<Locale, typeof es> = { es, en, pt: en, zh: en, ja: en }
export type InventoryCopy = typeof es
