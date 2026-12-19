/**
 * Controls — React renderers for controls.css, the same classes controls.js enhances on a
 * zero-build page. The behaviour IS controls.js: these components render its markup and
 * call initControl / initHold / mountTimeline / mountLane / mountPanner, so the drag, the
 * fine adjust, the detents and the drawing cannot disagree between the two forms.
 *
 * Values are reported as they move (onChange) and when a gesture ends (onCommit). Every
 * number is printed with its unit, and every limit is drawn rather than silently applied.
 * A crossed detent fires a bubbling `ui-detent` DOM event: listen for it to drive haptics.
 */
import * as React from "react"
import {
  initControl, initHold, initToggle, mountKeyboard, mountKeyLane, mountLane, mountPanner, mountTimeline, formatValue,
  type ControlHandle, type ControlOptions, type HoldHandle, type ToggleHandle, type KeyboardHandle, type KeyboardOptions,
  type KeyLaneHandle, type KeyLaneOptions, type LaneHandle, type LaneOptions,
  type PannerHandle, type PannerOptions, type Scale, type TimelineHandle, type TimelineOptions,
} from "../../controls.js"
import { cn } from "../lib/utils"
import { Pause, Play } from "lucide-react"

export type {
  Scene, SceneEnding, TimelineCurve, TimelineOptions, LaneOptions, PannerOptions, MotionPath, DetentDetail, Scale,
} from "../../controls.js"
export { layoutScenes, valueAt, pathPoint, formatValue, toFrac, fromFrac, snap, isBlack, noteName, keyLayout } from "../../controls.js"

/** Keep the latest callbacks without re-running an effect when a parent re-renders. */
function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  ref.current = value
  return ref
}

/** Data props only (functions dropped), so an effect re-runs when the data changes. */
function dataKey(o: object) {
  return JSON.stringify(o, (_, v) => (typeof v === "function" ? undefined : v))
}

/* ---------- Fader and knob ---------- */

type RangeProps = {
  /** The control's name; it labels the input. */
  label: string
  value: number
  min: number
  max: number
  /** 0 or omitted: continuous. */
  step?: number
  unit?: string
  digits?: number
  signed?: boolean
  scale?: Scale
  /** Values a drag snaps to; PageUp / PageDown jump between them. */
  detents?: number[]
  /** The person's own value, drawn in the human ink; also a detent. */
  mark?: number | null
  markLabel?: string
  ticks?: number
  format?: (value: number) => string
  /** Printed beside the value, e.g. a <LinkedValue>. */
  adornment?: React.ReactNode
  /** Print the two hard limits under the control. Default true. */
  showRange?: boolean
  disabled?: boolean
  onChange?: (value: number) => void
  onCommit?: (value: number) => void
  className?: string
  id?: string
}

