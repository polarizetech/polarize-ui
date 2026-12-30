import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button } from "@/components/ui/button"
import { Knob } from "@/components/controls"
import { CardPicker, WireBoard, WireBoardNote, WireBoardPanel, WireCard } from "@/components/wireboard"
import { useWireBoard, wireBoardKeys, type WireBoardOptions } from "@/lib/useWireBoard"
import { addCard, cardsReaching, freshCardId, insertCard, type PickerItem, type WireBoardCard, type WireBoardRules, type WireBoardState } from "@/lib/wireboard"

/* The recipe is made up. */

const meta: Meta = {
  title: "General UI/Wire board",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Cards to move and wire together. `useWireBoard` holds the cards, the wires and the undo history; `WireBoard`, " +
          "`WireCard` and `CardPicker` show them. Drag a card by its header, or focus its grip and use the arrow keys. Wire by " +
          "dragging from the dot on a card's right, or by pressing it and then the dot on another card's left. Press + on a wire " +
          "to add a card there. Drop a card with no wires on a wire to put it in; by keyboard, press the dot on its right, then + on the wire. " +
          "Delete removes the selected card or wire, and Ctrl+Z or Cmd+Z undoes. For fixed cards in a grid, " +
          "use the Workbench board.",
      },
    },
  },
}
export default meta
type Story = StoryObj

type Kind = "start" | "end" | "ingredient" | "step" | "join"
type RecipeCard = WireBoardCard & { kind: Kind; name: string; minutes?: number }
type Recipe = WireBoardState<RecipeCard>

const rules: WireBoardRules<RecipeCard> = {
  wiresInto: ({ kind }) => (kind === "join" ? "many" : kind === "start" || kind === "ingredient" ? "none" : "one"),
  wiresOut: ({ kind }) => kind !== "end",
  isFixed: ({ kind }) => kind === "start" || kind === "end",
  makeJoin: (freshId) => ({ id: freshId("combine"), kind: "join", name: "Combine" }),
}

const recipe: Recipe = {
  cards: [
    { id: "bowl", kind: "start", name: "Bowl" },
    { id: "salt1", kind: "ingredient", name: "Salt" },
    { id: "combine1", kind: "join", name: "Combine" },
    { id: "knead1", kind: "step", name: "Knead", minutes: 10 },
    { id: "bake1", kind: "step", name: "Bake", minutes: 35 },
    { id: "table", kind: "end", name: "Table" },
  ],
  wires: [["bowl", "combine1"], ["salt1", "combine1"], ["combine1", "knead1"], ["knead1", "bake1"], ["bake1", "table"]],
}

type RecipeItem = PickerItem & { kind: Kind; minutes?: number }

const pantry: RecipeItem[] = [
  { id: "knead", label: "Knead", group: "Work", kind: "step", minutes: 10, summary: "Stretch and fold until smooth." },
  { id: "shape", label: "Shape", group: "Work", kind: "step", minutes: 5, summary: "Form it before it rests again." },
  { id: "combine", label: "Combine", group: "Work", kind: "join", summary: "Takes as many wires as you like." },
  { id: "bake", label: "Bake", group: "Heat", kind: "step", minutes: 35, summary: "Dry heat, in an oven." },
  { id: "toast", label: "Toast", group: "Heat", kind: "step", minutes: 3, summary: "Brown the outside only." },
  { id: "rest", label: "Rest", group: "Wait", kind: "step", minutes: 60, summary: "Cover it and leave it alone.", featured: true },
  { id: "cool", label: "Cool", group: "Wait", kind: "step", minutes: 20, summary: "On a rack, before slicing." },
  { id: "salt", label: "Salt", group: "Ingredients", kind: "ingredient", summary: "Starts a line of its own." },
  { id: "seeds", label: "Seeds", group: "Ingredients", kind: "ingredient", summary: "Starts a line of its own." },
]

const NOTES: Record<Kind, string> = {
  start: "Everything begins here", end: "Ready to serve", ingredient: "Goes into the mix", step: "One step", join: "Brings lines together",
}

