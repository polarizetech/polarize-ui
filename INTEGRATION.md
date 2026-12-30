# INTEGRATION.md — wiring a project into `design/`

Two files to link, one server route to add, then write markup against the
classes. No build step, no npm, no network.

The worked example is **`tuning-forks/`** — copy from there.

---

## 1. Serve the folder

Same allow-list pattern as `sound-fx` (never a directory mount):

```python
DESIGN = (APP_DIR.parent / "design").resolve()
DESIGN_PUBLIC = {
    "/design/design.css":  DESIGN / "design.css",
    "/design/design.js":   DESIGN / "design.js",
    "/design/tokens.json": DESIGN / "tokens.json",
    "/design/trajectory3d.js": DESIGN / "trajectory3d.js",   # only if you draw a 3-D path (section 5)
    "/design/network3d.js": DESIGN / "network3d.js",         # only if you draw a spatial network (section 5)
    # The UI font is a SYSTEM STACK -- nothing to serve. These two are the
    # optional serif (Literata), needed only if your project asks for
    # var(--font-serif). Serve them or don't; design.css degrades to Georgia.
    "/design/fonts/literata-normal-variable.woff2": DESIGN / "fonts" / "literata-normal-variable.woff2",
    "/design/fonts/literata-italic-400.woff2":      DESIGN / "fonts" / "literata-italic-400.woff2",
    "/design/icons/polarize-icons.svg": DESIGN / "icons" / "polarize-icons.svg",
}

def translate_path(self, path):
    clean = path.split("?", 1)[0].split("#", 1)[0]
    for prefix in ("/my-app", ""):            # tailscale may or may not strip the mount
        key = clean[len(prefix):] if prefix and clean.startswith(prefix) else clean
        if key in DESIGN_PUBLIC:
            return str(DESIGN_PUBLIC[key])
    return super().translate_path(path)
```

Treat it as an optional sibling — someone may have checked your project out
alone. If `design.css` 404s the app must still work, just unstyled. The two
font files and the icon sprite are only fetched when `design.css` actually
needs them (a `@font-face` `src`, or your own `<use href="design/icons/...">`)
— they don't need special-casing beyond being in the allow-list above.

## 2. Link it

```html
<link rel="stylesheet" href="design/design.css">
<script type="module" src="design/design.js"></script>
...
<body class="ui">
```

`design.js` is a module and is safe to load in `<head>`; it defines the elements
and creates the drawer on demand.

**Theme.** Nothing else needed. There is one theme, **Polarize warm dark**
(2026-11-24), and every page gets it. There is no light theme, no
`prefers-color-scheme` switch and no toggle. `data-theme="polarize"` still works;
any other `data-theme` value is ignored and renders warm dark.

## 3. Markup

```html
<header class="ui-header">
  <h1>Tuning <em>Forks</em> — what this is</h1>
  <div class="ui-lede">One sentence. The paragraph goes in a note.</div>
</header>

<nav class="ui-tabs" id="tabs">
  <button data-tab="one" aria-selected="true">One</button>
</nav>

<main class="ui-wrap">
  <section class="ui-card">
    <h2>Panel title</h2>
    <div class="ui-row">
      <label class="ui-field">Distance<input type="range"></label>
      <button class="ui-btn ui-btn--primary">Play</button>
    </div>
  </section>
</main>
```

