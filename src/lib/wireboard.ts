/** The wire board's pure logic: wiring rules, undo history, tidy layout and wire geometry. */

export type Spot = [x: number, y: number]
export type Wire = [from: string, to: string]
export type CardSize = { width: number; height: number }
export type CardSizes = Record<string, CardSize>
export type CardBox = CardSize & { x: number; y: number }

/** Extend it with whatever a card holds. A card without `at` is placed by the tidy layout. */
export type WireBoardCard = { id: string; at?: Spot }
/** Extend it with whatever else undo should cover; every edit keeps the extra fields. */
export type WireBoardState<C extends WireBoardCard = WireBoardCard> = { cards: C[]; wires: Wire[] }
export type CardOf<B extends WireBoardState> = B["cards"][number]

export type WireBoardRules<C extends WireBoardCard = WireBoardCard> = {
  /** How many wires a card takes in. Default "one": a new wire replaces the old one. */
  wiresInto?: (card: C) => "none" | "one" | "many"
  /** Whether a wire can start at the card. Default true. */
  wiresOut?: (card: C) => boolean
  /** Whether the card stays on the board. It can still be moved. Default false. */
  isFixed?: (card: C) => boolean
  /** Whether a wire may lead back to an earlier card. Default true. */
  allowLoops?: boolean
  /** Makes the card that joins wires when a card that takes none is added on a wire. */
  makeJoin?: (freshId: (stem: string) => string) => C
}

export type WireOutcome =
  | { kind: "wired" | "replaced" | "already-wired" | "loop" | "unwired"; from: string; to: string }
  | { kind: "same-card" | "takes-no-wire" | "gives-no-wire" | "fixed" | "added" | "not-loose"; id: string }
  | { kind: "inserted"; id: string; from: string; to: string }
  | { kind: "removed"; id: string; cut: string[] }

export type WireChange<B> = { board: B; outcome: WireOutcome }

export const sameWire = (a: Wire | null | undefined, b: Wire) => a != null && a[0] === b[0] && a[1] === b[1]

const findCard = <B extends WireBoardState>(board: B, id: string): CardOf<B> | undefined => board.cards.find((card) => card.id === id)

export function freshCardId(cards: readonly WireBoardCard[], stem: string): string {
  const taken = new Set(cards.map((card) => card.id))
  let count = 1
  while (taken.has(`${stem}${count}`)) count += 1
  return `${stem}${count}`
}

function reaches(wires: readonly Wire[], start: string, end: string): boolean {
  const seen = new Set([start])
  for (const id of seen) {
    if (id === end) return true
    for (const [from, to] of wires) if (from === id) seen.add(to)
  }
  return false
}

/** For each wire, whether it leads back to a card that already comes before it. */
export function backWires(wires: readonly Wire[]): boolean[] {
  const forward: Wire[] = []
  return wires.map((wire) => {
    const isBack = reaches(forward, wire[1], wire[0])
    if (!isBack) forward.push(wire)
    return isBack
  })
}

/** The ids of every card whose wires lead to `id`, with `id` itself. */
export function cardsReaching(wires: readonly Wire[], id: string): Set<string> {
  const reached = new Set([id])
  for (const next of reached) {
    for (const [from, to] of wires) if (to === next) reached.add(from)
  }
  return reached
}

export function connectCards<B extends WireBoardState>(board: B, from: string, to: string, rules: WireBoardRules<CardOf<B>> = {}): WireChange<B> {
  const source = findCard(board, from)
  const target = findCard(board, to)
  if (from === to) return { board, outcome: { kind: "same-card", id: to } }
  if (!source || rules.wiresOut?.(source) === false) return { board, outcome: { kind: "gives-no-wire", id: from } }
  const takes = target ? (rules.wiresInto?.(target) ?? "one") : "none"
  if (takes === "none") return { board, outcome: { kind: "takes-no-wire", id: to } }
  if (board.wires.some((wire) => sameWire(wire, [from, to]))) return { board, outcome: { kind: "already-wired", from, to } }
  const kept = takes === "many" ? board.wires : board.wires.filter((wire) => wire[1] !== to)
  if (rules.allowLoops === false && reaches(kept, to, from)) return { board, outcome: { kind: "loop", from, to } }
  const kind = kept.length < board.wires.length ? "replaced" : "wired"
  return { board: { ...board, wires: [...kept, [from, to]] }, outcome: { kind, from, to } }
}

export function disconnectCards<B extends WireBoardState>(board: B, [from, to]: Wire): WireChange<B> {
  const wires = board.wires.filter((wire) => !sameWire(wire, [from, to]))
  return { board: wires.length < board.wires.length ? { ...board, wires } : board, outcome: { kind: "unwired", from, to } }
}

