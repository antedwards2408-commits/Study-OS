/**
 * Self-test for the adaptive exam engine: simulates examinees of known ability.
 * Run: npx tsx scripts/engine-selftest.ts
 * Exits non-zero if any sanity threshold fails.
 */
import {
  buildDiagnosticBlueprint,
  estimateAbility,
  initialAbility,
  passProbability,
  selectNextItem,
  shouldStop,
  updateAbility,
  type AbilityState,
  type ItemMeta,
} from '../src/lib/exam/engine';
import { probability } from '../src/lib/exam/engine/irt';

// ---- deterministic RNG -------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261221);
function normal(): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

// ---- simulated NCLEX-RN pool -------------------------------------------------
const WEIGHTS: Record<string, number> = {
  'management-of-care': 0.18,
  'safety-infection-control': 0.13,
  'health-promotion': 0.09,
  psychosocial: 0.09,
  'basic-care-comfort': 0.09,
  pharmacology: 0.16,
  'risk-reduction': 0.12,
  'physiological-adaptation': 0.14,
};
const cats = Object.keys(WEIGHTS);
const POOL_SIZE = 1600;
const pool: ItemMeta[] = Array.from({ length: POOL_SIZE }, (_, i) => ({
  id: `q${i}`,
  categoryId: cats[i % cats.length],
  difficulty: 1.2 * normal(),
  discrimination: Math.exp(0.3 * normal()),
}));
const itemById = new Map(pool.map((it) => [it.id, it]));

/** Simulated response; 25% of items are partial-credit (5-point SATA-like). */
function respond(theta: number, item: ItemMeta, idx: number): number {
  const p = probability(theta, item);
  if (idx % 4 !== 3) return rng() < p ? 1 : 0;
  let k = 0;
  for (let j = 0; j < 4; j++) if (rng() < p) k++;
  return k / 4;
}

const failures: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
  if (!ok) failures.push(name);
}
const fmt = (x: number, d = 3) => x.toFixed(d);
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const pct = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

// ---- run one CAT -------------------------------------------------------------
type CatResult = { theta: number; seq: AbilityState; full: AbilityState; length: number; passed: boolean; counts: Record<string, number> };
function runCat(trueTheta: number, minItems: number, maxItems: number): CatResult {
  let ability = initialAbility();
  const answeredIds = new Set<string>();
  const counts: Record<string, number> = {};
  const responses: { difficulty: number; discrimination: number; score: number }[] = [];
  let passed = false;
  for (;;) {
    const item = selectNextItem({ ability, pool, answeredIds, categoryWeights: WEIGHTS, categoryCounts: counts, rng });
    if (!item) break;
    const score = respond(trueTheta, item, responses.length);
    answeredIds.add(item.id);
    counts[item.categoryId] = (counts[item.categoryId] ?? 0) + 1;
    responses.push({ difficulty: item.difficulty, discrimination: item.discrimination, score });
    ability = updateAbility(ability, item, score);
    const s = shouldStop({ ability, passingAbility: 0, minItems, maxItems });
    if (s.stop) {
      passed = s.passed ?? false;
      break;
    }
  }
  return { theta: trueTheta, seq: ability, full: estimateAbility(responses), length: responses.length, passed, counts };
}

console.log(`Engine self-test — pool ${POOL_SIZE} items, ${cats.length} categories\n`);

