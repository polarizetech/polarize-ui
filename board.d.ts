/** Types for board.js (a zero-build ES module; see the file header). */

export type BoardBox = { left: number; top: number; width: number; height: number }
export type BoardLinksHandle = { update(): void; destroy(): void }

/** SVG path data for the arrow from one card to the next: straight along a row, down (bent if off-centre) to a new row. */
export function linkPath(from: BoardBox, to: BoardBox): { line: string; head: string }
/** Draws an arrow between each pair of consecutive children of `grid` and keeps them in place as cards resize, come and go. */
export function mountBoardLinks(grid: HTMLElement): BoardLinksHandle
/** Mounts every `[data-ui-board-links]` grid under `root`. Runs by itself on page load. */
export function init(root?: ParentNode): BoardLinksHandle[]
