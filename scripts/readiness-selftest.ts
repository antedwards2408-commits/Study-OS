// Self-test for the readiness model, daily planner and FSRS scheduler.
// Run: npx tsx scripts/readiness-selftest.ts   (exits non-zero on failure)

import { NCLEX_RN_CATEGORIES } from "../src/lib/exam/constants";
import { computeReadiness, EXAM_DAY_SD, type MasteryInput } from "../src/lib/exam/readiness";
import { buildDailyPlan, daysUntil, localDateString } from "../src/lib/exam/planner";
import { FSRS_DEFAULT_WEIGHTS, newCard, retrievability, scheduleReview, type Grade, type ReviewCard } from "../src/lib/exam/fsrs";

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

const weights = Object.fromEntries(NCLEX_RN_CATEGORIES.map((c) => [c.id, c.weight]));
const names = Object.fromEntries(NCLEX_RN_CATEGORIES.map((c) => [c.id, c.name]));
const ids = NCLEX_RN_CATEGORIES.map((c) => c.id);
const uniform = (ability: number, uncertainty: number, attemptsCount: number): MasteryInput[] =>
  ids.map((categoryId) => ({ categoryId, ability, uncertainty, attemptsCount }));

// ---------------------------------------------------------------- readiness
console.log("\n== Readiness ==");
const scenarios: [string, MasteryInput[]][] = [
  ["no data", []],
  ["3 lucky answers everywhere (theta +2)", uniform(2, 1.2, 3)],
  ["at standard, 30 attempts each", uniform(0, 0.3, 30)],
  ["solid (+0.8), 40 attempts each", uniform(0.8, 0.25, 40)],
  ["strong (+1.5), 60 attempts each", uniform(1.5, 0.2, 60)],
  ["weak (-1.0), 40 attempts each", uniform(-1, 0.25, 40)],
  ["half the blueprint covered at +1", uniform(1, 0.3, 30).map((m, i) => (i % 2 ? { ...m, attemptsCount: 0 } : m))],
];
const results = scenarios.map(([name, mastery]) => {
  const r = computeReadiness({ mastery, weights, passingAbility: 0 });
  console.log(
    `  ${name.padEnd(42)} p=${pct(r.probability).padStart(6)} [${pct(r.low)}, ${pct(r.high)}] cov=${pct(r.coverage)} ${r.label}`,
  );
  return r;
});
for (const r of results) {
  const ok = r.low <= r.probability && r.probability <= r.high && r.low >= 0 && r.high <= 1;
  if (!ok) check("low <= p <= high within [0,1]", false, JSON.stringify(r));
}
check("interval ordered and bounded for all scenarios", results.every((r) => r.low <= r.probability && r.probability <= r.high));
check("no data -> not_enough_data, coverage 0", results[0].label === "not_enough_data" && results[0].coverage === 0);
check("few lucky answers stay not_enough_data and p < 0.8", results[1].label === "not_enough_data" && results[1].probability < 0.8, pct(results[1].probability));
check("at standard -> borderline-ish (0.3..0.6)", results[2].probability > 0.3 && results[2].probability < 0.6, pct(results[2].probability));
check("monotone in ability (weak < standard < solid < strong)",
  results[5].probability < results[2].probability && results[2].probability < results[3].probability && results[3].probability < results[4].probability);
check("strong -> very_likely", results[4].label === "very_likely");
check("weak -> unlikely", results[5].label === "unlikely");
check("full coverage = 1", Math.abs(results[3].coverage - 1) < 1e-9);
check("half coverage reflects weights", Math.abs(results[6].coverage - (0.18 + 0.09 + 0.09 + 0.12)) < 1e-9, pct(results[6].coverage));
const tight = computeReadiness({ mastery: uniform(0.5, 0.1, 100), weights, passingAbility: 0 });
const loose = computeReadiness({ mastery: uniform(0.5, 0.6, 100), weights, passingAbility: 0 });
check("more uncertainty -> wider interval", tight.high - tight.low < loose.high - loose.low);
const shifted = computeReadiness({ mastery: uniform(0.5, 0.25, 40), weights, passingAbility: 0.5 });
const thinMid = computeReadiness({ mastery: uniform(0.25, 1.0, 12), weights, passingAbility: 0 });
const thickMid = computeReadiness({ mastery: uniform(0, 0.05, 400), weights, passingAbility: 0 });
console.log(`  p~50% thin data: [${pct(thinMid.low)}, ${pct(thinMid.high)}]  thick data: [${pct(thickMid.low)}, ${pct(thickMid.high)}]  (sigma=${EXAM_DAY_SD})`);
check("low/high carry info: same p~0.5, interval narrows with data",
  Math.abs(thinMid.probability - 0.5) < 0.05 && Math.abs(thickMid.probability - 0.5) < 0.05 && thickMid.high - thickMid.low < (thinMid.high - thinMid.low) / 2);
