import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { RangeScale, WIDE_RANGE } from "@/components/exam/home/readiness-gauge";
import { pct } from "@/components/exam/home/format";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { NCLEX_RN_CATEGORIES } from "@/lib/exam/constants";
import { EXAM_DAY_SD, Z_80, normalCdf } from "@/lib/exam/readiness";
import type { ExamSessionMode } from "@/types/exam";

export const metadata: Metadata = { title: "Session results" };

type CategoryResult = { categoryId: string; name: string; correct: number; total: number };

const MODE_TITLE: Record<ExamSessionMode, string> = {
  diagnostic: "Diagnostic",
  simulation: "Exam simulation",
  practice: "Practice",
  daily: "Daily practice",
};

/** Ability this close to the passing standard counts as near it. */
const NEAR_STANDARD = 0.2;

/** Same limit as the countdown in the session runner. */
const SIMULATION_TIME_LIMIT_MS = 5 * 60 * 60 * 1000;

const CATEGORY_ORDER = new Map<string, number>(NCLEX_RN_CATEGORIES.map((c, i) => [c.id, i]));
const CATEGORY_NAME = new Map<string, string>(NCLEX_RN_CATEGORIES.map((c) => [c.id, c.name]));

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Reads `byCategory` from the session's result jsonb if the finish endpoint stored it. */
function storedByCategory(result: Record<string, unknown>): CategoryResult[] | null {
  const raw = result.byCategory;
  if (!Array.isArray(raw)) return null;
  const rows: CategoryResult[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const correct = num(e.correct);
    const total = num(e.total);
    if (typeof e.categoryId !== "string" || correct === null || total === null) continue;
    rows.push({
      categoryId: e.categoryId,
      name: typeof e.name === "string" ? e.name : (CATEGORY_NAME.get(e.categoryId) ?? "Other"),
      correct,
      total,
    });
  }
  return rows;
}

/** Posterior SD of the session's ability estimate, if the stored state has it. */
function abilitySe(result: Record<string, unknown>): number | null {
  const state = result.ability;
  const se = state && typeof state === "object" ? num((state as Record<string, unknown>).se) : null;
  return se !== null && se > 0 ? se : null;
}

/**
 * This session's pass estimate with its range, on the same formula as the readiness model
 * (exam-day noise included). The stored passProbability leaves that noise out and reads too
 * high, so it isn't shown. Display only.
 */
function sessionEstimate(gap: number, se: number) {
  return {
    probability: normalCdf(gap / Math.hypot(se, EXAM_DAY_SD)),
    low: normalCdf((gap - Z_80 * se) / EXAM_DAY_SD),
    high: normalCdf((gap + Z_80 * se) / EXAM_DAY_SD),
  };
}

/** The outcome in one sentence, plus one line of context. */
function outcome(args: {
  mode: ExamSessionMode;
  itemCount: number;
  correctCount: number;
  passed: boolean | null;
  gap: number | null;
  se: number | null;
  timedOut: boolean;
}): { title: string; detail: string } {
  const { mode, itemCount, correctCount, passed, gap, se, timedOut } = args;
  if (itemCount === 0) {
    return { title: "No questions answered", detail: "This session ended before you submitted an answer." };
  }
  if (mode === "simulation") {
    if (passed === null) {
      return {
        title: "No pass or fail result",
        detail: timedOut
          ? "Time ran out before the result was clear. Your answers still count below."
          : "We ran out of new questions before the result was clear. Your answers still count below.",
      };
    }
    return passed
      ? { title: "You passed this simulation", detail: "You were above the passing standard. The real exam can still go differently." }
      : { title: "You didn't pass this simulation", detail: "You were below the passing standard. Start with the categories at the top of the list." };
  }
  if (mode === "diagnostic" && gap !== null) {
    // "Above" or "below" only when the likely range clears the standard; otherwise hedge.
    const sure = se !== null && Math.abs(gap) > Z_80 * se;
    const title =
      Math.abs(gap) < NEAR_STANDARD
        ? "You're near the passing standard"
        : `You're ${sure ? "" : "probably "}${gap > 0 ? "above" : "below"} the passing standard`;
    return { title, detail: "A first estimate. It gets more reliable as you practice." };
  }
  return {
    title: `${correctCount} of ${itemCount} fully correct`,
    detail:
      correctCount === itemCount
        ? "Nothing to correct in this session."
        : "Questions you missed come back in mistake review tomorrow.",
  };
}

