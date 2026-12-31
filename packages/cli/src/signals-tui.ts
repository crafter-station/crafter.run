import type {
  CreateSignalResponse,
  RespondSignalResponse,
  SeenSignalResponse,
  SignalAction,
  SignalAsk,
  SignalDetailResponse,
  SignalInboxResponse,
  SignalLaunchListResponse,
  SignalLaunchSummary,
  SignalMember,
  SignalMembersResponse,
  SignalScope,
  SignalSummary,
} from "@crafter/contracts"
import {
  drawBox,
  type Frame,
  type Key,
  matchesShortcut,
  paint,
  type Rect,
  runApp,
  split,
  text,
  truncate,
  widthOf,
  wrap,
} from "tui"
import {
  formatWhen,
  parseDueInput,
  sanitizeTerminalLine,
  scopeForDirect,
  scopeForTarget,
  signalsIdempotencyKey,
  toKindFor,
  type SignalsCreateInput,
  type SignalsRespondInput,
} from "./signals"

export interface SignalsTuiDeps {
  inbox: () => Promise<SignalInboxResponse>
  respond: (input: SignalsRespondInput) => Promise<RespondSignalResponse>
  create: (input: SignalsCreateInput) => Promise<CreateSignalResponse>
  detail?: (id: string) => Promise<SignalDetailResponse>
  seen?: (id: string) => Promise<SeenSignalResponse>
  members?: () => Promise<SignalMembersResponse>
  listLaunches?: () => Promise<SignalLaunchListResponse>
  now?: () => Date
}

export interface SignalsTuiHost {
  redraw: () => void
  quit: () => void
}

export type SignalsTuiView = "teToca" | "abiertos" | "esperando" | "delta" | "launches" | "updates"
type StatusKind = "info" | "success" | "error"

const VIEWS: readonly { key: string; label: string; short: string; view: SignalsTuiView }[] = [
  { key: "1", label: "Te toca", short: "Te toca", view: "teToca" },
  { key: "2", label: "Abiertos", short: "Abiertos", view: "abiertos" },
  { key: "3", label: "Esperando", short: "Espera", view: "esperando" },
  { key: "4", label: "Delta", short: "Delta", view: "delta" },
  { key: "5", label: "Lanzamientos", short: "Lanz.", view: "launches" },
  { key: "6", label: "Updates", short: "Updates", view: "updates" },
]

const ACTION_LABELS: Record<SignalAction, string> = {
  ack: "Confirmed",
  pass: "Passed",
  take: "Took",
  done: "Done",
  object: "Objected",
  cancel: "Cancelled",
  assign: "Assigned",
}

const COMPOSE_STEPS: readonly string[] = [
  "to: handle, core, hack0 or research",
  "ask: do, confirm, object or update",
  "due: 48h, 3d or an ISO datetime",
  "title: what the team should read",
]

const FOOTER =
  "j/k move · 1-6 tabs · a ack · t take · d done · p pass · o object · c cancel · n new · w wa.me · r refresh · q quit"

interface ComposeDraft {
  to: string
  ask: string
  due: string
  title: string
}

interface Prompt {
  kind: "pass" | "object" | "compose"
  label: string
  value: string
  step: number
  draft: ComposeDraft
}

export interface SignalsTuiState {
  view: SignalsTuiView
  index: number
  loading: boolean
  busy: boolean
  error: string | null
  status: string | null
  statusKind: StatusKind
  detailOpen: boolean
  prompt: Prompt | null
  inbox: SignalInboxResponse | null
  launches: SignalLaunchSummary[]
}

export interface SignalsTuiApp {
  view: (frame: Frame) => void
  keys: (key: Key, frame: Frame) => boolean
  load: () => Promise<void>
  refresh: () => Promise<void>
  state: SignalsTuiState
}

const idleHost: SignalsTuiHost = { redraw: () => {}, quit: () => {} }

