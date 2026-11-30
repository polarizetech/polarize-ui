import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DriftDiffusion } from "@/science/stats/DriftDiffusion"
import { kramersMoyal, histogramPotential, equilibriumPotential } from "@/science/stats/kramersMoyal"
import { DocsProvider } from "@/science/evidence/docs"
import { simulateBistable, PRESETS } from "../models/bistable"

const meta: Meta = {
  title: "Science/Stochastic dynamics",
  parameters: {
    docs: {
      description: {
        component:
          "Drift and diffusion estimated from a time series as functions of the state (Kramers–Moyal conditional moments), over the model's true functions, with the equilibrium potential. The data are SYNTHETIC: the bistable model of Quintanilha Valente et al. 2025 simulated with Euler–Maruyama; its parameter values are chosen for the picture.",
      },
    },
  },
}
export default meta

function Demo({ preset }: { preset: "additive" | "multiplicative" }) {
  const { sim, km, data, model } = React.useMemo(() => {
    const sim = simulateBistable(PRESETS[preset])
    const km = kramersMoyal(sim.x, sim.tau)
    const data = histogramPotential(sim.x, km.edges, sim.sigma2)
    const model = equilibriumPotential(sim.truth.U, sim.truth.g, sim.sigma2, km.centers)
    return { sim, km, data, model }
  }, [preset])
  return (
    <DocsProvider>
      <p>
        Synthetic data: {preset} noise, {sim.x.length} samples at τs = {sim.tau}.
      </p>
      <DriftDiffusion
        estimate={km}
        truth={{ drift: sim.truth.drift, diffusion: sim.truth.diffusion }}
        potential={{ data, model }}
        title={`Drift and diffusion: ${preset} noise (synthetic)`}
      />
    </DocsProvider>
  )
}

export const Additive: StoryObj = {
  name: "Drift and diffusion: additive noise (synthetic)",
  render: () => <Demo preset="additive" />,
}

export const Multiplicative: StoryObj = {
  name: "Drift and diffusion: multiplicative noise (synthetic)",
  render: () => <Demo preset="multiplicative" />,
}
