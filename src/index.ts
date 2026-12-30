// Self-hosted faces. Imported from JS, not from theme.css, so the bundler resolves
// their url()s against this package rather than the consuming app.
import "./fonts.css"

// ── Science: the reason this library exists ─────────────────────────────────────
// Charts
export * from "./science/charts/LineChart"
export * from "./science/charts/BarChart"
export * from "./science/charts/ScatterPlot"
export { decimate } from "./science/charts/decimate"
export { SERIES, TIER_COLOR } from "./science/charts/common"
// Signals
export * from "./science/signals/Waveform"
export * from "./science/signals/Heatmap"
export * from "./science/signals/Comodulogram"
export * from "./science/signals/EventRaster"
export * from "./science/signals/BandProminence"
// 3-D views (dependency-free canvas)
export { Scene3D, type Scene3DProps, type Axis3, type Prim, type Pick, type Vec3, type View } from "./science/space/Scene3D"
export * from "./science/space/views"
// WebGL volume of tissue activity (needs the optional peer dependency `three`)
export { TissueField, type TissueFieldProps } from "./science/space/TissueField"
// Statistics
export * from "./science/stats/NullDistribution"
export { linearFit, tQuantile, tTwoSidedP, type LinearFit, type Pair } from "./science/stats/regression"
export { computeComodulogram, modulationIndex, type Comodulogram as ComodulogramResult, type ComodulogramInput } from "./science/stats/pac"
export { kramersMoyal, histogramPotential, equilibriumPotential, type KramersMoyal } from "./science/stats/kramersMoyal"
export { DriftDiffusion, type DriftDiffusionProps } from "./science/stats/DriftDiffusion"
// Evidence: how sure a value is, said so it cannot be hidden
export * from "./science/evidence/tier"
export * from "./science/evidence/value"
export * from "./science/evidence/docs"
// Spatial (VR): components placed in 3-D with CSS transforms
export * from "./spatial/Spatial"

// ── General UI ──────────────────────────────────────────────────────────────────
export * from "./components/typography"
export * from "./components/publication"
export * from "./components/filter"
export * from "./components/controls"
export * from "./components/navbar"
export * from "./components/dashboard"
export * from "./components/board"
export * from "./components/wireboard"
export {
  useHistory, useWireBoard, wireBoardKeys,
  type WireBoardHandle, type WireBoardOptions, type WireBoardSelection, type WireBoardView,
} from "./lib/useWireBoard"
export {
  addCard, backWires, cardsReaching, connectCards, describeOutcome, disconnectCards, freshCardId, insertCard, matchItems, moveCard,
  placeLooseCards, removeCard, tidyLayout,
  type CardOf, type CardSize, type CardSizes, type PickerItem, type Spot, type Wire, type WireBoardCard, type WireBoardRules,
  type WireBoardState, type WireChange, type WireOutcome,
} from "./lib/wireboard"
export * from "./components/landing"
export * from "./components/docs"
export * from "./specimens"
export * from "./components/specimen"

// shadcn/ui components, restyled to the type rules (never bold, never tracked)
export * from "./components/ui/badge"
export * from "./components/ui/button"
export * from "./components/ui/card"
export * from "./components/ui/date-picker"
export * from "./components/ui/map-search"
export * from "./components/ui/input"
export * from "./components/ui/label"
export * from "./components/ui/scroll-area"
export * from "./components/ui/select"
export * from "./components/ui/separator"
export * from "./components/ui/sheet"
export * from "./components/ui/slider"
export * from "./components/ui/table"
export * from "./components/ui/tabs"
export * from "./components/ui/tooltip"
export { cn } from "./lib/utils"