| Need | Use |
|---|---|
| panel | `.ui-card` (+ `<h2>`) |
| horizontal controls | `.ui-row`, `.ui-field` |
| buttons | `.ui-btn`, `+ --primary`, `+ --ghost`, `aria-pressed` for toggles |
| tables | `table.ui-table`, wrapped in `.ui-scroll-x` if wide |
| small print | `.ui-note` |
| numbers | `.ui-mono`, `.ui-stat`, `.ui-hero` |
| a measured value | `.ui-measured` |
| a modelled value | `.ui-predicted` |
| coloured left rule | `.ui-rule .ui-rule--refuted` (or `--measured`, `--spec`, …) |
| section label | `.ui-eyebrow` |
| icon | `<svg class="ui-icon"><use href="#ph-play"/></svg>` — a LOCAL fragment; `design.js` inlines the sprite into the document for you, so never point `href` at the file path (cross-document SVG `<use>` is unreliable, verified) |
| waveform | `.ui-waveform` (see `tokens.json` `audio.waveform` for the SVG-path convention) |
| spectrogram | `.ui-spectrogram` (canvas well; you draw the ramp) |
| region marker | `.ui-region-marker` (+ `data-kind="attention"` for the clay variant) |
| transport row | `.ui-transport` → `.ui-transport__play`, `__btn`, `__time` |
| live-recording dot | `.ui-live-dot` |
| audio-ink tag | `.ui-tag--clay` / `--ochre` / `--lichen` (never a tier colour — see CLAUDE.md) |

Audio-ink colours (`--clay`, `--ochre`, `--lichen`, and their tint/hover/press
steps) are always defined, since Polarize is the only theme.

## 4. The part that matters: hide the prose

**Before** — the pattern to stop writing:

```html
<p class="note">MODELLED, not measured. Real tines are never identical and a
struck fork audibly warbles; 0.0009 gives about 0.23 Hz of beating on a 256 Hz
fork. The number was chosen by ear. DO NOT read this as the cause of the big
wah-wah you get waving a fork past your ear — that is the quadrupole lobe
pattern, it is tier A, and it is modelled separately.</p>
```

**After** — the badge stays, the essay moves:

```html
Tine mistune <ui-tier tier="MODELLED"></ui-tier>
<ui-note title="Tine mistune" section="Realism layers" tier="MODELLED">
  <p>Real tines are never identical and a struck fork audibly warbles; 0.0009
  gives about 0.23 Hz of beating on a 256 Hz fork. The number was chosen by ear.</p>
  <p>Do <b>not</b> read this as the cause of the big wah-wah you get waving a fork
  past your ear — that is the quadrupole lobe pattern, it is tier A, and it is
  modelled separately.</p>
</ui-note>
```

That renders as `Tine mistune ◇MODELLED ⓘ`. The badge is unmissable; the marker
opens the drawer at that entry.

> **Never wrap a `<ui-note>` in a `<p>`.** The HTML parser auto-closes a `<p>` the
> moment a block element appears inside it, so the note's `<p>` children are
> hoisted *out* of the component before it can collapse them — and the
> disclaimer renders in full, which is the one failure this system exists to
> prevent. Use a `<div>`. This bit us once, in a header lede, on 2026-08-01; the
> project's own `dev_check.py` now greps for it.

- `section` groups entries in the drawer and builds its table of contents. Use a
  few stable sections, not one per note.
- `tier` is optional and repeats the badge inside the drawer entry.
- Body is ordinary HTML.

**A one-line hint on any element** — no drawer entry, tooltip only:

```html
<span data-doc="kr &lt; 1 means the near field: four lobes, not two.">near field</span>
```

**From script**, for text that arrives from an API:

```js
import { addDoc, marker } from './design/design.js';
const a = addDoc({ title: r.id, section: 'Refuted', tier: 'REFUTED', body: `<p>${r.reason}</p>` });
el.appendChild(marker(a, { family: 'refuted' }));
```

## 5. Charts

```js
import { seriesColors } from './design/design.js';
```

Fixed order, never cycled. **Cap at three** for scatter / bubble / small
multiples — only the first three slots clear the all-pairs colour-blindness
floors; past three, fold to "Other" or facet. Never use a tier colour for a
series, or a series colour for a tier.

### A path through three dimensions: `trajectory3d.js`

A phase portrait or state-space trajectory with a marker at the current time, on a plain 2-D
canvas. No dependencies. Add it to the allow-list in section 1, then:

