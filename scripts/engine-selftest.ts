/**
 * Self-test for ability estimates and the diagnostic blueprint.
 * Run: npx tsx scripts/engine-selftest.ts
 * Exits non-zero if any sanity threshold fails.
 */
import {
  buildDiagnosticBlueprint,
  estimateAbility,
  initialAbility,
  probability,
  updateAbility,
  type ItemMeta,
} from '../src/lib/exam/engine';
import { CIVICS_2025, questionId, topicWeights } from '../src/lib/exam/civics';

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

// ---- the 2025 civics list: every question has the same difficulty --------------
const WEIGHTS = topicWeights(CIVICS_2025);
const cats = CIVICS_2025.topics.map((t) => t.id);
let number = 0;
const pool: ItemMeta[] = CIVICS_2025.topics.flatMap((t) =>
  Array.from({ length: t.size }, () => ({
    id: questionId('2025', ++number),
    categoryId: t.id,
    difficulty: 0,
    discrimination: 1,
  })),
);
const topicOf = new Map(pool.map((it) => [it.id, it.categoryId]));

const failures: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
  if (!ok) failures.push(name);
}
const fmt = (x: number, d = 3) => x.toFixed(d);
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

// 1) Ability recovery from the number of answers learners really give.
console.log('1) Ability recovery (400 learners, theta ~ N(0,1))');
for (const [n, limit] of [[20, 0.5], [60, 0.35], [128, 0.25]] as const) {
  const errors: number[] = [];
  const updates: number[] = [];
  for (let i = 0; i < 400; i++) {
    const t = normal();
    const answers = pool.slice(0, n).map((it) => ({ ...it, score: rng() < probability(t, it) ? 1 : 0 }));
    errors.push(estimateAbility(answers).theta - t);
    updates.push(answers.reduce((a, it) => updateAbility(a, it, it.score), initialAbility()).theta - t);
  }
  const rmse = (e: number[]) => Math.sqrt(mean(e.map((x) => x * x)));
  check(`${n} answers: RMSE < ${limit}`, rmse(errors) < limit, fmt(rmse(errors)));
  check(`${n} answers: one-by-one update agrees`, Math.abs(rmse(updates) - rmse(errors)) < 0.05, fmt(rmse(updates)));
  check(`${n} answers: |bias| < 0.1`, Math.abs(mean(errors)) < 0.1, fmt(mean(errors)));
}

// 2) Diagnostic blueprint.
console.log('\n2) Diagnostic blueprint (20 items)');
{
  const total = 20;
  const okQuota = (ids: string[]) =>
    cats.every((c) => Math.abs(ids.filter((id) => topicOf.get(id) === c).length - WEIGHTS[c] * total) < 1);
  const ids = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total });
  check('20 unique ids', ids.length === total && new Set(ids).size === total, String(ids.length));
  check('topics get their share', okQuota(ids), cats.map((c) => ids.filter((id) => topicOf.get(id) === c).length).join(','));
  const r1 = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total, rng: mulberry32(1) });
  const r2 = buildDiagnosticBlueprint({ pool, categoryWeights: WEIGHTS, total, rng: mulberry32(2) });
  check('random blueprints differ', r1.join() !== r2.join(), `overlap ${r1.filter((id) => r2.includes(id)).length}/20`);
  check('random blueprints keep the shares', okQuota(r1) && okQuota(r2), 'ok');
  check('small pool returns all items', buildDiagnosticBlueprint({ pool: pool.slice(0, 10), categoryWeights: WEIGHTS, total }).length === 10, 'ok');
}

// 3) Unit-level sanity.
console.log('\n3) Unit checks');
{
  const a0 = initialAbility();
  check('initialAbility', a0.theta === 0 && a0.se >= 1 && a0.n === 0, JSON.stringify(a0));
  const item = { difficulty: 0, discrimination: 1 };
  const up = updateAbility(a0, item, 1);
  const down = updateAbility(a0, item, 0);
  check('correct raises / wrong lowers theta', up.theta > 0 && down.theta < 0 && up.se < a0.se, `${fmt(up.theta)} / ${fmt(down.theta)}`);
  check('half credit at b=theta keeps theta', Math.abs(updateAbility(a0, item, 0.5).theta) < 1e-6, 'ok');
  check('empty estimate = prior', estimateAbility([]).theta === 0, 'ok');
}

console.log(failures.length ? `\n${failures.length} check(s) FAILED: ${failures.join(', ')}` : '\nAll checks passed.');
if (failures.length) process.exit(1);
