// Kramers–Moyal drift and diffusion estimator and potentials for scope/drift-diffusion.md.
// Implements scope F1 (estimator) and F3 (potentials). Papers cited by the scope:
// Lin, Wächter, Peinke 2025 (DOI 10.1088/2632-072x/adbba8), eq. 1: K(n)(x, t) is the limit of
// M(n)(x, t, τs) / τs as τs → 0; Quintanilha Valente, Bruni, González Arenas 2025
// (DOI 10.3390/e27020155), eqs. 7–8: Peq(x) ∝ exp(−Ueq(x)/σ²) with
// Ueq(x) = U(x) + (1 − α)σ² ln(μg²(x)).
// The default bins = 40 and minCount = 50 are exploratory display choices, not from a paper.

export type KramersMoyal = {
  tau: number;
  edges: number[];
  centers: number[];
  count: number[];
  drift: number[];
  driftSE: number[];
  diffusion: number[];
  diffusionSE: number[];
  sparse: boolean[];
  minCount: number;
};

// Index of the bin holding v, or -1 when v lies outside [edges[0], edges[last]].
// A value equal to the top edge goes in the last bin.
function binIndex(v: number, edges: number[]): number {
  const n = edges.length - 1;
  if (!(v >= edges[0] && v <= edges[n])) return -1;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (edges[mid] <= v) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function kramersMoyal(
  x: ArrayLike<number>,
  tau: number,
  opts: { bins?: number; range?: [number, number]; minCount?: number } = {},
): KramersMoyal {
  const bins = opts.bins ?? 40;
  const minCount = opts.minCount ?? 50;
  if (tau <= 0) throw new Error("kramersMoyal: tau must be > 0");
  if (x.length < 2) throw new Error("kramersMoyal: need at least 2 values");
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < x.length; i++) {
    if (!Number.isFinite(x[i])) throw new Error("kramersMoyal: values must be finite");
    if (x[i] < lo) lo = x[i];
    if (x[i] > hi) hi = x[i];
  }
  if (opts.range) [lo, hi] = opts.range;
  const edges = Array.from({ length: bins + 1 }, (_, i) => (i === bins ? hi : lo + ((hi - lo) * i) / bins));
  const centers = Array.from({ length: bins }, (_, b) => (edges[b] + edges[b + 1]) / 2);

  const count = new Array<number>(bins).fill(0);
  const s1 = new Array<number>(bins).fill(0);
  const s2 = new Array<number>(bins).fill(0);
  const s4 = new Array<number>(bins).fill(0);
  for (let i = 0; i < x.length - 1; i++) {
    const b = binIndex(x[i], edges);
    if (b < 0) continue;
    const d = x[i + 1] - x[i];
    count[b]++;
    s1[b] += d;
    s2[b] += d * d;
    s4[b] += d ** 4;
  }

  const drift: number[] = [];
  const driftSE: number[] = [];
  const diffusion: number[] = [];
  const diffusionSE: number[] = [];
  const sparse: boolean[] = [];
  for (let b = 0; b < bins; b++) {
    const c = count[b];
    sparse.push(c < minCount);
    if (c === 0) {
      drift.push(NaN);
      driftSE.push(NaN);
      diffusion.push(NaN);
      diffusionSE.push(NaN);
      continue;
    }
    const m1 = s1[b] / c;
    const m2 = s2[b] / c;
    const varD = s2[b] / c - m1 * m1;
    const varD2 = s4[b] / c - m2 * m2;
    drift.push(m1 / tau);
    driftSE.push(Math.sqrt(varD / c) / tau);
    diffusion.push(m2 / tau);
    diffusionSE.push(Math.sqrt(varD2 / c) / tau);
  }
  return { tau, edges, centers, count, drift, driftSE, diffusion, diffusionSE, sparse, minCount };
}

// Histogram potential −σ² ln P(x), shifted so its minimum finite value is 0.
export function histogramPotential(x: ArrayLike<number>, edges: number[], sigma2: number): number[] {
  const n = edges.length - 1;
  const count = Array.from({ length: n }, () => 0);
  let total = 0;
  for (let i = 0; i < x.length; i++) {
    const b = binIndex(x[i], edges);
    if (b >= 0) {
      count[b]++;
      total++;
    }
  }
  const raw = count.map((c) => (c === 0 ? NaN : -sigma2 * Math.log(c / total)));
  let min = Infinity;
  for (const q of raw) if (Number.isFinite(q) && q < min) min = q;
  return raw.map((q) => q - min);
}

// Equilibrium potential Ueq = U + (1 − α)σ² ln(μg²), shifted to its minimum over xs.
// alpha = 0 is Itô; μ = 1.
export function equilibriumPotential(
  U: (x: number) => number,
  g: (x: number) => number,
  sigma2: number,
  xs: number[],
  alpha = 0,
): number[] {
  const raw = xs.map((x) => U(x) + (1 - alpha) * sigma2 * Math.log(g(x) ** 2));
  let min = Infinity;
  for (const v of raw) if (v < min) min = v;
  return raw.map((v) => v - min);
}
