import { itemInformation, type AbilityState, type ItemMeta } from './irt';

/**
 * Exposure control ("randomesque"): choose uniformly among the most informative
 * items whose information is within INFO_RATIO of the best, keeping at least
 * MIN_TOP_K and at most MAX_TOP_K candidates.
 */
export const MIN_TOP_K = 5;
export const MAX_TOP_K = 15;
export const INFO_RATIO = 0.85;

export type SelectNextItemArgs = {
  ability: AbilityState;
  pool: ItemMeta[];
  answeredIds: Set<string>;
  /** Target share per category (need not sum to 1; normalised over categories present in the pool). */
  categoryWeights: Record<string, number>;
  /** Items already administered per category in this session. */
  categoryCounts: Record<string, number>;
  /** Optional RNG in [0, 1) for reproducible simulations. Defaults to Math.random. */
  rng?: () => number;
};

/**
 * Picks the most under-represented category relative to its weight (largest
 * shortfall of count vs weight share of the next item number), then the item
 * with maximum Fisher information at the current theta within that category,
 * randomised uniformly among the top-k (k adapts to how flat the information is) ("randomesque") to limit item exposure.
 * Returns null when no unanswered item remains.
 */
export function selectNextItem(args: SelectNextItemArgs): ItemMeta | null {
  const { ability, pool, answeredIds, categoryWeights, categoryCounts } = args;
  const rng = args.rng ?? Math.random;

  const available = pool.filter((it) => !answeredIds.has(it.id));
  if (available.length === 0) return null;

  const byCategory = new Map<string, ItemMeta[]>();
  for (const it of available) {
    const list = byCategory.get(it.categoryId);
    if (list) list.push(it);
    else byCategory.set(it.categoryId, [it]);
  }

  const category = pickCategory(byCategory, categoryWeights, categoryCounts);
  const candidates = (category && byCategory.get(category)) || available;

  const theta = Number.isFinite(ability.theta) ? ability.theta : 0;
  const ranked = candidates
    .map((it) => ({ it, info: itemInformation(theta, it) }))
    .sort((x, y) => y.info - x.info || (x.it.id < y.it.id ? -1 : 1));
  const cutoff = ranked[0].info * INFO_RATIO;
  let k = 0;
  while (k < ranked.length && k < MAX_TOP_K && ranked[k].info >= cutoff) k++;
  k = Math.min(ranked.length, Math.max(k, MIN_TOP_K));
  const idx = Math.min(k - 1, Math.floor(rng() * k));
  return ranked[idx].it;
}

function pickCategory(
  byCategory: Map<string, ItemMeta[]>,
  weights: Record<string, number>,
  counts: Record<string, number>,
): string | null {
  const weighted = [...byCategory.keys()].filter((c) => (weights[c] ?? 0) > 0);
  // No usable weights → treat every available category equally.
  const cats = weighted.length > 0 ? weighted : [...byCategory.keys()];
  const w = (c: string) => (weighted.length > 0 ? weights[c] : 1);
  const totalWeight = cats.reduce((s, c) => s + w(c), 0);
  if (totalWeight <= 0) return null;

  // Total administered across all categories (including ones exhausted in the pool).
  const administered = Object.values(counts).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const next = administered + 1;

  let best: string | null = null;
  let bestDeficit = -Infinity;
  let bestShare = -Infinity;
  for (const c of cats) {
    const share = w(c) / totalWeight;
    const deficit = share * next - (counts[c] ?? 0);
    if (deficit > bestDeficit + 1e-12 || (Math.abs(deficit - bestDeficit) <= 1e-12 && share > bestShare)) {
      best = c;
      bestDeficit = deficit;
      bestShare = share;
    }
  }
  return best;
}
