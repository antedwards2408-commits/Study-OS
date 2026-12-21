import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Flag, MinusCircle, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { NCLEX_RN_CATEGORIES } from "@/lib/exam/constants";
import { cn } from "@/lib/utils";
import type { ExamSessionMode } from "@/types/exam";

export const metadata: Metadata = { title: "Session results" };

type CategoryResult = { categoryId: string; name: string; correct: number; total: number };

const MODE_TITLE: Record<ExamSessionMode, string> = {
  diagnostic: "Diagnostic results",
  simulation: "NCLEX simulation results",
  practice: "Practice results",
  daily: "Daily review results",
};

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

/** Standard normal CDF (Abramowitz–Stegun 7.1.26), for a fallback pass probability. */
function normalCdf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

function toneFor(fraction: number): "success" | "warning" | "danger" {
  if (fraction >= 0.75) return "success";
  if (fraction >= 0.55) return "warning";
  return "danger";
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
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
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
  byCategory = byCategory
    .filter((c) => c.total > 0)
    .sort((a, b) => (CATEGORY_ORDER.get(a.categoryId) ?? 99) - (CATEGORY_ORDER.get(b.categoryId) ?? 99));

  // ---- headline numbers ---------------------------------------------------------
  const itemCount = attemptList.length;
  const correctCount = attemptList.filter((a) => a.correct).length;
  const passingAbility = exam?.passing_ability ?? 0;
  const isSimulation = session.mode === "simulation";
  let score: number | null;
  let ability: number | null;
  let passProbability: number | null;
  // Pass/fail is only ever what the server decided; it is never inferred here.
  let passed: boolean | null = null;
  if (final) {
    score = num(final.score);
    ability = num(final.abilityEstimate);
    passProbability = num(final.passProbability);
    passed = typeof final.passed === "boolean" ? final.passed : null;
  } else {
    score =
      num(session.score) ??
      (attemptList.length > 0
        ? attemptList.reduce((sum, a) => sum + (a.partial_score ?? 0), 0) / attemptList.length
        : null);
    ability = num(session.ability_estimate);
    passProbability = ability !== null ? normalCdf((ability - passingAbility) / 0.5) : null;
  }

  const durationMs =
    new Date(session.finished_at).getTime() - new Date(session.started_at).getTime();
  const timed = attemptList.filter((a) => typeof a.time_ms === "number");
  const avgSeconds =
    timed.length > 0
      ? Math.round(timed.reduce((s, a) => s + (a.time_ms ?? 0), 0) / timed.length / 1000)
      : null;

  const flaggedRaw = typeof query.flagged === "string" ? query.flagged : "";
  const flaggedCount = flaggedRaw ? flaggedRaw.split(",").filter(Boolean).length : 0;

  const weakest = [...byCategory]
    .filter((c) => c.total >= 2)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, 2)
    .filter((c) => c.correct / c.total < 0.7);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {/* The stored session state does not record why a simulation without a verdict stopped
          (ended early vs. item pool exhausted), so one neutral message covers both. */}
      {isSimulation && passed === null && (
        <Card className="flex items-center gap-4 border-l-4 border-l-slate-300">
          <MinusCircle className="h-10 w-10 shrink-0 text-muted" aria-hidden />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Simulation result</p>
            <p className="text-2xl font-semibold text-foreground">No pass/fail verdict yet</p>
            <p className="mt-0.5 text-sm text-muted">
              The simulation stopped before it could make a confident pass/fail call — either it
              was ended early or the question bank ran out of new questions. Your score and
              category breakdown below still reflect every answer.
            </p>
          </div>
        </Card>
      )}

      {isSimulation && passed !== null && (
        <Card
          className={cn(
            "flex items-center gap-4 border-l-4",
            passed ? "border-l-success" : "border-l-danger",
          )}
        >
          {passed ? (
            <CheckCircle2 className="h-10 w-10 shrink-0 text-success" aria-hidden />
          ) : (
            <XCircle className="h-10 w-10 shrink-0 text-danger" aria-hidden />
          )}
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Simulation result</p>
            <p className={cn("text-2xl font-semibold", passed ? "text-success" : "text-danger")}>
              {passed ? "Pass" : "Did not pass"}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {passed
                ? "Your performance was above the NCLEX-RN passing standard."
                : "Your performance was below the NCLEX-RN passing standard. Review the categories below and try again."}
            </p>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader
          title={MODE_TITLE[session.mode]}
          description={`${exam?.name ?? "NCLEX-RN"} · ${new Date(session.finished_at).toLocaleDateString("en-US", { dateStyle: "medium" })}`}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Score</p>
            <p className="mt-1 text-3xl font-semibold text-foreground">
              {score !== null ? `${Math.round(score * 100)}%` : "—"}
            </p>
            <p className="text-sm text-muted">
              {correctCount}/{itemCount} fully correct
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Pass probability</p>
            <p className="mt-1 text-3xl font-semibold text-foreground">
              {passProbability !== null ? `${Math.round(passProbability * 100)}%` : "—"}
            </p>
            {passProbability !== null && (
              <ProgressBar value={passProbability * 100} tone={toneFor(passProbability)} className="mt-2" />
            )}
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Ability</p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {ability === null ? (
                "—"
              ) : ability - passingAbility >= 0.2 ? (
                <Badge tone="success">Above passing standard</Badge>
              ) : ability - passingAbility <= -0.2 ? (
                <Badge tone="danger">Below passing standard</Badge>
              ) : (
                <Badge tone="warning">Near passing standard</Badge>
              )}
            </p>
            <p className="mt-1 text-sm text-muted">
              {formatMinutes(durationMs)}
              {avgSeconds !== null && ` · ${avgSeconds}s per question`}
            </p>
          </div>
        </div>

        {weakest.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">Focus next on:</span>
            {weakest.map((c) => (
              <Badge key={c.categoryId} tone="warning">
                {c.name}
              </Badge>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton href="/exam/review" size="sm">
            Review questions
          </LinkButton>
          <LinkButton href="/exam" variant="secondary" size="sm">
            Back to exam prep
          </LinkButton>
        </div>
      </Card>

      {flaggedCount > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-warning">
              <Flag className="h-4 w-4" aria-hidden />
            </span>
            <p className="text-sm text-foreground">
              You flagged {flaggedCount} question{flaggedCount === 1 ? "" : "s"} during this session.
            </p>
          </div>
          <LinkButton href="/exam/review" variant="secondary" size="sm">
            Review flagged
          </LinkButton>
        </Card>
      )}

      <Card>
        <CardHeader
          title="By client-need category"
          description="Share of questions answered fully correctly in each NCLEX-RN category."
        />
        {byCategory.length === 0 ? (
          <p className="text-sm text-muted">No answered questions in this session.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {byCategory.map((c) => {
              const fraction = c.total > 0 ? c.correct / c.total : 0;
              return (
                <li key={c.categoryId}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-foreground">{c.name}</span>
                    <span className="tabular-nums text-muted">
                      {c.correct}/{c.total} · {Math.round(fraction * 100)}%
                    </span>
                  </div>
                  <ProgressBar value={fraction * 100} tone={toneFor(fraction)} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