```html
<div id="path"></div>
<script type="module">
  import { mountTrajectory3D } from './design/trajectory3d.js';
  const view = mountTrajectory3D(document.getElementById('path'), {
    paths: [{ points: [[x, y, z], /* ... */], label: 'PCA' }],
    duration: 10,              // seconds the points span, evenly spaced
    axes: ['PC 1', 'PC 2', 'PC 3'],
    trail: 1,                  // seconds before the marker drawn heavier
    height: 360,               // CSS pixels; the width is the host's
    label: 'Population activity as a path through its first three components',
  });
  video.addEventListener('timeupdate', () => view.setTime(video.currentTime));
</script>
```

| Handle | |
|---|---|
| `setTime(seconds)` | moves the marker; the part already played is drawn stronger, the last `trail` seconds heaviest |
| `update({...})` | new options or data, same view angle |
| `show(index)` | which of `paths` is drawn. One at a time |
| `resetView()` | back to the starting angle and zoom |
| `destroy()` | removes the canvas and its observers |

It returns `null` when a 2-D canvas is unavailable. Types are in `trajectory3d.d.ts`.

**Input.** Drag turns it, a two-finger pinch or Ctrl/Cmd-scroll zooms, and the arrow keys and
`+`/`-` do the same when the canvas has focus. A plain scroll is left to the page. The canvas
takes every touch that starts on it (`touch-action: none`), so on a phone leave some page beside
or below it to scroll by, and keep `height` under the viewport's.

**What it does not say. Put these next to it, not in a drawer:**

- Each path is centred and scaled to fill the view **on its own**, one scale for all three axes.
  Shapes are true. Sizes of two paths are not comparable, and the axes have no units or ticks.
- Points are taken as evenly spaced over `duration`. Resample first if yours are not.
- Axes are right-handed (x right, y up, z toward you at the starting yaw of zero). A left-handed
  frame, such as north, east, up, is drawn mirrored and turns the wrong way.
- A trajectory is a way to draw a signal. It is not by itself a measurement of anything, so the
  tier badge for whatever produced the points belongs beside it.

**Colour** is read from the host: `--foreground`, `--muted-foreground`, `--series-1` (the path),
`--series-4` (the marker) and `--font-mono`, so it follows the theme and is redrawn when the theme
changes. On a page that loads the React theme instead of `design.css` it uses `--chart-1` and
`--chart-4`. A React project that wants units, ticks and hover values should use `Trajectory3D`
from `@polarizetech/polarize-ui/react`, which is a different, fuller view.

### A spatial node-link network: `network3d.js`

Use this for a standard network whose nodes already have 3-D positions. The component renders
the supplied visual state; it does not calculate layout, connectivity or activity.

```html
<div id="network"></div>
<script type="module">
  import { mountNetwork3D } from './design/network3d.js';
  const view = mountNetwork3D(document.getElementById('network'), {
    nodes: [{ position: [0, 0, 0], intensity: .8, radius: 5, rings: 1 }],
    edges: [], axes: ['x', 'y', 'z'], height: 420,
    label: 'Modelled spatial network',
  });
  view.update({ nodes, edges }); // preserve the current view while data change
</script>
```

Drag or pinch to orbit and zoom; arrow keys and `+`/`-` work when focused. Plain-wheel zoom is
off by default so the page can scroll. Set `wheelZoom: true` only when the surrounding interface
clearly says that the wheel controls the view. Positions are centred and scaled together, with no
units or ticks. `intensity`, `rings`, edge `width` and edge `marker` are display encodings supplied
by the caller and must be explained beside the view. Types are in `network3d.d.ts`.

## 6. Controls: knobs, faders, timelines (`controls.css` + `controls.js`)

Hardware-style controls for audio and instrument interfaces. Link the layer after
`design.css`, and the module once:

```html
<link rel="stylesheet" href="design/design.css">
<link rel="stylesheet" href="design/controls.css">
<script type="module" src="design/controls.js"></script>
```

Add both files to the server's allow-list (§ 1).

