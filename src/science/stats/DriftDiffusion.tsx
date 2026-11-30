// Drift and diffusion as functions of the state, from a Kramers–Moyal estimate (kramersMoyal.ts).
// Implements scope/drift-diffusion.md F2 (chart), F3 (equilibrium potential panel) and F5
// (sampling caveat). Papers the scope cites:
//   · Brückner & Broedersz 2024, Learning dynamical models of single and collective cell
//     migration: a review (DOI 10.1088/1361-6633/ad36d2): with state-dependent noise the inferred
//     deterministic term depends on the noise convention, so the chart states Itô inline.
//   · Dakos et al. 2012, Methods for Detecting Early Warnings of Critical Transitions in Time
//     Series Illustrated Using Simulated Ecological Data (DOI 10.1371/journal.pone.0041010): drift
//     and diffusion estimated from a time series as leading indicators.
//   · Quintanilha Valente, Bruni, González Arenas 2025, Effects of Multiplicative Noise in Bistable
//     Dynamical Systems (DOI 10.3390/e27020155), eqs. 7–8: Peq ∝ exp(−Ueq/σ²), Ueq = U + (1−α)σ²ln(μg²).
//   · Lin, Wächter, Peinke 2025 (DOI 10.1088/2632-072x/adbba8): the sampling interval τs, the
//     correlation time and the jump time are separate scales; a coarse τs biases K(1) and K(2).
//
// EXPLORATORY display choices, not from a paper: the ±2 SE band (BAND_Z), its fill opacity 0.18,
// the point radius 2, the stroke widths 1.5 and 1.75, the dash "6 4", the 200 truth samples,
// the default panel height 180 and width 720. They are a picture, not a claim.

import * as React from "react"
import { AxisBottom, AxisLeft } from "@visx/axis"
import { GridRows } from "@visx/grid"
import { Area, Line, LinePath } from "@visx/shape"
import { Note } from "../evidence/docs"
import { INK, Legend, PAD, TIER_COLOR, axisLabel, axisLabelProps, makeScale, tickLabel } from "../charts/common"
import type { KramersMoyal } from "./kramersMoyal"

export type DriftDiffusionProps = {
  estimate: KramersMoyal
  /** The true functions when the data are synthetic; drawn dashed in the PREDICTED style. */
  truth?: { drift: (x: number) => number; diffusion: (x: number) => number }
  /** Equilibrium potential: from the data's histogram (MEASURED style) and, optionally, the model's Ueq (PREDICTED style). Both already shifted to a minimum of 0. */
  potential?: { data: number[]; model?: number[] }
  xLabel?: string
  title?: string
  width?: number
  panelHeight?: number
}

const BAND_Z = 2
const DASH = "6 4"
const TRUTH_SAMPLES = 200

const finite = (v: number) => Number.isFinite(v)

type Pt = [number, number]
type XScale = ReturnType<typeof makeScale>

