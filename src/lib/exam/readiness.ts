// NCLEX-RN readiness model. Pure: no I/O.
//
// Inputs are per-category IRT abilities (theta, logits; passing standard = 0)
// with a posterior SD ("uncertainty") and attempt counts (`user_mastery`).
//
// 1. Shrinkage. Each category's estimate is blended toward a conservative prior
//    N(PRIOR_OFFSET + passingAbility, PRIOR_SD) with weight n / (n + SHRINK_K),
//    so a handful of lucky answers cannot produce a confident "very likely".
//    Categories with no data sit entirely at the prior.
//    NOTE: this is a deliberate *second* shrinkage. `user_mastery.ability` is
//    already a posterior, but its prior/update lives in another team's code and
//    can be overconfident early (and SDs from few items are unreliable). This
//    extra pull costs little once attempts >> SHRINK_K, and it makes the pass
//    prediction conservative for thin data, which is the failure mode we care
//    about most (telling an unprepared candidate they will pass).
// 2. Aggregation. Overall theta = exam-weighted mean of category thetas.
//    Its estimation SD (se_est) propagates per-category SDs assuming moderate
//    correlation between categories (CATEGORY_CORRELATION).
// 3. Two separate sources of uncertainty:
//      se_est  - how unsure we are about the candidate's true ability
//      sigma   - exam-day noise around that ability (EXAM_DAY_SD; the real CAT
//                stops at ~95% confidence, plus day-to-day performance)
//    probability = Phi(gap / sqrt(se_est^2 + sigma^2))   (gap = theta - passing)
//    low / high  = Phi((gap -/+ Z_80 * se_est) / sigma): the pass probability if
//                  the true ability were at either end of its 80% interval.
//    So low/high narrow as data accumulates, independently of the point estimate.
//    They are clamped so that low <= probability <= high (DB CHECK constraint).
// 4. coverage = share of exam weight in categories with >= 10 attempts.

export type MasteryInput = {
  categoryId: string;
  ability: number;
  uncertainty: number;
  attemptsCount: number;
};

export type ReadinessLabel = "not_enough_data" | "unlikely" | "borderline" | "likely" | "very_likely";

export type ReadinessResult = {
  probability: number;
  low: number;
  high: number;
  coverage: number;
  label: ReadinessLabel;
};

/** Attempts in a category before it counts toward coverage. */
export const COVERAGE_MIN_ATTEMPTS = 10;
/** Prior mean relative to the passing standard (slightly below: unproven = not ready). */
export const PRIOR_OFFSET = -0.3;
export const PRIOR_SD = 1.0;
/** Pseudo-attempts of prior weight in the shrinkage blend. */
export const SHRINK_K = 10;
export const CATEGORY_CORRELATION = 0.5;
/** Exam-day performance noise on the theta scale (sigma). */
export const EXAM_DAY_SD = 0.3;
/** Minimum coverage / total attempts before a verdict label is shown. */
export const MIN_COVERAGE_FOR_LABEL = 0.5;
export const MIN_TOTAL_ATTEMPTS_FOR_LABEL = 40;

/** z for the ends of a two-sided 80% interval. */
export const Z_80 = 1.2815515655446004;

/** Standard normal CDF (Abramowitz–Stegun 7.1.26 erf approximation, |err| < 1.5e-7). */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

const finiteOr = (x: number, fallback: number) => (Number.isFinite(x) ? x : fallback);

export type ShrunkCategory = { categoryId: string; weight: number; theta: number; sd: number; attempts: number };

/** Normalised exam weights joined with shrunk per-category estimates. Exported for the planner. */
export function shrinkCategories(
  mastery: MasteryInput[],
  weights: Record<string, number>,
  passingAbility: number,
): ShrunkCategory[] {
  const byId = new Map(mastery.map((m) => [m.categoryId, m]));
  const entries = Object.entries(weights).filter(([, wt]) => Number.isFinite(wt) && wt > 0);
  const totalWeight = entries.reduce((s, [, wt]) => s + wt, 0);
  if (totalWeight <= 0) return [];
  const priorMean = passingAbility + PRIOR_OFFSET;

  return entries.map(([categoryId, wt]) => {
    const m = byId.get(categoryId);
    const attempts = m ? Math.max(0, finiteOr(m.attemptsCount, 0)) : 0;
    const ability = m ? finiteOr(m.ability, priorMean) : priorMean;
    const sd = m ? Math.max(0, finiteOr(m.uncertainty, PRIOR_SD)) : PRIOR_SD;
    const lambda = attempts / (attempts + SHRINK_K);
    return {
      categoryId,
      weight: wt / totalWeight,
      attempts,
      theta: lambda * ability + (1 - lambda) * priorMean,
      sd: Math.sqrt(lambda * sd * sd + (1 - lambda) * PRIOR_SD * PRIOR_SD),
    };
  });
}

export function computeReadiness(args: {
  mastery: MasteryInput[];
  weights: Record<string, number>;
  passingAbility: number;
}): ReadinessResult {
  const passing = finiteOr(args.passingAbility, 0);
  const cats = shrinkCategories(args.mastery, args.weights, passing);

  const sigma = EXAM_DAY_SD;
  const fromEstimate = (gap: number, seEst: number) => {
    const probability = normalCdf(gap / Math.sqrt(seEst * seEst + sigma * sigma));
    const low = Math.min(probability, normalCdf((gap - Z_80 * seEst) / sigma));
    const high = Math.max(probability, normalCdf((gap + Z_80 * seEst) / sigma));
    return { probability, low, high };
  };

  if (cats.length === 0) {
    return { ...fromEstimate(PRIOR_OFFSET, PRIOR_SD), coverage: 0, label: "not_enough_data" };
  }

  const theta = cats.reduce((s, c) => s + c.weight * c.theta, 0);
  let variance = 0;
  for (const a of cats) {
    for (const b of cats) {
      const rho = a === b ? 1 : CATEGORY_CORRELATION;
      variance += a.weight * b.weight * rho * a.sd * b.sd;
    }
  }
  const { probability, low, high } = fromEstimate(theta - passing, Math.sqrt(variance));

  const coverage = Math.min(
    1,
    cats.reduce((s, c) => s + (c.attempts >= COVERAGE_MIN_ATTEMPTS ? c.weight : 0), 0),
  );
  const totalAttempts = cats.reduce((s, c) => s + c.attempts, 0);

  let label: ReadinessLabel;
  if (coverage < MIN_COVERAGE_FOR_LABEL || totalAttempts < MIN_TOTAL_ATTEMPTS_FOR_LABEL) label = "not_enough_data";
  else if (probability < 0.35) label = "unlikely";
  else if (probability < 0.65) label = "borderline";
  else if (probability < 0.85) label = "likely";
  else label = "very_likely";

  return { probability, low, high, coverage, label };
}
