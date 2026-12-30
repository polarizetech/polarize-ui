import { test } from "node:test"
import assert from "node:assert/strict"
import {
  addCard, backWires, cardsReaching, connectCards, describeOutcome, disconnectCards, editHistory, endGesture, freshCardId,
  insertCard, matchItems, moveCard,placeLooseCards, redoHistory, removeCard, startHistory, tidyLayout, undoHistory, wirePath,
  type Wire, type WireBoardRules, type WireBoardState,
} from "../src/lib/wireboard.ts"

type Card = { id: string; at?: [number, number]; kind: "start" | "end" | "source" | "step" | "join" }
type Board = WireBoardState<Card> & { title: string }

const card = (id: string, kind: Card["kind"] = "step"): Card => ({ id, kind })
const rules: WireBoardRules<Card> = {
  wiresInto: ({ kind }) => (kind === "join" ? "many" : kind === "start" || kind === "source" ? "none" : "one"),
  wiresOut: ({ kind }) => kind !== "end",
  isFixed: ({ kind }) => kind === "start" || kind === "end",
  makeJoin: (freshId) => card(freshId("join"), "join"),
}
const line = (): Board => ({
  title: "Kept",
  cards: [card("start", "start"), card("a"), card("b"), card("end", "end")],
  wires: [["start", "a"], ["a", "b"], ["b", "end"]],
})
const joined = (): Board => ({
  title: "Kept",
  cards: [card("start", "start"), card("s", "source"), card("j", "join"), card("end", "end")],
  wires: [["start", "j"], ["s", "j"], ["j", "end"]],
})
const spotOf = (board: Board, id: string) => board.cards.find((entry) => entry.id === id)!.at!

test("a card that takes one wire has it replaced", () => {
  const { board, outcome } = connectCards(line(), "start", "b", rules)
  assert.equal(outcome.kind, "replaced")
  assert.deepEqual(board.wires, [["start", "a"], ["b", "end"], ["start", "b"]])
  assert.equal(board.title, "Kept")
})

test("a join takes several wires", () => {
  const board = { ...joined(), cards: [...joined().cards, card("t", "source")] }
  const made = connectCards(board, "t", "j", rules)
  assert.equal(made.outcome.kind, "wired")
  assert.equal(made.board.wires.filter((wire) => wire[1] === "j").length, 3)
})

test("wires the rules forbid leave the board as it was", () => {
  const board = line()
  const kinds = [["end", "a"], ["a", "start"], ["a", "a"], ["a", "b"], ["a", "missing"]].map(([from, to]) => {
    const made = connectCards(board, from, to, rules)
    assert.equal(made.board, board)
    return made.outcome.kind
  })
  assert.deepEqual(kinds, ["gives-no-wire", "takes-no-wire", "same-card", "already-wired", "takes-no-wire"])
})

test("a loop is refused only when the rules say so", () => {
  const board: Board = { title: "", cards: [card("a"), card("b")], wires: [["a", "b"]] }
  assert.equal(connectCards(board, "b", "a", rules).outcome.kind, "wired")
  assert.equal(connectCards(board, "b", "a", { ...rules, allowLoops: false }).outcome.kind, "loop")
})

test("a card added on a wire goes between its two ends", () => {
  const { board } = addCard(line(), card("new"), rules, ["a", "b"])
  assert.deepEqual(board.wires, [["start", "a"], ["a", "new"], ["new", "b"], ["b", "end"]])
})

test("a card added without a wire, or on a wire that is gone, stands alone", () => {
  for (const onWire of [undefined, null, ["a", "end"] as Wire]) {
    const { board } = addCard(line(), card("new"), rules, onWire)
    assert.deepEqual(board.wires, line().wires)
    assert.equal(board.cards.length, 5)
  }
})

test("a card that takes no wire is joined in, reusing a join that is already there", () => {
  const made = addCard(line(), card("new", "source"), rules, ["b", "end"])
  assert.deepEqual(made.board.wires.slice(2), [["b", "join1"], ["new", "join1"], ["join1", "end"]])
  const reused = addCard(joined(), card("new", "source"), rules, ["start", "j"])
  assert.deepEqual(reused.board.wires, [["start", "j"], ["new", "j"], ["s", "j"], ["j", "end"]])
  const alone = addCard(line(), card("new", "source"), { ...rules, makeJoin: undefined }, ["b", "end"])
  assert.deepEqual(alone.board.wires, line().wires)
})

test("a card that gives no wire branches off", () => {
  const { board } = addCard(line(), card("new", "end"), rules, ["a", "b"])
  assert.deepEqual(board.wires, [["start", "a"], ["a", "b"], ["a", "new"], ["b", "end"]])
})

const withLoose = (board: Board, kind?: Card["kind"]): Board => ({ ...board, cards: [...board.cards, { ...card("new", kind), at: [40, 400] }] })

