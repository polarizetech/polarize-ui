/** State for the wire board: undo history, layout, wiring, selection, and where the next card goes. */
import * as React from "react"
import {
  addCard, connectCards, describeOutcome, disconnectCards, editHistory, endGesture as withoutGesture, freshCardId, insertCard,
  insertRefusal, moveCard, placeLooseCards, redoHistory, removeCard, sameWire, startHistory, tidyLayout, undoHistory,
  type CardOf, type CardSize, type CardSizes, type EditHistory, type Spot, type Wire, type WireBoardCard, type WireBoardRules,
  type WireBoardState, type WireChange, type WireOutcome,
} from "./wireboard"

/** Undo and redo for any value. Edits that share a `gesture` are one step, until `endGesture`. */
export function useHistory<T>(initial: () => T) {
  const [history, setHistory] = React.useState(() => startHistory(initial()))
  const latest = React.useRef(history)
  const change = React.useCallback((next: (history: EditHistory<T>) => EditHistory<T>) => {
    latest.current = next(latest.current)
    setHistory(latest.current)
  }, [])
  const actions = React.useMemo(() => ({
    /** The present value, up to date even between renders. */
    read: () => latest.current.present,
    edit: (next: (present: T) => T, gesture?: string | null) => change((made) => editHistory(made, next(made.present), gesture)),
    /** Changes the present value without adding an undo step. */
    amend: (next: (present: T) => T) => change((made) => ({ ...made, present: next(made.present) })),
    endGesture: () => change(withoutGesture),
    undo: () => change(undoHistory),
    redo: () => change(redoHistory),
  }), [change])
  return { present: history.present, canUndo: history.past.length > 0, canRedo: history.future.length > 0, ...actions }
}

export type WireBoardSelection = { card: string } | { wire: Wire }

/** What the components need from a board, whatever its cards hold. `useWireBoard` returns it. */
export type WireBoardView = {
  cards: WireBoardCard[]
  wires: Wire[]
  sizes: CardSizes
  setSize: (id: string, size: CardSize | null) => void
  nameOf: (id: string) => string
  takesWire: (id: string) => boolean
  givesWire: (id: string) => boolean
  isFixed: (id: string) => boolean
  /** What just happened, in words. Print it with WireBoardNote. */
  note: string
  setNote: (note: string) => void
  selection: WireBoardSelection | null
  select: (selection: WireBoardSelection | null) => void
  /** The card a wire is being started from, when wiring by two presses. */
  from: string | null
  pickFrom: (id: string) => void
  pickInto: (id: string) => void
  cancelWire: () => void
  /** The wire the next added card goes on. */
  target: Wire | null
  aim: (wire: Wire | null) => void
  move: (id: string, at: Spot) => void
  endGesture: () => void
  tidy: () => void
  remove: (id: string) => void
  connect: (from: string, to: string) => void
  disconnect: (wire: Wire) => void
  /** Whether a card can go into a wire. Without it no card can be dropped on one. */
  canInsert?: (id: string, wire: Wire) => boolean
  /** Puts a loose card into a wire. During a drag, it is one undo step with the move. */
  insert?: (id: string, wire: Wire) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
}

export type WireBoardOptions<B extends WireBoardState> = {
  /** The first board. If any card has no `at`, the whole board is tidied. */
  initial: B | (() => B)
  rules?: WireBoardRules<CardOf<B>>
  /** A card's name, for its heading, its buttons and the notes. Default: its id. */
  nameOf?: (card: CardOf<B>) => string
  /** Tidy the board whenever a card is added or put into a wire. Default true. */
  tidyOnAdd?: boolean
  /**
   * Your own way to put a loose card into a wire: return the changed board and what happened, or null to
   * refuse. It also runs while a card is dragged, to light the wire, so it must not have side effects.
   * Default: `insertCard` with the rules.
   */
  insertOnWire?: (board: B, id: string, wire: Wire) => WireChange<B> | null
  describe?: (outcome: WireOutcome, nameOf: (id: string) => string) => string
}

export type WireBoardHandle<B extends WireBoardState> = Omit<WireBoardView, "cards"> & {
  board: B
  cards: CardOf<B>[]
  freshId: (stem: string) => string
  /** Adds a card on `onWire`, else on the wire aimed at, else on its own. */
  add: (card: CardOf<B>, onWire?: Wire | null) => void
  canInsert: (id: string, wire: Wire) => boolean
  insert: (id: string, wire: Wire) => void
  /** Any other change to the board, as one undo step (or one per `gesture`). */
  edit: (change: (board: B) => B, gesture?: string | null) => void
}

const isUnplaced = (board: WireBoardState) => board.cards.some((card) => !card.at)
const moveGesture = (id: string) => `move:${id}`

