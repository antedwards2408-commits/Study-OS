import type { ItemMeta } from './irt';

export type BuildDiagnosticBlueprintArgs = {
  pool: ItemMeta[];
  /** Target share per category (normalised over categories present in the pool). */
  categoryWeights: Record<string, number>;
  /** Number of items wanted. */
  total: number;
  /**
   * Optional RNG in [0, 1). When given, items are drawn at random within each
   * difficulty band and category ties are broken at random, so practice/daily sets
   * vary between sessions while keeping the same category quotas and difficulty
   * spread. When omitted the blueprint is deterministic (used for the diagnostic).
   */
  rng?: () => number;
};

/**
 * Fixed-form diagnostic: allocates `total` items across categories by weight
 * (largest-remainder rounding, capped by what each category has, shortfalls
 * redistributed), and within each category picks items spread evenly across the
 * difficulty range. Deterministic for a given pool unless `rng` is passed. The returned ids interleave
 * categories and run from easier to harder overall.
 */
export function buildDiagnosticBlueprint(args: BuildDiagnosticBlueprintArgs): string[] {
  const { pool, categoryWeights, rng } = args;
  const seen = new Set<string>();
  const unique = pool.filter((it) => (seen.has(it.id) ? false : (seen.add(it.id), true)));
  const total = Math.max(0, Math.min(Math.floor(args.total), unique.length));
  if (total === 0) return [];

  const byCategory = new Map<string, ItemMeta[]>();
  for (const it of unique) {
    const list = byCategory.get(it.categoryId);
    if (list) list.push(it);
    else byCategory.set(it.categoryId, [it]);
  }

  const weighted = [...byCategory.keys()].filter((c) => (categoryWeights[c] ?? 0) > 0);
  const cats = (weighted.length > 0 ? weighted : [...byCategory.keys()]).sort();
  const weightOf = (c: string) => (weighted.length > 0 ? categoryWeights[c] : 1);
  const capacity = (c: string) => byCategory.get(c)!.length;

  const tieKey = new Map<string, number>([...byCategory.keys()].map((c) => [c, rng ? rng() : 0]));
  const alloc = allocate(cats, weightOf, capacity, total, tieKey);
  // If weighted categories cannot fill `total`, top up from unweighted ones.
  let assigned = [...alloc.values()].reduce((s, v) => s + v, 0);
  if (assigned < total) {
    const rest = [...byCategory.keys()].filter((c) => !alloc.has(c)).sort();
    const extra = allocate(rest, () => 1, capacity, total - assigned, tieKey);
    for (const [c, v] of extra) alloc.set(c, v);
    assigned += [...extra.values()].reduce((s, v) => s + v, 0);
  }

  const picked: { id: string; difficulty: number; rank: number; tie: number }[] = [];
  for (const [c, count] of alloc) {
    if (count <= 0) continue;
    const items = [...byCategory.get(c)!].sort((x, y) => x.difficulty - y.difficulty || (x.id < y.id ? -1 : 1));
    spreadIndices(items.length, count, rng).forEach((idx, j) => {
      const it = items[idx];
      picked.push({ id: it.id, difficulty: it.difficulty, rank: (j + 0.5) / count, tie: tieKey.get(c)! });
    });
  }

  // Order: by within-category difficulty rank (interleaves categories, easy → hard), then difficulty.
  // With an rng, categories sharing a rank appear in random (per-call) order.
  picked.sort(
    (x, y) =>
      x.rank - y.rank || (rng ? x.tie - y.tie : 0) || x.difficulty - y.difficulty || (x.id < y.id ? -1 : 1),
  );
  return picked.map((p) => p.id);
}

/** Largest-remainder allocation with per-category capacity; redistributes overflow. */
function allocate(
  cats: string[],
  weightOf: (c: string) => number,
  capacity: (c: string) => number,
  total: number,
  tieKey: Map<string, number>,
): Map<string, number> {
  const alloc = new Map<string, number>(cats.map((c) => [c, 0]));
  let remaining = total;
  let open = cats.filter((c) => capacity(c) > 0);
  while (remaining > 0 && open.length > 0) {
    const wsum = open.reduce((s, c) => s + weightOf(c), 0);
    const quotas = open.map((c) => {
      const exact = (weightOf(c) / wsum) * remaining;
      const room = capacity(c) - alloc.get(c)!;
      return { c, base: Math.min(Math.floor(exact), room), frac: exact - Math.floor(exact), room };
    });
    let given = 0;
    for (const q of quotas) {
      alloc.set(q.c, alloc.get(q.c)! + q.base);
      given += q.base;
    }
    let left = remaining - given;
    const byFrac = quotas
      .filter((q) => alloc.get(q.c)! < capacity(q.c))
      .sort((x, y) => y.frac - x.frac || weightOf(y.c) - weightOf(x.c) || tieKey.get(x.c)! - tieKey.get(y.c)! || (x.c < y.c ? -1 : 1));
    for (const q of byFrac) {
      if (left <= 0) break;
      alloc.set(q.c, alloc.get(q.c)! + 1);
      left--;
      given++;
    }
    remaining -= given;
    open = open.filter((c) => alloc.get(c)! < capacity(c));
    if (given === 0) break;
  }
  return alloc;
}

/**
 * `count` distinct indices in [0, n) spread evenly: the midpoint of each of `count`
 * equal-width strata, or a uniformly random member of each stratum when `rng` is given.
 */
function spreadIndices(n: number, count: number, rng?: () => number): number[] {
  if (count >= n) return Array.from({ length: n }, (_, i) => i);
  if (rng) {
    return Array.from({ length: count }, (_, j) => {
      const lo = Math.floor((j * n) / count);
      const hi = Math.floor(((j + 1) * n) / count); // exclusive; hi > lo since count < n
      return Math.min(hi - 1, lo + Math.floor(rng() * (hi - lo)));
    });
  }
  const out: number[] = [];
  let prev = -1;
  for (let j = 0; j < count; j++) {
    let idx = Math.floor(((j + 0.5) * n) / count);
    if (idx <= prev) idx = prev + 1;
    const maxAllowed = n - (count - j);
    if (idx > maxAllowed) idx = maxAllowed;
    out.push(idx);
    prev = idx;
  }
  return out;
}
