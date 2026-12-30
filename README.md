# polarize-ui

**[Live Storybook →](https://polarizetech.github.io/polarize-ui/)** · [Releases](https://github.com/polarizetech/polarize-ui/releases)

The design system behind [Polarize](https://polarize.tech)'s research tools. It is built for
interfaces that show scientific data honestly: every measured, modelled or speculative value
carries a label, and the label can never be hidden.

> **A label may never be hidden. Its explanation must be.**

It comes in two forms that share one set of tokens:

- **Zero-build CSS + custom elements** — link a stylesheet, no npm, no bundler.
- **React** — shadcn/ui components on the same theme, plus publication layouts, evidence
  badges and [visx](https://visx.airbnb.tech/) charts.

How we choose and judge a view for scientific data (the question first, five things every view states, forms for common data, simulation views, demo-data rules): **[`METHOD.md`](METHOD.md)**.

## What is in it

### Science: the charts and analysis views (the point of the library)

| | |
|---|---|
| **Charts** | `LineChart`, `BarChart`, `ScatterPlot` (least-squares fit with a labelled 95% confidence or prediction band, fitted only over the measured range, with n, slope interval, r, R² and p printed; `linearFit()` gives the same numbers without the chart). A threshold is drawn on the axes it judges, a log axis says so in its label, thinning a trace for display is printed on the panel, and a shared or independent y-scale across panels is declared. |
| **Signals** | `Comodulogram` + `computeComodulogram()`: phase–amplitude coupling (Tort MI) with a family-wise surrogate threshold, significant cells outlined, and unresolvable cells hatched instead of shown as zero. `Heatmap` (spectrograms, time–frequency maps) on a one-hue magnitude ramp with a colour bar, hover readout, and counted clipping. `Waveform` with marked regions. |
| **Statistics** | `NullDistribution` and `nullTest()`: an observed statistic against its surrogate or permutation null, with the permutation p printed with its count, z beside it, and a warning when p is at its floor. |
| **Evidence** | `Tier` (a MEASURED / PREDICTED / REFUTED badge that can't be hidden), `Value` (measured and predicted never styled alike), `Readout` (figures with their source), and `Note` + `DocsProvider` (explanations in a drawer). |

Source: `src/science/`. Every view is in the [live Storybook](https://polarizetech.github.io/polarize-ui/) under **Science**.

### General UI

| | |
|---|---|
| `tokens.json` | The single source of truth: colour, type, spacing, the tier ladder, a colour-blind-validated categorical palette and a one-hue sequential ramp. |
| `design.css` + `design.js` | The zero-build form, generated from the tokens: link it and set `<body class="ui">`. Custom elements: `<ui-tier>`, `<ui-note>`, `<ui-docs>`. |
| Navbar | `.ui-navbar` (React `Navbar`): a 44px sticky bar that slides away while scrolling down and returns on scroll up (`data-autohide`). Below 768px the items fold into a menu and `.ui-navbar__wide` content is hidden. |
| Dashboard frames | `.ui-kpis`, `.ui-panels` (stacked panels on one gutter), `.ui-strip` (category strip with legend), `.ui-events` (event cards), `.ui-pcell` (p-value cell), `.ui-disclosure`. The frame and type only; marks are drawn by the caller. React versions in `components/dashboard`. |
| `publication.css` | Layouts for a research blog: sidebar shell, post list, article, prose, source cards, citations, claims, references, pager, footer. React versions render the same classes. |
| `landing.css` | A lab's front door: top bar, hero, section heads, process steps, project features, repository cards, a changelog feed, article and story cards, archival plates, the principle block and the site footer. React: `src/components/landing.tsx`. |
| `trajectory3d.js` | A path through three dimensions with a marker at the current time, on a plain canvas: `mountTrajectory3D(host, options)`. Drag to turn, pinch to zoom. No dependencies; colour from the tokens. See [`INTEGRATION.md`](INTEGRATION.md) § 5. |
| `network3d.js` | An interactive 3-D node-link network on a plain canvas: `mountNetwork3D(host, options)`. The caller supplies geometry and visual state; the component supplies projection, orbit, zoom and depth sorting. |
| `controls.css` + `controls.js` | Hardware-style controls for audio and instrument interfaces: a knob and a detented fader (horizontal, vertical, bipolar ribbon) over a native range input, with fine adjust, detents, numeric entry and drawn hard limits; a scene timeline, an automation lane and a polar panner (SVG); channel strips, meters, a glide readout, linked-value, delta and sync-state chips, hold-to-confirm, an on/off toggle, a bottom sheet, a tab bar and a night view; a segmented control and popover (`design.css`), a gauge, an on-screen keyboard with greyed keys and their reasons, and a key lane. Every detent fires a `ui-detent` event for haptics. React: `src/components/controls.tsx`. See [`INTEGRATION.md`](INTEGRATION.md) § 6. |
| `board.css` + `board.js` | A workbench board: a dotted page of cards joined by arrows that show signal flow, with drawing wells, facts, readings, a compact table and a labelled key for the two ear inks. Three columns, one on a narrow screen. React: `src/components/board.tsx`. See [`INTEGRATION.md`](INTEGRATION.md) § 7. |
| `wireboard.css` | A wire board, in React: cards to move and wire together, with wiring rules as options, undo, a tidy layout, a + on each wire, a loose card dropped on a wire to put it in, and a searchable picker for adding cards, by mouse, touch or keyboard. `useWireBoard` holds the state. `src/components/wireboard.tsx`. See [`INTEGRATION.md`](INTEGRATION.md) § 8. |
| `docs.css` + `docs.js` | A documentation site for a library or tool: top bar with ⌘K search, left nav and "on this page" column, an always-dark code window, the example panel (one real call with its code, input and output plots), an API reference entry, package and dataset cards, callouts and chips. `docs.js` wires it through `data-ui-*` attributes and exports `renderPlot` / `highlight`. React: `src/components/docs.tsx`. How to build one for an existing repository: **[`DOCS-SITES.md`](DOCS-SITES.md)**. |
| `specimens.css` | Field-guide style illustrations drawn in theme colours ([`SPECIMEN-ICONS.md`](SPECIMEN-ICONS.md)). |
| `src/components/` | shadcn/ui components restyled to the type rules, typography (`Display`, `Eyebrow`, `Standfirst`), the publication layouts and `Specimen`. |
| `fonts/`, `icons/` | Self-hosted Instrument Serif, Inter, IBM Plex Mono, Literata (OFL) and a Phosphor icon sprite (MIT). |

## Using it

**It is not published to npm.** If there is enough interest we will happily turn it into a
proper npm package. Until then, use it straight from this repository, **always pinned to a
release tag**, or fork or clone it and make it your own.

### In a React app (Vite + Tailwind v4)

```bash
npm install github:polarizetech/polarize-ui#v0.5.2     # or: yarn add github:polarizetech/polarize-ui#v0.5.2
```

```css
/* your app's main stylesheet */
@import "tailwindcss";
@import "tw-animate-css";
@import "@polarizetech/polarize-ui/theme.css";
@source "../node_modules/@polarizetech/polarize-ui/src";
```

```tsx
import { Heatmap, NullDistribution, LineChart, Tier, Button } from "@polarizetech/polarize-ui/react"
```

- The package ships TypeScript source and your bundler compiles it; there is no build step
  here. It is type-checked with `noUnusedLocals`/`noUnusedParameters` on, so it compiles
  under strict app settings.
- There is one theme, Polarize warm dark. No `.dark` class or `data-theme` stamp is needed,
  and Tailwind's `dark:` variants always apply.
- Importing from `/react` also loads the self-hosted fonts.

### In a plain HTML page

Add it as a git submodule pinned to a tag, and link the files:

```bash
git submodule add https://github.com/polarizetech/polarize-ui.git design
git -C design checkout v0.5.2
```

```html
<link rel="stylesheet" href="design/design.css">
<link rel="stylesheet" href="design/publication.css">   <!-- optional: blog layouts -->
<script type="module" src="design/design.js"></script>
<body class="ui">
```

The full wiring guide, including how to serve the fonts, is [`INTEGRATION.md`](INTEGRATION.md).

### Staying up to date

- **Watch → Custom → Releases** on this repository to be told when a new version is out.
  Each release has notes listing what changed.
- To update, change the tag you pin: the `#v…` in your dependency, or
  `git -C design checkout v…` for a submodule.
- Read the release notes before crossing a **minor** version while we are below 1.0 (see
  below).

## Versioning

Releases follow [Semantic Versioning](https://semver.org/). While the version is **below
1.0.0**, the rule is the one npm applies to `0.x` versions:

| bump | below 1.0.0 | from 1.0.0 on |
|---|---|---|
| **patch** (`0.5.2 → 0.5.3`) | never breaking | never breaking |
| **minor** (`0.5.x → 0.6.0`) | **may be breaking**: read the release notes | new features, never breaking |
| **major** | — | breaking |

**Covered by that promise (the public API):**

- everything exported from `@polarizetech/polarize-ui/react`, and its props;
- the stylesheet entry points (`design.css`, `publication.css`, `specimens.css`, `theme.css`)
  and the `ui-*` class names and modifiers they define;
- the CSS custom properties (`--background`, `--space-4`, `--tier-measured`, …) and the
  keys in `tokens.json`;
- the custom elements in `design.js` and their attributes.

**Not covered:** exact colour values and spacing (a tweak is a patch release, not a breaking
change), the stories, the build scripts, and anything under `.storybook/` or `.github/`.

Removing or renaming anything in the public API always produces a breaking bump:
`scripts/api_surface.py` lists that surface, and the release workflow compares it with the
previous release. What was removed is listed at the top of the release notes. Changes it
cannot see, such as a prop's type or a component's behaviour, have to be marked by whoever
makes them, and the contributor guidance ([`AGENTS.md`](AGENTS.md)) requires it.

Every push to `main` is released automatically by
[`.github/workflows/release.yml`](.github/workflows/release.yml), which applies these rules:
a commit whose subject has `!:` (for example `refactor!: rename Label to Eyebrow`) or a
`BREAKING CHANGE:` line produces a breaking bump, and anything else produces a patch. Setting
the version in `package.json` by hand always wins.

## Working on it

```bash
npm install
npm run storybook        # http://localhost:6006
python3 dev_check.py     # tokens, contrast, the type rule, generated-file drift
```

Edit `tokens.json`, never `design.css`; regenerate with `python3 build_css.py` and
`python3 shadcn/build_shadcn.py`. `src/` uses relative imports only. An `@/` import would
resolve against the consuming app's alias, and `dev_check.py` rejects it. The shadcn CLI writes
`@/` imports, so rewrite them after `npx shadcn add`.

The Storybook, its own interface included, is warm dark only. The MCP add-on (`@storybook/addon-mcp`) lets coding agents find the
components and their stories.

### Where it is used

These Polarize repos track new releases automatically. A daily workflow in each one moves
its pin to the newest tag, runs that repo's own checks, and commits and deploys only if
they pass.

| repo | pin | gate before it commits |
|---|---|---|
| polarizetech/polarize.tech | `design/` submodule | `check_design.py`, `validate_posts.py` |
| joshuaanderton/joshuaanderton.ca | `package.json` git dependency | `tsc -b && vite build`, then the Pages deploy |
| polarizetech/audio-projects | `tools/design` submodule | `tools/design/dev_check.py` |

Background and design decisions: [`CLAUDE.md`](CLAUDE.md). React specifics:
[`shadcn/SHADCN.md`](shadcn/SHADCN.md).

## Licence

Code: MIT (see [`LICENSE`](LICENSE)). Fonts: SIL Open Font License, texts in `fonts/`.
Icons: Phosphor, MIT.
