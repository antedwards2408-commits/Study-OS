import type { AbilityState } from './irt';

/** z for a two-sided 95% confidence interval, as in the NCLEX stopping rule. */
export const CI_Z = 1.96;

export type ShouldStopArgs = {
  ability: AbilityState;
  passingAbility: number;
  minItems: number;
  maxItems: number;
};

/**
 * NCLEX-style 95% confidence-interval rule:
 *  - before `minItems`: never stop;
 *  - from `minItems` on: stop once theta ± 1.96·se lies entirely above (pass)
 *    or below (fail) `passingAbility`;
 *  - at `maxItems`: force stop; pass iff the final theta is at or above the standard.
 */
export function shouldStop(args: ShouldStopArgs): { stop: boolean; passed?: boolean } {
  const { ability, passingAbility, minItems, maxItems } = args;
  const n = ability.n;

  if (n >= maxItems) return { stop: true, passed: ability.theta >= passingAbility };
  if (n < minItems) return { stop: false };

  const lo = ability.theta - CI_Z * ability.se;
  const hi = ability.theta + CI_Z * ability.se;
  if (lo > passingAbility) return { stop: true, passed: true };
  if (hi < passingAbility) return { stop: true, passed: false };
  return { stop: false };
}