function useRangeControl(p: RangeProps, el: React.RefObject<HTMLDivElement | null>) {
  const cb = useLatest(p)
  const handle = React.useRef<ControlHandle | null>(null)
  const opts: ControlOptions = {
    scale: p.scale, detents: p.detents, mark: p.mark ?? null, markLabel: p.markLabel, unit: p.unit,
    digits: p.digits, signed: p.signed, ticks: p.ticks,
  }
  const key = dataKey(opts)
  React.useEffect(() => {
    const h = initControl(el.current, {
      ...opts, value: p.value,
      format: (v) => (cb.current.format ? cb.current.format(v) : formatValue(v, cb.current)),
      onInput: (v) => cb.current.onChange?.(v),
      onChange: (v) => cb.current.onCommit?.(v),
    })
    handle.current = h
    return () => { h?.destroy(); handle.current = null }
    // mount once per range; data changes go through update() below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.min, p.max, p.scale])
  React.useEffect(() => { handle.current?.update(opts) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { const h = handle.current; if (h && h.value !== p.value) h.set(p.value) }, [p.value])
}

function RangeShell({ p, children }: { p: RangeProps; children: React.ReactNode }) {
  const auto = React.useId()
  const id = p.id ?? auto
  const fmt = (v: number) => (p.format ? p.format(v) : formatValue(v, p))
  return (
    <div className={cn("ui-control", p.className)}>
      <div className="ui-control__head">
        <label className="ui-control__name" htmlFor={id}>{p.label}</label>
        {p.adornment}
        {/* controls.js prints the value here; tapping it opens numeric entry */}
        <button type="button" className="ui-control__value" aria-label={`Type a value for ${p.label}`} />
      </div>
      {children}
      {p.showRange !== false && (
        <div className="ui-control__range" aria-hidden="true">
          <span>{fmt(p.min)}</span><span className="ui-control__max">{fmt(p.max)} max</span>
        </div>
      )}
    </div>
  )
}

/** A detented fader: horizontal, vertical (a channel strip) or a bipolar ribbon (balance, ITD). */
export function Fader({ orientation = "horizontal", variant = "default", ...p }: RangeProps & {
  orientation?: "horizontal" | "vertical"
  variant?: "default" | "ribbon"
}) {
  const el = React.useRef<HTMLDivElement>(null)
  const auto = React.useId()
  const id = p.id ?? auto
  useRangeControl(p, el)
  return (
    <RangeShell p={{ ...p, id }}>
      <div
        ref={el}
        key={`${p.min}:${p.max}:${p.scale}`}
        className={cn("ui-fader", variant === "ribbon" && "ui-fader--ribbon", orientation === "vertical" && "ui-fader--vertical")}
        aria-disabled={p.disabled || undefined}
      >
        <input id={id} type="range" min={p.min} max={p.max} step={p.step || "any"} defaultValue={p.value} disabled={p.disabled} />
      </div>
    </RangeShell>
  )
}

/** A knob. Drag up to raise it; move the finger sideways, away from the knob, for fine steps. */
export function Knob({ size = "md", ...p }: RangeProps & { size?: "xs" | "sm" | "md" | "lg" }) {
  const el = React.useRef<HTMLDivElement>(null)
  const auto = React.useId()
  const id = p.id ?? auto
  useRangeControl(p, el)
  return (
    <RangeShell p={{ ...p, id, showRange: p.showRange ?? false }}>
      <div
        ref={el}
        key={`${p.min}:${p.max}:${p.scale}`}
        className={cn("ui-knob", size === "xs" && "ui-knob--xs", size === "sm" && "ui-knob--sm", size === "lg" && "ui-knob--lg")}
        aria-disabled={p.disabled || undefined}
      >
        <input id={id} type="range" min={p.min} max={p.max} step={p.step || "any"} defaultValue={p.value} disabled={p.disabled} />
      </div>
    </RangeShell>
  )
}

/** A round play / pause toggle, sized like a Knob and set beside one. aria-pressed carries the state. */
export function PlayKnob({ label, playing, onChange, size = "md", disabled, className }: {
  label: string
  playing: boolean
  onChange: (playing: boolean) => void
  size?: "xs" | "sm" | "md" | "lg"
  disabled?: boolean
  className?: string
}) {
  return (
    <div className={cn("ui-control", className)}>
      <div className="ui-control__head">
        <span className="ui-control__name">{label}</span>
      </div>
      <button
        type="button"
        className={cn("ui-playknob", `ui-playknob--${size}`)}
        aria-pressed={playing}
        aria-label={playing ? `Pause ${label}` : `Play ${label}`}
        disabled={disabled}
        onClick={() => onChange(!playing)}
      >
        {playing
          ? <Pause className="ui-playknob__icon" aria-hidden="true" />
          : <Play className="ui-playknob__icon" aria-hidden="true" />}
      </button>
    </div>
  )
}

/* ---------- Chips ---------- */

/** A value resolved from what a person owns (their calibration). The resolved number is always shown. */
export function LinkedValue({ formula, resolved, onUnlink, className }: {
  /** e.g. "my centre + 160 µs" */
  formula: React.ReactNode
  /** e.g. "+120 µs" */
  resolved?: React.ReactNode
  onUnlink?: () => void
  className?: string
}) {
  return (
    <span className={cn("ui-tag--linked", className)}>
      <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M4 6a2 2 0 0 0 3 0l2-2a2 2 0 0 0-3-3L5 2M6 4a2 2 0 0 0-3 0L1 6a2 2 0 0 0 3 3l1-1" /></svg>
      {formula}
      {resolved != null && <span className="ui-tag__resolved">= {resolved}</span>}
      {onUnlink && <button type="button" className="ui-tag__unlink" onClick={onUnlink} aria-label="Unlink and keep the number">×</button>}
    </span>
  )
}

/** What moves between two neighbouring states. */
export function Delta({ name, from, to, direction, className }: {
  name: React.ReactNode; from: React.ReactNode; to: React.ReactNode; direction?: "up" | "down"; className?: string
}) {
  return (
    <span className={cn("ui-delta", className)} data-direction={direction}>
      {name} {from}→<span className="ui-delta__to">{to}</span>
    </span>
  )
}

export type SyncState = "saved" | "saving" | "offline" | "conflict"
const SYNC_WORD: Record<SyncState, string> = { saved: "saved", saving: "saving…", offline: "offline", conflict: "conflict" }

/** Save state: a word and a glyph always, colour only on top. Clickable when given onClick. */
export function SyncPill({ state, children, onClick, className }: {
  state: SyncState; children?: React.ReactNode; onClick?: () => void; className?: string
}) {
  const body = children ?? SYNC_WORD[state]
  return onClick
    ? <button type="button" className={cn("ui-sync", className)} data-state={state} onClick={onClick}>{body}</button>
    : <span className={cn("ui-sync", className)} data-state={state} role="status">{body}</span>
}

/* ---------- Readouts ---------- */

/** Values travelling from one state to the next, with how far through the glide they are. */
export function Glide({ rows, className }: {
  rows: { name: React.ReactNode; span: React.ReactNode; now: React.ReactNode; progress?: number; held?: boolean }[]
  className?: string
}) {
  return (
    <div className={cn("ui-glide", className)}>
      {rows.map((r, i) => (
        <div className="ui-glide__row" key={i} data-held={r.held || undefined}>
          <span className="ui-glide__name">{r.name}</span>
          <span className="ui-glide__span">{r.span}</span>
          <span className="ui-glide__bar" style={{ "--progress": String(r.progress ?? 0) } as React.CSSProperties}
            role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((r.progress ?? 0) * 100)} />
          <span className="ui-glide__now">{r.now}</span>
        </div>
      ))}
    </div>
  )
}

/** A left/right level meter. Levels and peaks are 0…1 of the meter's own scale. */
export function Meter({ left, right, peakLeft, peakRight, height = 40, label = "Output level", className }: {
  left: number; right: number; peakLeft?: number; peakRight?: number; height?: number; label?: string; className?: string
}) {
  const ch = (level: number, peak?: number) => ({ "--level": String(level), "--peak": String(peak ?? level) }) as React.CSSProperties
  return (
    <div className={cn("ui-meter-wrap", className)} role="img" aria-label={`${label}: left ${Math.round(left * 100)}%, right ${Math.round(right * 100)}%`}>
      <div className="ui-meter" style={{ "--meter-h": `${height}px` } as React.CSSProperties}>
        <span className="ui-meter__ch" style={ch(left, peakLeft)} />
        <span className="ui-meter__ch" style={ch(right, peakRight)} />
      </div>
      <div className="ui-meter__label" aria-hidden="true">L R</div>
    </div>
  )
}

/** One magnitude as a bar with its number, unit and scale. state "empty" or "off" shows no reading. */
export function Gauge({ label, value, min = 0, max = 1, unit, digits = 0, scale, state, className }: {
  label: string
  value: number | null
  min?: number
  max?: number
  unit?: string
  digits?: number
  /** Numbers printed under the bar. */
  scale?: number[]
  state?: "empty" | "off"
  className?: string
}) {
  const reading = state == null && value != null ? value : null
  const num = reading == null ? "—" : reading.toFixed(digits)
  const frac = value == null ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)))
  return (
    <div className={cn("ui-gauge", className)} data-state={state} style={{ "--value": String(frac) } as React.CSSProperties}>
      <div className="ui-gauge__head">
        <span className="ui-label">{label}</span>
        <span className="ui-gauge__num">{num} <small>{unit}</small></span>
      </div>
      <div className="ui-gauge__track" role="meter" aria-label={label} aria-valuemin={min} aria-valuemax={max}
        aria-valuenow={reading ?? undefined}>
        <span className="ui-gauge__fill" />
      </div>
      {scale && <div className="ui-gauge__scale" aria-hidden="true">{scale.map((s, i) => <span key={i}>{s}</span>)}</div>}
    </div>
  )
}