test("a loose card put into a wire goes between its two ends and stays where it was dropped", () => {
  const { board, outcome } = insertCard(withLoose(line()), "new", ["a", "b"], rules)
  assert.deepEqual(board.wires, [["start", "a"], ["a", "new"], ["new", "b"], ["b", "end"]])
  assert.deepEqual(outcome, { kind: "inserted", id: "new", from: "a", to: "b" })
  assert.equal(describeOutcome(outcome, (id) => id.toUpperCase()), "NEW is now between A and B.")
  assert.deepEqual(spotOf(board, "new"), [40, 400])
  assert.equal(board.cards.length, 5)
  assert.equal(board.title, "Kept")
})

test("a loose card is wired in just as a new one is", () => {
  const open = { ...rules, isFixed: undefined }
  const places: [Board, Wire][] = [[line(), ["b", "end"]], [joined(), ["start", "j"]]]
  for (const [board, wire] of places) {
    for (const kind of ["step", "source", "join", "end"] as const) {
      const loose = withLoose(board, kind)
      const added = addCard(board, loose.cards.at(-1)!, open, wire).board
      assert.deepEqual(insertCard(loose, "new", wire, open).board, added)
    }
  }
  const outcomes = [
    insertCard(withLoose(line(), "source"), "new", ["b", "end"], open).outcome,
    insertCard(withLoose(joined(), "source"), "new", ["start", "j"], open).outcome,
    insertCard(withLoose(line(), "end"), "new", ["a", "b"], open).outcome,
  ]
  assert.deepEqual(outcomes, [
    { kind: "wired", from: "new", to: "join1" }, { kind: "wired", from: "new", to: "j" }, { kind: "wired", from: "a", to: "new" },
  ])
})

test("only a loose card goes into a wire that is there", () => {
  const board = withLoose(line())
  const refused = (made: Board, id: string, wire: Wire, by = rules) => {
    const change = insertCard(made, id, wire, by)
    assert.equal(change.board, made)
    return change.outcome.kind
  }
  assert.equal(refused(board, "a", ["b", "end"]), "not-loose")
  assert.equal(refused(board, "a", ["a", "b"]), "not-loose")
  assert.equal(refused(board, "end", ["a", "b"]), "fixed")
  assert.equal(refused(board, "missing", ["a", "b"]), "takes-no-wire")
  assert.equal(refused(board, "new", ["a", "end"]), "unwired")
  assert.equal(refused(withLoose(line(), "source"), "new", ["a", "b"], { ...rules, makeJoin: undefined }), "takes-no-wire")
})

test("removing a card rejoins its neighbours", () => {
  const { board, outcome } = removeCard(line(), "a", rules)
  assert.deepEqual(board.wires, [["b", "end"], ["start", "b"]])
  assert.deepEqual(outcome, { kind: "removed", id: "a", cut: [] })
})

test("removing a join keeps one wire and says which cards were cut", () => {
  const { board, outcome } = removeCard(joined(), "j", rules)
  assert.deepEqual(board.wires, [["start", "end"]])
  assert.deepEqual(outcome, { kind: "removed", id: "j", cut: ["s"] })
  assert.equal(describeOutcome(outcome, (id) => id.toUpperCase()), "J removed. No longer wired: S.")
})

test("removing a card never wires a card to itself or twice", () => {
  const loop: Board = { title: "", cards: [card("a", "join"), card("b")], wires: [["a", "b"], ["b", "a"]] }
  assert.deepEqual(removeCard(loop, "b", rules).board.wires, [])
  const both: Board = { title: "", cards: [card("a"), card("b"), card("j", "join")], wires: [["a", "b"], ["a", "j"], ["b", "j"]] }
  assert.deepEqual(removeCard(both, "b", rules).board.wires, [["a", "j"]])
})

test("a fixed card stays, and a missing wire changes nothing", () => {
  const board = line()
  assert.equal(removeCard(board, "end", rules).board, board)
  assert.equal(disconnectCards(board, ["a", "end"]).board, board)
  assert.deepEqual(disconnectCards(board, ["a", "b"]).board.wires, [["start", "a"], ["b", "end"]])
})

test("back wires and the cards that reach the end are found", () => {
  assert.deepEqual(backWires([["a", "b"], ["b", "c"], ["c", "a"], ["b", "b"]]), [false, false, true, true])
  assert.deepEqual([...cardsReaching([["a", "b"], ["b", "end"], ["c", "d"]], "end")], ["end", "b", "a"])
})

test("a fresh id skips the ones in use", () => {
  assert.equal(freshCardId([card("step1"), card("step2")], "step"), "step3")
})

test("a drag is one undo step", () => {
  let history = startHistory(tidyLayout(line(), {}, rules))
  const before = history.present
  for (const x of [100, 120, 140]) history = editHistory(history, moveCard(history.present, "a", [x, 50]), "move:a")
  history = endGesture(history)
  history = editHistory(history, moveCard(history.present, "a", [200, 50]), "move:a")
  assert.equal(history.past.length, 2)
  history = undoHistory(history)
  assert.deepEqual(spotOf(history.present, "a"), [140, 50])
  history = undoHistory(history)
  assert.equal(history.present, before)
  assert.equal(undoHistory(history), history)
  history = redoHistory(redoHistory(history))
  assert.deepEqual(spotOf(history.present, "a"), [200, 50])
  assert.equal(redoHistory(history), history)
})

