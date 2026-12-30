"use client"

import { type FormEvent, type ReactNode, useId, useState } from "react"
import type {
  SignalAsset,
  SignalAssetKind,
  SignalMember,
  UpsertSignalAssetRequest,
} from "@crafter/contracts"
import { ShieldAlert } from "lucide-react"

import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"
import {
  type AssetDraft,
  type AssetErrors,
  assetKinds,
  assetStatuses,
  assetVisibilities,
  draftErrors,
  draftFromAsset,
  draftToRequest,
  slugify,
} from "@/lib/signals-inventory"
import type { SignalsCopy } from "@/lib/signals-copy"

const guarded = ["perk", "notes", "secretRef"] as const

/** Creates or edits one asset. A value that looks like a credential is flagged while it is typed. */
export function AssetForm({
  asset,
  kind,
  copy,
  members,
  save,
  onDone,
}: {
  asset: SignalAsset | null
  kind: SignalAssetKind
  copy: SignalsCopy
  members: SignalMember[]
  save: (input: UpsertSignalAssetRequest, slug: string | null) => Promise<void>
  onDone: () => void
}) {
  const t = copy.hub.inventory
  const id = useId()
  const [draft, setDraft] = useState<AssetDraft>(() => draftFromAsset(asset, kind))
  const [slugTouched, setSlugTouched] = useState(false)
  const [shown, setShown] = useState<AssetErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const live = draftErrors(draft)
  const errorFor = (field: keyof AssetDraft) =>
    guarded.some((name) => name === field) ? live[field] : shown[field]

  function set<K extends keyof AssetDraft>(field: K, value: AssetDraft[K]) {
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "name" && !asset && !slugTouched ? { slug: slugify(String(value)) } : {}),
    }))
    setShown(({ [field]: _, ...rest }) => rest)
    setFailure(null)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShown(live)
    const first = Object.keys(live)[0]
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus()
      return
    }
    setPending(true)
    setFailure(null)
    try {
      await save(draftToRequest(draft), asset?.slug ?? null)
      onDone()
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      const taken = cause instanceof SignalsApiError && cause.status === 409
      setFailure(taken ? t.taken : t.saveFailed)
      setPending(false)
    }
  }

  const people = [...members]
    .filter((member) => member.active)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
  const known = new Set(people.map((member) => member.handle))
  // Someone who left the roster stays listed until a person decides otherwise.
  const others = [...new Set([...(asset?.access ?? []), ...draft.access])].filter(
    (handle) => !known.has(handle),
  )

  const field = (
    name: keyof AssetDraft,
    label: string,
    control: (props: {
      id: string
      "aria-invalid": boolean | undefined
      "aria-describedby": string | undefined
    }) => ReactNode,
    hint?: string,
  ) => {
    const error = errorFor(name)
    const note = error ? t.errors[error] : hint
    return (
      <div className="sig-field">
        <label className="sig-label" htmlFor={`${id}-${name}`}>
          {label}
        </label>
        {control({
          id: `${id}-${name}`,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": note ? `${id}-${name}-note` : undefined,
        })}
        {note ? (
          <p
            id={`${id}-${name}-note`}
            className={error ? "sig-error" : "sig-quiet"}
            role={error ? "alert" : undefined}
          >
            {note}
          </p>
        ) : null}
      </div>
    )
  }

  const choice = <V extends string>(
    name: "kind" | "status" | "visibility",
    label: string,
    values: readonly V[],
    labels: Record<V, string>,
  ) => (
    <fieldset className="sig-field">
      <legend className="sig-label">{label}</legend>
      <div className="sig-options">
        {values.map((value) => (
          <button
            key={value}
            type="button"
            className="sig-option"
            aria-pressed={draft[name] === (value as string)}
            onClick={() => set(name, value as never)}
          >
            {name === "status" ? (
              <span className="sig-status-dot" data-status={value} aria-hidden="true" />
            ) : null}
            {labels[value]}
          </button>
        ))}
      </div>
    </fieldset>
  )

  return (
    <form className="sig-sheet-form" onSubmit={submit} noValidate>
      <div className="sig-sheet-body">
        <p className="sig-tip sig-guard">
          <ShieldAlert size={18} aria-hidden="true" />
          {t.formHint}
        </p>
        {field("name", t.name, (props) => (
          <input
            {...props}
            className="sig-input"
            data-autofocus
            value={draft.name}
            maxLength={160}
            autoComplete="off"
            onChange={(event) => set("name", event.target.value)}
          />
        ))}
        {asset
          ? null
          : field(
              "slug",
              t.slug,
              (props) => (
                <input
                  {...props}
                  className="sig-input sig-mono"
                  value={draft.slug}
                  maxLength={120}
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setSlugTouched(event.target.value !== "")
                    set("slug", event.target.value.toLowerCase().replace(/\s+/g, "-"))
                  }}
                />
              ),
              t.slugHint,
            )}
        {choice("kind", t.type, assetKinds, t.kind)}
        {field("url", t.url, (props) => (
          <input
            {...props}
            className="sig-input"
            type="url"
            inputMode="url"
            value={draft.url}
            maxLength={2048}
            placeholder="https://"
            onChange={(event) => set("url", event.target.value)}
          />
        ))}
        {choice("status", t.status, assetStatuses, t.statuses)}
        {choice("visibility", t.visibleTo, assetVisibilities, t.visibilities)}
        {field("owner", t.owner, (props) => (
          <select
            {...props}
            className="sig-input"
            value={draft.owner}
            onChange={(event) => set("owner", event.target.value)}
          >
            <option value="">{t.noOwner}</option>
            {asset?.owner && !known.has(asset.owner) ? (
              <option value={asset.owner}>@{asset.owner}</option>
            ) : null}
            {people.map((member) => (
              <option key={member.handle} value={member.handle}>
                {member.displayName}
              </option>
            ))}
          </select>
        ))}
        <fieldset className="sig-field">
          <legend className="sig-label">{t.access}</legend>
          <div className="sig-options">
            {[...people.map((member) => member.handle), ...others].map((handle) => {
              const on = draft.access.includes(handle)
              return (
                <button
                  key={handle}
                  type="button"
                  className="sig-option"
                  aria-pressed={on}
                  onClick={() =>
                    set(
                      "access",
                      on
                        ? draft.access.filter((person) => person !== handle)
                        : [...draft.access, handle],
                    )
                  }
                >
                  @{handle}
                </button>
              )
            })}
          </div>
        </fieldset>
        {field(
          "secretRef",
          t.secretRef,
          (props) => (
            <input
              {...props}
              className="sig-input sig-mono"
              value={draft.secretRef}
              maxLength={200}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              placeholder={t.secretPlaceholder}
              onChange={(event) => set("secretRef", event.target.value)}
            />
          ),
          t.secretNote,
        )}
        {field("perk", t.perk, (props) => (
          <input
            {...props}
            className="sig-input"
            value={draft.perk}
            maxLength={1000}
            onChange={(event) => set("perk", event.target.value)}
          />
        ))}
        {field("notes", t.notes, (props) => (
          <textarea
            {...props}
            className="sig-input"
            rows={3}
            value={draft.notes}
            maxLength={4000}
            onChange={(event) => set("notes", event.target.value)}
          />
        ))}
      </div>
      <footer className="sig-sheet-foot">
        {failure ? (
          <p className="sig-error" role="alert">
            {failure}
          </p>
        ) : null}
        <button type="submit" className="sig-cta sig-cta-lg" disabled={pending}>
          {pending ? t.saving : t.save}
        </button>
        <button type="button" className="sig-button" data-tone="quiet" onClick={onDone}>
          {t.cancel}
        </button>
      </footer>
    </form>
  )
}