// 1) Recovery with a fixed-length 150-item CAT (no early stop).
console.log('1) Ability recovery (fixed 150-item CAT, 300 examinees, theta ~ N(0,1))');
{
  const errSeq: number[] = [];
  const errFull: number[] = [];
  const ses: number[] = [];
  let covered = 0;
  const N = 300;
  for (let i = 0; i < N; i++) {
    const t = normal();
    const r = runCat(t, 150, 150);
    errSeq.push(r.seq.theta - t);
    errFull.push(r.full.theta - t);
    ses.push(r.full.se);
    if (Math.abs(r.full.theta - t) <= 1.96 * r.full.se) covered++;
  }
  const rmse = (e: number[]) => Math.sqrt(mean(e.map((x) => x * x)));
  console.log(`  sequential update : RMSE ${fmt(rmse(errSeq))}  bias ${fmt(mean(errSeq))}`);
  console.log(`  full EAP re-est.  : RMSE ${fmt(rmse(errFull))}  bias ${fmt(mean(errFull))}  mean se ${fmt(mean(ses))}`);
  console.log(`  95% CI coverage   : ${fmt((100 * covered) / N, 1)}%`);
  check('full EAP RMSE < 0.30', rmse(errFull) < 0.3, fmt(rmse(errFull)));
  check('sequential RMSE < 0.32', rmse(errSeq) < 0.32, fmt(rmse(errSeq)));
  check('|bias| < 0.08', Math.abs(mean(errFull)) < 0.08, fmt(mean(errFull)));
  check('CI coverage 90–99%', covered / N > 0.9 && covered / N < 0.99, `${fmt((100 * covered) / N, 1)}%`);
}

// 2) NCLEX-style CAT (min 85, max 150, 95% CI rule).
console.log('\n2) NCLEX-style CAT (min 85 / max 150, 95% CI rule, 1000 examinees, theta ~ N(0,1))');
{
  const N = 1000;
  const results: CatResult[] = [];
  for (let i = 0; i < N; i++) results.push(runCat(normal(), 85, 150));
  const lengths = results.map((r) => r.length);
  const correct = results.filter((r) => r.passed === r.theta >= 0).length;
  const clear = results.filter((r) => Math.abs(r.theta) > 0.5);
  const clearCorrect = clear.filter((r) => r.passed === r.theta >= 0).length;
  const atMin = lengths.filter((l) => l === 85).length;
  const atMax = lengths.filter((l) => l === 150).length;
  console.log(
    `  length: mean ${fmt(mean(lengths), 1)}  median ${pct(lengths, 0.5)}  p90 ${pct(lengths, 0.9)}  ` +
      `stopped at min ${fmt((100 * atMin) / N, 1)}%  hit max ${fmt((100 * atMax) / N, 1)}%`,
  );
  console.log(`  pass-decision accuracy: overall ${fmt((100 * correct) / N, 1)}%  |theta|>0.5: ${fmt((100 * clearCorrect) / clear.length, 1)}%`);
  const bands: [number, number][] = [[-9, -1], [-1, -0.5], [-0.5, -0.2], [-0.2, 0], [0, 0.2], [0.2, 0.5], [0.5, 1], [1, 9]];
  for (const [lo, hi] of bands) {
    const b = results.filter((r) => r.theta >= lo && r.theta < hi);
    if (b.length === 0) continue;
    const passRate = b.filter((r) => r.passed).length / b.length;
    console.log(
      `    theta [${String(lo).padStart(4)}, ${String(hi).padStart(4)}): n=${String(b.length).padStart(4)}  ` +
        `mean len ${fmt(mean(b.map((r) => r.length)), 1).padStart(5)}  pass rate ${fmt(100 * passRate, 1).padStart(5)}%`,
    );
  }
  // Blueprint adherence: max |observed share − weight| per examinee.
  const devs = results.map((r) => Math.max(...cats.map((c) => Math.abs((r.counts[c] ?? 0) / r.length - WEIGHTS[c]))));
  console.log(`  content balance: mean max |share − weight| ${fmt(mean(devs))}`);
  // Exposure: share of examinees seeing the most-used item.
  check('overall accuracy ≥ 90%', correct / N >= 0.9, `${fmt((100 * correct) / N, 1)}%`);
  check('accuracy ≥ 98% when |theta| > 0.5', clearCorrect / clear.length >= 0.98, `${fmt((100 * clearCorrect) / clear.length, 1)}%`);
  check('lengths within [85,150]', lengths.every((l) => l >= 85 && l <= 150), `${Math.min(...lengths)}–${Math.max(...lengths)}`);
  check('content balance within 2 items', mean(devs) < 0.02, fmt(mean(devs)));
}