check("passingAbility shifts standard", Math.abs(shifted.probability - results[2].probability) < 0.15, pct(shifted.probability));

// ---------------------------------------------------------------- planner
console.log("\n== Daily planner ==");
const today = new Date("2026-12-21T09:00:00Z");
const mixedMastery: MasteryInput[] = ids.map((categoryId, i) => ({
  categoryId,
  ability: [-1.2, 0.4, 0.9, -0.3, 1.1, -0.8, 0.2, 0.6][i],
  uncertainty: 0.35,
  attemptsCount: 25,
}));
const planCases: [string, string | null, number, number][] = [
  ["no exam date, 60 min, 30 due", null, 60, 30],
  ["exam in 90 days, 90 min, 50 due", "2027-03-21", 90, 50],
  ["exam in 30 days, 60 min, 4 due", "2027-01-20", 60, 4],
  ["exam in 14 days, 120 min, 200 due", "2027-01-04", 120, 200],
  ["exam in 5 days, 60 min, 10 due", "2026-12-26", 60, 10],
  ["exam in 3 days, 20 min, 0 due", "2026-12-24", 20, 0],
  ["0 minutes", "2027-03-21", 0, 10],
];
for (const [name, examDate, minutesPerDay, dueReviewCount] of planCases) {
  const plan = buildDailyPlan({ examDate, minutesPerDay, mastery: mixedMastery, weights, categoryNames: names, dueReviewCount, today });
  console.log(`  ${name}: phase=${plan.phase} daysLeft=${plan.daysLeft} total=${plan.totalMinutes}`);
  for (const b of plan.blocks) console.log(`      - ${b.kind.padEnd(9)} ${String(b.minutes).padStart(3)} min ${String(b.questionCount).padStart(3)} q  ${b.label}`);
  check(`${name}: minutes sum to budget`, plan.totalMinutes === minutesPerDay && plan.blocks.reduce((s, b) => s + b.minutes, 0) === minutesPerDay);
  const review = plan.blocks.find((b) => b.kind === "review");
  check(`${name}: review capped by due count`, !review || review.questionCount <= dueReviewCount);
}
const p90 = buildDailyPlan({ examDate: "2027-03-21", minutesPerDay: 90, mastery: mixedMastery, weights, categoryNames: names, dueReviewCount: 50, today });
check("90 days -> foundation, daysLeft 90", p90.phase === "foundation" && p90.daysLeft === 90);
check("weakest weighted category first (Management of Care)", p90.blocks[0]?.categoryId === ids[0]);
const weakShare = (p: typeof p90) => p.blocks.filter((b) => b.kind === "weak_area").reduce((s, b) => s + b.minutes, 0) / p.totalMinutes;
const mixedShare = (p: typeof p90) => p.blocks.filter((b) => b.kind === "mixed").reduce((s, b) => s + b.minutes, 0) / p.totalMinutes;
const p5 = buildDailyPlan({ examDate: "2026-12-26", minutesPerDay: 90, mastery: mixedMastery, weights, categoryNames: names, dueReviewCount: 50, today });
check("final week shifts toward mixed", p5.phase === "final_week" && mixedShare(p5) > mixedShare(p90) && weakShare(p5) < weakShare(p90));
const pNoDue = buildDailyPlan({ examDate: null, minutesPerDay: 60, mastery: mixedMastery, weights, categoryNames: names, dueReviewCount: 0, today });
check("no due reviews -> no review block, time reallocated", !pNoDue.blocks.some((b) => b.kind === "review") && pNoDue.totalMinutes === 60);
const pNew = buildDailyPlan({ examDate: null, minutesPerDay: 45, mastery: [], weights, categoryNames: names, dueReviewCount: 0, today });
check("brand-new user, no date -> foundation plan with weak-area blocks", pNew.phase === "foundation" && pNew.blocks.some((b) => b.kind === "weak_area"));

// Time zones: 2026-12-20T17:00Z is 01:00 on Dec 21 in Manila (UTC+8).
const lateUtc = new Date("2026-12-20T17:00:00Z");
console.log(`  ${lateUtc.toISOString()} -> UTC ${localDateString(lateUtc)}, Manila ${localDateString(lateUtc, "Asia/Manila")}`);
check("localDateString respects time zone", localDateString(lateUtc) === "2026-12-20" && localDateString(lateUtc, "Asia/Manila") === "2026-12-21");
check("daysUntil respects time zone", daysUntil("2026-12-26", lateUtc) === 6 && daysUntil("2026-12-26", lateUtc, "Asia/Manila") === 5);
check("unknown time zone falls back to UTC", localDateString(lateUtc, "Not/AZone") === "2026-12-20");
const pTz = buildDailyPlan({ examDate: "2026-12-28", minutesPerDay: 60, mastery: mixedMastery, weights, categoryNames: names, dueReviewCount: 5, today: lateUtc, timeZone: "Asia/Manila" });
check("buildDailyPlan uses timeZone (7 days -> final_week)", pTz.daysLeft === 7 && pTz.phase === "final_week", `daysLeft=${pTz.daysLeft}`);
const pPast = buildDailyPlan({ examDate: "2026-12-01", minutesPerDay: 60, mastery: mixedMastery, weights, categoryNames: names, dueReviewCount: 5, today });
console.log(`  exam date passed: phase=${pPast.phase} daysLeft=${pPast.daysLeft}`);
check("past exam date -> build, negative daysLeft", pPast.phase === "build" && pPast.daysLeft === -20 && pPast.totalMinutes === 60);

