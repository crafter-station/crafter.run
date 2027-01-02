"use client"

import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react"
import type {
  CreateSignalRequest,
  CreateSignalResponse,
  SignalMember,
  SignalScope,
  SignalViewer,
} from "@crafter/contracts"

import { ArrowUpRight, Check, Lock, Moon, Sun } from "lucide-react"

import {
  AttachmentQueuePicker,
  type AttachmentUploadFn,
  type QueuedAttachment,
  validateAttachmentFile,
} from "@/components/signals/signal-attachments"
import { SignalsSessionError } from "@/components/signals/signals-api"
import { SignalSheet } from "@/components/signals/signal-sheet"
import {
  signalGroups,
  type SignalGroup,
  signalIntentions,
  type SignalIntention,
  type SignalsCopy,
} from "@/lib/signals-copy"
import { hubTargetFromUrl } from "@/lib/signals-route"
import { deviceZone, isNight, shortMoment, zoneName, zoneTime } from "@/lib/signals-time"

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

/** Who can receive something that came out of a Core meeting. */
export function isCoreRecipient(member: Pick<SignalMember, "active" | "scopes"> | undefined) {
  return Boolean(member?.active && member.scopes.includes("core"))
}

/**
 * The scopes a direct send may use. A Core member also belongs to the crew scopes, and a signal
 * sent under one of those is readable there, so a Core-only signal keeps "core" and nothing else.
 */
export function directSendScopes(
  viewerScopes: readonly SignalScope[],
  member: Pick<SignalMember, "active" | "scopes"> | undefined,
  coreOnly: boolean,
) {
  const shared = sharedScopes(viewerScopes, member)
  if (!coreOnly) return shared
  return isCoreRecipient(member) ? shared.filter((scope) => scope === "core") : []
}

/** What another section already knows about the signal someone is about to write. */
export type ComposerPrefill = {
  title?: string
  body?: string
  link?: string
  /** It carries something only the Core may read, so nobody else can be picked. */
  coreOnly?: boolean
}

export function NewSignalDrawer({
  open,
  onOpenChange,
  copy,
  locale,
  members,
  viewer,
  now,
  defaultTarget,
  initialIntent,
  prefill,
  create,
  uploadAttachment,
  copyLink,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  copy: SignalsCopy
  locale: string
  members: SignalMember[]
  viewer: SignalViewer
  now: Date
  defaultTarget: string | null
  initialIntent: SignalIntention | null
  prefill: ComposerPrefill | null
  create: (input: CreateSignalRequest, idempotencyKey: string) => Promise<CreateSignalResponse>
  uploadAttachment: AttachmentUploadFn
  copyLink: (id: string) => Promise<boolean>
}) {
  const known = members.find((member) => member.handle === defaultTarget)
  const heading = defaultTarget
    ? copy.composer.prefilledTo(known?.displayName ?? `@${defaultTarget}`)
    : copy.composer.title
  return (
    <SignalSheet
      open={open}
      onOpenChange={onOpenChange}
      title={heading}
      description={copy.composer.description}
      closeLabel={copy.common.close}
      initialFocus="[data-autofocus]"
    >
      {/* Remounting on open is what clears the form; a background refresh must not. */}
      <SignalComposer
        key={open ? "open" : "closed"}
        copy={copy}
        locale={locale}
        members={members}
        viewer={viewer}
        now={now}
        defaultTarget={defaultTarget}
        initialIntent={initialIntent}
        prefill={prefill}
        create={create}
        uploadAttachment={uploadAttachment}
        copyLink={copyLink}
        onClose={() => onOpenChange(false)}
      />
    </SignalSheet>
  )
}

