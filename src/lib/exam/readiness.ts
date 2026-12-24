// Readiness for the civics test. Pure: no I/O.
//
// Inputs are per-topic abilities (theta, logits) with a posterior SD, worked out from the
// learner's latest answer to each official question. Every question has difficulty 0, so
// sigmoid(theta) is simply the share of a topic's questions the learner would get right.
//
// 1. Shrinkage. Each topic is blended toward a cautious prior, just below the passing
//    standard, with weight n / (n + SHRINK_K). Topics with no answers sit at the prior.
// 2. Aggregation. Overall theta is the mean over topics, weighted by their share of the
//    official list. Its SD assumes moderate correlation between topics.
// 3. The test itself. The officer asks `asked` questions and `need` must be right, so the
//    chance to pass at a given theta is a binomial tail. `probability` averages it over how
//    unsure we are about theta; `low` and `high` are its values at the ends of theta's 80%
//    interval. low <= probability <= high always holds (DB CHECK constraint).
// 4. coverage = share of the official list the learner has answered at least once.

import type { TestRules } from "./civics";

export type MasteryInput = {
  categoryId: string;
  ability: number;
  uncertainty: number;
  /** Different questions answered in the topic. */
  attemptsCount: number;
};

export type ReadinessLabel = "not_enough_data" | "unlikely" | "borderline" | "likely" | "very_likely";

export type PassEstimate = { probability: number; low: number; high: number };

export type ReadinessResult = PassEstimate & { coverage: number; label: ReadinessLabel };

/** Prior mean relative to the passing standard (slightly below: unproven is not ready). */
const PRIOR_OFFSET = -0.3;
const PRIOR_SD = 1;
/** Pseudo-answers of prior weight. Small, because the abilities already include a prior. */
const SHRINK_K = 2;
const TOPIC_CORRELATION = 0.5;
/** Different questions answered before a verdict is shown: about one full test. */
const MIN_ANSWERED_FOR_LABEL = 20;
/** Answers in a topic before its result counts as settled. */
export const FEW_ANSWERS = 5;

/** z for the ends of a two-sided 80% interval. */
const Z_80 = 1.2815515655446004;

const finiteOr = (x: number, fallback: number) => (Number.isFinite(x) ? x : fallback);

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Ability at which the expected score is exactly the passing score. */
export const passingAbility = ({ asked, need }: TestRules): number => Math.log(need / (asked - need));

/** Chance of at least `need` correct out of `asked`, each right with probability `p`. */
function binomialTail(p: number, { asked, need }: TestRules): number {
  let term = (1 - p) ** asked; // P(0 correct)
  let below = 0;
  for (let k = 0; k < need; k++) {
    below += term;
    term *= ((asked - k) / (k + 1)) * (p / (1 - p));
  }
  return Math.min(1, Math.max(0, 1 - below));
}

/** Chance to pass for an ability of theta ± sd. */
export function passEstimate(theta: number, sd: number, rules: TestRules): PassEstimate {
  const at = (z: number) => binomialTail(sigmoid(theta + z * sd), rules);
  let sum = 0;
  let total = 0;
  for (let z = -4; z <= 4; z += 0.1) {
    const weight = Math.exp(-0.5 * z * z);
    sum += weight * at(z);
    total += weight;
  }
  const probability = sum / total;
  return { probability, low: Math.min(probability, at(-Z_80)), high: Math.max(probability, at(Z_80)) };
}

export type ShrunkCategory = { categoryId: string; weight: number; theta: number; sd: number; attempts: number };

/** Topic weights joined with shrunk per-topic estimates. Also used by the planner. */
export function shrinkCategories(
  mastery: MasteryInput[],
  weights: Record<string, number>,
  passing: number,
): ShrunkCategory[] {
  const byId = new Map(mastery.map((m) => [m.categoryId, m]));
  const entries = Object.entries(weights).filter(([, wt]) => Number.isFinite(wt) && wt > 0);
  const totalWeight = entries.reduce((s, [, wt]) => s + wt, 0);
  if (totalWeight <= 0) return [];
  const priorMean = passing + PRIOR_OFFSET;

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

/** Share of the official list answered at least once. */
export function coverageOf(cats: ShrunkCategory[], bank: number): number {
  return Math.min(1, cats.reduce((s, c) => s + Math.min(c.weight, c.attempts / bank), 0));
}

export function computeReadiness(args: {
  mastery: MasteryInput[];
  weights: Record<string, number>;
  rules: TestRules;
}): ReadinessResult {
  const { rules } = args;
  const passing = passingAbility(rules);
  const cats = shrinkCategories(args.mastery, args.weights, passing);
  if (cats.length === 0) {
    return { ...passEstimate(passing + PRIOR_OFFSET, PRIOR_SD, rules), coverage: 0, label: "not_enough_data" };
  }

  const theta = cats.reduce((s, c) => s + c.weight * c.theta, 0);
  let variance = 0;
  for (const a of cats) {
    for (const b of cats) {
      variance += a.weight * b.weight * (a === b ? 1 : TOPIC_CORRELATION) * a.sd * b.sd;
    }
  }
  const estimate = passEstimate(theta, Math.sqrt(variance), rules);
  const { probability } = estimate;

  let label: ReadinessLabel;
  if (cats.reduce((s, c) => s + c.attempts, 0) < MIN_ANSWERED_FOR_LABEL) label = "not_enough_data";
  else if (probability < 0.35) label = "unlikely";
  else if (probability < 0.65) label = "borderline";
  else if (probability < 0.85) label = "likely";
  else label = "very_likely";

  return { ...estimate, coverage: coverageOf(cats, rules.bank), label };
}
