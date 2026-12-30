/** The wire board (wireboard.css): cards to move and wire together, with a picker for adding more. */
import * as React from "react"
import { GripVertical, Lock, X } from "lucide-react"
import { wireBoardKeys, type WireBoardView } from "../lib/useWireBoard"
import { DOT_DROP, backWires, boxOf, matchItems, sameWire, wirePath, type PickerItem, type Spot, type Wire } from "../lib/wireboard"
import { cn } from "../lib/utils"

type Surface = {
  board: WireBoardView
  scale: number
  isWiring: boolean
  dragWire: (id: string, event: React.PointerEvent) => void
  setIsMoving: (isMoving: boolean) => void
  catching: Wire | null
  setCatching: (wire: Wire | null) => void
}

const SurfaceContext = React.createContext<Surface | null>(null)

const SHEET_MARGIN = 48
const KEY_STEP = 8
const LONG_KEY_STEP = 48
const ARROWS: Record<string, Spot> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** How far, in screen pixels, a card is dragged before a wire can catch it, so a click never wires one. */
const CATCH_AFTER = 4

function useRoom(region: React.RefObject<HTMLElement | null>) {
  const [room, setRoom] = React.useState({ width: 0, height: 0 })
  React.useLayoutEffect(() => {
    const element = region.current
    if (!element) return
    const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const resizes = new ResizeObserver(measure)
    resizes.observe(element)
    return () => resizes.disconnect()
  }, [region])
  return room
}

/** Drags a wire from a card's dot, and gives the pointer's spot on the sheet while it lasts. */
function useWireDrag(board: WireBoardView, sheet: React.RefObject<HTMLElement | null>, scale: number) {
  const [reach, setReach] = React.useState<{ from: string; to: Spot } | null>(null)
  const drag = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => drag.current?.abort(), [])

  const dragWire = (id: string, event: React.PointerEvent) => {
    if (event.button !== 0) return
    drag.current?.abort()
    const listening = new AbortController()
    drag.current = listening
    const { signal } = listening
    const stop = () => {
      listening.abort()
      setReach(null)
    }
    const follow = (move: PointerEvent) => {
      const corner = sheet.current?.getBoundingClientRect()
      if (corner) setReach({ from: id, to: [(move.clientX - corner.left) / scale, (move.clientY - corner.top) / scale] })
    }
    const drop = (up: PointerEvent) => {
      stop()
      const card = document.elementFromPoint(up.clientX, up.clientY)?.closest<HTMLElement>("[data-wire-into]")
      const into = card?.dataset.wireInto
      if (into && into !== id && sheet.current?.contains(card)) board.connect(id, into)
    }
    window.addEventListener("pointermove", follow, { signal })
    window.addEventListener("pointerup", drop, { signal })
    window.addEventListener("pointercancel", stop, { signal })
  }
  return { reach, dragWire }
}

/** Keeps the keyboard on the board when the focused card or wire is removed. */
function useFocusKept(region: React.RefObject<HTMLElement | null>, contents: unknown[]) {
  const hadFocus = React.useRef(false)
  React.useLayoutEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) region.current?.focus({ preventScroll: true })
  }, contents) // eslint-disable-line react-hooks/exhaustive-deps
  return {
    onFocus: () => { hadFocus.current = true },
    onBlur: () => { hadFocus.current = false },
  }
}

export type WireBoardProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** What `useWireBoard` returned. */
  board: WireBoardView
  /** The board's name for a screen reader. */
  label: string
  /** Called after + is pressed on a wire, when `board.target` is that wire. Without it there is no +. */
  onAim?: (wire: Wire) => void
  /** Text beside a wire. `isBack` says the wire leads back to an earlier card. */
  wireNote?: (wire: Wire, isBack: boolean) => React.ReactNode
  /** The board shrinks or grows to fit between these, then scrolls. Default 0.85 and 1.2. */
  minScale?: number
  maxScale?: number
  /** A WireBoardPanel: beside the board, or over it when narrow. */
  panel?: React.ReactNode
}