/** Wires a card that is on the board into `onWire`, or gives null when the rules leave no way in. */
function putOnWire<B extends WireBoardState>(board: B, card: CardOf<B>, rules: WireBoardRules<CardOf<B>>, onWire: Wire): WireChange<B> | null {
  const [from, to] = onWire
  const { id } = card
  const target = findCard(board, to)
  if (!target || !board.wires.some((wire) => sameWire(onWire, wire))) return null
  const givesWire = rules.wiresOut?.(card) !== false
  const takesWire = (rules.wiresInto?.(card) ?? "one") !== "none"
  const rewired = (inserted: Wire[]) => board.wires.flatMap((wire) => (sameWire(onWire, wire) ? inserted : [wire]))
  if (takesWire && givesWire) {
    return { board: { ...board, wires: rewired([[from, id], [id, to]]) }, outcome: { kind: "inserted", id, from, to } }
  }
  if (takesWire) return { board: { ...board, wires: rewired([onWire, [from, id]]) }, outcome: { kind: "wired", from, to: id } }
  if (!givesWire) return null
  if (rules.wiresInto?.(target) === "many") {
    return { board: { ...board, wires: rewired([onWire, [id, to]]) }, outcome: { kind: "wired", from: id, to } }
  }
  if (!rules.makeJoin) return null
  const join = rules.makeJoin((stem) => freshCardId(board.cards, stem))
  return {
    board: { ...board, cards: [...board.cards, join], wires: rewired([[from, join.id], [id, join.id], [join.id, to]]) },
    outcome: { kind: "wired", from: id, to: join.id },
  }
}

/** Adds a card, in the middle of `onWire` when it is given. */
export function addCard<B extends WireBoardState>(board: B, card: CardOf<B>, rules: WireBoardRules<CardOf<B>> = {}, onWire?: Wire | null): WireChange<B> {
  const added: B = { ...board, cards: [...board.cards, card] }
  const wired = onWire ? putOnWire(added, card, rules, onWire) : null
  return { board: wired?.board ?? added, outcome: { kind: "added", id: card.id } }
}

/** Why a card can't go into a wire, or null when it is loose and the wire is there. */
export function insertRefusal<B extends WireBoardState>(board: B, id: string, onWire: Wire, rules: WireBoardRules<CardOf<B>> = {}): WireOutcome | null {
  const card = findCard(board, id)
  if (!card) return { kind: "takes-no-wire", id }
  if (rules.isFixed?.(card)) return { kind: "fixed", id }
  if (board.wires.some((wire) => wire.includes(id))) return { kind: "not-loose", id }
  if (!board.wires.some((wire) => sameWire(onWire, wire))) return { kind: "unwired", from: onWire[0], to: onWire[1] }
  return null
}

/** Puts a loose card that is already on the board into a wire, as `addCard` does with a new one. */
export function insertCard<B extends WireBoardState>(board: B, id: string, onWire: Wire, rules: WireBoardRules<CardOf<B>> = {}): WireChange<B> {
  const refusal = insertRefusal(board, id, onWire, rules)
  if (refusal) return { board, outcome: refusal }
  const card = findCard(board, id) as CardOf<B>
  return putOnWire(board, card, rules, onWire) ?? { board, outcome: { kind: "takes-no-wire", id } }
}

/** Removes a card and joins what fed it to what it fed, as far as the rules allow. */
export function removeCard<B extends WireBoardState>(board: B, id: string, rules: WireBoardRules<CardOf<B>> = {}): WireChange<B> {
  const card = findCard(board, id)
  if (!card || rules.isFixed?.(card)) return { board, outcome: { kind: "fixed", id } }
  const feeders = board.wires.filter((wire) => wire[1] === id && wire[0] !== id).map((wire) => wire[0])
  const wires = board.wires.filter((wire) => wire[0] !== id && wire[1] !== id)
  const fed = board.wires.filter((wire) => wire[0] === id && wire[1] !== id).map((wire) => wire[1])
  const rejoined = new Set<string>()
  for (const to of fed) {
    const target = findCard(board, to)
    const takesMany = target !== undefined && rules.wiresInto?.(target) === "many"
    for (const feeder of takesMany ? feeders : feeders.slice(0, 1)) {
      if (feeder === to) continue
      rejoined.add(feeder)
      if (!wires.some((wire) => sameWire(wire, [feeder, to]))) wires.push([feeder, to])
    }
  }
  const cut = fed.length ? feeders.filter((feeder) => !rejoined.has(feeder)) : []
  return {
    board: { ...board, cards: board.cards.filter((other) => other.id !== id), wires },
    outcome: { kind: "removed", id, cut },
  }
}