function RecipeBoard({ initial = recipe, tidyOnAdd, insertOnWire }: {
  initial?: Recipe; tidyOnAdd?: boolean; insertOnWire?: WireBoardOptions<Recipe>["insertOnWire"]
}) {
  const board = useWireBoard<Recipe>({ initial, rules, nameOf: (card) => card.name, tidyOnAdd, insertOnWire })
  const [isAdding, setIsAdding] = React.useState(false)
  const reached = cardsReaching(board.wires, "table")
  const target = board.target

  const pick = (item: RecipeItem) => {
    board.add({ id: board.freshId(item.id), kind: item.kind, name: item.label, minutes: item.minutes })
    setIsAdding(false)
  }
  const setMinutes = (id: string, minutes: number) =>
    board.edit((made) => ({ ...made, cards: made.cards.map((card) => (card.id === id ? { ...card, minutes } : card)) }), `minutes:${id}`)

  return (
    <div className="flex h-[560px] flex-col gap-3" onKeyDown={wireBoardKeys(board)}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={!board.canUndo} onClick={board.undo}>Undo</Button>
        <Button variant="outline" disabled={!board.canRedo} onClick={board.redo}>Redo</Button>
        <Button variant="outline" onClick={board.tidy}>Tidy</Button>
        <Button
          onClick={() => {
            board.aim(null)
            setIsAdding(!isAdding)
          }}
        >
          Add a card
        </Button>
      </div>
      <WireBoardNote board={board}>Bread, from the bowl to the table.</WireBoardNote>
      <WireBoard
        board={board}
        label="Bread recipe"
        className="min-h-0 flex-1"
        onAim={() => setIsAdding(true)}
        wireNote={(_, isBack) => (isBack ? "again" : null)}
        panel={isAdding && (
          <WireBoardPanel title="Add a card" onClose={() => setIsAdding(false)}>
            <CardPicker
              items={pantry}
              onPick={pick}
              where={target
                ? `Goes between ${board.nameOf(target[0])} and ${board.nameOf(target[1])}.`
                : "Goes on the board without a wire. Press + on a wire to choose a place."}
            />
          </WireBoardPanel>
        )}
      >
        {board.cards.map((card) => (
          <WireCard key={card.id} id={card.id} width={card.kind === "join" ? 168 : 208} dimmed={!reached.has(card.id)}
            note={reached.has(card.id) ? NOTES[card.kind] : "Not wired to the table"}>
            {card.minutes !== undefined && (
              <Knob label="Time" unit="min" size="sm" min={0} max={120} step={1} digits={0} value={card.minutes}
                onChange={(minutes) => setMinutes(card.id, minutes)} onCommit={board.endGesture} />
            )}
          </WireCard>
        ))}
      </WireBoard>
    </div>
  )
}

export const Desktop: Story = { render: () => <RecipeBoard /> }

/** The board scrolls, and the picker covers it. */
export const Phone: Story = { render: () => <RecipeBoard />, globals: { viewport: { value: "mobile1" } } }

/** A wire that leads back is dashed, and runs under the cards. */
export const WithALoop: Story = {
  render: () => <RecipeBoard initial={{ ...recipe, wires: [...recipe.wires, ["knead1", "combine1"]] }} />,
}

/** With `tidyOnAdd={false}` a new card goes under its neighbours and nothing else moves. */
export const KeepsPlaces: Story = { render: () => <RecipeBoard tidyOnAdd={false} /> }

const withLoose: Recipe = {
  ...recipe,
  cards: [
    ...recipe.cards,
    { id: "rest1", kind: "step", name: "Rest", minutes: 60 },
    { id: "shape1", kind: "step", name: "Shape", minutes: 5 },
    { id: "seeds1", kind: "ingredient", name: "Seeds" },
  ],
}

/** Drag a loose card onto a wire: the wire lights, and the card goes into it. */
export const DropOnAWire: Story = { render: () => <RecipeBoard initial={withLoose} /> }

/** With `insertOnWire` an app decides: here nothing goes in after Bake, and Shape brings a Rest with it. */
export const OwnDropRule: Story = {
  render: () => (
    <RecipeBoard
      initial={withLoose}
      insertOnWire={(board, id, wire) => {
        if (wire[0] === "bake1") return null
        const change = insertCard(board, id, wire, rules)
        if (id !== "shape1") return change
        const rest: RecipeCard = { id: freshCardId(board.cards, "rest"), kind: "step", name: "Rest", minutes: 60 }
        return { ...change, board: addCard(change.board, rest, rules, [id, wire[1]]).board }
      }}
    />
  ),
}

export const Picker: Story = {
  render: () => {
    const [picked, setPicked] = React.useState("Nothing yet")
    return (
      <div className="max-w-xs">
        <CardPicker items={pantry} startGroup="Heat" onPick={(item) => setPicked(item.label)} where={`Picked: ${picked}`} />
      </div>
    )
  },
}