**No range sliders.** A continuous value is a **knob** (`.ui-knob`). `design.js` wraps any bare
`<input type="range">` in a knob and loads `controls.js` and `controls.css` from the design
folder, so serve those two files wherever `design.js` is served. The fader forms below stay for
existing consumers; new work uses the knob.

A fader or knob is a **native range input**
inside a marked element; without the script it still works from the keyboard and a screen
reader, and with it it is drawn as hardware:

```html
<div class="ui-control">
  <div class="ui-control__head">
    <label class="ui-control__name" for="itd">ITD</label>
    <button type="button" class="ui-control__value"></button>   <!-- the value is printed here; tap to type one -->
  </div>
  <div class="ui-fader ui-fader--ribbon" data-ui-control
       data-unit="µs" data-digits="0" data-signed data-detents="0" data-mark="-40" data-mark-label="me −40">
    <input id="itd" type="range" min="-660" max="660" step="1" value="120">
  </div>
  <div class="ui-control__range"><span>−660 µs</span><span class="ui-control__max">+660 µs max</span></div>
</div>
```

| Attribute | |
|---|---|
| `data-scale="log"` | log travel (rates, frequencies); min must be above 0 |
| `data-detents="0,40"` | values a drag snaps to; PageUp / PageDown jump between them |
| `data-mark="-40"` + `data-mark-label` | the person's own value, drawn in the human ink (ochre) and also a detent |
| `data-unit`, `data-digits`, `data-signed` | how the value is printed; a number always carries its unit |
| `data-ticks="10"` | minor ticks across the travel |
| `.ui-fader--vertical`, `.ui-fader--ribbon`, `.ui-knob` (`--sm`, `--lg`) | the other forms |
| `data-ui-hold` on a `.ui-hold` button | switches on only after a held press, off with a tap |
| `data-ui-toggle` on a `.ui-toggle` button | an on/off switch: `<button type="button" class="ui-toggle" data-ui-toggle aria-pressed="true"><span class="ui-toggle__track"><span class="ui-toggle__thumb"></span></span>Label</button>`; flips with a click and fires `change`. React: `Toggle` |

**Fine adjust**: drag away from the control's axis and the gain falls, down to 1/20.
**Numeric entry**: tap the printed value, or long-press the control. **Hard limits** are
never applied silently: the end-stops are always drawn, the limits are printed under the
control, and the shell gets `data-at-limit` while the value sits on one.

**Haptics.** Every crossed detent dispatches a bubbling **`ui-detent`** event, detail
`{ value, index, kind }`. `navigator.vibrate` is called where it exists, which is not iOS. In
a native shell around a WKWebView, listen for the event and fire the platform's feedback:

```js
document.addEventListener('ui-detent', (e) => window.webkit?.messageHandlers?.haptic?.postMessage(e.detail.kind));
```

**Three SVG views**, each a mount function returning `{ update, destroy }` plus a way to move
time. Nothing animates by itself (no `requestAnimationFrame`, which stops in a hidden tab):
the caller calls `setTime` / `setPhase` from its own clock.

```js
import { mountTimeline, mountLane, mountPanner } from './design/controls.js'
const scenes = [{ label: 'Settle', hold: 360, transition: 0 }, { label: 'Drift', hold: 480, transition: 90 }]
const tl = mountTimeline(host, { scenes, selected: 1, editable: true, curves: [{ label: 'rate', values: [9.7, 6.5] }],
                                 onChange: (e) => save(e.scenes) })
tl.setTime(seconds)
mountLane(laneHost, { scenes, values: [9.7, 6.5], domain: [0.5, 45], scale: 'log', unit: 'Hz', notches: [8, 40], editable: true })
mountPanner(padHost, { azimuth: 60, distance: 1.6, path: 'orbit', onChange: ({ azimuth, distance }) => … }).setPhase(0.25)
```