// ---------------------------------------------------------------- FSRS
console.log("\n== FSRS-5 ==");
const t0 = new Date("2026-12-21T09:00:00Z");
const days = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 86_400_000;
const fmt = (c: ReviewCard, now: Date) =>
  `state=${c.state.padEnd(10)} S=${c.stability.toFixed(2).padStart(7)} D=${c.difficulty.toFixed(2)} reps=${c.reps} lapses=${c.lapses} due in ${days(now, c.dueAt).toFixed(3)}d`;

const firsts = ([1, 2, 3, 4] as Grade[]).map((g) => scheduleReview(newCard(t0), g, t0));
firsts.forEach((c, i) => console.log(`  first review grade ${i + 1}: ${fmt(c, t0)}`));
check("new card due now, retrievability 0", newCard(t0).dueAt.getTime() === t0.getTime() && retrievability(newCard(t0), t0) === 0);
check("initial stability = w0..w3", Math.abs(firsts[0].stability - 0.40255) < 1e-9 && Math.abs(firsts[3].stability - 15.69105) < 1e-9);
check("initial difficulty decreases with grade", firsts[0].difficulty > firsts[1].difficulty && firsts[1].difficulty > firsts[2].difficulty && firsts[2].difficulty > firsts[3].difficulty);
check("easy graduates immediately (~16 days)", firsts[3].state === "review" && Math.round(days(t0, firsts[3].dueAt)) === 16);
check("again/hard/good stay in learning", firsts.slice(0, 3).every((c) => c.state === "learning"));

// Good-every-time trajectory.
console.log("  'good' every time it's due:");
let card = newCard(t0);
let now = t0;
const intervals: number[] = [];
for (let i = 0; i < 8; i++) {
  card = scheduleReview(card, 3, now);
  console.log(`    #${i + 1} ${fmt(card, now)}`);
  if (card.state === "review") intervals.push(days(now, card.dueAt));
  now = card.dueAt;
}
check("review intervals grow monotonically", intervals.every((d, i) => i === 0 || d > intervals[i - 1]), intervals.map((d) => d.toFixed(0)).join(","));
check("retrievability at due date ~= 0.9", Math.abs(retrievability(card, card.dueAt) - 0.9) < 0.03, retrievability(card, card.dueAt).toFixed(3));
check("retrievability decays over time", retrievability(card, new Date(card.dueAt.getTime() + 100 * 86_400_000)) < retrievability(card, card.dueAt));

// Lapse.
const lapsed = scheduleReview(card, 1, card.dueAt);
console.log(`  lapse on mature card: ${fmt(lapsed, card.dueAt)}`);
check("lapse -> relearning, lapses+1, stability drops", lapsed.state === "relearning" && lapsed.lapses === card.lapses + 1 && lapsed.stability < card.stability);
const wts = FSRS_DEFAULT_WEIGHTS;
check("post-lapse stability <= S / e^(w17*w18)", lapsed.stability <= card.stability / Math.exp(wts[17] * wts[18]) + 1e-9);
const learningAgain = scheduleReview(firsts[2], 1, new Date(t0.getTime() + 10 * 60_000));
check("again in learning -> back to first step (1 min)", learningAgain.state === "learning" && Math.round((learningAgain.dueAt.getTime() - t0.getTime()) / 60_000) === 11);
const recovered = scheduleReview(lapsed, 3, lapsed.dueAt);
console.log(`  relearn 'good': ${fmt(recovered, lapsed.dueAt)}`);
check("relearning good -> back to review", recovered.state === "review" && days(lapsed.dueAt, recovered.dueAt) >= 1);

// Grade ordering on a mature card.
const due = card.dueAt;
const byGrade = ([2, 3, 4] as Grade[]).map((g) => days(due, scheduleReview(card, g, due).dueAt));
console.log(`  mature card intervals hard/good/easy: ${byGrade.map((d) => d.toFixed(0)).join(" / ")} days`);
check("hard < good < easy intervals", byGrade[0] < byGrade[1] && byGrade[1] < byGrade[2]);
check("input card not mutated", card.reps === 8);
check("difficulty stays in [1,10]", [lapsed, recovered, ...firsts].every((c) => c.difficulty >= 1 && c.difficulty <= 10));

console.log(`\n${failures === 0 ? "All checks passed." : `${failures} check(s) FAILED.`}`);
process.exit(failures === 0 ? 0 : 1);
