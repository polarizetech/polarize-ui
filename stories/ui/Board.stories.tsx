import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import {
  Board, BoardAction, BoardCard, BoardEars, BoardFacts, BoardReadings, BoardTable, BoardWell,
} from "@/components/board"

/* Every signal here is synthetic. */

const meta: Meta = {
  title: "General UI/Workbench board",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A dotted page of cards joined by arrows, for a tool whose stages feed one another. The arrows follow the order of " +
          "the cards: straight along a row, bent to a new row, vertical when the cards stack on a narrow screen. The two ear " +
          "inks always come with a word (BoardEars, or a labelled reading).",
      },
    },
  },
}
export default meta
type Story = StoryObj

type Ears = { left: number[]; right: number[] }

const SAMPLES = 240
const WINDOW = 12

const decayingTone = (level: number, cycles: number) =>
  Array.from({ length: SAMPLES }, (_, i) => level * Math.exp((-2 * i) / SAMPLES) * Math.sin((2 * Math.PI * cycles * i) / SAMPLES))
const movingAverage = (signal: number[]) =>
  signal.map((_, i) => {
    const recent = signal.slice(Math.max(0, i - WINDOW + 1), i + 1)
    return recent.reduce((sum, value) => sum + value, 0) / recent.length
  })
const peak = (signal: number[]) => Math.max(...signal.map(Math.abs))
const rms = (signal: number[]) => Math.sqrt(signal.reduce((sum, value) => sum + value * value, 0) / signal.length)
const runningPeak = (signal: number[]) => signal.map((_, i) => peak(signal.slice(0, i + 1)))
const mapEars = (ears: Ears, change: (signal: number[]) => number[]): Ears => ({ left: change(ears.left), right: change(ears.right) })

const tracePoints = (signal: number[]) => signal.map((value, i) => `${i},${50 - 44 * value}`).join(" ")

function EarTraces({ ears, label }: { ears: Ears; label: string }) {
  return (
    <BoardWell label={label} viewBox={`0 0 ${SAMPLES} 100`} preserveAspectRatio="none">
      <line x1="0" x2={SAMPLES} y1="50" y2="50" stroke="var(--board-faint)" vectorEffect="non-scaling-stroke" />
      <polyline points={tracePoints(ears.right)} fill="none" stroke="var(--board-right)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <polyline points={tracePoints(ears.left)} fill="none" stroke="var(--board-left)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </BoardWell>
  )
}

function SignalBoard() {
  const [halved, setHalved] = React.useState(false)
  const level = halved ? 0.5 : 1
  const source: Ears = { left: decayingTone(level, 6), right: decayingTone(level * 0.7, 9) }
  const smoothed = mapEars(source, movingAverage)
  const held = mapEars(smoothed, runningPeak)
  const stages: [string, Ears][] = [["Source", source], ["Smooth", smoothed], ["Hold", held]]
  return (
    <Board title="Signal chain">
      <BoardCard title="Source" note="A synthetic tone for each ear"
        action={<BoardAction aria-pressed={halved} onClick={() => setHalved(!halved)}>Half level</BoardAction>}>
        <EarTraces ears={source} label="Left and right source tones, fading over time" />
        <BoardEars />
      </BoardCard>
      <BoardCard title="Smooth" note="A moving average of the source">
        <EarTraces ears={smoothed} label="Left and right tones after smoothing" />
        <BoardFacts rows={[["Window", `${WINDOW} samples`], ["Length", `${SAMPLES} samples`]]} />
      </BoardCard>
      <BoardCard title="Hold" note="The largest value so far">
        <EarTraces ears={held} label="Left and right running peaks" />
        <BoardReadings rows={[["Left", peak(held.left).toFixed(2)], ["Right", peak(held.right).toFixed(2)]]} />
      </BoardCard>
      <BoardCard wide title="Levels" note="RMS of each stage, as a share of full scale">
        <BoardTable columns={["Stage", "Left", "Right"]}
          rows={stages.map(([stage, ears]) => [stage, rms(ears.left).toFixed(3), rms(ears.right).toFixed(3)])} />
      </BoardCard>
      <BoardCard title="Output" note="What leaves the chain">
        <BoardFacts rows={[["Channels", "2"], ["Peak", Math.max(peak(held.left), peak(held.right)).toFixed(2)]]} />
      </BoardCard>
    </Board>
  )
}

export const Desktop: Story = { render: () => <SignalBoard /> }

/** One column, with vertical arrows. */
export const Phone: Story = { render: () => <SignalBoard />, globals: { viewport: { value: "mobile1" } } }