A scene's `transition` is the glide **into** it and comes before its hold. Edits are applied
by the view itself and then reported, so a page can ignore `onChange` and still work; a
controlled caller passes the new state back with `update()`. The pure functions behind them
(`layoutScenes`, `valueAt`, `pathPoint`, `snap`, `fineGain`, …) are exported for a page that
needs the same arithmetic, e.g. a "now" readout of a value mid-glide.

The other pieces are CSS only: `.ui-tag--linked`, `.ui-delta`, `.ui-sync[data-state]`,
`.ui-glide`, `.ui-meter`, `.ui-strip`, `.ui-hazard`, `<dialog class="ui-sheet">` (a bottom
sheet: open it with `showModal()`), `.ui-tabbar` and `.ui-night`. In React they are
`Fader`, `Knob`, `LinkedValue`, `Delta`, `SyncPill`, `Glide`, `Meter`, `ChannelStrip`,
`Hazard`, `HoldButton`, `SceneTimeline`, `AutomationLane`, `Panner`, `TabBar`, `NightView`,
`SegmentedButtons`, `Gauge`, `Keyboard`, `KeyLane` and `Popover`;
the shadcn `Sheet` with `side="bottom"` stands in for the dialog. React gets the Polarize theme
from `theme.css` with no class or stamp.

**For instruments: segmented, gauge, keyboard, key lane, popover.** A segmented control is a
group of `.ui-btn` buttons, one pressed:

```html
<div role="group" aria-label="Mode" class="ui-segmented">
  <button type="button" class="ui-btn" aria-pressed="true">Scene</button>
  <button type="button" class="ui-btn" aria-pressed="false">Hold</button>
</div>
```

`.ui-segmented` (design.css, pressed in the brand colour) is the instrument control; the filter panel's `.ui-seg` (publication.css, `Segmented` in React) is unchanged.

A gauge is one magnitude as a bar. `--value` is 0…1 of the scale, set by the caller;
`data-state="empty"` hatches the track and hides the fill, and `data-state="off"` dims it:

```html
<div class="ui-gauge" style="--value: .58">
  <div class="ui-gauge__head">
    <span class="ui-label">Level</span>
    <span class="ui-gauge__num">23 <small>dB</small></span>
  </div>
  <div class="ui-gauge__track" role="meter" aria-label="Level" aria-valuemin="0" aria-valuemax="40" aria-valuenow="23">
    <span class="ui-gauge__fill"></span>
  </div>
  <div class="ui-gauge__scale" aria-hidden="true"><span>0</span><span>20</span><span>40</span></div>
</div>
```

A popover is a `.ui-popover` on a native `[popover]` element, opened by a button's `popovertarget`:

```html
<button type="button" popovertarget="gain">Gain</button>
<div id="gain" popover="auto" role="dialog" aria-label="Gain" class="ui-popover">…</div>
```

The keyboard and the key lane are built by script on an empty host:

```js
mountKeyboard(host, { low: 48, high: 84, disabled: { 49: 'reason' }, onNote: (midi, on) => … })
mountKeyLane(laneHost, { kind: 'chips', chips: [{ low: 48, high: 59, text: 'A', here: true }] })
```

`.ui-gauge` and `.ui-keylane` are new names because `.ui-meter` and `.ui-lane` already mean the
level meter and the automation lane. A span on a key lane is drawn in the human ink, not in a
tier colour.

**The inks.** Clay is signal and action, ochre is what a person placed or owns, lichen is
machine state. `controls.css` still reads them with fallbacks, so a page that loads it without
`design.css` falls back to the brand colour and plain ink. A limit is never drawn in a tier
colour: the epistemic palette is reserved for evidence.

## 7. Workbench board: cards joined by arrows (`board.css` + `board.js`)

A dotted page of cards for a tool whose stages feed one another. Link the layer after
`design.css`, and the module once. Add both files to the server's allow-list (§ 1).

