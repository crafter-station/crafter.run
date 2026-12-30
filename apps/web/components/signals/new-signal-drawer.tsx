"use client"

import { type FormEvent, useEffect, useRef, useState } from "react"
import type {
  CreateSignalRequest,
  CreateSignalResponse,
  SignalMember,
  SignalScope,
  SignalViewer,
} from "@crafter/contracts"

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import {
  signalGroups,
  type SignalGroup,
  signalIntentions,
  type SignalIntention,
  type SignalsCopy,
} from "@/lib/signals-copy"

type DeadlinePreset = "today20" | "h24" | "h48" | "h72" | "custom"

const presets: DeadlinePreset[] = ["today20", "h24", "h48", "h72", "custom"]

const pad = (value: number) => String(value).padStart(2, "0")

function localInputValue(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

function presetDue(preset: DeadlinePreset, custom: string): Date | null {
  const now = new Date()
  if (preset === "custom") {
    if (!custom) return null
    const parsed = new Date(custom)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  if (preset === "today20") {
    const date = new Date(now)
    date.setHours(20, 0, 0, 0)
    if (date.getTime() - now.getTime() < 3_600_000) date.setDate(date.getDate() + 1)
    return date
  }
  const hours = preset === "h24" ? 24 : preset === "h48" ? 48 : 72
  return new Date(now.getTime() + hours * 3_600_000)
}

function groupFromScope(scopes: SignalScope[]): SignalGroup {
  if (scopes.includes("core")) return "core"
  if (scopes.includes("crew:hack0")) return "hack0"
  return "research"
}

function scopeForGroup(group: SignalGroup): SignalScope {
  return group === "core" ? "core" : `crew:${group}`
}

function groupFromScopeValue(scope: SignalScope): SignalGroup {
  return groupFromScope([scope])
}

const scopeOrder: SignalScope[] = ["core", "crew:hack0", "crew:research"]

/** Mirrors `hasScope` in apps/api: "core" covers every scope, the crew scopes only themselves. */
export function hasScope(scopes: readonly SignalScope[], scope: SignalScope) {
  if (scopes.includes(scope)) return true
  return scope.startsWith("crew:") && scopes.includes("core")
}

/**
 * The scopes both people can use, in the API's preference order ("core" first, then
 * crew areas). A direct send needs one of these or the API answers 403.
 */
export function sharedScopes(
  viewerScopes: readonly SignalScope[],
  member: Pick<SignalMember, "active" | "scopes"> | undefined,
) {
  if (!member || !member.active) return []
  return scopeOrder.filter(
    (scope) => hasScope(viewerScopes, scope) && hasScope(member.scopes, scope),
  )
}

export function NewSignalDrawer({
  open,
  onOpenChange,
  copy,
  locale,
  members,
  viewer,
  defaultTarget,
  initialIntent,
  create,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  copy: SignalsCopy
  locale: string
  members: SignalMember[]
  viewer: SignalViewer
  defaultTarget: string | null
  initialIntent: SignalIntention | null
  create: (input: CreateSignalRequest, idempotencyKey: string) => Promise<CreateSignalResponse>
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sig-drawer sm:max-w-lg">
        {/* Remounting on open is what clears the form; a background refresh must not. */}
        <SignalComposer
          key={open ? "open" : "closed"}
          copy={copy}
          locale={locale}
          members={members}
          viewer={viewer}
          defaultTarget={defaultTarget}
          initialIntent={initialIntent}
          create={create}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}

function SignalComposer({
  copy,
  locale,
  members,
  viewer,
  defaultTarget,
  initialIntent,
  create,
  onClose,
}: {
  copy: SignalsCopy
  locale: string
  members: SignalMember[]
  viewer: SignalViewer
  defaultTarget: string | null
  initialIntent: SignalIntention | null
  create: (input: CreateSignalRequest, idempotencyKey: string) => Promise<CreateSignalResponse>
  onClose: () => void
}) {
  const [intent, setIntent] = useState<SignalIntention>(initialIntent ?? "ask")
  const [target, setTarget] = useState(defaultTarget ?? members[0]?.handle ?? "")
  const [group, setGroup] = useState<SignalGroup>(groupFromScope(viewer.scopes))
  const [userScope, setUserScope] = useState<SignalScope | null>(null)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [link, setLink] = useState("")
  const [preset, setPreset] = useState<DeadlinePreset>("h48")
  const [custom, setCustom] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreateSignalResponse | null>(null)
  const [copied, setCopied] = useState(false)

  // One key per draft intent: a retry after a network hiccup must not create a second signal.
  const idempotencyKeyRef = useRef<string>("")
  if (!idempotencyKeyRef.current) idempotencyKeyRef.current = crypto.randomUUID()

  const availableGroups = signalGroups.filter((value) =>
    viewer.scopes.includes(scopeForGroup(value)),
  )
  const chosen = signalIntentions.find((option) => option.id === intent) ?? signalIntentions[0]
  const needsDecisionWindow = chosen.ask === "object"
  const targetMember = members.find((member) => member.handle === (defaultTarget ?? target))
  const selectedMember = members.find((member) => member.handle === target)
  const directScopes = chosen.toKind === "user" ? sharedScopes(viewer.scopes, selectedMember) : []
  const directScope =
    chosen.toKind === "user"
      ? userScope && directScopes.includes(userScope)
        ? userScope
        : (directScopes[0] ?? null)
      : null
  // Only a known member with no shared scope blocks the send; an unknown handle is the server's call.
  const missingScope = chosen.toKind === "user" && Boolean(selectedMember) && !directScope
  const heading = defaultTarget
    ? copy.composer.prefilledTo(targetMember?.displayName ?? `@${defaultTarget}`)
    : copy.composer.title

  useEffect(() => {
    if (!needsDecisionWindow) return
    setPreset((current) => (current === "today20" || current === "h24" ? "h48" : current))
  }, [needsDecisionWindow])

  useEffect(() => {
    idempotencyKeyRef.current = crypto.randomUUID()
  }, [intent, target, group, userScope, title, body, link, preset, custom])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const isUser = chosen.toKind === "user"
    const toTarget = isUser ? target : group
    if (!toTarget) {
      setError(copy.composer.missingTarget)
      return
    }
    if (title.trim().length < 2) {
      setError(copy.composer.missingTitle)
      return
    }
    const trimmedLink = link.trim()
    if (trimmedLink && !/^https?:\/\//i.test(trimmedLink)) {
      setError(copy.composer.invalidLink)
      return
    }
    const due = presetDue(preset, custom)
    if (!due) {
      setError(copy.composer.objectMin)
      return
    }
    if (needsDecisionWindow && due.getTime() - Date.now() < 48 * 3_600_000) {
      setError(copy.composer.objectMin)
      return
    }
    if (isUser && selectedMember && !directScope) {
      setError(copy.composer.noSharedScope)
      return
    }
    const fallbackScope: SignalScope = viewer.scopes.includes("core")
      ? "core"
      : (viewer.scopes[0] ?? "core")
    const scope: SignalScope = isUser ? (directScope ?? fallbackScope) : scopeForGroup(group)

    setPending(true)
    try {
      const response = await create(
        {
          toKind: chosen.toKind,
          toTarget,
          scope,
          ask: chosen.ask,
          title: title.trim(),
          body: body.trim() ? body.trim() : null,
          sourceUrl: trimmedLink ? trimmedLink : null,
          dueAt: due.toISOString(),
          via: "web",
        },
        idempotencyKeyRef.current,
      )
      setCreated(response)
      idempotencyKeyRef.current = crypto.randomUUID()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.composer.failed)
    } finally {
      setPending(false)
    }
  }

  async function copyLink() {
    if (!created) return
    const url = `${window.location.origin}/${locale}/signals?signal=${created.signal.id}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <SheetTitle className="sig-form-title">{heading}</SheetTitle>
      <SheetDescription className="sig-form-description">
        {copy.composer.description}
      </SheetDescription>

      {created ? (
        <div className="sig-created">
          <p className="sig-created-title">{copy.composer.createdTitle}</p>
          <p>{created.signal.title}</p>
          <p className="sig-form-description">{copy.composer.createdBody}</p>
          <div className="sig-form-actions">
            {created.waUrl ? (
              <a className="sig-wa" href={created.waUrl} target="_blank" rel="noopener noreferrer">
                {copy.wa.send} <span aria-hidden="true">↗</span>
              </a>
            ) : null}
            <button type="button" className="sig-action" onClick={copyLink}>
              {copied ? copy.wa.copied : copy.wa.copyLink}
            </button>
            <button type="button" className="sig-ghost" onClick={onClose}>
              {copy.composer.done}
            </button>
          </div>
        </div>
      ) : (
        <form className="sig-form" onSubmit={submit}>
          <fieldset className="sig-field">
            <legend className="station-label">{copy.composer.intent}</legend>
            <div className="sig-intents">
              {signalIntentions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="sig-intent"
                  aria-pressed={intent === option.id}
                  onClick={() => setIntent(option.id)}
                >
                  <strong>{copy.intentionLabels[option.id]}</strong>
                  <span>{copy.intentionHints[option.id]}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {chosen.toKind === "user" ? (
            <>
              <label className="sig-field">
                <span className="station-label">{copy.composer.target}</span>
                <select value={target} onChange={(event) => setTarget(event.target.value)} required>
                  <option value="">{copy.composer.target}</option>
                  {defaultTarget && !members.some((member) => member.handle === defaultTarget) ? (
                    <option value={defaultTarget}>@{defaultTarget}</option>
                  ) : null}
                  {members.map((member) => (
                    <option key={member.handle} value={member.handle}>
                      {member.displayName}
                    </option>
                  ))}
                </select>
              </label>
              {missingScope ? (
                <p className="sig-hint" role="status">
                  {copy.composer.noSharedScope}
                </p>
              ) : null}
              {directScopes.length > 1 ? (
                <fieldset className="sig-field">
                  <legend className="station-label">{copy.composer.scope}</legend>
                  <div className="sig-groups">
                    {directScopes.map((scope) => (
                      <button
                        key={scope}
                        type="button"
                        className="sig-group"
                        aria-pressed={directScope === scope}
                        onClick={() => setUserScope(scope)}
                      >
                        {copy.groupLabels[groupFromScopeValue(scope)]}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}
            </>
          ) : (
            <fieldset className="sig-field">
              <legend className="station-label">{copy.composer.group}</legend>
              <div className="sig-groups">
                {availableGroups.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="sig-group"
                    aria-pressed={group === value}
                    onClick={() => setGroup(value)}
                  >
                    {copy.groupLabels[value]}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <label className="sig-field">
            <span className="station-label">{copy.composer.titleField}</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={copy.composer.titlePlaceholder}
              maxLength={200}
              required
              autoFocus
            />
          </label>

          <label className="sig-field">
            <span className="station-label">{copy.composer.context}</span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={copy.composer.contextPlaceholder}
              maxLength={4000}
              rows={3}
            />
          </label>

          <label className="sig-field">
            <span className="station-label">{copy.composer.link}</span>
            <input
              type="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder={copy.composer.linkPlaceholder}
              maxLength={2048}
            />
          </label>

          <fieldset className="sig-field">
            <legend className="station-label">{copy.composer.deadline}</legend>
            <div className="sig-presets">
              {presets.map((value) => {
                const disallowed = needsDecisionWindow && (value === "today20" || value === "h24")
                return (
                  <button
                    key={value}
                    type="button"
                    className="sig-preset"
                    aria-pressed={preset === value}
                    disabled={disallowed}
                    onClick={() => setPreset(value)}
                  >
                    {copy.composer.presets[value]}
                  </button>
                )
              })}
            </div>
            {preset === "custom" ? (
              <input
                type="datetime-local"
                value={custom}
                min={localInputValue(
                  new Date(Date.now() + (needsDecisionWindow ? 48 * 3_600_000 : 0)),
                )}
                onChange={(event) => setCustom(event.target.value)}
                aria-label={copy.composer.custom}
              />
            ) : null}
            {needsDecisionWindow ? <p className="sig-hint">{copy.composer.objectMin}</p> : null}
          </fieldset>

          {error ? (
            <p className="sig-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="sig-form-actions">
            <button
              type="submit"
              className="sig-action"
              data-variant="primary"
              disabled={pending || missingScope}
            >
              {pending ? copy.composer.submitting : copy.composer.submit}
            </button>
            <button type="button" className="sig-ghost" onClick={onClose}>
              {copy.composer.cancel}
            </button>
          </div>
        </form>
      )}
    </>
  )
}