/** The surface. Its children are one WireCard for each of `board.cards`; it draws the wires itself. */
export function WireBoard({
  board, label, onAim, wireNote, minScale = 0.85, maxScale = 1.2, panel, className, children, onKeyDown, ...p
}: WireBoardProps) {
  const region = React.useRef<HTMLDivElement>(null)
  const sheet = React.useRef<HTMLDivElement>(null)
  const room = useRoom(region)
  const [isMoving, setIsMoving] = React.useState(false)
  const [catching, setCatching] = React.useState<Wire | null>(null)
  const boxes = board.cards.map((card) => boxOf(card, board.sizes))
  const width = Math.max(0, ...boxes.map((box) => box.x + box.width)) + SHEET_MARGIN
  const height = Math.max(0, ...boxes.map((box) => box.y + box.height)) + SHEET_MARGIN
  const fitting = room.width ? Math.max(minScale, Math.min(maxScale, room.width / width, room.height / height)) : 1
  const settledScale = React.useRef(fitting)
  const scale = isMoving ? settledScale.current : fitting
  React.useLayoutEffect(() => { settledScale.current = scale }, [scale])
  const { reach, dragWire } = useWireDrag(board, sheet, scale)
  const focusKept = useFocusKept(region, [board.cards, board.wires])

  const clear = (event: React.PointerEvent) => {
    if (event.target === event.currentTarget) board.select(null)
  }
  const pressKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event)
    wireBoardKeys(board)(event)
  }

  return (
    <SurfaceContext.Provider value={{ board, scale, isWiring: board.from !== null || reach !== null, dragWire, setIsMoving, catching, setCatching }}>
      <div className={cn("ui-wireboard", className)} onKeyDown={pressKey} {...focusKept} {...p}>
        <div ref={region} className="ui-wireboard__region" role="region" aria-label={label} tabIndex={0}>
          <div className="ui-wireboard__page" style={{ width: width * scale, height: height * scale }} onPointerDown={clear}>
            <div ref={sheet} className="ui-wireboard__sheet" style={{ width, height, transform: `scale(${scale})`, "--wireboard-scale": scale } as React.CSSProperties} onPointerDown={clear}>
              <Wires board={board} reach={reach} onAim={onAim} wireNote={wireNote} isDragging={isMoving} catching={catching} />
              {children}
            </div>
          </div>
        </div>
        {panel}
      </div>
    </SurfaceContext.Provider>
  )
}