// 3) Item exposure. Randomesque selection is deliberately light: it spreads use of
// near-equivalent items but does not cap exposure the way Sympson–Hetter would.
console.log('\n3) Item exposure (85 items each, 200 examinees per scenario)');
function exposureRun(draw: () => number): { distinct: number; maxRate: number } {
  const exposure = new Map<string, number>();
  for (let i = 0; i < 200; i++) {
    const t = draw();
    let ability = initialAbility();
    const answeredIds = new Set<string>();
    const counts: Record<string, number> = {};
    for (let k = 0; k < 85; k++) {
      const it = selectNextItem({ ability, pool, answeredIds, categoryWeights: WEIGHTS, categoryCounts: counts, rng })!;
      answeredIds.add(it.id);
      counts[it.categoryId] = (counts[it.categoryId] ?? 0) + 1;
      exposure.set(it.id, (exposure.get(it.id) ?? 0) + 1);
      ability = updateAbility(ability, it, respond(t, it, k));
    }
  }
  return { distinct: exposure.size, maxRate: Math.max(...exposure.values()) / 200 };
}
{
  const atZero = exposureRun(() => 0);
  const spread = exposureRun(normal);
  console.log(`  all at theta = 0 (worst case): distinct ${atZero.distinct}/${POOL_SIZE}  max exposure ${fmt(100 * atZero.maxRate, 1)}%`);
  console.log(`  theta ~ N(0,1)               : distinct ${spread.distinct}/${POOL_SIZE}  max exposure ${fmt(100 * spread.maxRate, 1)}%`);
  check('items used ≥ 2× test length at theta = 0', atZero.distinct >= 170, String(atZero.distinct));
  check('spread population uses > 25% of pool', spread.distinct > POOL_SIZE * 0.25, String(spread.distinct));
}

// 4) Diagnostic blueprint.
console.log('\n4) Diagnostic blueprint (40 items)');
{
  const ids = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total: 40 });
  const items = ids.map((id) => itemById.get(id)!);
  const perCat: Record<string, number> = {};
  for (const it of items) perCat[it.categoryId] = (perCat[it.categoryId] ?? 0) + 1;
  console.log(`  per category: ${cats.map((c) => `${c}=${perCat[c] ?? 0}`).join(', ')}`);
  const ds = items.map((it) => it.difficulty);
  console.log(`  difficulty: min ${fmt(Math.min(...ds), 2)}  median ${fmt(pct(ds, 0.5), 2)}  max ${fmt(Math.max(...ds), 2)}`);
  check('40 unique ids', ids.length === 40 && new Set(ids).size === 40, String(ids.length));
  check('allocation within 1 of weight·total', cats.every((c) => Math.abs((perCat[c] ?? 0) - WEIGHTS[c] * 40) < 1), JSON.stringify(perCat));
  check('spans difficulty', Math.min(...ds) < -1 && Math.max(...ds) > 1, `${fmt(Math.min(...ds), 2)}..${fmt(Math.max(...ds), 2)}`);
  const again = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total: 40 });
  check('no rng → deterministic', again.join() === ids.join(), 'same ids and order');
  const quota = (xs: string[]) => {
    const m: Record<string, number> = {};
    for (const id of xs) m[itemById.get(id)!.categoryId] = (m[itemById.get(id)!.categoryId] ?? 0) + 1;
    return cats.map((c) => m[c] ?? 0).join(',');
  };
  const r1 = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total: 40, rng: mulberry32(1) });
  const r2 = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total: 40, rng: mulberry32(2) });
  const overlap = r1.filter((id) => r2.includes(id)).length;
  console.log(`  rng blueprints: overlap ${overlap}/40, quotas ${quota(r1)} | ${quota(r2)}`);
  check('rng blueprints differ', r1.join() !== r2.join() && overlap < 40, `overlap ${overlap}/40`);
  // Quotas are the largest-remainder allocation; with an rng only exact ties
  // (here the three 0.09 categories) may swap which one gets the extra item.
  const okQuota = (xs: string[]) =>
    quota(xs)
      .split(',')
      .every((v, i) => Math.abs(Number(v) - WEIGHTS[cats[i]] * 40) < 1);
  check('rng blueprints keep category quotas', okQuota(r1) && okQuota(r2), `${quota(r1)} | ${quota(r2)}`);
  check('rng blueprints unique ids', new Set(r1).size === 40 && new Set(r2).size === 40, 'ok');
  const rd = r1.map((id) => itemById.get(id)!.difficulty);
  check('rng blueprint spans difficulty', Math.min(...rd) < -1 && Math.max(...rd) > 1, `${fmt(Math.min(...rd), 2)}..${fmt(Math.max(...rd), 2)}`);
  const small = buildDiagnosticBlueprint({ pool: pool.slice(0, 10), categoryWeights: WEIGHTS, total: 40 });
  check('small pool returns all items', small.length === 10, String(small.length));
  // Diagnostic scoring recovery.
  const errs: number[] = [];
  for (let i = 0; i < 300; i++) {
    const t = normal();
    const est = estimateAbility(items.map((it, k) => ({ ...it, score: respond(t, it, k) })));
    errs.push(est.theta - t);
  }
  console.log(`  40-item diagnostic recovery RMSE ${fmt(Math.sqrt(mean(errs.map((e) => e * e))))}`);
}

