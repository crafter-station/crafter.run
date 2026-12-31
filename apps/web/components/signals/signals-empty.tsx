"use client"

import type { SignalMember } from "@crafter/contracts"
import { HandHelping, type LucideIcon, Megaphone, Scale, UserRound, UsersRound } from "lucide-react"

import { PeerChips } from "@/components/signals/signals-chrome"
import {
  type SignalIntention,
  signalIntentions,
  type SignalTab,
  type SignalsCopy,
} from "@/lib/signals-copy"

const intentionIcons: Record<SignalIntention, LucideIcon> = {
  ask: UserRound,
  claim: HandHelping,
  confirm: UsersRound,
  propose: Scale,
  update: Megaphone,
}

/** Nothing to do is a good result, so it reads like one and then offers the next move. */
export function SignalsEmpty({
  copy,
  tab,
  peers,
  now,
  onIntent,
  onAsk,
}: {
  copy: SignalsCopy
  tab: SignalTab
  peers: readonly SignalMember[]
  now: Date
  onIntent: (intent: SignalIntention) => void
  onAsk: (handle: string) => void
}) {
  return (
    <div className="sig-empty">
      <div className="sig-empty-head">
        <p className="sig-empty-title">{copy.empty[tab].title}</p>
        <p className="sig-empty-body">{copy.empty[tab].body}</p>
      </div>
      <div className="sig-quick" role="group" aria-label={copy.quickStart.title}>
        {signalIntentions.map((option) => {
          const Icon = intentionIcons[option.id]
          return (
            <button
              key={option.id}
              type="button"
              className="sig-quick-card"
              onClick={() => onIntent(option.id)}
            >
              <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
              <span>
                <strong>{copy.intentionLabels[option.id]}</strong>
                <span>{copy.intentionHints[option.id]}</span>
              </span>
            </button>
          )
        })}
      </div>
      {peers.length ? (
        <div className="sig-empty-peers" role="group" aria-label={copy.team.quickAsk}>
          <span aria-hidden="true">{copy.team.quickAsk}</span>
          <PeerChips peers={peers} now={now} copy={copy} onAsk={onAsk} />
        </div>
      ) : null}
    </div>
  )
}