function SignalComposer({
  copy,
  locale,
  members,
  viewer,
  now,
  defaultTarget,
  initialIntent,
  prefill,
  create,
  uploadAttachment,
  copyLink,
  onClose,
}: {
  copy: SignalsCopy
  locale: string
  members: SignalMember[]
  viewer: SignalViewer
  now: Date
  defaultTarget: string | null
  initialIntent: SignalIntention | null
  prefill: ComposerPrefill | null
  create: (input: CreateSignalRequest, idempotencyKey: string) => Promise<CreateSignalResponse>
  uploadAttachment: AttachmentUploadFn
  copyLink: (id: string) => Promise<boolean>
  onClose: () => void
}) {
  const fieldId = useId()
  const [intent, setIntent] = useState<SignalIntention>(initialIntent ?? "ask")
  const [chosenTarget, setTarget] = useState(defaultTarget ?? "")
  const [chosenGroup, setGroup] = useState<SignalGroup>(groupFromScope(viewer.scopes))
  const [userScope, setUserScope] = useState<SignalScope | null>(null)
  const [title, setTitle] = useState(prefill?.title ?? "")
  const [body, setBody] = useState(prefill?.body ?? "")
  const [link, setLink] = useState(prefill?.link ?? "")
  const [preset, setPreset] = useState<DeadlinePreset>("h48")
  const [custom, setCustom] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreateSignalResponse | null>(null)
  const [copied, setCopied] = useState(false)
  const [queuedFiles, setQueuedFiles] = useState<QueuedAttachment[]>([])
  const [fileError, setFileError] = useState<string | null>(null)
  const [uploadingBatch, setUploadingBatch] = useState(false)

  // One key per draft intent: a retry after a network hiccup must not create a second signal.
  const idempotencyKeyRef = useRef<string>("")
  if (!idempotencyKeyRef.current) idempotencyKeyRef.current = crypto.randomUUID()

  // The flag stays even if the link is deleted, because the context still quotes the meeting. A
  // meeting link pasted by hand counts too; Crew never read one, so theirs is only an address.
  const coreOnly =
    Boolean(prefill?.coreOnly) ||
    (viewer.scopes.includes("core") &&
      hubTargetFromUrl(link.trim(), window.location.origin)?.section === "meetings")
  // Derived, not stored: a choice made before the link was pasted stops counting right away.
  const group = coreOnly ? "core" : chosenGroup
  const target =
    coreOnly && !isCoreRecipient(members.find((member) => member.handle === chosenTarget))
      ? ""
      : chosenTarget
  const availableGroups = signalGroups.filter(
    (value) => viewer.scopes.includes(scopeForGroup(value)) && (!coreOnly || value === "core"),
  )
  const chosen = signalIntentions.find((option) => option.id === intent) ?? signalIntentions[0]
  const isUpdate = chosen.ask === "update"
  const needsDecisionWindow = chosen.ask === "object"
  const selectedMember = members.find((member) => member.handle === target)
  const directScopes =
    chosen.toKind === "user" ? directSendScopes(viewer.scopes, selectedMember, coreOnly) : []
  const directScope =
    chosen.toKind === "user"
      ? userScope && directScopes.includes(userScope)
        ? userScope
        : (directScopes[0] ?? null)
      : null
  // Only a known member with no shared scope blocks the send; an unknown handle is the server's call.
  const missingScope = chosen.toKind === "user" && Boolean(selectedMember) && !directScope
  const people = members
    .filter((member) => !coreOnly || isCoreRecipient(member))
    .sort(
      (a, b) =>
        Number(a.handle === viewer.handle) - Number(b.handle === viewer.handle) ||
        a.displayName.localeCompare(b.displayName),
    )
  const due = presetDue(preset, custom)
  // The recipient's clock matters only when it reads differently from the sender's.
  const recipient = chosen.toKind === "user" ? selectedMember : undefined
  const recipientDue =
    due && recipient && zoneTime(due, recipient.timezone) !== zoneTime(due, deviceZone())
      ? shortMoment(due, locale, recipient.timezone)
      : null

  useEffect(() => {
    if (!needsDecisionWindow) return
    setPreset((current) => (current === "today20" || current === "h24" ? "h48" : current))
  }, [needsDecisionWindow])

  const queueSignature = queuedFiles.map((item) => item.id).join(",")

  useEffect(() => {
    idempotencyKeyRef.current = crypto.randomUUID()
  }, [intent, target, group, userScope, title, body, link, preset, custom, queueSignature])

  function addQueuedFiles(files: File[]) {
    setFileError(null)
    setQueuedFiles((current) => {
      const next = [...current]
      for (const file of files) {
        const problem = validateAttachmentFile(file, next.length, copy.attachments)
        if (problem) {
          setFileError(problem)
          continue
        }
        next.push({
          id: crypto.randomUUID(),
          file,
          idempotencyKey: crypto.randomUUID(),
          status: "queued",
        })
      }
      return next
    })
  }

  async function uploadQueued(signalId: string, items: QueuedAttachment[], onlyFailed = false) {
    if (uploadingBatch) return
    setUploadingBatch(true)
    const next = items.map((item) => ({ ...item }))
    try {
      for (const item of next) {
        if (item.status === "done") continue
        if (onlyFailed && item.status !== "error") continue
        item.status = "uploading"
        item.error = undefined
        setQueuedFiles([...next])
        try {
          await uploadAttachment(signalId, item.file, "send", {
            idempotencyKey: item.idempotencyKey,
          })
          item.status = "done"
        } catch (cause) {
          item.status = "error"
          item.error =
            cause instanceof Error ? cause.message : copy.attachments.failed(item.file.name)
          setQueuedFiles([...next])
          if (cause instanceof SignalsSessionError) break
        }
        setQueuedFiles([...next])
      }
    } finally {
      setUploadingBatch(false)
    }
  }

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
    const due = isUpdate ? null : presetDue(preset, custom)
    if (!isUpdate && !due) {
      setError(copy.composer.objectMin)
      return
    }
    if (needsDecisionWindow && due && due.getTime() - Date.now() < 48 * 3_600_000) {
      setError(copy.composer.objectMin)
      return
    }
    if (
      (isUser && selectedMember && !directScope) ||
      (coreOnly && !viewer.scopes.includes("core"))
    ) {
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
          dueAt: due ? due.toISOString() : null,
          via: "web",
        },
        idempotencyKeyRef.current,
      )
      setCreated(response)
      idempotencyKeyRef.current = crypto.randomUUID()
      if (queuedFiles.length > 0) {
        await uploadQueued(response.signal.id, queuedFiles)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.composer.failed)
    } finally {
      setPending(false)
    }
  }

  /** Cmd or Ctrl + Enter sends from any field, the way every fast composer does. */
  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return
    event.preventDefault()
    event.currentTarget.requestSubmit()
  }

  if (created)
    return (
      <>
        <div className="sig-sheet-body">
          <div className="sig-created" role="status">
            <span className="sig-created-mark" aria-hidden="true">
              <Check size={22} strokeWidth={2.2} />
            </span>
            <p className="sig-created-title">{copy.composer.createdTitle}</p>
            <p>{created.signal.title}</p>
            {queuedFiles.length > 0 ? (
              <p className="sig-quiet sig-num">
                {copy.attachments.partial(
                  queuedFiles.filter((item) => item.status === "done").length,
                  queuedFiles.length,
                )}
              </p>
            ) : null}
            {queuedFiles.some((item) => item.status === "error") ? (
              <>
                <ul className="sig-att-queue">
                  {queuedFiles
                    .filter((item) => item.status === "error")
                    .map((item) => (
                      <li key={item.id} className="sig-error" role="alert">
                        {item.file.name}: {item.error ?? copy.attachments.failed(item.file.name)}
                      </li>
                    ))}
                </ul>
                <button
                  type="button"
                  className="sig-button"
                  disabled={uploadingBatch}
                  onClick={() => void uploadQueued(created.signal.id, queuedFiles, true)}
                >
                  {copy.attachments.retry}
                </button>
              </>
            ) : null}
            {created.waUrl ? <p>{copy.composer.createdBody}</p> : null}
          </div>
        </div>
        <footer className="sig-sheet-foot">
          {created.waUrl ? (
            <a
              className="sig-cta sig-cta-lg"
              href={created.waUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {copy.wa.send}
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          ) : null}
          <button
            type="button"
            className="sig-button"
            data-tone="quiet"
            onClick={() => void copyLink(created.signal.id).then(setCopied)}
          >
            {copied ? copy.wa.copied : copy.wa.copyLink}
          </button>
          <button type="button" className="sig-button" data-tone="quiet" onClick={onClose}>
            {copy.composer.done}
          </button>
        </footer>
      </>
    )

  return (
    <form className="sig-sheet-form" onSubmit={submit} onKeyDown={onKeyDown}>
      <div className="sig-sheet-body">
        <fieldset className="sig-field">
          <legend className="sig-label">{copy.composer.intent}</legend>
          <div className="sig-intents">
            {signalIntentions.map((option) => (
              <button
                key={option.id}
                type="button"
                className="sig-intent"
                aria-pressed={intent === option.id}
                onClick={() => setIntent(option.id)}
              >
                {copy.intentionLabels[option.id]}
              </button>
            ))}
          </div>
          <p className="sig-quiet">{copy.intentionHints[intent]}</p>
          {coreOnly ? (
            <p className="sig-core-only" role="status">
              <Lock size={16} aria-hidden="true" />
              {copy.hub.meetings.coreOnly}
            </p>
          ) : null}
        </fieldset>

        {chosen.toKind === "user" ? (
          <>
            <div className="sig-field">
              <label className="sig-label" htmlFor={`${fieldId}-to`}>
                {copy.composer.target}
              </label>
              <select
                id={`${fieldId}-to`}
                className="sig-input"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                aria-describedby={recipient ? `${fieldId}-clock` : undefined}
                required
              >
                <option value="">{copy.composer.pickTarget}</option>
                {!coreOnly &&
                defaultTarget &&
                !members.some((member) => member.handle === defaultTarget) ? (
                  <option value={defaultTarget}>@{defaultTarget}</option>
                ) : null}
                {people.map((member) => (
                  <option key={member.handle} value={member.handle}>
                    {member.displayName}
                  </option>
                ))}
              </select>
              {recipient ? (
                <LocalClock
                  id={`${fieldId}-clock`}
                  zone={recipient.timezone}
                  now={now}
                  copy={copy}
                />
              ) : null}
              {missingScope ? (
                <p className="sig-error" role="status">
                  {copy.composer.noSharedScope}
                </p>
              ) : null}
            </div>
            {directScopes.length > 1 ? (
              <fieldset className="sig-field">
                <legend className="sig-label">{copy.composer.scope}</legend>
                <div className="sig-options">
                  {directScopes.map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      className="sig-option"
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
            <legend className="sig-label">{copy.composer.group}</legend>
            <div className="sig-options">
              {availableGroups.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="sig-option"
                  aria-pressed={group === value}
                  onClick={() => setGroup(value)}
                >
                  {copy.groupLabels[value]}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="sig-field">
          <label className="sig-label" htmlFor={`${fieldId}-title`}>
            {copy.composer.titleField}
          </label>
          <input
            id={`${fieldId}-title`}
            className="sig-input"
            data-autofocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={
              isUpdate ? copy.composer.updateTitlePlaceholder : copy.composer.titlePlaceholder
            }
            maxLength={200}
            autoComplete="off"
            required
          />
        </div>

        {isUpdate ? null : (
          <fieldset className="sig-field">
            <legend className="sig-label">{copy.composer.deadline}</legend>
            <div className="sig-options">
              {presets.map((value) => {
                const disallowed = needsDecisionWindow && (value === "today20" || value === "h24")
                return (
                  <button
                    key={value}
                    type="button"
                    className="sig-option"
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
                className="sig-input"
                value={custom}
                min={localInputValue(
                  new Date(Date.now() + (needsDecisionWindow ? 48 * 3_600_000 : 0)),
                )}
                onChange={(event) => setCustom(event.target.value)}
                aria-label={copy.composer.custom}
              />
            ) : null}
            {due ? (
              <p className="sig-quiet sig-num" role="status">
                {copy.composer.dueForYou(shortMoment(due, locale, deviceZone()))}
                {recipient && recipientDue ? (
                  <>
                    {" · "}
                    {copy.team.localTime(recipientDue, zoneName(recipient.timezone, copy.cities))}
                    {isNight(due, recipient.timezone) ? (
                      <Moon size={14} aria-label={copy.team.night} className="sig-inline-icon" />
                    ) : null}
                  </>
                ) : null}
              </p>
            ) : null}
            {needsDecisionWindow ? <p className="sig-quiet">{copy.composer.objectMin}</p> : null}
          </fieldset>
        )}

        <div className="sig-field">
          <label className="sig-label" htmlFor={`${fieldId}-body`}>
            {copy.composer.context}
          </label>
          <textarea
            id={`${fieldId}-body`}
            className="sig-input"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={
              isUpdate ? copy.composer.updateContextPlaceholder : copy.composer.contextPlaceholder
            }
            maxLength={4000}
            rows={3}
            aria-describedby={`${fieldId}-body-hint`}
          />
          <p id={`${fieldId}-body-hint`} className="sig-field-hint">
            {copy.composer.contextHint}
          </p>
        </div>

        <div className="sig-field">
          <label className="sig-label" htmlFor={`${fieldId}-link`}>
            {copy.composer.link}
          </label>
          <input
            id={`${fieldId}-link`}
            className="sig-input"
            type="url"
            inputMode="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder={copy.composer.linkPlaceholder}
            maxLength={2048}
          />
        </div>

        <AttachmentQueuePicker
          items={queuedFiles}
          onAdd={addQueuedFiles}
          onRemove={(id) => setQueuedFiles((current) => current.filter((item) => item.id !== id))}
          error={fileError}
          disabled={pending}
          copy={copy.attachments}
        />
      </div>

      <footer className="sig-sheet-foot">
        {error ? (
          <p className="sig-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="sig-cta sig-cta-lg" disabled={pending || missingScope}>
          {pending ? copy.composer.submitting : copy.composer.submit}
        </button>
        <button type="button" className="sig-button" data-tone="quiet" onClick={onClose}>
          {copy.composer.cancel}
        </button>
      </footer>
    </form>
  )
}

/** Their hour before you set yours: a deadline at 3 AM is a mistake you can see coming. */
function LocalClock({
  id,
  zone,
  now,
  copy,
}: {
  id: string
  zone: string
  now: Date
  copy: SignalsCopy
}) {
  const night = isNight(now, zone)
  return (
    <p className="sig-local-clock sig-num" id={id} data-night={night || undefined}>
      {night ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
      {copy.team.localTime(zoneTime(now, zone), zoneName(zone, copy.cities))}
      <span>· {night ? copy.team.night : copy.team.day}</span>
    </p>
  )
}