test("a drag that ends on a wire is one undo step with the insertion", () => {
  const before = withLoose(line())
  let history = startHistory(before)
  for (const x of [100, 120]) history = editHistory(history, moveCard(history.present, "new", [x, 50]), "move:new")
  history = editHistory(history, insertCard(history.present, "new", ["a", "b"], rules).board, "move:new")
  assert.equal(history.present.wires.length, 4)
  assert.equal(undoHistory(history).present, before)
})

test("an edit after an undo drops what was undone, and no change adds no step", () => {
  let history = editHistory(startHistory("a"), "b")
  history = editHistory(undoHistory(history), "c")
  assert.deepEqual(history, { past: ["a"], present: "c", future: [], gesture: null })
  assert.equal(editHistory(history, "c"), history)
})

test("a card keeps clear of the edges and does not move for nothing", () => {
  const board = moveCard(line(), "a", [-40, 300.4])
  assert.deepEqual(spotOf(board, "a"), [16, 300])
  assert.equal(moveCard(board, "a", [16, 300]), board)
})

test("tidy puts each card after the cards that feed it, in one straight line", () => {
  const board = tidyLayout(line(), {}, rules)
  const spots = ["start", "a", "b", "end"].map((id) => spotOf(board, id))
  assert.deepEqual(spots, [[16, 16], [288, 16], [560, 16], [832, 16]])
})

test("tidy puts a card that starts its own line just before its target, under the main line", () => {
  const { board } = addCard(line(), card("new", "source"), rules, ["b", "end"])
  const tidied = tidyLayout(board, {}, rules)
  const spots = ["start", "a", "b", "join1", "end", "new"].map((id) => spotOf(tidied, id))
  assert.deepEqual(spots, [[16, 16], [288, 16], [560, 16], [832, 16], [1104, 16], [560, 168]])
})

test("tidy never overlaps two cards, with a loop, loose cards and measured sizes", () => {
  const board: Board = {
    title: "",
    cards: [card("start", "start"), card("s", "source"), card("j", "join"), card("a"), card("loose"), card("end", "end")],
    wires: [["start", "j"], ["s", "j"], ["j", "a"], ["a", "j"], ["a", "end"]],
  }
  const sizes = Object.fromEntries(board.cards.map((entry, index) => [entry.id, { width: 150 + 20 * index, height: 90 + 40 * index }]))
  const boxes = tidyLayout(board, sizes, rules).cards.map((entry) => ({ x: entry.at![0], y: entry.at![1], ...sizes[entry.id] }))
  for (const [index, a] of boxes.entries()) {
    for (const b of boxes.slice(index + 1)) {
      const isApart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
      assert.ok(isApart, JSON.stringify([a, b]))
    }
  }
  assert.equal(Math.max(...boxes.map((box) => box.x)), boxes[5].x)
})

test("a loose card goes under the cards it is wired to, and nothing else moves", () => {
  const tidied = tidyLayout(line(), {}, rules)
  const { board } = addCard(tidied, card("new"), rules, ["a", "b"])
  const placed = placeLooseCards(board)
  assert.deepEqual(placed.cards.slice(0, 4), tidied.cards)
  assert.deepEqual(spotOf(placed, "new"), [424, 168])
  const crowded = placeLooseCards(addCard(tidyLayout(joined(), {}, rules), card("new"), rules, ["start", "j"]).board)
  assert.deepEqual(spotOf(crowded, "s"), [16, 168])
  assert.deepEqual(spotOf(crowded, "new"), [152, 320])
  assert.deepEqual(spotOf(placeLooseCards({ ...tidied, cards: [...tidied.cards, card("alone")] }), "alone"), [16, 168])
})

test("a wire runs straight ahead, and goes under both cards to come back", () => {
  const near = { x: 0, y: 0, width: 100, height: 80 }
  const far = { x: 200, y: 0, width: 100, height: 160 }
  assert.equal(wirePath(near, far).line, "M100 34H168V34H188")
  assert.deepEqual(wirePath(near, far).middle, [168, 34])
  assert.equal(wirePath(far, near).line, "M300 34H324V184H-24V34H-12")
})

test("the picker matches every word and lists featured items first", () => {
  const items = [
    { id: "1", label: "Slow bake", group: "Heat" },
    { id: "2", label: "Bake", group: "Heat", featured: true },
    { id: "3", label: "Chill", group: "Rest", detail: "4 °C" },
  ]
  assert.deepEqual(matchItems(items, " BAKE heat ").map((item) => item.id), ["2", "1"])
  assert.deepEqual(matchItems(items, "4 °c").map((item) => item.id), ["3"])
  assert.deepEqual(matchItems(items, "bake rest"), [])
})
