// Daily study plan builder. Pure: no I/O.
//
// Splits the day's minutes into
//   weak_area  ~60%  categories ranked by exam weight x gap below the target
//   review     ~25%  FSRS due cards, capped by how many are actually due
//   mixed      ~15%  questions from every topic, like the real test
// The split shifts with the phase (days until exam): early phases lean on weak
// areas, the final week shifts toward mixed, exam-like practice. Unused review
// time flows back to weak areas (or mixed when nothing is weak).
// ~45 seconds per question: read or hear it, answer, check the official answers.

import type { TestRules } from "./civics";
import { coverageOf, passingAbility, shrinkCategories, type MasteryInput } from "./readiness";

export type PlanBlock = {
  kind: "weak_area" | "review" | "mixed";
  categoryId?: string;
  minutes: number;
  questionCount: number;
  label: string;
};

export type PlanPhase = "foundation" | "build" | "sharpen" | "final_week";

export type DailyPlan = {
  totalMinutes: number;
  daysLeft: number | null;
  phase: PlanPhase;
  blocks: PlanBlock[];
};

export const MINUTES_PER_QUESTION = 0.75;
/** Aim well above the passing standard: about 80% right where 60% passes. */
const TARGET_MARGIN = 1;
const MAX_WEAK_BLOCKS = 3;
const MIN_BLOCK_MINUTES = 5;
const DAY_MS = 86_400_000;

const SPLITS: Record<PlanPhase, { weak: number; review: number; mixed: number }> = {
  foundation: { weak: 0.65, review: 0.2, mixed: 0.15 },
  build: { weak: 0.6, review: 0.25, mixed: 0.15 },
  sharpen: { weak: 0.5, review: 0.25, mixed: 0.25 },
  final_week: { weak: 0.3, review: 0.25, mixed: 0.45 },
};

/**
 * Calendar date (YYYY-MM-DD) of `date` in an IANA time zone (default UTC).
 * Servers run in UTC, so pass the user's zone (e.g. "Asia/Manila") or users
 * east of UTC get yesterday's date between local midnight and the UTC rollover.
 * Unknown zones fall back to UTC.
 */
export function localDateString(date: Date, timeZone = "UTC"): string {
  const format = (tz: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  try {
    return format(timeZone);
  } catch {
    return format("UTC");
  }
}

const parseDate = (s: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.trim());
  if (!match) return null;
  const t = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(t) ? t : null;
};

/**
 * Whole calendar days from `today` (as a date in `timeZone`, default UTC) to
 * `examDate` (YYYY-MM-DD, or an ISO string whose date part is used).
 * 0 = exam is today, negative = exam date has passed, null = no/invalid date.
 */
export function daysUntil(examDate: string | null, today: Date, timeZone?: string): number | null {
  if (!examDate || Number.isNaN(today.getTime())) return null;
  const exam = parseDate(examDate);
  const base = parseDate(localDateString(today, timeZone));
  if (exam === null || base === null) return null;
  return Math.round((exam - base) / DAY_MS);
}

/**
 * Phase from days left. No date: foundation until half the official list is
 * covered, then build. Past exam date (daysLeft < 0): `build` — the candidate
 * is presumably retaking or rescheduling, so balanced practice rather than a
 * permanent final-week cram; `daysLeft` is returned as-is (negative) so the UI
 * can prompt for a new exam date.
 */
function phaseFor(daysLeft: number | null, coverage: number): PlanPhase {
  if (daysLeft === null) return coverage < 0.5 ? "foundation" : "build";
  if (daysLeft < 0) return "build";
  if (daysLeft <= 7) return "final_week";
  if (daysLeft <= 21) return "sharpen";
  if (daysLeft <= 56) return "build";
  return "foundation";
}

const questionsFor = (minutes: number) => Math.max(1, Math.round(minutes / MINUTES_PER_QUESTION));

