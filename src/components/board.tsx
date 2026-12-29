/** The workbench board (board.css): cards joined by arrows that show signal flow. The arrows are board.js. */
import * as React from "react"
import { mountBoardLinks } from "../../board.js"
import { cn } from "../lib/utils"

export type BoardRow = [label: React.ReactNode, value: React.ReactNode]

/** A dotted page with a title and a grid of cards. `links` draws an arrow from each card to the next. */
export function Board({ title, links = true, className, children, ...p }: Omit<React.ComponentProps<"main">, "title"> & {
  title: React.ReactNode; links?: boolean
}) {
  const grid = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!links || !grid.current) return
    const mounted = mountBoardLinks(grid.current)
    return () => mounted.destroy()
  }, [links])
  return (
    <main className={cn("ui-board", className)} {...p}>
      <h1 className="ui-board__title">{title}</h1>
      <div ref={grid} className="ui-board__grid">{children}</div>
    </main>
  )
}

/** One stage. `action` sits at the top right (use BoardAction); `wide` spans two columns. */
export function BoardCard({ title, note, action, wide = false, className, children, ...p }: Omit<React.ComponentProps<"section">, "title"> & {
  title: React.ReactNode; note?: React.ReactNode; action?: React.ReactNode; wide?: boolean
}) {
  const headingId = React.useId()
  return (
    <section className={cn("ui-board__card", wide && "ui-board__card--wide", className)} aria-labelledby={headingId} {...p}>
      <div className="ui-board__head">
        <div className="ui-board__words">
          <h2 id={headingId} className="ui-board__heading">{title}</h2>
          {note != null && <p className="ui-board__note">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function BoardAction({ className, ...p }: React.ComponentProps<"button">) {
  return <button type="button" className={cn("ui-board__action", className)} {...p} />
}

/** The drawing area, as an SVG named by `label`. For a canvas, put the class `ui-board__well` on it. */
export function BoardWell({ label, className, ...p }: React.ComponentProps<"svg"> & { label: string }) {
  return <svg role="img" aria-label={label} className={cn("ui-board__well", className)} {...p} />
}

/** Labels beside their values, one a line. */
export function BoardFacts({ rows, className, ...p }: Omit<React.ComponentProps<"dl">, "children"> & { rows: BoardRow[] }) {
  return (
    <dl className={cn("ui-board__facts", className)} {...p}>
      {rows.map(([label, value], i) => <React.Fragment key={i}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}
    </dl>
  )
}

/** Labels above their values, side by side. */
export function BoardReadings({ rows, className, ...p }: Omit<React.ComponentProps<"dl">, "children"> & { rows: BoardRow[] }) {
  return (
    <dl className={cn("ui-board__readings", className)} {...p}>
      {rows.map(([label, value], i) => <div key={i}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}

/** A compact table with hairline rows. The first cell of each row is its label. */
export function BoardTable({ columns, rows, className, ...p }: Omit<React.ComponentProps<"table">, "children"> & {
  columns: React.ReactNode[]; rows: React.ReactNode[][]
}) {
  return (
    <table className={cn("ui-board__table", className)} {...p}>
      <thead><tr>{columns.map((column, i) => <th key={i} scope="col">{column}</th>)}</tr></thead>
      <tbody>
        {rows.map(([label, ...values], i) => (
          <tr key={i}><th scope="row">{label}</th>{values.map((value, j) => <td key={j}>{value}</td>)}</tr>
        ))}
      </tbody>
    </table>
  )
}

/** The key for the two ear inks. Each ink is always printed with its word. */
export function BoardEars({ left = "Left", right = "Right", className, ...p }: Omit<React.ComponentProps<"div">, "children"> & {
  left?: string; right?: string
}) {
  return (
    <div className={cn("ui-board__ears", className)} {...p}>
      <span className="ui-board__ear" data-ear="left">{left}</span>
      <span className="ui-board__ear" data-ear="right">{right}</span>
    </div>
  )
}