```html
<link rel="stylesheet" href="design/design.css">
<link rel="stylesheet" href="design/board.css">
<script type="module" src="design/board.js"></script>

<main class="ui-board">
  <h1 class="ui-board__title">Signal chain</h1>
  <div class="ui-board__grid" data-ui-board-links>
    <section class="ui-board__card" aria-labelledby="source">
      <div class="ui-board__head">
        <div class="ui-board__words">
          <h2 class="ui-board__heading" id="source">Source</h2>
          <p class="ui-board__note">A tone for each ear</p>
        </div>
        <button type="button" class="ui-board__action">Reset</button>
      </div>
      <canvas class="ui-board__well" role="img" aria-label="Left and right tones"></canvas>
      <div class="ui-board__ears">
        <span class="ui-board__ear" data-ear="left">Left</span>
        <span class="ui-board__ear" data-ear="right">Right</span>
      </div>
    </section>
    <section class="ui-board__card ui-board__card--wide">…</section>
  </div>
</main>
```

| | |
|---|---|
| `.ui-board__card--wide` | spans two columns |
| `.ui-board__well` | the dark drawing area, on a `<canvas>` or `<svg>` |
| `.ui-board__facts` | a `<dl>` with each label beside its value |
| `.ui-board__readings` | a `<dl>` of `<div><dt><dd></div>` groups, each label above its value |
| `.ui-board__table` | a compact table with hairline rows; the first cell of a row is its `<th scope="row">` |
| `.ui-board__ear[data-ear]` | the key for an ear ink |

**Arrows.** `data-ui-board-links` draws an arrow from each card to the next, in document order:
straight along a row, bent to a new row, vertical when the cards stack (below 1000px). They follow
the cards as they resize, come and go. Leave the attribute out for a board with no flow. For a grid
built by script, call `mountBoardLinks(grid)`, which returns `{ update, destroy }`. The arrows are
hidden from screen readers, so the order of the cards has to make sense by itself.

**Ear inks.** Draw the left ear in `--board-left` and the right in `--board-right`, and always print
the words Left and Right beside them. `--board-faint` is for axes and guides.

**React.** `Board`, `BoardCard`, `BoardAction`, `BoardWell`, `BoardFacts`, `BoardReadings`,
`BoardTable` and `BoardEars` render the same classes and mount the same arrows.

## 8. Wire board: cards to move and wire together (React, `wireboard.css`)

For a tool whose steps a person arranges. `theme.css` already imports `wireboard.css`. The cards hold
whatever you like, and the rules are options:

```tsx
import {
  CardPicker, WireBoard, WireBoardNote, WireBoardPanel, WireCard, useWireBoard, wireBoardKeys,
  type WireBoardCard, type WireBoardState,
} from "@polarizetech/polarize-ui/react"

type Step = WireBoardCard & { kind: "start" | "step" | "join" | "end"; name: string }
type Plan = WireBoardState<Step>

const board = useWireBoard<Plan>({
  initial: { cards, wires: [["start", "mix1"], ["mix1", "end"]] },
  nameOf: (card) => card.name,
  rules: {
    wiresInto: (card) => (card.kind === "join" ? "many" : card.kind === "start" ? "none" : "one"),
    wiresOut: (card) => card.kind !== "end",
    isFixed: (card) => card.kind === "start" || card.kind === "end",
    makeJoin: (freshId) => ({ id: freshId("mix"), kind: "join", name: "Mix" }),
  },
})

<div onKeyDown={wireBoardKeys(board)}>
  <button onClick={board.undo} disabled={!board.canUndo}>Undo</button>
  <WireBoardNote board={board} />
  <WireBoard board={board} label="Plan" style={{ height: 600 }} onAim={() => setIsAdding(true)}
    panel={isAdding && (
      <WireBoardPanel title="Add a card" onClose={() => setIsAdding(false)}>
        <CardPicker items={items} onPick={(item) => board.add({ id: board.freshId(item.id), kind: "step", name: item.label })} />
      </WireBoardPanel>
    )}>
    {board.cards.map((card) => <WireCard key={card.id} id={card.id}>…</WireCard>)}
  </WireBoard>
</div>
```

