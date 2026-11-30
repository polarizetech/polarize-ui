// Tests for scope/drift-diffusion.md: F1 (Kramers–Moyal estimator), F3 (equilibrium
// and histogram potentials) and F4 (bistable synthetic demo). Papers the scope cites:
// Lin, Wächter, Peinke 2025 (DOI 10.1088/2632-072x/adbba8); Quintanilha Valente, Bruni,
// González Arenas 2025 (DOI 10.3390/e27020155); Pillonetto et al. 2026
// (DOI 10.1038/s41467-026-75727-w). Tolerances and test inputs are exploratory.

import { test } from "node:test";
import assert from "node:assert/strict";
import { kramersMoyal, histogramPotential, equilibriumPotential } from "../src/science/stats/kramersMoyal.ts";
import { simulateBistable, bistable, PRESETS } from "../stories/models/bistable.ts";

function checkAgainstModel(preset: typeof PRESETS.additive) {
  const sim = simulateBistable(preset);
  const km = kramersMoyal(sim.x, sim.tau);
  const within: boolean[] = [];
  const relErr: number[] = [];
  for (let i = 0; i < km.centers.length; i++) {
    if (km.sparse[i]) continue;
    within.push(Math.abs(km.drift[i] - sim.truth.drift(km.centers[i])) <= 4 * km.driftSE[i]);
    const kTrue = sim.truth.diffusion(km.centers[i]);
    relErr.push(Math.abs(km.diffusion[i] - kTrue) / kTrue);
  }
  const frac = within.filter(Boolean).length / within.length;
  const sorted = [...relErr].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return { frac, median };
}

test("drift and diffusion of the additive preset match the model", () => {
  const { frac, median } = checkAgainstModel(PRESETS.additive);
  assert.ok(frac >= 0.9, `fraction within 4·SE = ${frac}`);
  assert.ok(median <= 0.1, `median relative diffusion error = ${median}`);
});

test("the multiplicative preset recovers state-dependent diffusion", () => {
  const { frac, median } = checkAgainstModel(PRESETS.multiplicative);
  assert.ok(frac >= 0.9, `fraction within 4·SE = ${frac}`);
  assert.ok(median <= 0.1, `median relative diffusion error = ${median}`);
});

test("constant increments give exact moments", () => {
  const x = Float64Array.from({ length: 1001 }, (_, i) => 0.5 * i);
  const km = kramersMoyal(x, 2, { bins: 4, minCount: 1 });
  let checked = 0;
  for (let i = 0; i < km.centers.length; i++) {
    if (km.sparse[i]) continue;
    checked++;
    assert.equal(km.drift[i], 0.25);
    assert.equal(km.diffusion[i], 0.125);
  }
  assert.ok(checked > 0);
});

test("Ueq with additive noise is U shifted to its minimum", () => {
  const m = bistable({ p: 0, lambda: 0 });
  const xs = Array.from({ length: 41 }, (_, i) => -2 + (4 * i) / 40);
  const got = equilibriumPotential(m.U, m.g, 0.2, xs);
  const u = xs.map(m.U);
  const min = Math.min(...u);
  const want = u.map((v) => v - min);
  assert.equal(got.length, want.length);
  for (let i = 0; i < want.length; i++) {
    assert.ok(Math.abs(got[i] - want[i]) <= 1e-12, `index ${i}: ${got[i]} vs ${want[i]}`);
  }
});

test("histogram potential is zero at the most populated bin", () => {
  const sim = simulateBistable(PRESETS.additive);
  const km = kramersMoyal(sim.x, sim.tau);
  const v = histogramPotential(sim.x, km.edges, 0.2);
  const top = km.count.indexOf(Math.max(...km.count));
  assert.equal(v[top], 0);
  const finite = v.filter((q) => Number.isFinite(q));
  assert.equal(Math.min(...finite), 0);
  for (let i = 0; i < km.count.length; i++) {
    if (km.count[i] === 0) assert.ok(Number.isNaN(v[i]), `bin ${i} should be NaN`);
  }
});