export function moveCard<B extends WireBoardState>(board: B, id: string, [x, y]: Spot): B {
  const at: Spot = [Math.max(EDGE, Math.round(x)), Math.max(EDGE, Math.round(y))]
  const now = findCard(board, id)?.at
  if (now && now[0] === at[0] && now[1] === at[1]) return board
  return { ...board, cards: board.cards.map((card) => (card.id === id ? { ...card, at } : card)) }
}

/** What happened, in words. `nameOf` turns a card's id into its name. */
export function describeOutcome(outcome: WireOutcome, nameOf: (id: string) => string): string {
  switch (outcome.kind) {
    case "wired": return `${nameOf(outcome.from)} is wired to ${nameOf(outcome.to)}.`
    case "replaced": return `Wire replaced: ${nameOf(outcome.to)} takes one wire.`
    case "already-wired": return "Those two are already wired."
    case "loop": return "That wire would make a loop."
    case "unwired": return `${nameOf(outcome.from)} is no longer wired to ${nameOf(outcome.to)}.`
    case "same-card": return "A card can't be wired to itself."
    case "takes-no-wire": return `${nameOf(outcome.id)} takes no wire.`
    case "gives-no-wire": return `No wire can start at ${nameOf(outcome.id)}.`
    case "fixed": return `${nameOf(outcome.id)} stays on the board.`
    case "added": return `${nameOf(outcome.id)} added.`
    case "inserted": return `${nameOf(outcome.id)} is now between ${nameOf(outcome.from)} and ${nameOf(outcome.to)}.`
    case "not-loose": return `${nameOf(outcome.id)} is already wired.`
    case "removed": {
      const cut = outcome.cut.map(nameOf).join(", ")
      return `${nameOf(outcome.id)} removed.${cut && ` No longer wired: ${cut}.`}`
    }
  }
}

/** Edits that share a `gesture` are one undo step, until the gesture ends. */
export type EditHistory<T> = { past: T[]; present: T; future: T[]; gesture: string | null }

const UNDO_STEPS = 200

export const startHistory = <T>(present: T): EditHistory<T> => ({ past: [], present, future: [], gesture: null })

export function editHistory<T>(history: EditHistory<T>, present: T, gesture: string | null = null): EditHistory<T> {
  if (present === history.present) return history
  const isSameGesture = gesture !== null && history.gesture === gesture
  const past = isSameGesture ? history.past : [...history.past, history.present].slice(-UNDO_STEPS)
  return { past, present, future: [], gesture }
}

export const endGesture = <T>(history: EditHistory<T>): EditHistory<T> => (history.gesture === null ? history : { ...history, gesture: null })

export function undoHistory<T>(history: EditHistory<T>): EditHistory<T> {
  if (!history.past.length) return history
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
    gesture: null,
  }
}

export function redoHistory<T>(history: EditHistory<T>): EditHistory<T> {
  if (!history.future.length) return history
  const [present, ...future] = history.future
  return { past: [...history.past, history.present], present, future, gesture: null }
}

export const UNMEASURED: CardSize = { width: 208, height: 120 }

/** From a card's top edge to the middle of its dots; wireboard.css places them there. */
export const DOT_DROP = 34
const EDGE = 16
const COLUMN_GAP = 64
const ROW_GAP = 32

export function boxOf(card: WireBoardCard, sizes: CardSizes): CardBox {
  const [x, y] = card.at ?? [EDGE, EDGE]
  return { x, y, ...(sizes[card.id] ?? UNMEASURED) }
}

function columnsOf<B extends WireBoardState>(board: B, rules: WireBoardRules<CardOf<B>>, forward: Wire[]): Map<string, number> {
  const columns = new Map<string, number>()
  const columnOf = (id: string): number => {
    const known = columns.get(id)
    if (known !== undefined) return known
    const column = Math.max(-1, ...forward.filter((wire) => wire[1] === id).map((wire) => columnOf(wire[0]))) + 1
    columns.set(id, column)
    return column
  }
  const isEnd = (card: CardOf<B>) => rules.wiresOut?.(card) === false
  const last = Math.max(-1, ...board.cards.filter((card) => !isEnd(card)).map((card) => columnOf(card.id))) + 1
  for (const card of board.cards) {
    if (isEnd(card)) columns.set(card.id, last)
  }
  for (const card of board.cards) {
    if (rules.isFixed?.(card) || forward.some((wire) => wire[1] === card.id)) continue
    const next = forward.filter((wire) => wire[0] === card.id).map((wire) => columnOf(wire[1]))
    if (next.length) columns.set(card.id, Math.max(0, Math.min(...next) - 1))
  }
  return columns
}