function EstimatePanel({
  id, label, vals, ses, zero, truthFn, centers, edges, sparse, xs, samples, last, xLabel, width, height,
}: {
  id: string
  label: string
  vals: number[]
  ses: number[]
  zero: boolean
  truthFn?: (x: number) => number
  centers: number[]
  edges: number[]
  sparse: boolean[]
  xs: XScale
  samples: number[]
  last: boolean
  xLabel: string
  width: number
  height: number
}) {
  const X = (v: number) => xs(v) ?? 0
  const bottom = height - (last ? PAD.b : 6)
  const idx = centers.map((_, i) => i)
  const defined = (i: number) => !sparse[i] && finite(vals[i]) && finite(ses[i])
  const lo = (i: number) => vals[i] - BAND_Z * ses[i]
  const hi = (i: number) => vals[i] + BAND_Z * ses[i]
  const truthPts: Pt[] = truthFn ? samples.map((v): Pt => [v, truthFn(v)]) : []
  const drawn = [
    ...idx.filter(defined).flatMap((i) => [lo(i), hi(i)]),
    ...truthPts.map((p) => p[1]).filter(finite),
    ...(zero ? [0] : []),
  ]
  const ys = makeScale({}, drawn, [bottom, PAD.t])
  const Y = (v: number) => ys(v) ?? 0
  const color = TIER_COLOR.measured
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={label}>
      <defs>
        <pattern id={`${id}-hatch`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={6} stroke={INK.axis} strokeWidth={1.5} />
        </pattern>
      </defs>
      {idx.filter((i) => sparse[i]).map((i) => (
        <rect
          key={`sparse-${i}`}
          x={Math.min(X(edges[i]), X(edges[i + 1]))}
          y={0}
          width={Math.abs(X(edges[i + 1]) - X(edges[i]))}
          height={height}
          fill={`url(#${id}-hatch)`}
        />
      ))}
      <GridRows scale={ys} left={PAD.l} width={width - PAD.l - PAD.r} numTicks={4} stroke={INK.axis} strokeOpacity={0.6} />
      {zero && <Line from={{ x: PAD.l, y: Y(0) }} to={{ x: width - PAD.r, y: Y(0) }} stroke={INK.axis} />}
      <Area<number>
        data={idx}
        defined={defined}
        x={(i) => X(centers[i])}
        y0={(i) => Y(lo(i))}
        y1={(i) => Y(hi(i))}
        fill={color}
        fillOpacity={0.18}
      />
      <LinePath<number>
        data={idx}
        defined={defined}
        x={(i) => X(centers[i])}
        y={(i) => Y(vals[i])}
        stroke={color}
        strokeWidth={1.5}
        fill="none"
      />
      {idx.filter(defined).map((i) => (
        <circle key={`dot-${i}`} cx={X(centers[i])} cy={Y(vals[i])} r={2} fill={color} />
      ))}
      {truthFn && (
        <LinePath<Pt>
          data={truthPts}
          defined={(p) => finite(p[1])}
          x={(p) => X(p[0])}
          y={(p) => Y(p[1])}
          stroke={TIER_COLOR.predicted}
          strokeWidth={1.5}
          strokeDasharray={DASH}
          fill="none"
        />
      )}
      <AxisLeft
        left={PAD.l} scale={ys} numTicks={4} stroke={INK.axis} tickStroke={INK.axis}
        tickLabelProps={{ ...tickLabel, textAnchor: "end", dx: -4, dy: 3 }}
        label={label} labelProps={axisLabelProps} labelOffset={36}
      />
      {last && (
        <AxisBottom
          top={bottom} scale={xs} numTicks={6} stroke={INK.axis} tickStroke={INK.axis}
          tickLabelProps={tickLabel} label={axisLabel({ label: xLabel })} labelProps={axisLabelProps}
        />
      )}
    </svg>
  )
}

function PotentialPanel({
  data, model, centers, sparse, xs, xLabel, width, height,
}: {
  data: number[]
  model?: number[]
  centers: number[]
  sparse: boolean[]
  xs: XScale
  xLabel: string
  width: number
  height: number
}) {
  const X = (v: number) => xs(v) ?? 0
  const bottom = height - PAD.b
  const idx = centers.map((_, i) => i)
  const dataOk = (i: number) => !sparse[i] && finite(data[i])
  const modelOk = (i: number) => model !== undefined && finite(model[i])
  const drawn = [
    ...idx.filter(dataOk).map((i) => data[i]),
    ...(model ? idx.filter(modelOk).map((i) => model[i]) : []),
  ]
  const ys = makeScale({}, drawn, [bottom, PAD.t])
  const Y = (v: number) => ys(v) ?? 0
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="potential (shifted)">
      <GridRows scale={ys} left={PAD.l} width={width - PAD.l - PAD.r} numTicks={4} stroke={INK.axis} strokeOpacity={0.6} />
      <LinePath<number>
        data={idx}
        defined={dataOk}
        x={(i) => X(centers[i])}
        y={(i) => Y(data[i])}
        stroke={TIER_COLOR.measured}
        strokeWidth={1.75}
        fill="none"
      />
      {idx.filter(dataOk).map((i) => (
        <circle key={`dot-${i}`} cx={X(centers[i])} cy={Y(data[i])} r={2} fill={TIER_COLOR.measured} />
      ))}
      {model && (
        <LinePath<number>
          data={idx}
          defined={modelOk}
          x={(i) => X(centers[i])}
          y={(i) => Y(model[i])}
          stroke={TIER_COLOR.predicted}
          strokeWidth={1.75}
          strokeDasharray={DASH}
          fill="none"
        />
      )}
      <AxisLeft
        left={PAD.l} scale={ys} numTicks={4} stroke={INK.axis} tickStroke={INK.axis}
        tickLabelProps={{ ...tickLabel, textAnchor: "end", dx: -4, dy: 3 }}
        label="potential (shifted)" labelProps={axisLabelProps} labelOffset={36}
      />
      <AxisBottom
        top={bottom} scale={xs} numTicks={6} stroke={INK.axis} tickStroke={INK.axis}
        tickLabelProps={tickLabel} label={axisLabel({ label: xLabel })} labelProps={axisLabelProps}
      />
    </svg>
  )
}

