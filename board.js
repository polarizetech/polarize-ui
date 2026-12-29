/* Draws the arrows between consecutive cards of a .ui-board__grid (board.css).
   React: src/components/board.tsx, which mounts this module. */

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const LINKS_CLASS = 'ui-board__links';
const HEAD_LENGTH = 10;
const HEAD_HALF_WIDTH = 5;
const STRAIGHT_LINK_DROP = 104;

function straightLink(from, to) {
  const top = Math.max(from.top, to.top);
  const sharedHeight = Math.min(from.top + from.height, to.top + to.height) - top;
  const y = top + Math.min(STRAIGHT_LINK_DROP, sharedHeight / 2);
  const tip = to.left;
  const base = tip - HEAD_LENGTH;
  return {
    line: `M${from.left + from.width} ${y}H${base}`,
    head: `M${base} ${y - HEAD_HALF_WIDTH}L${tip} ${y}L${base} ${y + HEAD_HALF_WIDTH}Z`,
  };
}

function downwardLink(from, to) {
  const startX = from.left + from.width / 2;
  const endX = to.left + to.width / 2;
  const startY = from.top + from.height;
  const tip = to.top;
  const base = tip - HEAD_LENGTH;
  const isStacked = Math.abs(endX - startX) < 1;
  const bend = isStacked ? '' : `V${(startY + tip) / 2}H${endX}`;
  const x = isStacked ? startX : endX;
  return {
    line: `M${startX} ${startY}${bend}V${base}`,
    head: `M${x - HEAD_HALF_WIDTH} ${base}L${x} ${tip}L${x + HEAD_HALF_WIDTH} ${base}Z`,
  };
}

export function linkPath(from, to) {
  const isOnNextRow = to.top >= from.top + from.height;
  return isOnNextRow ? downwardLink(from, to) : straightLink(from, to);
}

function createSvg(tag, attributes) {
  const element = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

const boxOf = (card) => ({ left: card.offsetLeft, top: card.offsetTop, width: card.offsetWidth, height: card.offsetHeight });

export function mountBoardLinks(grid) {
  const overlay = createSvg('svg', { class: LINKS_CLASS, 'aria-hidden': 'true' });
  grid.append(overlay);
  const cards = () => [...grid.children].filter((child) => child !== overlay);

  const update = () => {
    const boxes = cards().filter((card) => card.offsetWidth > 0).map(boxOf);
    const shapes = boxes.slice(1).flatMap((box, index) => {
      const { line, head } = linkPath(boxes[index], box);
      return [createSvg('path', { class: 'ui-board__link', d: line }), createSvg('path', { class: 'ui-board__link-head', d: head })];
    });
    overlay.replaceChildren(...shapes);
  };

  const resizes = new ResizeObserver(update);
  const observeCards = () => {
    resizes.disconnect();
    resizes.observe(grid);
    for (const card of cards()) resizes.observe(card);
    update();
  };
  const cardChanges = new MutationObserver(observeCards);
  observeCards();
  cardChanges.observe(grid, { childList: true });

  return {
    update,
    destroy() {
      resizes.disconnect();
      cardChanges.disconnect();
      overlay.remove();
    },
  };
}

export function init(root = document) {
  return [...root.querySelectorAll('[data-ui-board-links]')]
    .filter((grid) => !grid.querySelector(`:scope > .${LINKS_CLASS}`))
    .map(mountBoardLinks);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
}