function Wires({ board, reach, onAim, wireNote, isDragging, catching }: Pick<WireBoardProps, "board" | "onAim" | "wireNote"> & {
  reach: { from: string; to: Spot } | null
  isDragging: boolean
  catching: Wire | null
}) {
  const boxes = new Map(board.cards.map((card) => [card.id, boxOf(card, board.sizes)]))
  const isBack = backWires(board.wires)
  const drawn = board.wires.flatMap((wire, index) => {
    const [from, to] = [boxes.get(wire[0]), boxes.get(wire[1])]
    if (!from || !to) return []
    const isSelected = board.selection !== null && "wire" in board.selection && sameWire(board.selection.wire, wire)
    return [{ wire, index, key: wire.join(" > "), isBack: isBack[index], isSelected, isCatching: sameWire(catching, wire), ...wirePath(from, to) }]
  })
  const start = reach && boxes.get(reach.from)
  return (
    <>
      <svg className="ui-wireboard__wires" aria-hidden="true" data-dragging={isDragging || undefined}>
        {drawn.map(({ wire, index, key, line, head, ...is }) => (
          <g key={key} className="ui-wireboard__wire" data-selected={is.isSelected || undefined} data-back={is.isBack || undefined}
            data-catching={is.isCatching || undefined}>
            <path className="ui-wireboard__line" d={line} />
            <path className="ui-wireboard__head" d={head} />
            <path className="ui-wireboard__hit" d={line} data-wire-index={index} onClick={() => board.select({ wire })} />
          </g>
        ))}
        {start && <path className="ui-wireboard__line" data-reaching d={`M${start.x + start.width} ${start.y + DOT_DROP}L${reach.to.join(" ")}`} />}
      </svg>
      {drawn.map(({ wire, key, middle, ...is }) => {
        const ends = `${board.nameOf(wire[0])} and ${board.nameOf(wire[1])}`
        const words = wireNote?.(wire, is.isBack)
        const loose = board.from !== null && board.canInsert?.(board.from, wire) ? board.from : null
        return (
          <div key={key} className="ui-wireboard__tools" data-selected={is.isSelected || undefined}
            style={{ left: middle[0], top: middle[1] }} onFocus={() => board.select({ wire })}>
            {(onAim || loose !== null) && (
              <button type="button" className="ui-wireboard__tool" data-on={loose !== null || undefined}
                aria-label={loose !== null ? `Put ${board.nameOf(loose)} between ${ends}` : `Add a card between ${ends}`}
                title={loose !== null ? `Put ${board.nameOf(loose)} here` : "Add a card here"}
                aria-pressed={sameWire(board.target, wire)}
                onClick={() => {
                  if (loose !== null) {
                    board.insert?.(loose, wire)
                    return
                  }
                  board.aim(wire)
                  onAim?.(wire)
                }}>+</button>
            )}
            {words != null && <span className="ui-wireboard__words">{words}</span>}
            <button type="button" className="ui-wireboard__tool ui-wireboard__cut" aria-label={`Remove the wire between ${ends}`}
              title="Remove this wire" onClick={() => board.disconnect(wire)}><X aria-hidden="true" /></button>
          </div>
        )
      })}
    </>
  )
}

export type WireCardProps = Omit<React.ComponentProps<"section">, "id"> & {
  /** The id of one of the board's cards. Its heading is the board's `nameOf`. */
  id: string
  note?: React.ReactNode
  /** Sits at the right of the header, before the remove button. */
  action?: React.ReactNode
  width?: number
  /** Fades the contents, for a card that has no effect as wired. Say why in `note`. */
  dimmed?: boolean
  /** Holds the card above the others, for one with an open menu. */
  raised?: boolean
}