/** Places every card in columns that follow the wires, each level with the highest card that feeds it. */
export function tidyLayout<B extends WireBoardState>(board: B, sizes: CardSizes = {}, rules: WireBoardRules<CardOf<B>> = {}): B {
  const isBack = backWires(board.wires)
  const forward = board.wires.filter((_, index) => !isBack[index])
  const columns = columnsOf(board, rules, forward)
  const placed = new Map<string, Spot>()
  const levelWithFeeders = (id: string) => {
    const tops = forward.flatMap(([from, to]) => (to === id ? (placed.get(from)?.slice(1) ?? []) : []))
    return tops.length ? Math.min(...tops) : undefined
  }
  let x = EDGE
  for (const column of [...new Set(columns.values())].sort((a, b) => a - b)) {
    const stack = board.cards
      .filter((card) => columns.get(card.id) === column)
      .map((card) => ({ id: card.id, level: levelWithFeeders(card.id), ...(sizes[card.id] ?? UNMEASURED) }))
      .sort((a, b) => (a.level ?? Number.MAX_VALUE) - (b.level ?? Number.MAX_VALUE))
    if (!stack.length) continue
    let free = EDGE
    for (const card of stack) {
      const top = Math.max(card.level ?? EDGE, free)
      placed.set(card.id, [x, top])
      free = top + card.height + ROW_GAP
    }
    x += Math.max(...stack.map((card) => card.width)) + COLUMN_GAP
  }
  return { ...board, cards: board.cards.map((card) => ({ ...card, at: placed.get(card.id) })) }
}

/** Places only the cards that have no `at`: under the cards they are wired to, else under everything, clear of the rest. */
export function placeLooseCards<B extends WireBoardState>(board: B, sizes: CardSizes = {}): B {
  const cards = [...board.cards]
  for (const [index, card] of cards.entries()) {
    if (card.at) continue
    const placed = cards.filter((other) => other.at)
    const joined = placed.filter((other) => board.wires.some((wire) => sameWire(wire, [card.id, other.id]) || sameWire(wire, [other.id, card.id])))
    const above = (joined.length ? joined : placed).map((other) => boxOf(other, sizes))
    const { width, height } = boxOf(card, sizes)
    const x = joined.length ? above.reduce((sum, box) => sum + box.x, 0) / above.length : EDGE
    let y = Math.max(EDGE - ROW_GAP, ...above.map((box) => box.y + box.height)) + ROW_GAP
    const sharesColumn = placed.map((other) => boxOf(other, sizes)).filter((box) => box.x < x + width && x < box.x + box.width)
    for (const box of sharesColumn.sort((a, b) => a.y - b.y)) {
      if (box.y < y + height + ROW_GAP && y < box.y + box.height + ROW_GAP) y = box.y + box.height + ROW_GAP
    }
    cards[index] = { ...card, at: [Math.round(x), Math.round(y)] }
  }
  return { ...board, cards }
}

/** SVG path data for a wire and its arrowhead, and the spot for its buttons. Every turn is square. */
export function wirePath(from: CardBox, to: CardBox): { line: string; head: string; middle: Spot } {
  const startX = from.x + from.width
  const startY = from.y + DOT_DROP
  const endX = to.x
  const endY = to.y + DOT_DROP
  const head = `M${endX - 14} ${endY - 5}L${endX - 5} ${endY}L${endX - 14} ${endY + 5}Z`
  if (endX < startX + 20) {
    const under = Math.max(from.y + from.height, to.y + to.height) + 24
    return {
      line: `M${startX} ${startY}H${startX + 24}V${under}H${endX - 24}V${endY}H${endX - 12}`,
      head,
      middle: [(startX + endX) / 2, under],
    }
  }
  const turn = Math.max((startX + endX) / 2, endX - COLUMN_GAP / 2)
  return {
    line: `M${startX} ${startY}H${turn}V${endY}H${endX - 12}`,
    head,
    middle: [turn, Math.abs(startY - endY) < 30 ? startY : (startY + endY) / 2],
  }
}

export type PickerItem = {
  id: string
  label: string
  group: string
  /** Printed under the label in the mono face. */
  detail?: string
  summary?: string
  /** Listed before the others. */
  featured?: boolean
}

export function matchItems<T extends PickerItem>(items: readonly T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const found = items.filter((item) => {
    const text = `${item.label} ${item.detail ?? ""} ${item.group}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
  return found.sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false))
}
