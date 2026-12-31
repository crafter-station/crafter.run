"use client"

import { type FormEvent, type ReactNode, useId, useState } from "react"
import {
  LAUNCH_DEFAULT_TEASER_DAYS,
  type CreateSignalLaunchRequest,
  type SignalLaunchSummary,
  type SignalMember,
  type UpdateSignalLaunchRequest,
} from "@crafter/contracts"
import { Upload } from "lucide-react"

import { SignalsApiError, SignalsSessionError } from "@/components/signals/signals-api"
import type { SignalsCall } from "@/components/signals/use-section-resource"
import type { SignalsCopy } from "@/lib/signals-copy"
import {
  type LaunchDraft,
  type LaunchDraftErrors,
  draftFromLaunch,
  launchDraftErrors,
  launchDraftToCreate,
  launchDraftToUpdate,
  launchSlugify,
  mergeLaunchDraftOnConflict,
} from "@/lib/signals-launches"

export function LaunchForm({
  launch,
  defaultTeaserDays = LAUNCH_DEFAULT_TEASER_DAYS,
  copy,
  members,
  call,
  notify,
  onCreate,
  onUpdate,
  onConflict,
  onDone,
}: {
  launch: SignalLaunchSummary | null
  defaultTeaserDays?: number
  copy: SignalsCopy
  members: SignalMember[]
  call: SignalsCall
  notify: { success: (message: string) => void; error: (message: string) => void }
  onCreate: (input: CreateSignalLaunchRequest) => Promise<void>
  onUpdate: (slug: string, input: UpdateSignalLaunchRequest) => Promise<void>
  onConflict?: (slug: string) => Promise<SignalLaunchSummary | null>
  onDone: () => void
}) {
  const t = copy.hub.launches
  const id = useId()
  const [draft, setDraft] = useState<LaunchDraft>(() => draftFromLaunch(launch))
  const [baseline, setBaseline] = useState<LaunchDraft>(() => draftFromLaunch(launch))
  const [baseVersion, setBaseVersion] = useState<number>(launch?.version ?? 1)
  const [slugLocked, setSlugLocked] = useState<boolean>(Boolean(launch?.flags.slugLocked))
  const [slugTouched, setSlugTouched] = useState(Boolean(launch))
  const [shown, setShown] = useState<LaunchDraftErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [uploading, setUploading] = useState<"logoUrl" | "coverUrl" | null>(null)

  const live = launchDraftErrors(draft)
  const errorFor = (field: keyof LaunchDraft) => shown[field]

  function set<K extends keyof LaunchDraft>(field: K, value: LaunchDraft[K]) {
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "name" && !launch && !slugTouched
        ? { slug: launchSlugify(String(value)) }
        : {}),
    }))
    setShown(({ [field]: _, ...rest }) => rest)
    setFailure(null)
  }

  async function uploadImage(field: "logoUrl" | "coverUrl", file: File | undefined) {
    if (!file) return
    setUploading(field)
    try {
      const form = new FormData()
      form.append("image", file)
      const data = await call<{ url: string }>("/v1/uploads/images", {
        method: "POST",
        body: form,
      })
      set(field, data.url)
      notify.success(t.toasts.uploaded)
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      notify.error(cause instanceof SignalsApiError ? cause.message : t.toasts.uploadFailed)
    } finally {
      setUploading((busy) => (busy === field ? null : busy))
    }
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
      if (launch) {
        await onUpdate(launch.slug, launchDraftToUpdate(draft, baseVersion, slugLocked, baseline))
      } else {
        await onCreate(launchDraftToCreate(draft))
      }
      onDone()
    } catch (cause) {
      if (cause instanceof SignalsSessionError) return
      if (cause instanceof SignalsApiError && cause.status === 409) {
        if (launch && cause.code === "version_conflict" && onConflict) {
          const latest = await onConflict(launch.slug).catch(() => null)
          if (latest) {
            const merged = mergeLaunchDraftOnConflict(draft, baseline, latest)
            setDraft(merged.draft)
            setBaseline(merged.baseline)
            setBaseVersion(latest.version)
            setSlugLocked(latest.flags.slugLocked)
          }
        }
        setFailure(cause.code === "version_conflict" ? t.conflict : cause.message)
      } else {
        setFailure(cause instanceof SignalsApiError ? cause.message : t.saveFailed)
      }
      setPending(false)
    }
  }

  const people = [...members]
    .filter((member) => member.active)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))

  return (
    <form className="sig-sheet-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="sig-sheet-body">
        <div className="sig-form-grid">
          <Field
            label={t.name}
            htmlFor={`${id}-name`}
            error={errorFor("name") && t.errors[errorFor("name")!]}
          >
            <input
              id={`${id}-name`}
              className="sig-input"
              data-autofocus=""
              type="text"
              maxLength={80}
              value={draft.name}
              onChange={(event) => set("name", event.target.value)}
              required
            />
          </Field>
          <Field
            label={t.slug}
            htmlFor={`${id}-slug`}
            hint={slugLocked ? t.slugLocked : undefined}
            error={errorFor("slug") && t.errors[errorFor("slug")!]}
          >
            <input
              id={`${id}-slug`}
              className="sig-input sig-mono"
              type="text"
              maxLength={60}
              value={draft.slug}
              disabled={slugLocked}
              onChange={(event) => {
                setSlugTouched(true)
                set("slug", event.target.value)
              }}
              required
            />
          </Field>
        </div>

        <div className="sig-form-grid">
          <Field
            label={t.date}
            htmlFor={`${id}-targetDate`}
            error={errorFor("targetDate") && t.errors[errorFor("targetDate")!]}
          >
            <input
              id={`${id}-targetDate`}
              className="sig-input"
              type="date"
              value={draft.targetDate}
              onChange={(event) => set("targetDate", event.target.value)}
            />
          </Field>
          <Field label={t.owner} htmlFor={`${id}-ownerHandle`}>
            <select
              id={`${id}-ownerHandle`}
              className="sig-input"
              value={draft.ownerHandle}
              onChange={(event) => set("ownerHandle", event.target.value)}
            >
              <option value="">{t.noOwner}</option>
              {people.map((member) => (
                <option key={member.handle} value={member.handle}>
                  {member.displayName} (@{member.handle})
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label={t.taglineEs} htmlFor={`${id}-taglineEs`}>
          <input
            id={`${id}-taglineEs`}
            className="sig-input"
            type="text"
            maxLength={140}
            value={draft.taglineEs}
            onChange={(event) => set("taglineEs", event.target.value)}
          />
        </Field>

        <Field label={t.taglineEn} htmlFor={`${id}-taglineEn`}>
          <input
            id={`${id}-taglineEn`}
            className="sig-input"
            type="text"
            maxLength={140}
            value={draft.taglineEn}
            onChange={(event) => set("taglineEn", event.target.value)}
          />
        </Field>

        <div className="sig-form-grid">
          <Field label={t.descriptionEs} htmlFor={`${id}-descriptionEs`}>
            <textarea
              id={`${id}-descriptionEs`}
              className="sig-input"
              rows={2}
              maxLength={600}
              value={draft.descriptionEs}
              onChange={(event) => set("descriptionEs", event.target.value)}
            />
          </Field>
          <Field label={t.descriptionEn} htmlFor={`${id}-descriptionEn`}>
            <textarea
              id={`${id}-descriptionEn`}
              className="sig-input"
              rows={2}
              maxLength={600}
              value={draft.descriptionEn}
              onChange={(event) => set("descriptionEn", event.target.value)}
            />
          </Field>
        </div>

        <div className="sig-form-grid">
          <Field
            label={t.websiteUrl}
            htmlFor={`${id}-websiteUrl`}
            error={errorFor("websiteUrl") && t.errors[errorFor("websiteUrl")!]}
          >
            <input
              id={`${id}-websiteUrl`}
              className="sig-input"
              type="url"
              placeholder="https://..."
              value={draft.websiteUrl}
              onChange={(event) => set("websiteUrl", event.target.value)}
            />
          </Field>
          <Field
            label={t.productHuntUrl}
            htmlFor={`${id}-productHuntUrl`}
            error={errorFor("productHuntUrl") && t.errors[errorFor("productHuntUrl")!]}
          >
            <input
              id={`${id}-productHuntUrl`}
              className="sig-input"
              type="url"
              placeholder="https://www.producthunt.com/posts/..."
              value={draft.productHuntUrl}
              onChange={(event) => set("productHuntUrl", event.target.value)}
            />
          </Field>
        </div>

        <div className="sig-form-grid">
          <Field
            label={t.teaserUrl}
            htmlFor={`${id}-teaserUrl`}
            error={errorFor("teaserUrl") && t.errors[errorFor("teaserUrl")!]}
          >
            <input
              id={`${id}-teaserUrl`}
              className="sig-input"
              type="url"
              placeholder="https://..."
              value={draft.teaserUrl}
              onChange={(event) => set("teaserUrl", event.target.value)}
            />
          </Field>
          <Field
            label={t.eventUrl}
            htmlFor={`${id}-eventUrl`}
            error={errorFor("eventUrl") && t.errors[errorFor("eventUrl")!]}
          >
            <input
              id={`${id}-eventUrl`}
              className="sig-input"
              type="url"
              placeholder="https://luma.com/..."
              value={draft.eventUrl}
              onChange={(event) => set("eventUrl", event.target.value)}
            />
          </Field>
        </div>

        <div className="sig-form-grid">
          <Field
            label={t.logoUrl}
            htmlFor={`${id}-logoUrl`}
            error={errorFor("logoUrl") && t.errors[errorFor("logoUrl")!]}
          >
            <div className="sig-launch-upload-row">
              <input
                id={`${id}-logoUrl`}
                className="sig-input"
                type="url"
                placeholder="https://..."
                value={draft.logoUrl}
                onChange={(event) => set("logoUrl", event.target.value)}
              />
              <label className="sig-button sig-upload-label" data-tone="quiet">
                <Upload size={14} aria-hidden="true" />
                {uploading === "logoUrl" ? t.uploading : t.uploadImage}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  hidden
                  disabled={uploading !== null}
                  onChange={(event) => void uploadImage("logoUrl", event.target.files?.[0])}
                />
              </label>
            </div>
          </Field>
          <Field
            label={t.coverUrl}
            htmlFor={`${id}-coverUrl`}
            error={errorFor("coverUrl") && t.errors[errorFor("coverUrl")!]}
          >
            <div className="sig-launch-upload-row">
              <input
                id={`${id}-coverUrl`}
                className="sig-input"
                type="url"
                placeholder="https://..."
                value={draft.coverUrl}
                onChange={(event) => set("coverUrl", event.target.value)}
              />
              <label className="sig-button sig-upload-label" data-tone="quiet">
                <Upload size={14} aria-hidden="true" />
                {uploading === "coverUrl" ? t.uploading : t.uploadImage}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  hidden
                  disabled={uploading !== null}
                  onChange={(event) => void uploadImage("coverUrl", event.target.files?.[0])}
                />
              </label>
            </div>
          </Field>
        </div>

        <div className="sig-form-grid">
          <Field
            label={t.repoUrl}
            htmlFor={`${id}-repoUrl`}
            error={errorFor("repoUrl") && t.errors[errorFor("repoUrl")!]}
          >
            <input
              id={`${id}-repoUrl`}
              className="sig-input"
              type="url"
              placeholder="https://github.com/crafter-station/..."
              value={draft.repoUrl}
              onChange={(event) => set("repoUrl", event.target.value)}
            />
          </Field>
          <Field
            label={t.accentColor}
            htmlFor={`${id}-accentColor`}
            error={errorFor("accentColor") && t.errors[errorFor("accentColor")!]}
          >
            <input
              id={`${id}-accentColor`}
              className="sig-input sig-mono"
              type="text"
              placeholder="#ffe259"
              maxLength={7}
              value={draft.accentColor}
              onChange={(event) => set("accentColor", event.target.value)}
            />
          </Field>
        </div>

        <div className="sig-form-grid">
          <Field
            label={t.teaserDays}
            htmlFor={`${id}-teaserDays`}
            hint={t.teaserDaysHint}
            error={errorFor("teaserDays") && t.errors[errorFor("teaserDays")!]}
          >
            <input
              id={`${id}-teaserDays`}
              className="sig-input sig-num"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder={t.teaserDaysPlaceholder(defaultTeaserDays)}
              value={draft.teaserDays}
              onChange={(event) => set("teaserDays", event.target.value)}
            />
          </Field>
          <Field
            label={t.priority}
            htmlFor={`${id}-priority`}
            error={errorFor("priority") && t.errors[errorFor("priority")!]}
          >
            <input
              id={`${id}-priority`}
              className="sig-input sig-num"
              type="number"
              min={0}
              max={100}
              step={1}
              value={draft.priority}
              onChange={(event) => set("priority", event.target.value)}
            />
          </Field>
        </div>

        <Field label={t.notes} htmlFor={`${id}-notes`}>
          <textarea
            id={`${id}-notes`}
            className="sig-input"
            rows={3}
            maxLength={2000}
            value={draft.notes}
            onChange={(event) => set("notes", event.target.value)}
          />
        </Field>
      </div>

      <footer className="sig-sheet-foot">
        {failure ? (
          <p className="sig-error" role="alert">
            {failure}
          </p>
        ) : null}
        <button
          type="submit"
          className="sig-cta sig-cta-lg"
          disabled={pending || uploading !== null}
        >
          {pending ? t.saving : t.save}
        </button>
        <button
          type="button"
          className="sig-button"
          data-tone="quiet"
          onClick={onDone}
          disabled={pending}
        >
          {t.cancel}
        </button>
      </footer>
    </form>
  )
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="sig-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint ? <p className="sig-field-hint">{hint}</p> : null}
      {error ? (
        <p className="sig-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