/* ---------- Choice ---------- */

/** One choice of a few, as joined pressed-state buttons. A disabled option is shown and does not fire. Distinct from the filter panel's `Segmented` (`.ui-seg`, publication.css). */
export function SegmentedButtons({ label, options, value, onChange, className }: {
  label: string
  options: { value: string; label: React.ReactNode; disabled?: boolean }[]
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn("ui-segmented", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" className="ui-btn" aria-pressed={o.value === value}
          aria-disabled={o.disabled || undefined}
          onClick={() => { if (!o.disabled) onChange(o.value) }}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Mixer ---------- */

/** One channel strip. Put a vertical <Fader> (and anything else) in its children. */
export function ChannelStrip({ name, value, muted, soloed, onMute, onSolo, focus, follows, children, className }: {
  name: React.ReactNode
  value?: React.ReactNode
  muted?: boolean
  soloed?: boolean
  onMute?: (on: boolean) => void
  onSolo?: (on: boolean) => void
  /** Draw it as the strip in focus. */
  focus?: boolean
  /** It follows another strip (e.g. a mirrored ear) and is shown dimmed. */
  follows?: boolean
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("ui-strip", className)} data-focus={focus || undefined} data-follows={follows || undefined}>
      <div className="ui-strip__name">{name}</div>
      {children}
      {value != null && <div className="ui-strip__value">{value}</div>}
      {(onMute || onSolo) && (
        <div className="ui-strip__ms">
          {onMute && <button type="button" className="ui-strip__mute" aria-pressed={!!muted} onClick={() => onMute(!muted)}>M</button>}
          {onSolo && <button type="button" className="ui-strip__solo" aria-pressed={!!soloed} onClick={() => onSolo(!soloed)}>S</button>}
        </div>
      )}
    </div>
  )
}

export function ChannelStrips({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("ui-strips", className)}>{children}</div>
}

/* ---------- Hazard + hold to confirm ---------- */

/** A hatched surface for something off by default that should feel harder to switch on. */
export function Hazard({ children, className, ...rest }: React.ComponentProps<"div">) {
  return <div className={cn("ui-hazard", className)} {...rest}>{children}</div>
}

/** Switches ON only after a held press (default 700 ms); OFF with a tap. */
export function HoldButton({ on, onChange, ms, children, className, label }: {
  on: boolean; onChange: (on: boolean) => void; ms?: number; children: React.ReactNode; className?: string; label?: string
}) {
  const el = React.useRef<HTMLButtonElement>(null)
  const cb = useLatest(onChange)
  const h = React.useRef<HoldHandle | null>(null)
  React.useEffect(() => {
    h.current = initHold(el.current, { ms, onChange: (v) => cb.current(v) })
    return () => { h.current?.destroy(); h.current = null }
  }, [ms]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { h.current?.set(on) }, [on])
  return (
    <button ref={el} type="button" className={cn("ui-hold", className)} aria-pressed={on} aria-label={label}
      title={on ? "Tap to switch off" : "Press and hold to switch on"}>
      <span>{children}</span>
    </button>
  )
}

/** An on/off switch. State is aria-pressed on a real button; `children` is its label. */
export function Toggle({ on, onChange, children, className, disabled, "aria-label": ariaLabel }: {
  on: boolean; onChange: (on: boolean) => void; children?: React.ReactNode; className?: string; disabled?: boolean
  /** Names the switch when it has no visible `children` label. */
  "aria-label"?: string
}) {
  const el = React.useRef<HTMLButtonElement>(null)
  const cb = useLatest(onChange)
  const h = React.useRef<ToggleHandle | null>(null)
  React.useEffect(() => {
    h.current = initToggle(el.current, { onChange: (v) => cb.current(v) })
    return () => { h.current?.destroy(); h.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { h.current?.set(on) }, [on])
  return (
    <button ref={el} type="button" className={cn("ui-toggle", className)} aria-pressed={on} disabled={disabled} aria-label={ariaLabel}>
      <span className="ui-toggle__track" aria-hidden="true"><span className="ui-toggle__thumb" /></span>
      {children != null && <span className="ui-toggle__label">{children}</span>}
    </button>
  )
}

/* ---------- Settings dock and menu ---------- */

const DOCK_ICONS = {
  play: <path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" stroke="none" />,
  stop: <rect x="6" y="6" width="12" height="12" fill="currentColor" stroke="none" />,
  sound: <><path d="M4 9.5h3l5-4v13l-5-4H4z" /><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" /></>,
  muted: <><path d="M4 9.5h3l5-4v13l-5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
  settings: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
}

/** An icon for the settings dock: a 20px stroke SVG, hidden from assistive tech (the button carries the name). */
export function DockIcon({ name }: { name: "play" | "stop" | "sound" | "muted" | "settings" | "close" }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {DOCK_ICONS[name]}
    </svg>
  )
}

/** A frosted row of icon buttons. Put <DockButton>s in its children. */
export function SettingsDock({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  return <div className={cn("ui-dock", className)} role="toolbar" aria-label={label ?? "Controls"}>{children}</div>
}

/** A dock button on a real <button>. `primary` is the wide accent button whose `children` are its visible text. */
export function DockButton({ icon, label, primary, pressed, expanded, onClick, children, className }: {
  icon: "play" | "stop" | "sound" | "muted" | "settings" | "close"
  /** The accessible name. */
  label: string
  primary?: boolean
  pressed?: boolean
  expanded?: boolean
  onClick?: () => void
  children?: React.ReactNode
  className?: string
}) {
  return (
    <button type="button" className={cn("ui-dock__btn", primary && "ui-dock__btn--primary", className)}
      aria-label={label} aria-pressed={pressed} aria-expanded={expanded} onClick={onClick}>
      <DockIcon name={icon} />
      {children}
    </button>
  )
}

/** A tabbed settings panel. Left and right arrow keys move between tabs. */
export function SettingsMenu({ tabs, value, onChange, label, className }: {
  tabs: { id: string; label: string; content: React.ReactNode }[]
  value: string
  onChange: (id: string) => void
  label?: string
  className?: string
}) {
  const base = React.useId()
  const idx = Math.max(0, tabs.findIndex((t) => t.id === value))
  const active = tabs[idx]
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const tabId = (id: string) => `${base}-tab-${id}`
  const panelId = (id: string) => `${base}-panel-${id}`
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
    e.preventDefault()
    const next = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length
    onChange(tabs[next].id)
    refs.current[next]?.focus()
  }
  return (
    <section className={cn("ui-menu", className)} aria-label={label ?? "Settings"}>
      <div className="ui-menu__tabs" role="tablist" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button key={t.id} ref={(n) => { refs.current[i] = n }} type="button" role="tab" className="ui-menu__tab"
            id={tabId(t.id)} aria-selected={t.id === active?.id} aria-controls={panelId(t.id)}
            tabIndex={t.id === active?.id ? 0 : -1} onClick={() => onChange(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {active && (
        <div role="tabpanel" className="ui-menu__body" id={panelId(active.id)} aria-labelledby={tabId(active.id)}>
          {active.content}
        </div>
      )}
    </section>
  )
}

/** A menu row: a title (and optional hint) on the left, an on/off <Toggle> on the right. */
export function MenuSwitch({ title, hint, on, onChange, disabled }: {
  title: React.ReactNode; hint?: React.ReactNode; on: boolean; onChange: (on: boolean) => void; disabled?: boolean
}) {
  return (
    <div className="ui-menu__row">
      <div>
        <div className="ui-menu__title">{title}</div>
        {hint != null && <div className="ui-menu__hint">{hint}</div>}
      </div>
      <Toggle on={on} onChange={onChange} disabled={disabled} aria-label={typeof title === "string" ? title : undefined} />
    </div>
  )
}

/** A labelled menu field. A single element child gets the label's `id`. */
export function MenuField({ label, children, note }: { label: React.ReactNode; children: React.ReactNode; note?: React.ReactNode }) {
  const id = React.useId()
  const child = React.isValidElement<{ id?: string }>(children)
    ? React.cloneElement(children, { id: children.props.id ?? id })
    : children
  const forId = React.isValidElement<{ id?: string }>(children) ? children.props.id ?? id : undefined
  return (
    <div className="ui-menu__field">
      <label className="ui-menu__label" htmlFor={forId}>{label}</label>
      {child}
      {note != null && <p className="ui-menu__note">{note}</p>}
    </div>
  )
}

/** A native <select> in the menu's style. */
export const MenuSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  function MenuSelect({ className, ...rest }, ref) {
    return <select ref={ref} className={cn("ui-menu__select", className)} {...rest} />
  },
)

/** A row of small readouts: `label value`. */
export function MenuReadouts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="ui-menu__readouts">
      {items.map((it) => <span key={it.label}>{it.label} <b>{it.value}</b></span>)}
    </div>
  )
}

/* ---------- SVG views ---------- */

function useMounted<H extends { update(o: object): void; destroy(): void }, O extends object>(
  mount: (host: HTMLElement, o: O) => H | null, options: O,
) {
  const host = React.useRef<HTMLDivElement>(null)
  const view = React.useRef<H | null>(null)
  const latest = useLatest(options)
  // Callbacks are forwarded through a ref, so a parent re-render never re-mounts the view.
  const proxied = (o: O) => Object.fromEntries(Object.entries(o).map(([k, v]) =>
    [k, typeof v === "function" ? (...a: unknown[]) => ((latest.current as Record<string, unknown>)[k] as (...x: unknown[]) => unknown)?.(...a) : v])) as O
  React.useEffect(() => {
    if (!host.current) return
    const v = mount(host.current, proxied(options))
    view.current = v
    return () => { v?.destroy(); view.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const key = dataKey(options)
  React.useEffect(() => { view.current?.update(proxied(latest.current)) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return host
}

/** Scenes on a timeline: blocks for holds, wedges for transitions, curves, a playhead, endings. */
export function SceneTimeline({ className, ...options }: TimelineOptions & { className?: string }) {
  const host = useMounted<TimelineHandle, TimelineOptions>(mountTimeline, options)
  return <div ref={host} className={className} />
}

/** One parameter across the scenes, with draggable points, notches and a linked curve. */
export function AutomationLane({ className, ...options }: LaneOptions & { className?: string }) {
  const host = useMounted<LaneHandle, LaneOptions>(mountLane, options)
  return <div ref={host} className={className} />
}

/** A top-down head in a room: drag the source; its motion path is drawn when it moves. */
export function Panner({ className, ...options }: PannerOptions & { className?: string }) {
  const host = useMounted<PannerHandle, PannerOptions>(mountPanner, options)
  return <div ref={host} className={className} />
}

/** An on-screen piano keyboard. A disabled key names its reason; onNote fires on press and release. */
export function Keyboard({ className, ...options }: KeyboardOptions & { className?: string }) {
  const host = useMounted<KeyboardHandle, KeyboardOptions>(mountKeyboard, options)
  return <div ref={host} className={className} />
}

/** A lane under a keyboard: values per note (bars), or ranges (chips) and spans. */
export function KeyLane({ className, ...options }: KeyLaneOptions & { className?: string }) {
  const host = useMounted<KeyLaneHandle, KeyLaneOptions>(mountKeyLane, options)
  return <div ref={host} className={className} />
}

/** A panel on the native popover element; open it with a button's popoverTarget. */
export function Popover({ id, label, children, className }: {
  id: string; label: string; children: React.ReactNode; className?: string
}) {
  return <div id={id} popover="auto" role="dialog" aria-label={label} className={cn("ui-popover", className)}>{children}</div>
}

/* ---------- Phone chrome ---------- */

/** A bottom tab bar. The current item carries aria-current="page". */
export function TabBar({ items, className, label = "Sections" }: {
  items: { label: string; icon?: React.ReactNode; href?: string; onClick?: () => void; current?: boolean }[]
  className?: string
  label?: string
}) {
  return (
    <nav className={cn("ui-tabbar", className)} aria-label={label}>
      {items.map((it) => {
        const body = <>{it.icon}{it.label}</>
        const cur = it.current ? "page" : undefined
        return it.href
          ? <a key={it.label} className="ui-tabbar__item" href={it.href} aria-current={cur}>{body}</a>
          : <button key={it.label} type="button" className="ui-tabbar__item" onClick={it.onClick} aria-current={cur}>{body}</button>
      })}
    </nav>
  )
}

/** Night playback: very low luminance, one large target, nothing that needs reading. */
export function NightView({ time, sub, progress = 0, playing, onToggle, hint, className }: {
  time: string; sub?: string; progress?: number; playing: boolean; onToggle: () => void; hint?: string; className?: string
}) {
  return (
    <div className={cn("ui-night", className)}>
      <div style={{ textAlign: "center" }}>
        <div className="ui-night__time">{time}</div>
        {sub && <div className="ui-night__sub">{sub}</div>}
      </div>
      <div className="ui-night__progress" style={{ "--progress": String(progress) } as React.CSSProperties}
        role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Session progress" />
      <button type="button" className="ui-night__play" onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>
        {playing
          ? <svg viewBox="0 0 44 50" aria-hidden="true"><rect x="4" y="2" width="12" height="46" rx="3" /><rect x="28" y="2" width="12" height="46" rx="3" /></svg>
          : <svg viewBox="0 0 44 50" aria-hidden="true"><path d="M8 3l32 22-32 22z" /></svg>}
      </button>
      {hint && <div className="ui-night__hint">{hint}</div>}
    </div>
  )
}