/** One card: drag it by its header, or by its grip with the arrow keys. A loose one can be dropped on a wire. Its contents are its children. */
export function WireCard({ id, note, action, width = 208, dimmed, raised, className, style, children, ...p }: WireCardProps) {
  const surface = React.useContext(SurfaceContext)
  if (!surface) throw new Error("WireCard must be inside a WireBoard")
  const { board, scale, isWiring, dragWire, setIsMoving, catching, setCatching } = surface
  const { setSize, nameOf, endGesture } = board
  const section = React.useRef<HTMLElement>(null)
  const held = React.useRef<{ x: number; y: number; at: Spot; isDragging: boolean } | null>(null)
  const card = board.cards.find((other) => other.id === id)
  const name = nameOf(id)
  const [x, y] = card?.at ?? [0, 0]

  React.useLayoutEffect(() => {
    const element = section.current
    if (!element) return
    const measure = () => setSize(id, { width: element.offsetWidth, height: element.offsetHeight })
    measure()
    const resizes = new ResizeObserver(measure)
    resizes.observe(element)
    return () => {
      resizes.disconnect()
      setSize(id, null)
    }
  }, [id, setSize])

  const grab = (event: React.PointerEvent<HTMLDivElement>) => {
    const control = (event.target as Element).closest("button, a, input, select, textarea")
    if (event.button !== 0 || (control && !control.matches(".ui-wirecard__grip"))) return
    event.currentTarget.setPointerCapture(event.pointerId)
    held.current = { x: event.clientX, y: event.clientY, at: [x, y], isDragging: false }
    endGesture()
    setIsMoving(true)
  }
  const wireUnder = (event: React.PointerEvent): Wire | null => {
    const surfaceElement = section.current?.closest(".ui-wireboard")
    for (const element of document.elementsFromPoint(event.clientX, event.clientY)) {
      if (section.current?.contains(element) || !surfaceElement?.contains(element)) continue
      if (element.closest(".ui-wirecard, .ui-wireboard__panel")) return null
      const index = element.getAttribute("data-wire-index")
      const wire = index === null ? undefined : board.wires[Number(index)]
      if (wire) return board.canInsert?.(id, wire) ? wire : null
    }
    return null
  }
  const drag = (event: React.PointerEvent) => {
    const start = held.current
    if (!start) return
    const [right, down] = [event.clientX - start.x, event.clientY - start.y]
    board.move(id, [start.at[0] + right / scale, start.at[1] + down / scale])
    start.isDragging ||= Math.hypot(right, down) >= CATCH_AFTER
    if (start.isDragging) setCatching(wireUnder(event))
  }
  const letGo = (wire: Wire | null) => {
    if (!held.current) return
    held.current = null
    if (wire) board.insert?.(id, wire)
    endGesture()
    setIsMoving(false)
    setCatching(null)
  }
  const drop = (event: React.PointerEvent) => letGo(held.current?.isDragging ? wireUnder(event) : null)
  const nudge = (event: React.KeyboardEvent) => {
    const direction = ARROWS[event.key]
    if (!direction) return
    event.preventDefault()
    const step = event.shiftKey ? LONG_KEY_STEP : KEY_STEP
    board.move(id, [x + direction[0] * step, y + direction[1] * step])
  }
  const select = () => board.select({ card: id })

  const isSelected = board.selection !== null && "card" in board.selection && board.selection.card === id
  const takesWire = board.takesWire(id)
  return (
    <section ref={section} aria-label={name} className={cn("ui-wirecard", className)} style={{ ...style, left: x, top: y, width }}
      data-wire-into={takesWire ? id : undefined} data-selected={isSelected || undefined} data-dimmed={dimmed || undefined}
      data-raised={raised || undefined} data-catching={(isSelected && catching !== null) || undefined} onPointerDown={select} onFocus={select} {...p}>
      {takesWire && (
        <button type="button" className="ui-wirecard__dot ui-wirecard__dot--in" aria-label={`Wire into ${name}`} title={`Wire into ${name}`}
          data-on={(isWiring && board.from !== id) || undefined} onClick={() => board.pickInto(id)} />
      )}
      <div className="ui-wirecard__header" onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={() => letGo(null)}>
        <button type="button" className="ui-wirecard__grip" aria-label={`Move ${name} with the arrow keys`}
          title="Drag, or use the arrow keys" onKeyDown={nudge} onBlur={endGesture}><GripVertical aria-hidden="true" /></button>
        <div className="ui-wirecard__title">
          <h2 className="ui-wirecard__name">{name}</h2>
          {note != null && <p className="ui-wirecard__note">{note}</p>}
        </div>
        {action}
        {board.isFixed(id)
          ? <Lock className="ui-wirecard__lock" role="img" aria-label="Stays on the board" />
          : (
            <button type="button" className="ui-wirecard__remove" aria-label={`Remove ${name}`} title={`Remove ${name}`}
              onClick={() => board.remove(id)}><X aria-hidden="true" /></button>
          )}
      </div>
      {children != null && <div className="ui-wirecard__body">{children}</div>}
      {board.givesWire(id) && (
        <button type="button" className="ui-wirecard__dot ui-wirecard__dot--out" aria-label={`Wire from ${name}`} title={`Wire from ${name}`}
          aria-pressed={board.from === id} data-on={board.from === id || undefined}
          onPointerDown={(event) => dragWire(id, event)} onClick={() => board.pickFrom(id)} />
      )}
    </section>
  )
}

/** Says what just happened or what to press next, to everyone. Its children show when there is nothing to say. */
export function WireBoardNote({ board, className, children, ...p }: React.ComponentProps<"p"> & {
  board: Pick<WireBoardView, "from" | "note"> & Partial<Pick<WireBoardView, "wires" | "canInsert">>
}) {
  const { from } = board
  const goesOnAWire = from !== null && board.wires?.some((wire) => board.canInsert?.(from, wire))
  const next = `Now press the dot on the left of the card it goes into${goesOnAWire ? ", or + on a wire to put it there" : ""}.`
  return (
    <p role="status" className={cn("ui-wireboard__note", className)} {...p}>
      {from !== null ? next : board.note || children}
    </p>
  )
}