export function createSignalsTuiApp(
  deps: SignalsTuiDeps,
  host: SignalsTuiHost = idleHost,
): SignalsTuiApp {
  const state: SignalsTuiState = {
    view: "teToca",
    index: 0,
    loading: false,
    busy: false,
    error: null,
    status: null,
    statusKind: "info",
    detailOpen: false,
    prompt: null,
    inbox: null,
    launches: [],
  }

  const now = () => deps.now?.() ?? new Date()
  const details = new Map<string, SignalDetailResponse>()
  const pendingDetail = new Set<string>()
  const seenInFlight = new Set<string>()
  const seenConfirmed = new Set<string>()
  let memberCache: SignalMember[] | null = null

  function markLocalSeen(id: string): void {
    const applySummary = (signal: SignalSummary): SignalSummary =>
      signal.id === id && !signal.viewerState.seen
        ? {
            ...signal,
            counts: signal.viewerState.isInAudience
              ? { ...signal.counts, seen: signal.counts.seen + 1 }
              : signal.counts,
            viewerState: { ...signal.viewerState, seen: true },
          }
        : signal
    if (state.inbox) {
      state.inbox = {
        ...state.inbox,
        teToca: state.inbox.teToca.map(applySummary),
        updates: (state.inbox.updates ?? []).map(applySummary),
        abiertos: state.inbox.abiertos.map(applySummary),
        esperando: state.inbox.esperando.map(applySummary),
        cerradas: state.inbox.cerradas.map(applySummary),
      }
    }
    const cached = details.get(id)
    if (cached && !cached.signal.viewerState.seen) {
      const handle = state.inbox?.viewer.handle
      details.set(id, {
        ...cached,
        signal: applySummary(cached.signal),
        participants: handle
          ? cached.participants.map((entry) =>
              entry.handle === handle ? { ...entry, seen: true } : entry,
            )
          : cached.participants,
      })
    }
  }

  function markUpdateSeen(signal: SignalSummary): void {
    const sendSeen = deps.seen
    if (!sendSeen || signal.ask !== "update" || signal.viewerState.seen) return
    if (seenConfirmed.has(signal.id) || seenInFlight.has(signal.id)) return
    seenInFlight.add(signal.id)
    void sendSeen(signal.id)
      .then(() => {
        seenConfirmed.add(signal.id)
        markLocalSeen(signal.id)
        host.redraw()
      })
      .catch((error) => {
        setStatus(error instanceof Error ? error.message : String(error), "error")
        host.redraw()
      })
      .finally(() => {
        seenInFlight.delete(signal.id)
      })
  }

  function ensureDetail(id: string | undefined): void {
    const fetchDetail = deps.detail
    if (!id || !fetchDetail || details.has(id) || pendingDetail.has(id)) return
    pendingDetail.add(id)
    void fetchDetail(id)
      .then((detail) => {
        details.set(id, detail)
        if (seenConfirmed.has(id)) markLocalSeen(id)
        host.redraw()
      })
      .catch(() => undefined)
      .finally(() => pendingDetail.delete(id))
  }

  function setStatus(message: string, kind: StatusKind = "info"): void {
    state.status = message
    state.statusKind = kind
  }

  function timeZone(): string | undefined {
    return state.inbox?.viewer.timezone
  }

  function items(): readonly SignalSummary[] {
    const inbox = state.inbox
    if (!inbox) return []
    if (state.view === "updates") return inbox.updates ?? []
    if (state.view === "abiertos") return inbox.abiertos
    if (state.view === "esperando") return inbox.esperando
    if (state.view === "teToca") return inbox.teToca
    return []
  }

  function deltaItems() {
    return state.inbox?.deltaSinceCursor ?? []
  }

  function rowCount(): number {
    if (state.view === "delta") return deltaItems().length
    if (state.view === "launches") return state.launches.length
    return items().length
  }

  function selectedLaunch(): SignalLaunchSummary | null {
    return state.view === "launches" ? (state.launches[state.index] ?? null) : null
  }

  function selectedSignal(): SignalSummary | null {
    const list = items()
    return list[state.index] ?? null
  }

  function clampIndex(): void {
    const total = rowCount()
    state.index = total === 0 ? 0 : Math.min(Math.max(state.index, 0), total - 1)
  }

  function setView(view: SignalsTuiView): void {
    if (state.view === view) return
    state.view = view
    state.index = 0
    state.detailOpen = false
    ensureDetail(selectedSignal()?.id)
    host.redraw()
  }

  function cycleView(step: number): void {
    const current = VIEWS.findIndex((entry) => entry.view === state.view)
    const next = VIEWS[(current + step + VIEWS.length) % VIEWS.length]
    if (next) setView(next.view)
  }

  function move(step: number): void {
    const total = rowCount()
    if (total === 0) return
    state.index = (state.index + step + total) % total
    ensureDetail(selectedSignal()?.id)
    host.redraw()
  }

  let loadGen = 0

  async function load(mode: "initial" | "refresh" = "initial"): Promise<void> {
    const gen = ++loadGen
    if (mode === "initial") state.loading = true
    try {
      const [inboxData, launchesSettled] = await Promise.all([
        deps.inbox(),
        deps.listLaunches
          ? deps.listLaunches().then(
              (ok) => ({ ok: true as const, data: ok }),
              () => ({ ok: false as const }),
            )
          : Promise.resolve(null),
      ])
      if (gen !== loadGen) return
      const viewerChanged =
        state.inbox !== null && state.inbox.viewer.handle !== inboxData.viewer.handle
      if (viewerChanged) seenConfirmed.clear()
      state.inbox = inboxData
      for (const id of seenConfirmed) markLocalSeen(id)
      if (launchesSettled === null) {
        if (viewerChanged) state.launches = []
      } else if (launchesSettled.ok) {
        state.launches = launchesSettled.data.launches
      } else {
        // Clear cached launches when a refresh fails or access is revoked.
        state.launches = []
      }
      state.error = null
      clampIndex()
      ensureDetail(selectedSignal()?.id)
    } catch (error) {
      if (gen !== loadGen) return
      const message = error instanceof Error ? error.message : String(error)
      state.inbox = null
      state.launches = []
      state.error = message
      setStatus(message, "error")
    } finally {
      if (gen === loadGen) {
        state.loading = false
        host.redraw()
      }
    }
  }

  async function respond(action: SignalAction, note: string | null = null): Promise<void> {
    const signal = selectedSignal()
    if (!signal) {
      setStatus("Nothing selected", "error")
      return
    }
    if (state.busy) return
    if (signal.ask === "update" && action !== "cancel") {
      setStatus("Updates do not take responses", "error")
      host.redraw()
      return
    }
    if (action === "cancel" && !signal.viewerState.isAuthor) {
      setStatus("Only the author can cancel this signal", "error")
      host.redraw()
      return
    }
    state.busy = true
    setStatus(`${ACTION_LABELS[action]} ${signal.id}…`)
    host.redraw()
    try {
      const response = await deps.respond({
        id: signal.id,
        action,
        expectedVersion: signal.version,
        note,
        via: "tui",
      })
      setStatus(`✓ ${ACTION_LABELS[action]} ${response.signal.id}`, "success")
      await load("refresh")
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), "error")
    } finally {
      state.busy = false
      host.redraw()
    }
  }

  async function memberFor(handle: string): Promise<SignalMember | undefined> {
    const fetchMembers = deps.members
    if (!fetchMembers) return undefined
    if (memberCache === null) {
      try {
        memberCache = (await fetchMembers()).members
      } catch {
        memberCache = []
      }
    }
    return memberCache.find((member) => member.handle === handle)
  }

  async function scopeForSend(to: string): Promise<SignalScope> {
    if (toKindFor(to) === "group") return scopeForTarget(to)
    const viewerScopes = state.inbox?.viewer.scopes ?? []
    const target = await memberFor(to)
    return scopeForDirect(viewerScopes, target?.scopes)
  }

  async function create(input: {
    to: string
    ask: SignalAsk
    due: string | null
    title: string
  }): Promise<void> {
    const at = now()
    const dueAt = input.ask === "update" ? null : parseDueInput(input.due ?? "", at)
    const request = {
      toKind: toKindFor(input.to),
      toTarget: input.to,
      scope: await scopeForSend(input.to),
      ask: input.ask,
      title: input.title,
      body: null,
      sourceUrl: null,
      dueAt,
      via: "tui" as const,
    }
    const idempotencySource =
      dueAt === null ? { ...request, window: Math.floor(at.getTime() / (5 * 60 * 1000)) } : request
    state.busy = true
    try {
      const response = await deps.create({
        ...request,
        idempotencyKey: signalsIdempotencyKey(idempotencySource),
      })
      setStatus(`✓ Sent ${response.signal.id} to ${response.signal.toTarget}`, "success")
      state.index = 0
      state.view = input.ask === "update" ? "updates" : "teToca"
      await load("refresh")
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error), "error")
    } finally {
      state.busy = false
      host.redraw()
    }
  }

  function openPrompt(kind: Prompt["kind"]): void {
    const signal = selectedSignal()
    if (kind !== "compose" && !signal) {
      setStatus("Nothing selected", "error")
      host.redraw()
      return
    }
    if (kind !== "compose" && signal?.ask === "update") {
      setStatus("Updates do not take responses", "error")
      host.redraw()
      return
    }
    state.prompt = {
      kind,
      label:
        kind === "object"
          ? `object ${signal?.id}: why is it blocked?`
          : kind === "pass"
            ? `pass ${signal?.id}: hand it back with a reason`
            : COMPOSE_STEPS[0],
      value: "",
      step: 0,
      draft: { to: "", ask: "", due: "", title: "" },
    }
    host.redraw()
  }

  function submitPrompt(): void {
    const prompt = state.prompt
    if (!prompt) return
    const value = prompt.value.trim()
    if (prompt.kind === "object") {
      if (!value) {
        setStatus("Object needs a reason", "error")
        host.redraw()
        return
      }
      state.prompt = null
      void respond("object", value)
      return
    }
    if (prompt.kind === "pass") {
      state.prompt = null
      void respond("pass", value || null)
      return
    }
    if (prompt.step === 0) {
      if (!value) {
        setStatus("Who should answer this signal?", "error")
        host.redraw()
        return
      }
      prompt.draft.to = value.toLowerCase()
      prompt.step = 1
    } else if (prompt.step === 1) {
      const ask = (value || "do").toLowerCase()
      if (!["do", "confirm", "object", "update"].includes(ask)) {
        setStatus("ask must be do, confirm, object or update", "error")
        host.redraw()
        return
      }
      prompt.draft.ask = ask
      prompt.step = ask === "update" ? 3 : 2
    } else if (prompt.step === 2) {
      try {
        parseDueInput(value || "48h", now())
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error), "error")
        host.redraw()
        return
      }
      prompt.draft.due = value || "48h"
      prompt.step = 3
    } else {
      if (value.length < 2) {
        setStatus("Title needs at least 2 characters", "error")
        host.redraw()
        return
      }
      const draft = prompt.draft
      state.prompt = null
      void create({
        to: draft.to,
        ask: draft.ask as SignalAsk,
        due: draft.ask === "update" ? null : draft.due,
        title: value,
      })
      return
    }
    prompt.label = COMPOSE_STEPS[prompt.step] ?? ""
    prompt.value = ""
    host.redraw()
  }

  function promptKey(key: Key): boolean {
    const prompt = state.prompt
    if (!prompt) return false
    if (key.name === "escape") {
      state.prompt = null
      setStatus("Cancelled")
      host.redraw()
      return true
    }
    if (key.name === "enter") {
      submitPrompt()
      return true
    }
    if (key.name === "backspace") {
      prompt.value = prompt.value.slice(0, -1)
      host.redraw()
      return true
    }
    if (key.name === "char" && !key.ctrl && !key.alt) {
      prompt.value += key.text
      host.redraw()
      return true
    }
    if (key.name === "paste") {
      prompt.value += key.text
      host.redraw()
      return true
    }
    return false
  }

  function keys(key: Key, frame: Frame): boolean {
    if (state.prompt) return promptKey(key)
    if (matchesShortcut(key, "ctrl+c") || matchesShortcut(key, "ctrl+q")) {
      host.quit()
      return true
    }
    if (key.name === "down" || (key.name === "char" && !key.ctrl && key.base === "j")) {
      move(1)
      return true
    }
    if (key.name === "up" || (key.name === "char" && !key.ctrl && key.base === "k")) {
      move(-1)
      return true
    }
    if (key.name === "tab") {
      cycleView(key.shift ? -1 : 1)
      return true
    }
    const tab = VIEWS.find((entry) => key.name === "char" && key.base === entry.key)
    if (tab) {
      setView(tab.view)
      return true
    }
    if (key.name === "char" && !key.ctrl && !key.alt) {
      const action: Record<string, SignalAction> = {
        a: "ack",
        t: "take",
        d: "done",
        c: "cancel",
      }
      const chosen = action[key.base]
      if (chosen) {
        void respond(chosen)
        return true
      }
      if (key.base === "p") {
        openPrompt("pass")
        return true
      }
      if (key.base === "o") {
        openPrompt("object")
        return true
      }
      if (key.base === "n") {
        openPrompt("compose")
        return true
      }
      if (key.base === "w") {
        const signal = selectedSignal()
        if (!signal?.waUrl) {
          setStatus("No WhatsApp link on this signal", "error")
          host.redraw()
          return true
        }
        try {
          frame.copy(signal.waUrl)
          setStatus(`wa ${signal.waUrl} (copied)`, "success")
        } catch {
          setStatus(`wa ${signal.waUrl}`, "success")
        }
        host.redraw()
        return true
      }
      if (key.base === "r") {
        void load("refresh").then(() => {
          setStatus("✓ Inbox updated", "success")
          host.redraw()
        })
        return true
      }
      if (key.base === "q") {
        host.quit()
        return true
      }
    }
    if (key.name === "enter" || (key.name === "char" && key.text === " ")) {
      state.detailOpen = !state.detailOpen
      const signal = selectedSignal()
      if (state.detailOpen && signal) markUpdateSeen(signal)
      host.redraw()
      return true
    }
    if (key.name === "escape") {
      state.detailOpen = false
      host.redraw()
      return true
    }
    return false
  }

  function askInk(frame: Frame, ask: SignalAsk): number {
    const theme = frame.theme
    const base =
      ask === "object"
        ? theme.destructive
        : ask === "confirm"
          ? theme.info
          : ask === "update"
            ? theme.success
            : theme.warning
    return frame.styles.style({ ...base, bold: true })
  }

  function countOf(view: SignalsTuiView): number {
    if (view === "launches") return state.launches.length
    const inbox = state.inbox
    if (!inbox) return 0
    if (view === "teToca") return inbox.teToca.length
    if (view === "updates") return (inbox.updates ?? []).length
    if (view === "abiertos") return inbox.abiertos.length
    if (view === "esperando") return inbox.esperando.length
    return inbox.deltaSinceCursor.length
  }

  function drawHeader(frame: Frame, rect: Rect): void {
    const styles = frame.styles
    const theme = frame.theme
    text(
      frame,
      rect.x + 1,
      rect.y,
      "✳ Crafter Signals",
      styles.style({ ...theme.primary, bold: true }),
      rect,
    )
    const inbox = state.inbox
    if (!inbox) return
    const identity = `@${inbox.viewer.handle} · ${inbox.viewer.timezone}`
    text(
      frame,
      rect.x + Math.max(1, rect.columns - widthOf(identity) - 1),
      rect.y,
      identity,
      styles.style(theme.muted),
      rect,
    )
    const updatesCount = (inbox.updates ?? []).length
    const counts = `Te toca ${inbox.teToca.length} · Updates ${updatesCount} · Abiertos ${inbox.abiertos.length} · Esperando ${inbox.esperando.length} · Delta ${inbox.deltaSinceCursor.length}`
    text(
      frame,
      rect.x + 1,
      rect.y + 1,
      truncate(counts, rect.columns - 2),
      styles.style(theme.info),
      rect,
    )
  }

  function drawTabs(frame: Frame, rect: Rect): void {
    const styles = frame.styles
    const theme = frame.theme
    const compact = rect.columns < 96
    let x = rect.x + 1
    const right = rect.x + rect.columns
    for (const entry of VIEWS) {
      const count = countOf(entry.view)
      const name = compact ? entry.short : entry.label
      const label = compact
        ? `${entry.key}:${name}${count > 0 ? ` ${count}` : ""}`
        : ` ${entry.key} ${name}${count > 0 ? ` ${count}` : ""} `
      const width = widthOf(label)
      if (x + width > right) return
      const active = state.view === entry.view
      const style = styles.style(active ? { ...theme.selected, bold: true } : theme.muted)
      paint(frame, { x, y: rect.y, columns: width, rows: 1 }, style)
      text(frame, x, rect.y, label, style, rect)
      x += width + 1
    }
  }

  function drawLaunches(frame: Frame, rect: Rect): void {
    const styles = frame.styles
    const theme = frame.theme
    if (state.launches.length === 0) {
      text(frame, rect.x + 1, rect.y, "Sin lanzamientos cargados.", styles.style(theme.muted), rect)
      return
    }
    const visible = Math.max(1, rect.rows)
    const offset = Math.min(
      Math.max(0, state.index - Math.floor(visible / 2)),
      Math.max(0, state.launches.length - visible),
    )
    for (let row = 0; row < visible; row += 1) {
      const idx = offset + row
      const launch = state.launches[idx]
      if (!launch) break
      const y = rect.y + row
      const active = idx === state.index
      const rowStyle = active ? styles.style(theme.selected) : 0
      if (active) paint(frame, { x: rect.x, y, columns: rect.columns, rows: 1 }, rowStyle)
      const date = launch.dates.targetDate ?? "sin-fecha"
      const label = `${active ? "›" : " "} ${date}  ${launch.stage.padEnd(10)}  ${sanitizeTerminalLine(launch.name)}`
      text(frame, rect.x + 1, y, truncate(label, rect.columns - 2), rowStyle, rect)
    }
  }

  function drawLaunchDetail(frame: Frame, rect: Rect, launch: SignalLaunchSummary): void {
    const inside = drawBox(frame.cells, rect, {
      title: ` ${sanitizeTerminalLine(launch.slug)} `,
      style: frame.styles.style(frame.theme.border),
      titleStyle: frame.styles.style({ ...frame.theme.heading, bold: true }),
    })
    const lines = [
      sanitizeTerminalLine(launch.name),
      `${launch.status} · ${launch.stage} · v${launch.version}`,
      `date ${launch.dates.targetDate ?? "-"} · launchAt ${launch.dates.launchAt ?? "-"}`,
      launch.links.eventUrl ? `luma ${sanitizeTerminalLine(launch.links.eventUrl)}` : "",
      launch.links.websiteUrl ? `web ${sanitizeTerminalLine(launch.links.websiteUrl)}` : "",
      launch.copy.taglineEs ? `es: ${sanitizeTerminalLine(launch.copy.taglineEs)}` : "",
      launch.copy.taglineEn ? `en: ${sanitizeTerminalLine(launch.copy.taglineEn)}` : "",
      launch.missingForPublish.length > 0
        ? `missing: ${launch.missingForPublish.join(", ")}`
        : "ready for LaunchCard",
    ].filter(Boolean)
    let y = inside.y
    for (const line of lines) {
      for (const part of wrap(line, Math.max(4, inside.columns - 1))) {
        if (y >= inside.y + inside.rows) break
        text(frame, inside.x, y, part, 0, inside)
        y += 1
      }
    }
  }

  function drawRows(frame: Frame, rect: Rect): void {
    const styles = frame.styles
    const theme = frame.theme
    if (state.view === "delta") {
      drawDelta(frame, rect)
      return
    }
    if (state.view === "launches") {
      drawLaunches(frame, rect)
      return
    }
    const list = items()
    if (list.length === 0) {
      text(frame, rect.x + 1, rect.y, "Nada por aquí.", styles.style(theme.muted), rect)
      return
    }
    const rowHeight = rect.columns >= 40 ? 2 : 1
    const visible = Math.max(1, Math.floor(rect.rows / rowHeight))
    const offset = Math.min(
      Math.max(0, state.index - Math.floor(visible / 2)),
      Math.max(0, list.length - visible),
    )
    const zone = timeZone()
    const at = now()
    for (let row = 0; row < visible; row++) {
      const index = offset + row
      const signal = list[index]
      if (!signal) break
      const y = rect.y + row * rowHeight
      const active = index === state.index
      const highlight = styles.style(theme.highlight)
      if (active) paint(frame, { x: rect.x, y, columns: rect.columns, rows: rowHeight }, highlight)
      const badge = `${signal.ask.padEnd(7)} `
      text(
        frame,
        rect.x + 1,
        y,
        badge,
        active ? styles.style({ ...theme.highlight, bold: true }) : askInk(frame, signal.ask),
        rect,
      )
      const isUpdate = signal.ask === "update" || signal.dueAt === null
      const unreadDot =
        isUpdate && !signal.viewerState.seen && !signal.viewerState.isAuthor ? "● " : ""
      const titleX = rect.x + 1 + badge.length
      text(
        frame,
        titleX,
        y,
        truncate(`${unreadDot}${signal.title}`, Math.max(4, rect.x + rect.columns - titleX - 1)),
        active ? highlight : 0,
        rect,
      )
      if (rowHeight > 1) {
        const meta = isUpdate
          ? `@${signal.authorHandle} → ${signal.toTarget} · sent ${formatWhen(signal.createdAt, zone, at)} · ${signal.counts.seen}/${signal.counts.total} vieron`
          : `@${signal.authorHandle} → ${signal.toTarget} · due ${formatWhen(signal.dueAt!, zone, at)}`
        text(
          frame,
          rect.x + 2,
          y + 1,
          truncate(meta, Math.max(4, rect.columns - 3)),
          active ? highlight : styles.style(theme.muted),
          rect,
        )
      }
    }
  }

  function drawDelta(frame: Frame, rect: Rect): void {
    const styles = frame.styles
    const theme = frame.theme
    const list = deltaItems()
    if (list.length === 0) {
      text(frame, rect.x + 1, rect.y, "Sin novedades.", styles.style(theme.muted), rect)
      return
    }
    const rows = Math.max(1, rect.rows)
    const offset = Math.min(
      Math.max(0, state.index - Math.floor(rows / 2)),
      Math.max(0, list.length - rows),
    )
    const zone = timeZone()
    const at = now()
    for (let row = 0; row < rows; row++) {
      const index = offset + row
      const item = list[index]
      if (!item) break
      const y = rect.y + row
      const active = index === state.index
      const highlight = styles.style(theme.highlight)
      if (active) paint(frame, { x: rect.x, y, columns: rect.columns, rows: 1 }, highlight)
      const line = `#${item.seq} ${item.actorHandle} ${item.kind} · ${item.signalTitle} · ${formatWhen(item.createdAt, zone, at)}`
      text(
        frame,
        rect.x + 1,
        y,
        truncate(line, Math.max(4, rect.columns - 2)),
        active ? highlight : 0,
        rect,
      )
    }
  }

  function detailLines(
    frame: Frame,
    signal: SignalSummary,
    columns: number,
  ): { value: string; style: number }[] {
    const styles = frame.styles
    const theme = frame.theme
    const zone = timeZone()
    const at = now()
    const lines: { value: string; style: number }[] = []
    const push = (value: string, style = 0) => {
      if (!value) {
        lines.push({ value: "", style })
        return
      }
      for (const part of wrap(value, Math.max(4, columns))) lines.push({ value: part, style })
    }
    const isUpdate = signal.ask === "update" || signal.dueAt === null
    push(signal.title, styles.style({ ...theme.heading, bold: true }))
    push(
      `@${signal.authorHandle} (${signal.authorName}) → ${signal.toTarget}`,
      styles.style(theme.muted),
    )
    push(
      isUpdate
        ? `sent ${formatWhen(signal.createdAt, zone, at)} · ${signal.scope}`
        : `due ${formatWhen(signal.dueAt!, zone, at)} · ${signal.scope}`,
      styles.style(theme.muted),
    )
    push(
      `${signal.ask} · ${signal.effectiveStatus} · v${signal.version} · ${signal.routingMode}`,
      styles.style(theme.info),
    )
    push(
      isUpdate
        ? `${signal.counts.seen}/${signal.counts.total} vieron`
        : `${signal.counts.confirmed}/${signal.counts.total} confirmaron · ${signal.counts.seen} vieron · ${signal.counts.pending} pendientes`,
      styles.style(theme.muted),
    )
    if (signal.ownerHandle) {
      const lease = signal.leaseUntil ? ` hasta ${formatWhen(signal.leaseUntil, zone, at)}` : ""
      push(`owner @${signal.ownerHandle}${lease}`, styles.style(theme.muted))
    }
    if (signal.sourceUrl) push(signal.sourceUrl, styles.style(theme.link))
    if (signal.waUrl) push(signal.waUrl, styles.style(theme.link))
    if (signal.body) {
      push("")
      push(signal.body)
    }
    if (signal.resolutionNote) {
      push("")
      push(`resolución: ${signal.resolutionNote}`, styles.style(theme.muted))
    }
    const detail = details.get(signal.id)
    if (!detail) {
      if (deps.detail) push("", styles.style(theme.muted))
      return lines
    }
    if (detail.participants.length > 0) {
      push("")
      push("participants", styles.style(theme.muted))
      for (const entry of detail.participants) {
        push(
          isUpdate
            ? `@${entry.handle} ${entry.seen ? "visto" : "sin ver"}`
            : `@${entry.handle} ${entry.status}${entry.seen ? " · visto" : ""}`,
        )
      }
    }
    const events = [...detail.events].slice(-5).reverse()
    if (events.length > 0) {
      push("")
      push("events", styles.style(theme.muted))
      for (const event of events) {
        push(
          `#${event.seq} ${event.kind} @${event.actorHandle} · ${formatWhen(event.createdAt, zone, at)}`,
        )
      }
    }
    return lines
  }

  function drawSignalDetail(frame: Frame, rect: Rect, signal: SignalSummary): void {
    const inside = drawBox(frame.cells, rect, {
      title: `${signal.ask} · ${signal.id}`,
      style: frame.styles.style(frame.theme.border),
      titleStyle: askInk(frame, signal.ask),
    })
    let y = inside.y
    for (const line of detailLines(frame, signal, inside.columns - 1)) {
      if (y >= inside.y + inside.rows) break
      if (line.value) text(frame, inside.x, y, line.value, line.style, inside)
      y++
    }
  }

  function drawPane(frame: Frame, rect: Rect): void {
    if (state.view === "delta") {
      const item = deltaItems()[state.index]
      if (!item) return
      const inside = drawBox(frame.cells, rect, {
        title: `#${item.seq} · delta`,
        style: frame.styles.style(frame.theme.border),
      })
      const lines = [
        item.signalTitle,
        `${item.kind} @${item.actorHandle} · ${formatWhen(item.createdAt, timeZone(), now())}`,
        `signal ${item.signalId}`,
        item.note ?? "",
        "",
        "Switch to a signal tab to respond.",
      ]
      let y = inside.y
      for (const line of lines) {
        for (const part of wrap(line || " ", Math.max(4, inside.columns - 1))) {
          if (y >= inside.y + inside.rows) break
          text(frame, inside.x, y, part, 0, inside)
          y++
        }
      }
      return
    }
    if (state.view === "launches") {
      const launch = selectedLaunch()
      if (launch) drawLaunchDetail(frame, rect, launch)
      return
    }
    const signal = selectedSignal()
    if (signal) drawSignalDetail(frame, rect, signal)
  }

  function drawOverlay(frame: Frame, rect: Rect): void {
    const columns = Math.max(20, Math.min(rect.columns - 2, 88))
    const rows = Math.max(6, Math.min(rect.rows - 1, 20))
    const box = {
      x: rect.x + Math.max(1, Math.floor((rect.columns - columns) / 2)),
      y: rect.y + Math.max(0, Math.floor((rect.rows - rows) / 2)),
      columns,
      rows,
    }
    if (state.view === "launches") {
      const launch = selectedLaunch()
      if (!launch) return
      paint(frame, box)
      drawLaunchDetail(frame, box, launch)
      return
    }
    const signal = selectedSignal()
    if (!signal) return
    paint(frame, box)
    drawSignalDetail(frame, box, signal)
  }

  function drawStatus(frame: Frame, rect: Rect): void {
    const styles = frame.styles
    const theme = frame.theme
    if (state.status) {
      const ink =
        state.statusKind === "error"
          ? theme.destructive
          : state.statusKind === "success"
            ? theme.success
            : theme.info
      text(
        frame,
        rect.x + 1,
        rect.y,
        truncate(state.status, rect.columns - 2),
        styles.style(ink),
        rect,
      )
      return
    }
    if (state.busy) {
      text(frame, rect.x + 1, rect.y, "Working…", styles.style(theme.info), rect)
      return
    }
    const hint = state.detailOpen ? "enter closes the detail" : "enter expands the selected signal"
    text(frame, rect.x + 1, rect.y, hint, styles.style(theme.muted), rect)
  }

  function composeProgress(prompt: Prompt): string {
    const isUpdate = prompt.draft.ask === "update"
    const total = isUpdate ? 3 : 4
    const current = isUpdate && prompt.step === 3 ? 3 : prompt.step + 1
    return `${current}/${total}`
  }

  function promptHint(prompt: Prompt): string {
    if (prompt.kind === "compose") {
      return `new signal ${composeProgress(prompt)} · enter next · esc cancels`
    }
    return "enter submits · esc cancels"
  }

  function drawPrompt(frame: Frame, rect: Rect): void {
    const prompt = state.prompt
    if (!prompt) return
    const styles = frame.styles
    const theme = frame.theme
    const step = prompt.kind === "compose" ? `${composeProgress(prompt)} · ` : ""
    const label = `${step}${prompt.label}`
    const labelRoom = Math.max(0, Math.floor((rect.columns - 4) * 0.45))
    const shown = truncate(label, labelRoom)
    text(frame, rect.x + 1, rect.y, shown, styles.style(theme.primary), rect)
    const valueX = rect.x + 2 + widthOf(shown)
    const room = Math.max(0, rect.x + rect.columns - valueX - 1)
    const value = truncate(prompt.value, room)
    text(frame, valueX, rect.y, value, styles.style({ bold: true }), rect)
    frame.cursor = {
      x: Math.min(valueX + widthOf(value), rect.x + rect.columns - 1),
      y: rect.y,
    }
  }

  function view(frame: Frame): void {
    const styles = frame.styles
    const theme = frame.theme
    if (frame.rect.rows < 6 || frame.rect.columns < 24) {
      text(
        frame,
        0,
        0,
        truncate("Crafter Signals needs a bigger terminal", frame.rect.columns),
        styles.style(theme.muted),
      )
      return
    }
    const [header, tabs, body, statusBar, footer] = split(frame.rect, "rows", [2, 1, -1, 1, 1])
    drawHeader(frame, header)
    drawTabs(frame, tabs)
    if (!state.inbox && state.error) {
      text(
        frame,
        body.x + 1,
        body.y,
        truncate(state.error, body.columns - 2),
        styles.style(theme.destructive),
        body,
      )
      text(frame, body.x + 1, body.y + 1, "Press r to retry", styles.style(theme.muted), body)
    } else if (!state.inbox) {
      text(frame, body.x + 1, body.y, "Loading signals…", styles.style(theme.muted), body)
    } else if (frame.rect.columns >= 96) {
      const [left, right] = split(body, "columns", [{ percent: 44 }, { percent: 56 }], 1)
      drawRows(frame, left)
      drawPane(frame, right)
    } else {
      drawRows(frame, body)
      if (state.detailOpen) drawOverlay(frame, body)
    }
    if (state.prompt) drawPrompt(frame, statusBar)
    else drawStatus(frame, statusBar)
    const hint = state.prompt ? promptHint(state.prompt) : FOOTER
    text(
      frame,
      footer.x + 1,
      footer.y,
      truncate(hint, footer.columns - 2),
      styles.style(theme.muted),
      footer,
    )
  }

  return {
    view,
    keys,
    load: () => load("initial"),
    refresh: () => load("refresh"),
    state,
  }
}

export async function launchSignalsTui(deps: SignalsTuiDeps): Promise<void> {
  const host: SignalsTuiHost = { redraw: () => {}, quit: () => {} }
  const app = createSignalsTuiApp(deps, host)
  const running = runApp({ view: app.view, keys: app.keys })
  host.redraw = () => running.redraw()
  host.quit = () => running.stop()
  void app.load()
  const code = await running.done()
  if (code !== 0) process.exitCode = code
}