export function useWireBoard<B extends WireBoardState>({
  initial, rules = {}, nameOf = (card) => card.id, tidyOnAdd = true, describe = describeOutcome, insertOnWire,
}: WireBoardOptions<B>): WireBoardHandle<B> {
  const { present: board, read, edit, amend, ...history } = useHistory<B>(() => {
    const first = typeof initial === "function" ? initial() : initial
    return isUnplaced(first) ? tidyLayout(first, {}, rules) : first
  })
  const [sizes, setSizes] = React.useState<CardSizes>({})
  const [note, setNote] = React.useState("")
  const [from, setFrom] = React.useState<string | null>(null)
  const [selected, select] = React.useState<WireBoardSelection | null>(null)
  const [aimed, aim] = React.useState<Wire | null>(null)
  const [awaitsSizes, setAwaitsSizes] = React.useState(() => isUnplaced(typeof initial === "function" ? initial() : initial))
  const { cards, wires } = board

  React.useLayoutEffect(() => {
    if (!awaitsSizes || !cards.every((card) => sizes[card.id])) return
    setAwaitsSizes(false)
    amend((made) => tidyLayout(made, sizes, rules))
  }, [awaitsSizes, cards, sizes, rules, amend])

  const setSize = React.useCallback((id: string, size: CardSize | null) => {
    setSizes((made) => {
      const { [id]: known, ...others } = made
      if (!size) return known ? others : made
      return known?.width === size.width && known.height === size.height ? made : { ...others, [id]: size }
    })
  }, [])

  const hasCard = (id: string) => cards.some((card) => card.id === id)
  const hasWire = (wire: Wire) => wires.some((made) => sameWire(wire, made))
  const target = aimed && hasWire(aimed) ? aimed : null
  const nameIn = (made: B) => (id: string) => {
    const card = made.cards.find((other) => other.id === id)
    return card ? nameOf(card) : id
  }
  const passes = (id: string, test: (card: CardOf<B>) => boolean) => {
    const card = cards.find((other) => other.id === id)
    return card !== undefined && test(card)
  }
  const apply = (change: (made: B) => WireChange<B>, gesture: string | null = null) => {
    const before = read()
    const { board: after, outcome } = change(before)
    edit(() => after, gesture)
    setNote(describe(outcome, nameIn(outcome.kind === "removed" ? before : after)))
  }
  const settle = (made: B) => (tidyOnAdd ? tidyLayout(made, sizes, rules) : placeLooseCards(made, sizes))
  const insertion = (made: B, id: string, wire: Wire) =>
    insertOnWire && !insertRefusal(made, id, wire, rules) ? insertOnWire(made, id, wire) : insertCard(made, id, wire, rules)
  const connect = (start: string, end: string) => {
    setFrom(null)
    apply((made) => connectCards(made, start, end, rules))
  }

  return {
    ...history,
    undo: () => {
      history.undo()
      setNote("")
    },
    redo: () => {
      history.redo()
      setNote("")
    },
    board,
    cards,
    wires,
    sizes,
    setSize,
    edit,
    note,
    setNote,
    nameOf: nameIn(board),
    takesWire: (id) => passes(id, (card) => rules.wiresInto?.(card) !== "none"),
    givesWire: (id) => passes(id, (card) => rules.wiresOut?.(card) !== false),
    isFixed: (id) => passes(id, (card) => rules.isFixed?.(card) === true),
    selection: selected && ("card" in selected ? hasCard(selected.card) : hasWire(selected.wire)) ? selected : null,
    select,
    from: from !== null && hasCard(from) ? from : null,
    pickFrom: (id) => {
      setFrom(from === id ? null : id)
      setNote("")
    },
    pickInto: (id) => {
      if (from !== null && hasCard(from)) connect(from, id)
      else setNote("Start from the dot on the right of a card.")
    },
    cancelWire: () => setFrom(null),
    target,
    aim,
    move: (id, at) => edit((made) => moveCard(made, id, at), moveGesture(id)),
    tidy: () => edit((made) => tidyLayout(made, sizes, rules)),
    freshId: (stem) => freshCardId(read().cards, stem),
    add: (card, onWire = target) => {
      apply((made) => {
        const { board: after, outcome } = addCard(made, card, rules, onWire)
        return { board: settle(after), outcome }
      })
      setAwaitsSizes(tidyOnAdd)
      aim(null)
    },
    canInsert: (id, wire) => {
      const made = read()
      const change = insertion(made, id, wire)
      return change !== null && change.board !== made
    },
    insert: (id, wire) => {
      setFrom(null)
      const before = read()
      const change = insertion(before, id, wire)
      if (!change) return
      const isChanged = change.board !== before
      apply(() => (isChanged ? { ...change, board: settle(change.board) } : change), moveGesture(id))
      history.endGesture()
      if (isChanged) setAwaitsSizes(tidyOnAdd)
    },
    remove: (id) => apply((made) => removeCard(made, id, rules)),
    connect,
    disconnect: (wire) => apply((made) => disconnectCards(made, wire)),
  }
}

const TEXT_ENTRY = "textarea, select, [contenteditable], input:not([type=range], [type=checkbox], [type=radio], [type=button])"

/**
 * Undo, redo, delete and Escape, for an element's `onKeyDown`. WireBoard has it already: add it to an
 * element around the board as well, so the keys also work from the app's own toolbar.
 */
export function wireBoardKeys(board: Omit<WireBoardView, "cards">) {
  return (event: React.KeyboardEvent) => {
    const focused = event.target as HTMLElement
    if (event.defaultPrevented || focused.closest(TEXT_ENTRY)) return
    const key = event.key.toLowerCase()
    if ((event.metaKey || event.ctrlKey) && key === "z") {
      if (event.shiftKey) board.redo()
      else board.undo()
    } else if (key === "escape" && (board.from !== null || board.selection)) {
      board.cancelWire()
      board.select(null)
    } else if ((key === "delete" || key === "backspace") && board.selection && !focused.closest("input")) {
      if ("wire" in board.selection) board.disconnect(board.selection.wire)
      else board.remove(board.selection.card)
    } else {
      return
    }
    event.preventDefault()
  }
}