export function DriftDiffusion({ estimate, truth, potential, xLabel = "state x", title, width = 720, panelHeight = 180 }: DriftDiffusionProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const { tau, edges, centers, drift, driftSE, diffusion, diffusionSE, sparse, minCount } = estimate
  const nb = centers.length
  if (potential && potential.data.length !== nb) {
    throw new Error(`DriftDiffusion: potential.data has ${potential.data.length} bins, estimate.centers has ${nb}`)
  }
  if (potential?.model && potential.model.length !== nb) {
    throw new Error(`DriftDiffusion: potential.model has ${potential.model.length} bins, estimate.centers has ${nb}`)
  }

  const x0 = edges[0]
  const x1 = edges[edges.length - 1]
  const xs = makeScale({ domain: [x0, x1] }, [], [PAD.l, width - PAD.r])
  const samples =Array.from({ length: TRUTH_SAMPLES }, (_, k) => x0 + ((x1 - x0) * k) / (TRUTH_SAMPLES - 1))
  const legend: { label: string; color: string; dash?: boolean }[] = [
    { label: "estimate from data (±2 SE)", color: TIER_COLOR.measured },
  ]
  if (truth || potential?.model) {
    legend.push({ label: "model (synthetic truth)", color: TIER_COLOR.predicted, dash: true })
  }

  return (
    <figure className="m-0">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {title && <span style={{ color: "var(--foreground)" }}>{title}</span>}
        <span className="font-mono text-xs" style={{ color: "var(--muted-foreground)" }}>{`Itô convention · τs = ${tau}`}</span>
        <Note title="Estimated at a finite sampling interval" section="Drift and diffusion">
          <p>
            Each bin&apos;s drift and diffusion are the first two conditional moments of the step-to-step change at the sampling
            interval τs, divided by τs. A time series has separate sampling, correlation and jump time scales; when τs is not small
            next to the correlation time, both estimates are biased. With state-dependent noise the drift also depends on the noise
            convention; these are Itô estimates.
          </p>
        </Note>
      </div>

      <EstimatePanel
        id={`${uid}-drift`}
        label="drift K(1)"
        vals={drift}
        ses={driftSE}
        zero
        truthFn={truth?.drift}
        centers={centers}
        edges={edges}
        sparse={sparse}
        xs={xs}
        samples={samples}
        last={false}
        xLabel={xLabel}
        width={width}
        height={panelHeight}
      />
      <EstimatePanel
        id={`${uid}-diffusion`}
        label="diffusion K(2)"
        vals={diffusion}
        ses={diffusionSE}
        zero={false}
        truthFn={truth?.diffusion}
        centers={centers}
        edges={edges}
        sparse={sparse}
        xs={xs}
        samples={samples}
        last={!potential}
        xLabel={xLabel}
        width={width}
        height={panelHeight}
      />
      {potential && (
        <PotentialPanel
          data={potential.data}
          model={potential.model}
          centers={centers}
          sparse={sparse}
          xs={xs}
          xLabel={xLabel}
          width={width}
          height={panelHeight}
        />
      )}

      <Legend items={legend} />
      <p className="mt-1 text-xs" style={{ color: "var(--muted-foreground)" }}>
        {`hatched: fewer than ${minCount} samples`}
      </p>
    </figure>
  )
}
