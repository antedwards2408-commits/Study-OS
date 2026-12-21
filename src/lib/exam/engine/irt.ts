/**
 * 2PL IRT primitives and EAP ability estimation.
 *
 * Scale: logits, where 0 = the NCLEX-RN passing standard (see docs/exam-prep-contract.md).
 * Model: P(correct | theta) = 1 / (1 + exp(-a (theta - b))), no scaling constant (D = 1).
 * Partial credit scores s in [0, 1] enter the likelihood as a fractional Bernoulli:
 *   L = P^s * (1 - P)^(1 - s)
 * which reduces to the usual 2PL likelihood for s in {0, 1}.
 */

export type AbilityState = { theta: number; se: number; n: number };
export type ItemMeta = { id: string; categoryId: string; difficulty: number; discrimination: number };

export type ItemParams = Pick<ItemMeta, 'difficulty' | 'discrimination'>;
export type ScoredResponse = { difficulty: number; discrimination: number; score: number };

/** Standard-normal prior: mean 0 (passing standard), SD 1. */
export const PRIOR_MEAN = 0;
export const PRIOR_SD = 1;

/** Quadrature grid for EAP, wide enough to cover any plausible examinee. */
export const GRID_MIN = -6;
export const GRID_MAX = 6;
export const GRID_STEP = 0.025;
const GRID: number[] = (() => {
  const pts: number[] = [];
  const count = Math.round((GRID_MAX - GRID_MIN) / GRID_STEP);
  for (let i = 0; i <= count; i++) pts.push(GRID_MIN + i * GRID_STEP);
  return pts;
})();

const MIN_DISCRIMINATION = 0.05;
const MIN_SE = 1e-3;

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function sanitizeA(a: number): number {
  return Number.isFinite(a) && a > MIN_DISCRIMINATION ? a : MIN_DISCRIMINATION;
}

function sanitizeB(b: number): number {
  return Number.isFinite(b) ? b : 0;
}

function sanitizeScore(s: number): number {
  return Number.isFinite(s) ? clamp(s, 0, 1) : 0;
}

/** Probability of a correct response under the 2PL model. */
export function probability(theta: number, item: ItemParams): number {
  const z = sanitizeA(item.discrimination) * (theta - sanitizeB(item.difficulty));
  return 1 / (1 + Math.exp(-z));
}

/** Fisher information of an item at theta: a^2 * P * (1 - P). */
export function itemInformation(theta: number, item: ItemParams): number {
  const a = sanitizeA(item.discrimination);
  const p = probability(theta, item);
  return a * a * p * (1 - p);
}

/** log L for one (possibly partial-credit) response; numerically stable. */
function logLikelihood(theta: number, item: ItemParams, score: number): number {
  const z = sanitizeA(item.discrimination) * (theta - sanitizeB(item.difficulty));
  // log P = -log(1 + e^-z), log(1 - P) = -log(1 + e^z)
  const logP = -softplus(-z);
  const logQ = -softplus(z);
  return score * logP + (1 - score) * logQ;
}

function softplus(x: number): number {
  return x > 30 ? x : x < -30 ? Math.exp(x) : Math.log1p(Math.exp(x));
}

/** Posterior mean / SD over the grid from unnormalised log densities. */
function summarise(logPost: number[]): { theta: number; se: number } {
  let max = -Infinity;
  for (const v of logPost) if (v > max) max = v;
  let w = 0;
  let m1 = 0;
  let m2 = 0;
  for (let i = 0; i < GRID.length; i++) {
    const d = Math.exp(logPost[i] - max);
    w += d;
    m1 += d * GRID[i];
    m2 += d * GRID[i] * GRID[i];
  }
  const mean = m1 / w;
  const variance = Math.max(m2 / w - mean * mean, MIN_SE * MIN_SE);
  return { theta: mean, se: Math.sqrt(variance) };
}

function logNormal(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return -0.5 * z * z;
}

/** Starting state before any response: the prior (theta 0, se = prior SD). */
export function initialAbility(): AbilityState {
  return { theta: PRIOR_MEAN, se: PRIOR_SD, n: 0 };
}

/**
 * Sequential update after one response. The current state is treated as a normal
 * posterior N(theta, se^2), multiplied by the item likelihood on the grid and
 * summarised again by its mean and SD (assumed-density filtering). This is cheap
 * and tracks the full EAP closely; call `estimateAbility` for an exact re-estimate.
 */
export function updateAbility(state: AbilityState, item: ItemParams, score: number): AbilityState {
  const s = sanitizeScore(score);
  const mean = Number.isFinite(state.theta) ? state.theta : PRIOR_MEAN;
  const sd = Number.isFinite(state.se) && state.se > MIN_SE ? state.se : PRIOR_SD;
  const logPost = GRID.map((t) => logNormal(t, mean, sd) + logLikelihood(t, item, s));
  const { theta, se } = summarise(logPost);
  return { theta, se, n: (state.n ?? 0) + 1 };
}

/** Full EAP re-estimate with a standard-normal prior over all responses. */
export function estimateAbility(responses: ScoredResponse[]): AbilityState {
  if (responses.length === 0) return initialAbility();
  const logPost = GRID.map((t) => logNormal(t, PRIOR_MEAN, PRIOR_SD));
  for (const r of responses) {
    const s = sanitizeScore(r.score);
    for (let i = 0; i < GRID.length; i++) logPost[i] += logLikelihood(GRID[i], r, s);
  }
  const { theta, se } = summarise(logPost);
  return { theta, se, n: responses.length };
}

/** Standard normal CDF (Abramowitz–Stegun 7.1.26 erf approximation, |err| < 1.5e-7). */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

/** Posterior probability that true ability is at or above the passing standard. */
export function passProbability(state: AbilityState, passingAbility: number): number {
  const se = Number.isFinite(state.se) && state.se > MIN_SE ? state.se : MIN_SE;
  return normalCdf((state.theta - passingAbility) / se);
}
