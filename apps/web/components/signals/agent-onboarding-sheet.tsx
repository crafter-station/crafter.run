"use client"

import { type ReactNode, useEffect, useRef, useState } from "react"
import type { SignalPushConfigResponse, SignalViewer } from "@crafter/contracts"
import { BellRing, Check, Copy, MessageCircle, MonitorDown, Terminal } from "lucide-react"

import { SignalSheet } from "@/components/signals/signal-sheet"
import type { SignalsCopy } from "@/lib/signals-copy"
import { TERMINAL_COMMAND } from "@/lib/signals-onboarding"
import { isIOS, isStandalone, type PushPermission, pushPermission } from "@/lib/signals-push"
import { zoneName } from "@/lib/signals-time"

const COPIED_FOR_MS = 6000

/**
 * The first thing a teammate sees after the WhatsApp link: one button that copies everything an
 * agent needs, and the three settings that make the rest of the app reach them.
 */
export function AgentOnboardingSheet({
  open,
  onOpenChange,
  copy,
  viewer,
  prompt,
  onCopyPrompt,
  onCopyCommand,
  pushConfig,
  localPushSubscribed,
  pushBusy,
  onEnablePush,
  onOpenSettings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  copy: SignalsCopy
  viewer: SignalViewer
  prompt: string
  onCopyPrompt: () => Promise<boolean>
  onCopyCommand: () => Promise<boolean>
  pushConfig: SignalPushConfigResponse | null
  localPushSubscribed: boolean
  pushBusy: boolean
  onEnablePush: () => void
  onOpenSettings: () => void
}) {
  const t = copy.hub.agent
  return (
    <SignalSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t.title}
      description={t.description}
      closeLabel={copy.common.close}
      initialFocus="[data-autofocus]"
    >
      <div className="sig-sheet-body sig-agent">
        <section className="sig-agent-hero">
          <CopyHero label={t.copyHero} done={t.copiedHero} onCopy={onCopyPrompt} />
          <figure className="sig-prompt">
            <figcaption>{t.preview}</figcaption>
            <pre tabIndex={0}>{prompt}</pre>
          </figure>
          <div className="sig-command">
            <p>{t.terminal}</p>
            <div>
              <Terminal size={16} aria-hidden="true" />
              <code tabIndex={0}>{TERMINAL_COMMAND}</code>
              <CopyIcon label={t.terminalCopy} onCopy={onCopyCommand} />
            </div>
          </div>
        </section>

        <section className="sig-setup" aria-labelledby="sig-setup-title">
          <h3 id="sig-setup-title">{t.setup}</h3>
          <ul>
            <PushStep
              copy={copy}
              available={Boolean(pushConfig?.enabled && pushConfig.vapidPublicKey)}
              subscribed={localPushSubscribed}
              busy={pushBusy}
              onEnable={onEnablePush}
            />
            <Step
              icon={<MessageCircle size={18} aria-hidden="true" />}
              title={t.contactTitle}
              done={viewer.phoneE164 !== null}
              detail={
                viewer.phoneE164
                  ? `${viewer.phoneE164} · ${zoneName(viewer.timezone, copy.cities)}`
                  : t.contactMissing
              }
              action={
                viewer.phoneE164 ? null : (
                  <button
                    type="button"
                    className="sig-button"
                    data-tone="primary"
                    onClick={onOpenSettings}
                  >
                    {t.contactAction}
                  </button>
                )
              }
            />
            <InstallStep copy={copy} />
          </ul>
        </section>
      </div>
    </SignalSheet>
  )
}

/** True for a moment after a copy that worked, so the button can answer where the eye already is. */
function useCopied(onCopy: () => Promise<boolean>) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  async function run() {
    const ok = await onCopy()
    window.clearTimeout(timer.current)
    setCopied(ok)
    if (ok) timer.current = window.setTimeout(() => setCopied(false), COPIED_FOR_MS)
  }
  return { copied, run }
}

function CopyHero({
  label,
  done,
  onCopy,
}: {
  label: string
  done: string
  onCopy: () => Promise<boolean>
}) {
  const { copied, run } = useCopied(onCopy)
  return (
    <button
      type="button"
      className="sig-cta sig-copy-hero"
      data-autofocus
      data-copied={copied || undefined}
      onClick={() => void run()}
    >
      {copied ? (
        <Check size={20} strokeWidth={2.4} aria-hidden="true" />
      ) : (
        <Copy size={19} strokeWidth={2.1} aria-hidden="true" />
      )}
      <span>{copied ? done : label}</span>
    </button>
  )
}

function CopyIcon({ label, onCopy }: { label: string; onCopy: () => Promise<boolean> }) {
  const { copied, run } = useCopied(onCopy)
  return (
    <button
      type="button"
      className="sig-icon-button"
      aria-label={label}
      title={label}
      onClick={() => void run()}
    >
      {copied ? (
        <Check size={17} strokeWidth={2.4} aria-hidden="true" />
      ) : (
        <Copy size={16} aria-hidden="true" />
      )}
    </button>
  )
}

function Step({
  icon,
  title,
  detail,
  done,
  action,
}: {
  icon: ReactNode
  title: string
  detail: string
  done: boolean
  action?: ReactNode
}) {
  return (
    <li className="sig-step" data-done={done || undefined}>
      <span className="sig-step-icon">
        {done ? <Check size={18} strokeWidth={2.4} aria-hidden="true" /> : icon}
      </span>
      <div>
        <p>{title}</p>
        <span className="sig-num">{detail}</span>
      </div>
      {action}
    </li>
  )
}

function PushStep({
  copy,
  available,
  subscribed,
  busy,
  onEnable,
}: {
  copy: SignalsCopy
  available: boolean
  subscribed: boolean
  busy: boolean
  onEnable: () => void
}) {
  const t = copy.hub.agent
  const [permission, setPermission] = useState<PushPermission>("default")
  const [needsInstall, setNeedsInstall] = useState(false)
  useEffect(() => {
    setPermission(pushPermission())
    setNeedsInstall(isIOS() && !isStandalone())
  }, [busy])

  const detail = subscribed
    ? t.pushOn
    : needsInstall
      ? t.pushIos
      : permission === "unsupported"
        ? copy.settingsDialog.pushUnsupported
        : permission === "denied"
          ? copy.settingsDialog.pushDenied
          : available
            ? t.pushOff
            : copy.settingsDialog.pushUnavailable
  const offer =
    !subscribed &&
    !needsInstall &&
    available &&
    permission !== "unsupported" &&
    permission !== "denied"

  return (
    <Step
      icon={<BellRing size={18} aria-hidden="true" />}
      title={t.pushTitle}
      done={subscribed}
      detail={detail}
      action={
        offer ? (
          <button
            type="button"
            className="sig-button"
            data-tone="primary"
            disabled={busy}
            onClick={onEnable}
          >
            {busy ? copy.pushBanner.activating : copy.pushBanner.activate}
          </button>
        ) : null
      }
    />
  )
}

function InstallStep({ copy }: { copy: SignalsCopy }) {
  const t = copy.hub.agent
  const [installed, setInstalled] = useState(false)
  useEffect(() => setInstalled(isStandalone()), [])
  return (
    <Step
      icon={<MonitorDown size={18} aria-hidden="true" />}
      title={t.installTitle}
      done={installed}
      detail={installed ? t.installed : t.installTip}
    />
  )
}