/** Split `total` integer minutes across `parts` proportionally (largest remainder). */
function apportion(total: number, parts: number[]): number[] {
  const sum = parts.reduce((s, p) => s + p, 0);
  if (sum <= 0 || total <= 0) return parts.map(() => 0);
  const raw = parts.map((p) => (p / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((s, x) => s + x, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k][1]]++;
  return out;
}

export function buildDailyPlan(args: {
  examDate: string | null;
  minutesPerDay: number;
  mastery: MasteryInput[];
  weights: Record<string, number>;
  rules: TestRules;
  categoryNames: Record<string, string>;
  dueReviewCount: number;
  today: Date;
  /** User's IANA time zone (e.g. "Asia/Manila") for computing days left. Default UTC. */
  timeZone?: string;
}): DailyPlan {
  const total = Number.isFinite(args.minutesPerDay) ? Math.max(0, Math.round(args.minutesPerDay)) : 0;
  const due = Number.isFinite(args.dueReviewCount) ? Math.max(0, Math.floor(args.dueReviewCount)) : 0;
  const daysLeft = daysUntil(args.examDate, args.today, args.timeZone);

  const passing = passingAbility(args.rules);
  const cats = shrinkCategories(args.mastery, args.weights, passing);
  const coverage = coverageOf(cats, args.rules.bank);
  const phase = phaseFor(daysLeft, coverage);

  if (total === 0) return { totalMinutes: 0, daysLeft, phase, blocks: [] };

  // Weak-area priority: weight x (gap below target + uncertainty bonus).
  const target = passing + TARGET_MARGIN;
  const ranked = cats
    .map((c) => ({ ...c, priority: c.weight * (Math.max(0, target - c.theta) + 0.5 * c.sd) }))
    .filter((c) => c.priority > 0)
    .sort((a, b) => b.priority - a.priority);

  const split = SPLITS[phase];
  let reviewMin = Math.min(Math.round(total * split.review), Math.ceil(due * MINUTES_PER_QUESTION));
  let mixedMin = Math.round(total * split.mixed);
  let weakMin = total - reviewMin - mixedMin;
  if (ranked.length === 0) {
    mixedMin += weakMin;
    weakMin = 0;
  }
  // Short sessions: don't fragment into tiny blocks. Final week keeps a real
  // mixed block (exam rehearsal matters most); otherwise fold it into weak areas.
  if (mixedMin > 0 && mixedMin < MIN_BLOCK_MINUTES && weakMin > 0) {
    if (phase === "final_week") {
      const moved = Math.min(weakMin, MIN_BLOCK_MINUTES - mixedMin);
      weakMin -= moved;
      mixedMin += moved;
    } else {
      weakMin += mixedMin;
      mixedMin = 0;
    }
  }
  if (reviewMin < 0) reviewMin = 0;

  const blocks: PlanBlock[] = [];

  if (weakMin > 0) {
    const n = Math.max(1, Math.min(MAX_WEAK_BLOCKS, ranked.length, Math.floor(weakMin / MIN_BLOCK_MINUTES)));
    const chosen = ranked.slice(0, n);
    const minutes = apportion(weakMin, chosen.map((c) => c.priority));
    chosen.forEach((c, i) => {
      if (minutes[i] <= 0) return;
      const name = args.categoryNames[c.categoryId] ?? "Weak area";
      blocks.push({
        kind: "weak_area",
        categoryId: c.categoryId,
        minutes: minutes[i],
        // A small topic can have fewer questions than the time allows.
        questionCount: Math.min(questionsFor(minutes[i]), Math.round(c.weight * args.rules.bank)),
        label: `Focus: ${name}`,
      });
    });
  }

  if (reviewMin > 0) {
    const count = Math.min(due, questionsFor(reviewMin));
    blocks.push({
      kind: "review",
      minutes: reviewMin,
      questionCount: count,
      label: `Review ${count} due question${count === 1 ? "" : "s"}`,
    });
  }

  if (mixedMin > 0) {
    blocks.push({
      kind: "mixed",
      minutes: mixedMin,
      questionCount: questionsFor(mixedMin),
      label: phase === "final_week" ? "Test-style mixed practice" : "Mixed practice",
    });
  }

  return {
    totalMinutes: blocks.reduce((s, b) => s + b.minutes, 0),
    daysLeft,
    phase,
    blocks,
  };
}