function formatMinutes(ms: number): string {
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export default async function ExamSessionResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [{ sessionId }, query] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const { data: session } = await supabase
    .from("exam_sessions")
    .select("id, exam_id, mode, started_at, finished_at, score, ability_estimate, result")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!session) notFound();
  if (!session.finished_at) redirect(`/exam/session/${session.id}`);

  // The finish endpoint stores its payload at result.final:
  // { sessionId, mode, score, abilityEstimate, passProbability, passed, byCategory }.
  // Trust it when present; the fallbacks below only cover sessions without it.
  const result = (session.result ?? {}) as Record<string, unknown>;
  const final =
    result.final && typeof result.final === "object" && !Array.isArray(result.final)
      ? (result.final as Record<string, unknown>)
      : null;

  const [{ data: attempts }, { data: exam }] = await Promise.all([
    supabase
      .from("attempts")
      .select("question_id, correct, partial_score, time_ms")
      .eq("session_id", session.id)
      .eq("user_id", user.id),
    supabase.from("exams").select("name, passing_ability").eq("id", session.exam_id).maybeSingle(),
  ]);
  const attemptList = attempts ?? [];

  // ---- per-category breakdown ------------------------------------------------
  let byCategory = final ? (storedByCategory(final) ?? []) : null;
  if (!byCategory) {
    const questionIds = [...new Set(attemptList.map((a) => a.question_id))];
    const { data: questions } = questionIds.length
      ? await supabase.from("questions").select("id, category_id").in("id", questionIds)
      : { data: [] as { id: string; category_id: string }[] };
    const categoryByQuestion = new Map((questions ?? []).map((q) => [q.id, q.category_id]));
    const tally = new Map<string, CategoryResult>();
    for (const a of attemptList) {
      const categoryId = categoryByQuestion.get(a.question_id);
      if (!categoryId) continue;
      const row = tally.get(categoryId) ?? {
        categoryId,
        name: CATEGORY_NAME.get(categoryId) ?? "Other",
        correct: 0,
        total: 0,
      };
      row.total += 1;
      if (a.correct) row.correct += 1;
      tally.set(categoryId, row);
    }
    byCategory = [...tally.values()];
  }
  // Lowest score first, then test-plan order.
  byCategory = byCategory
    .filter((c) => c.total > 0)
    .sort(
      (a, b) =>
        a.correct / a.total - b.correct / b.total ||
        (CATEGORY_ORDER.get(a.categoryId) ?? 99) - (CATEGORY_ORDER.get(b.categoryId) ?? 99),
    );

  // ---- headline numbers ---------------------------------------------------------
  const itemCount = attemptList.length;
  const correctCount = attemptList.filter((a) => a.correct).length;
  const passingAbility = exam?.passing_ability ?? 0;
  let score: number | null;
  let ability: number | null;
  // Pass/fail is only ever what the server decided; it is never inferred here.
  let passed: boolean | null = null;
  if (final) {
    score = num(final.score);
    ability = num(final.abilityEstimate);
    passed = typeof final.passed === "boolean" ? final.passed : null;
  } else {
    score =
      num(session.score) ??
      (attemptList.length > 0
        ? attemptList.reduce((sum, a) => sum + (a.partial_score ?? 0), 0) / attemptList.length
        : null);
    ability = num(session.ability_estimate);
  }

  const timed = attemptList.filter((a) => typeof a.time_ms === "number");
  const answeringMs = timed.reduce((sum, a) => sum + (a.time_ms ?? 0), 0);

  // Ten practice questions say little about passing, so only the two assessments show it.
  const isAssessment = session.mode === "diagnostic" || session.mode === "simulation";
  const gap = ability !== null ? ability - passingAbility : null;
  const se = abilitySe(result);
  const range =
    isAssessment && itemCount > 0 && gap !== null && se !== null ? sessionEstimate(gap, se) : null;

  const { title, detail } = outcome({
    mode: session.mode,
    itemCount,
    correctCount,
    passed,
    gap,
    se,
    timedOut:
      new Date(session.finished_at).getTime() - new Date(session.started_at).getTime() >=
      SIMULATION_TIME_LIMIT_MS,
  });

  // Flags live in the browser and arrive in the URL: count only this session's questions.
  const answeredIds = new Set(attemptList.map((a) => a.question_id));
  const flagged = (typeof query.flagged === "string" ? query.flagged : "")
    .split(",")
    .filter((id) => answeredIds.has(id));
  const missedCount = itemCount - correctCount;
  const reviewHref = `/exam/review?session=${session.id}${
    flagged.length > 0 ? `&flagged=${encodeURIComponent(flagged.join(","))}` : ""
  }`;
  const reviewLabel =
    missedCount === 0
      ? `Review ${flagged.length} flagged`
      : flagged.length > 0
        ? "Review missed and flagged"
        : `Review ${missedCount} ${missedCount === 1 ? "mistake" : "mistakes"}`;
  const canReview = missedCount > 0 || flagged.length > 0;

  const facts = [
    { term: "Score, with partial credit", value: score !== null ? pct(score) : "None" },
    { term: "Fully correct", value: `${correctCount} of ${itemCount}` },
    ...(flagged.length > 0 ? [{ term: "Flagged", value: String(flagged.length) }] : []),
    ...(timed.length > 0
      ? [
          { term: "Time answering", value: formatMinutes(answeringMs) },
          { term: "Average per question", value: `${Math.round(answeringMs / timed.length / 1000)} s` },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-12">
      <div>
        <p className="text-small text-muted">
          {MODE_TITLE[session.mode]},{" "}
          {new Date(session.finished_at).toLocaleDateString("en-US", { dateStyle: "medium" })}
        </p>
        <h1 className="mt-2 text-title-1 text-foreground">{title}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">{detail}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {canReview && <LinkButton href={reviewHref}>{reviewLabel}</LinkButton>}
          <LinkButton href="/exam" variant={canReview ? "secondary" : "primary"}>
            Back to Exam prep
          </LinkButton>
        </div>
      </div>

      {itemCount > 0 && (
        <div className="grid items-start gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col gap-8 lg:col-start-2 lg:row-start-1">
            {range && (
              <Card>
                <h2 className="text-title-3 text-foreground">Chance of passing</h2>
                <p className="mt-4 font-mono text-metric tabular-nums text-foreground">
                  {pct(range.probability)}
                </p>
                <p className="mt-2 text-body text-foreground">
                  Likely range{" "}
                  <span className="font-mono text-small tabular-nums">
                    {pct(range.low)} to {pct(range.high)}
                  </span>
                </p>
                <RangeScale readiness={range} />
                <p className="mt-2 text-small text-muted">
                  Based on this session alone.
                  {range.high - range.low >= WIDE_RANGE &&
                    " This range is wide, so treat the number as a rough guide."}{" "}
                  Pass readiness in Exam prep uses all your answers.
                </p>
              </Card>
            )}
            <section aria-labelledby="numbers-title">
              <h2 id="numbers-title" className="text-title-3 text-foreground">
                This session
              </h2>
              <dl className="mt-2 border-b border-border">
                {facts.map((f) => (
                  <div key={f.term} className="flex justify-between gap-4 border-t border-border py-3 text-body">
                    <dt className="text-muted">{f.term}</dt>
                    <dd className="font-mono tabular-nums text-foreground">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <section aria-labelledby="categories-title" className="lg:col-start-1 lg:row-start-1">
            <h2 id="categories-title" className="text-title-2 text-foreground">
              Categories
            </h2>
            <p className="mt-1 text-body text-muted">Fully correct answers, lowest share first.</p>
            <ul className="mt-4 border-b border-border">
              {byCategory.map((c) => (
                <li key={c.categoryId} className="border-t border-border py-4">
                  <div className="mb-3 flex items-baseline justify-between gap-4">
                    <span className="text-body text-foreground">{c.name}</span>
                    <span className="shrink-0 font-mono text-small tabular-nums text-muted">
                      {c.correct} of {c.total}
                    </span>
                  </div>
                  <ProgressBar value={(c.correct / c.total) * 100} label={`${c.name}, fully correct`} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
