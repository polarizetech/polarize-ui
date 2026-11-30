// Bistable synthetic demo for scope/drift-diffusion.md, feature F4. Implements the model of
// Quintanilha Valente, Bruni, González Arenas 2025 (DOI 10.3390/e27020155): eq. 11 (U(x) =
// x⁴/4 − x²/2 + px), eq. 12 (g(x) = 1 + λx²) and eq. 5 (f = −½g²U′). The simulation is
// Euler–Maruyama (Itô) as in Pillonetto et al. 2026 (DOI 10.1038/s41467-026-75727-w). The
// PRESETS values are exploratory, chosen for the picture; the RNG is copied from
// stories/models/tissue-demo/engine.mjs.

export function bistable({ p, lambda }: { p: number; lambda: number }) {
  const U = (x: number) => x ** 4 / 4 - x ** 2 / 2 + p * x;
  const dU = (x: number) => x ** 3 - x + p;
  const g = (x: number) => 1 + lambda * x * x;
  const f = (x: number) => -0.5 * g(x) ** 2 * dU(x);
  return { U, dU, g, f };
}

export type BistablePreset = { p: number; lambda: number; sigma: number; dt: number; every: number; n: number; seed: number };

// Exploratory values chosen for the picture (scope F4 quote: "the exploratory version should be way more lenient").
export const PRESETS = {
  additive: { p: 0, lambda: 0, sigma: 0.45, dt: 0.001, every: 10, n: 200000, seed: 7 },
  multiplicative: { p: 0, lambda: 0.5, sigma: 0.35, dt: 0.001, every: 10, n: 200000, seed: 7 },
} satisfies Record<string, BistablePreset>;

// Copied from rng() in stories/models/tissue-demo/engine.mjs.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Copied from gauss() in stories/models/tissue-demo/engine.mjs.
function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
}

export function simulateBistable(o: BistablePreset) {
  const { U, g, f } = bistable({ p: o.p, lambda: o.lambda });
  const r = mulberry32(o.seed);
  const x = new Float64Array(o.n);
  let state = -1;
  let step = 0;
  let k = 0;
  while (k < o.n) {
    // Noise amplitude σ·g(x), so K(2) = σ²g².
    state += f(state) * o.dt + o.sigma * g(state) * Math.sqrt(o.dt) * gauss(r);
    step++;
    if (step % o.every === 0) x[k++] = state;
  }
  return {
    x,
    tau: o.dt * o.every,
    sigma2: o.sigma ** 2,
    truth: { drift: f, diffusion: (v: number) => o.sigma ** 2 * g(v) ** 2, U, g },
  };
}