// 5) Unit-level sanity.
console.log('\n5) Unit checks');
{
  const a0 = initialAbility();
  check('initialAbility', a0.theta === 0 && a0.se >= 1 && a0.n === 0, JSON.stringify(a0));
  const up = updateAbility(a0, { difficulty: 0, discrimination: 1 }, 1);
  const down = updateAbility(a0, { difficulty: 0, discrimination: 1 }, 0);
  check('correct raises / wrong lowers theta', up.theta > 0 && down.theta < 0 && up.se < a0.se, `${fmt(up.theta)} / ${fmt(down.theta)}`);
  const half = updateAbility(a0, { difficulty: 0, discrimination: 1 }, 0.5);
  check('half credit at b=theta keeps theta', Math.abs(half.theta) < 1e-6, fmt(half.theta, 6));
  check('passProbability(0 ± se, 0) = 0.5', Math.abs(passProbability({ theta: 0, se: 0.3, n: 1 }, 0) - 0.5) < 1e-6, 'ok');
  check('passProbability monotone', passProbability({ theta: 0.5, se: 0.25, n: 1 }, 0) > 0.97, fmt(passProbability({ theta: 0.5, se: 0.25, n: 1 }, 0)));
  check('no stop before min', !shouldStop({ ability: { theta: 3, se: 0.1, n: 10 }, passingAbility: 0, minItems: 85, maxItems: 150 }).stop, 'ok');
  const forced = shouldStop({ ability: { theta: -0.01, se: 0.3, n: 150 }, passingAbility: 0, minItems: 85, maxItems: 150 });
  check('forced stop at max uses theta', forced.stop && forced.passed === false, JSON.stringify(forced));
  check('null when pool exhausted', selectNextItem({ ability: a0, pool: pool.slice(0, 2), answeredIds: new Set(['q0', 'q1']), categoryWeights: WEIGHTS, categoryCounts: {} }) === null, 'ok');
  check('empty estimate = prior', estimateAbility([]).theta === 0, 'ok');
}

console.log(failures.length ? `\n${failures.length} check(s) FAILED: ${failures.join(', ')}` : '\nAll checks passed.');
if (failures.length) process.exit(1);