| | |
|---|---|
| `at` | a card's place. Leave it out and the board is tidied once the cards are measured. |
| `board.add(card, onWire?)` | goes on `onWire`, else on the wire whose + was pressed (`board.target`), else on its own. A card that takes no wire is joined in with `makeJoin`. |
| dropping a card on a wire | a card with no wires goes into the wire it is dropped on, as `board.add` would put it there. A wired or fixed card only moves. The move and the insertion are one undo step. `board.insert(id, wire)` does the same, and `board.canInsert(id, wire)` says whether it can. |
| `insertOnWire: (board, id, wire) => …` | your own rule for that: return a `{ board, outcome }`, for example to bring other cards along, or `null` to refuse. It also runs during a drag, to light the wire, so keep it free of side effects. `() => null` turns dropping off. |
| `board.remove(id)` | rejoins what fed the card to what it fed. |
| `board.edit(change, gesture?)` | any other change to a card or to your own fields on the board, on the same undo history. Edits with the same `gesture` are one step until `board.endGesture()`. |
| `tidyOnAdd: false` | a new card goes under its neighbours, a dropped one stays where it was dropped, and nothing else moves. |
| `describe` | your own words for what happened. |
| `cardsReaching(wires, id)` | the cards that lead to one card, for `dimmed`. |

**By keyboard.** Every dot, + and × is a named button. A card's grip takes the arrow keys (Shift for a
longer step). To put a loose card into a wire, press the dot on its right, then + on the wire. Delete removes the selected card or wire, Escape drops a wire being started, and Ctrl+Z or
Cmd+Z undoes. `WireBoard` handles these itself; add `wireBoardKeys(board)` to an element around your
toolbar so they work from there too.

**Without the components.** `connectCards`, `addCard`, `insertCard`, `removeCard`, `tidyLayout` and the rest are plain
functions on `{ cards, wires }`, and `useHistory` is undo and redo for any value.

For fixed cards in a grid, use § 7.

## 9. Check it

```bash
python3 design/dev_check.py
```

And in your project's own `dev_check.py`, assert the two rules that travel with
the design system rather than with any one app:

```python
html = (HERE / "index.html").read_text()
ok("no inline :root palette -- the tokens are the source",
   ":root{" not in html.replace(" ", ""))
ok("measured and predicted never share styling",
   "ui-measured" in html or "ui-measured" in (HERE / "ui.js").read_text())
```

---

## The rule, once more

**A label may never be hidden. Its explanation must be.**

If you find yourself putting a tier badge inside a `<ui-note>`, stop — that is
backwards, and it is the one way to use this system that makes a project less
honest than it was before.

---

## The Instrument type roles (2026-08-19 default)

Three roles, and keeping them separate is the whole point. Use the classes; you do not have to
adopt the colour theme to get the type.

```html
<p class="ui-label ui-label--accent">DIY bench · n-of-1 · not yet run</p>
<h1 class="ui-display ui-display--1">Attend to Send</h1>
<p class="ui-standfirst">One sentence saying what this page is for.</p>
<p>Running text. Inter, 14px, at a comfortable measure.</p>

<h2 class="ui-display ui-display--2">A section</h2>
<p class="ui-label">An uppercase mono kicker under it</p>
```

| Class | Role |
|---|---|
| `.ui-display--1` | page title — fluid, `clamp(2.3rem, 6vw, 3.4rem)` |
| `.ui-display--2` | section heading |
| `.ui-display--3` | sub-section |
| `.ui-label` | uppercase mono eyebrow/kicker; `--accent` modifier tints it |
| `.ui-standfirst` | the subtitle — one step above body, **not** a second heading |
| `.ui-readout` | measured figures in tabular mono, with a caption under each |

**Do not set `--font-display` on body copy.** Instrument Serif has no optical-size axis and goes
spindly below ~20px. If you want a serif for *running* text, that is `--font-serif` (Literata,
which does have an opsz axis).

### Measured figures