/** A side panel for WireBoard's `panel`. It takes the keyboard when it opens and gives it back when it closes. */
export function WireBoardPanel({ title, onClose, className, children, onKeyDown, ...p }: Omit<React.ComponentProps<"aside">, "title"> & {
  title: string; onClose: () => void
}) {
  const panel = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  const pressKey = (event: React.KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(event)
    if (event.key !== "Escape" || event.defaultPrevented) return
    event.preventDefault()
    onClose()
  }
  return (
    <aside ref={panel} tabIndex={-1} aria-label={title} className={cn("ui-wireboard__panel", className)} onKeyDown={pressKey} {...p}>
      <div className="ui-wireboard__panel-head">
        <h2 className="ui-wireboard__panel-title">{title}</h2>
        <button type="button" className="ui-wireboard__close" aria-label={`Close ${title}`} onClick={onClose}><X aria-hidden="true" /></button>
      </div>
      {children}
    </aside>
  )
}

export type CardPickerProps<T extends PickerItem> = Omit<React.ComponentProps<"div">, "children"> & {
  items: readonly T[]
  onPick: (item: T) => void
  /** Where the card will go, in words. */
  where?: React.ReactNode
  /** The group shown first. Default: the first item's. */
  startGroup?: string
  searchLabel?: string
  /** How many items are listed before "Show more". Default 60. */
  pageSize?: number
}

/** A searchable list of cards to add, one group at a time. A search looks through every group. */
export function CardPicker<T extends PickerItem>({
  items, onPick, where, startGroup, searchLabel = "Search cards", pageSize = 60, className, ...p
}: CardPickerProps<T>) {
  const whereId = React.useId()
  const [query, setQuery] = React.useState("")
  const [chosen, setChosen] = React.useState(startGroup)
  const [pages, setPages] = React.useState(1)
  const groups = [...new Set(items.map((item) => item.group))]
  const group = chosen !== undefined && groups.includes(chosen) ? chosen : groups[0]
  const isSearching = query.trim() !== ""
  const found = matchItems(isSearching ? items : items.filter((item) => item.group === group), query)
  return (
    <div className={cn("ui-cardpicker", className)} {...p}>
      {where != null && <p id={whereId} className="ui-cardpicker__where">{where}</p>}
      <input type="search" className="ui-cardpicker__search" aria-label={searchLabel} placeholder={searchLabel}
        aria-describedby={where != null ? whereId : undefined} value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setPages(1)
        }} />
      {groups.length > 1 && (
        <div className="ui-cardpicker__groups" role="group" aria-label="Groups">
          {groups.map((name) => (
            <button key={name} type="button" className="ui-cardpicker__group" aria-pressed={!isSearching && name === group}
              onClick={() => {
                setChosen(name)
                setQuery("")
                setPages(1)
              }}>{name}</button>
          ))}
        </div>
      )}
      <ul className="ui-cardpicker__list">
        {found.slice(0, pages * pageSize).map((item) => (
          <li key={item.id}>
            <button type="button" className="ui-cardpicker__item" onClick={() => onPick(item)}>
              <span>{item.label}</span>
              {item.detail && <span className="ui-cardpicker__detail">{item.detail}</span>}
              {item.summary && <span className="ui-cardpicker__summary">{item.summary}</span>}
            </button>
          </li>
        ))}
      </ul>
      {found.length > pages * pageSize && (
        <button type="button" className="ui-cardpicker__group" onClick={() => setPages(pages + 1)}>Show more</button>
      )}
      <p role="status" className="ui-cardpicker__where">{isSearching && (found.length ? `${found.length} found.` : "Nothing by that name.")}</p>
    </div>
  )
}