```html
<dl class="ui-readout">
  <div><dt>Sample rate</dt><dd>250.0 Hz<small>measured from timestamps</small></dd></div>
  <div><dt>Mains pickup</dt><dd>+32.2 dB<small>60 Hz, p = 2e-26</small></dd></div>
</dl>
```

Values are mono and `tabular-nums`, so columns of digits line up. The `<small>` says where the
number came from — which is the repo's standing habit, not decoration.

### Older looks were removed

The `light`, `dark` (slate), `instrument`, `instrument-dark`, `fieldguide` and
`fieldguide-dark` themes were removed on 2026-11-24. A page that stamps one of them now
renders Polarize warm dark. Pin a release from before that date to keep one.

---

## Two things that bit every project on 2026-08-19 — copy this, do not hand-roll it

### 1. Serve `fonts/` by PREFIX, never by name

The original snippet listed Literata's two files literally. The moment the shared system gained the
Instrument triad, every project 404'd the new faces and **silently fell back to a system font** —
invisible until you look at a screenshot and wonder why the headings are wrong.

```python
def _design_font(key):
    """Any self-hosted face under design/fonts/. Constrained, not a directory mount:
    one fixed directory, .woff2 only, basename only — no traversal."""
    name = key[len("/design/fonts/"):]
    if "/" in name or ".." in name or not name.endswith(".woff2"):
        return None
    f = (DESIGN / "fonts" / name).resolve()
    return str(f) if f.is_file() and f.parent == (DESIGN / "fonts").resolve() else None

# inside translate_path, after the DESIGN_PUBLIC lookup:
if key.startswith("/design/fonts/"):
    hit = _design_font(key)
    if hit:
        return hit
```

A new face in the shared system then reaches every project with no per-project edit, which is the
entire point of a shared system.

### 2. Serve design assets `no-store`

Without this the browser holds the previous `design.css` indefinitely, so **a change in
`tools/design` reaches no project until someone hard-reloads** — and the failure is invisible: the
page renders with the old rules and the new classes simply do nothing.

```python
def end_headers(self):
    path = self.path.split("?", 1)[0]
    if path.startswith("/design/") or path.endswith((".css", ".js", ".html")):
        self.send_header("Cache-Control", "no-store")
    super().end_headers()
```

### 3. Keep `app.css` to LAYOUT only

The reference implementation is `falsify/attention-at-a-site/app.css`, whose rule is: **no hex colours,
no `font-family`, no `font-size` literals.** Everything takes a token. That is what lets a change
here reach a project without touching it — and a project whose own CSS sets `h1 { font-family: … }`
will silently override the shared display face.

### 4. Style `body.ui`, not `body`

`design.css` styles **`body.ui`** — specificity (0,1,1), which beats a bare `body` (0,0,1)
*regardless of file order*. A project that writes

```css
body { max-width: 62rem; margin: 0 auto; padding: 2rem; }   /* ← margin is IGNORED */
```

loses the centring to the shared `body.ui { margin: 0 }` and ends up pinned to the left edge.
Match the specificity:

```css
body.ui { max-width: var(--content-max); margin: 0 auto; padding: var(--space-6) var(--space-5); }
```

### 5. An undefined token is SILENT, and takes its whole declaration with it

```css
padding: var(--space-6) var(--space-5) var(--space-9);   /* --space-9 did not exist */
```

That is not "two-thirds of a padding" — an unresolvable `var()` invalidates the **entire**
declaration at computed-value time, so the element got **no padding at all**, and nothing was
reported anywhere. `tools/dev_check.py` now scans every project's CSS for tokens that
`design.css` does not define and that have no fallback, and fails on them. If you genuinely want a
value the system does not have, either add it to `tokens.json` (preferred — other projects will
want it too) or give it a fallback: `var(--space-9, 96px)`.

The scale currently runs `--space-1` (4px) through `--space-9` (96px). 8 and 9 were added on
2026-08-19 precisely because a consumer reached for them and got silence.
