"use client";

import { useCallback, useEffect, useState, useTransition, type ReactNode } from "react";
import { Check, Eye, RotateCcw, Sparkles, X } from "lucide-react";
import { gradeReview } from "@/app/(app)/exam/actions";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";
import type { Choice, Question, QuestionResponse, QuestionType } from "@/types/exam";

export interface ReviewItem {
  /** Full question incl. answer + rationale (already answered by the learner). */
  question: Question;
  /** Learner's most recent wrong response (same type as the question), if any. */
  lastResponse: QuestionResponse | null;
  categoryName: string;
  lapses: number;
  isNew: boolean;
}

type Grade = 1 | 2 | 3 | 4;

const GRADES: { grade: Grade; label: string; hint: string; className: string }[] = [
  { grade: 1, label: "Again", hint: "Didn't know it", className: "border-red-200 text-danger hover:bg-red-50" },
  { grade: 2, label: "Hard", hint: "Got there, with effort", className: "border-amber-200 text-warning hover:bg-amber-50" },
  { grade: 3, label: "Good", hint: "Knew it", className: "border-green-200 text-success hover:bg-green-50" },
  { grade: 4, label: "Easy", hint: "Instantly", className: "border-violet-200 text-brand-text hover:bg-brand-soft" },
];

const TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  sata: "Select all that apply",
  matrix: "Matrix",
  bowtie: "Bowtie",
  drag_drop: "Drag and drop",
  highlight: "Highlight",
};

// ============================================================================
// Session
// ============================================================================

export function ReviewSession({ items }: { items: ReviewItem[] }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [counts, setCounts] = useState<Record<Grade, number>>({ 1: 0, 2: 0, 3: 0, 4: 0 });
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const total = items.length;
  const current = items[index];
  const done = counts[1] + counts[2] + counts[3] + counts[4];

  const grade = useCallback(
    (g: Grade) => {
      if (isPending || !revealed || finished) return;
      setError(null);
      startTransition(async () => {
        const result = await gradeReview({ questionId: current.question.id, grade: g }).catch(() => ({
          ok: false as const,
          error: "Couldn't save your review.",
        }));
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setCounts((c) => ({ ...c, [g]: c[g] + 1 }));
        if (index + 1 >= total) {
          setFinished(true);
        } else {
          setIndex((i) => i + 1);
          setRevealed(false);
        }
      });
    },
    [current, finished, index, isPending, revealed, total],
  );

  // Keyboard: Space/Enter reveals, 1-4 grade once revealed.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.closest("input, textarea, select, [contenteditable='true']"))) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        if (target?.closest("button, a")) return; // let focused controls handle it
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        grade(Number(e.key) as Grade);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [grade, revealed]);

  if (finished) {
    const remembered = counts[3] + counts[4];
    return (
      <Card className="flex flex-col items-center text-center gap-4 py-10 transition-[opacity,transform] duration-500 starting:opacity-0 starting:scale-95 motion-reduce:transition-none">
        <Sparkles className="h-8 w-8 text-brand-text" />
        <div>
          <h2 className="text-lg font-semibold text-foreground">Review complete</h2>
          <p className="text-sm text-muted mt-1">
            You recalled {remembered} of {total}. Cards you struggled with will come back sooner.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {GRADES.map((g) => (
            <Badge key={g.grade} tone={g.grade === 1 ? "danger" : g.grade === 2 ? "warning" : g.grade === 3 ? "success" : "brand"}>
              {g.label}: {counts[g.grade]}
            </Badge>
          ))}
        </div>
        <LinkButton href="/exam" size="sm">
          Back to exam home
        </LinkButton>
      </Card>
    );
  }

  const q = current.question;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between text-xs text-muted mb-1.5">
          <span>
            Card {index + 1} of {total}
          </span>
          <span>{done} reviewed</span>
        </div>
        <ProgressBar value={(done / total) * 100} />
      </div>

      <Card
        key={q.id}
        className="flex flex-col gap-5 transition-[opacity,transform] duration-300 ease-out starting:opacity-0 starting:translate-y-2 motion-reduce:transition-none"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{current.categoryName}</Badge>
          <Badge>{TYPE_LABEL[q.type]}</Badge>
          {current.lapses > 0 && (
            <Badge tone="warning">
              Missed {current.lapses}× in review
            </Badge>
          )}
        </div>

        <p className="text-base font-medium text-foreground whitespace-pre-line">{q.stem}</p>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">
            {revealed ? "Your answer vs. the key" : current.lastResponse ? "Your last answer" : "Options"}
          </p>
          <AnswerBreakdown question={q} response={current.lastResponse} revealed={revealed} />
        </div>

        {revealed && (
          <div className="flex flex-col gap-3 rounded-xl bg-slate-50 px-4 py-3 transition-opacity duration-300 starting:opacity-0 motion-reduce:transition-none">
            <div>
              <p className="text-sm font-semibold text-foreground">Rationale</p>
              <p className="text-sm text-muted mt-1 whitespace-pre-line">
                {q.rationale || "No rationale has been written for this question yet."}
              </p>
            </div>
            {q.references.length > 0 && (
              <ul className="flex flex-col gap-0.5 text-xs text-muted">
                {q.references.map((ref, i) => (
                  <li key={i}>
                    {ref.url ? (
                      <a href={ref.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                        {ref.title}
                      </a>
                    ) : (
                      ref.title
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {!revealed ? (
          <div className="flex flex-col items-center gap-1">
            <Button onClick={() => setRevealed(true)}>
              <Eye className="h-4 w-4" /> Show answer
            </Button>
            <span className="text-xs text-muted hidden sm:block">or press Space</span>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-foreground text-center">How well did you know it?</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <button
                  key={g.grade}
                  type="button"
                  onClick={() => grade(g.grade)}
                  disabled={isPending}
                  className={cn(
                    "flex flex-col items-center rounded-xl border bg-surface px-3 py-2 transition-colors disabled:opacity-50",
                    g.className,
                  )}
                >
                  <span className="text-sm font-semibold">
                    {g.label} <span className="hidden sm:inline text-xs font-normal opacity-60">{g.grade}</span>
                  </span>
                  <span className="text-xs text-muted">{g.hint}</span>
                </button>
              ))}
            </div>
            {error && (
              <p role="alert" className="flex items-center justify-center gap-1.5 text-sm text-danger">
                <RotateCcw className="h-3.5 w-3.5" /> {error} Try again.
              </p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

// ============================================================================
// Answer breakdown (per question type)
// ============================================================================

type Mark = "none" | "picked" | "picked-right" | "picked-wrong" | "missed";

function markFor(selected: boolean, correct: boolean, revealed: boolean): Mark {
  if (!revealed) return selected ? "picked" : "none";
  if (selected && correct) return "picked-right";
  if (selected) return "picked-wrong";
  if (correct) return "missed";
  return "none";
}

const MARK_CLASS: Record<Mark, string> = {
  none: "border-border bg-background text-foreground",
  picked: "border-brand bg-brand-soft text-foreground",
  "picked-right": "border-success bg-green-50 text-foreground",
  "picked-wrong": "border-danger bg-red-50 text-foreground",
  missed: "border-success border-dashed bg-surface text-foreground",
};

function MarkTag({ mark }: { mark: Mark }) {
  if (mark === "none") return null;
  const map: Record<Exclude<Mark, "none">, { text: string; icon: ReactNode; cls: string }> = {
    picked: { text: "Your answer", icon: null, cls: "text-brand-text" },
    "picked-right": { text: "Your answer", icon: <Check className="h-3.5 w-3.5" />, cls: "text-success" },
    "picked-wrong": { text: "Your answer", icon: <X className="h-3.5 w-3.5" />, cls: "text-danger" },
    missed: { text: "Correct answer", icon: <Check className="h-3.5 w-3.5" />, cls: "text-success" },
  };
  const m = map[mark];
  return (
    <span className={cn("inline-flex flex-shrink-0 items-center gap-1 text-xs font-medium", m.cls)}>
      {m.icon}
      {m.text}
    </span>
  );
}

function OptionRow({ text, mark }: { text: string; mark: Mark }) {
  return (
    <li className={cn("flex items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm", MARK_CLASS[mark])}>
      <span>{text}</span>
      <MarkTag mark={mark} />
    </li>
  );
}

function ChoiceList({
  choices,
  selected,
  correct,
  revealed,
}: {
  choices: Choice[];
  selected: Set<string>;
  correct: Set<string>;
  revealed: boolean;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {choices.map((c) => (
        <OptionRow key={c.id} text={c.text} mark={markFor(selected.has(c.id), correct.has(c.id), revealed)} />
      ))}
    </ul>
  );
}

function AnswerBreakdown({
  question,
  response,
  revealed,
}: {
  question: Question;
  response: QuestionResponse | null;
  revealed: boolean;
}) {
  switch (question.type) {
    case "mcq": {
      const r = response?.type === "mcq" ? response : null;
      return (
        <ChoiceList
          choices={question.options.choices}
          selected={new Set(r?.selected ? [r.selected] : [])}
          correct={new Set([question.answer.correct])}
          revealed={revealed}
        />
      );
    }
    case "sata": {
      const r = response?.type === "sata" ? response : null;
      return (
        <ChoiceList
          choices={question.options.choices}
          selected={new Set(r?.selected ?? [])}
          correct={new Set(question.answer.correct)}
          revealed={revealed}
        />
      );
    }
    case "highlight": {
      const r = response?.type === "highlight" ? response : null;
      const selected = new Set(r?.selected ?? []);
      const correct = new Set(question.answer.correct);
      return (
        <div className="flex flex-col gap-2">
          <p className="rounded-xl border border-border bg-background px-4 py-3 text-sm leading-7 text-foreground">
            {question.options.passage.map((seg) => {
              if (!seg.selectable) return <span key={seg.id}>{seg.text}</span>;
              const mark = markFor(selected.has(seg.id), correct.has(seg.id), revealed);
              return (
                <mark
                  key={seg.id}
                  className={cn(
                    "rounded px-0.5 text-foreground",
                    mark === "none" && "bg-transparent underline decoration-slate-300 decoration-dotted underline-offset-4",
                    mark === "picked" && "bg-brand-soft ring-1 ring-brand",
                    mark === "picked-right" && "bg-green-100 ring-1 ring-success",
                    mark === "picked-wrong" && "bg-red-100 line-through decoration-danger",
                    mark === "missed" && "bg-transparent outline-1 outline-dashed outline-success underline decoration-success",
                  )}
                >
                  {seg.text}
                </mark>
              );
            })}
          </p>
          {revealed && <Legend />}
        </div>
      );
    }
    case "matrix": {
      const r = response?.type === "matrix" ? response : null;
      const { rows, columns } = question.options;
      return (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-muted">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Item</th>
                {columns.map((c) => (
                  <th key={c.id} className="px-3 py-2 text-center font-medium">
                    {c.text}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const sel = new Set(r?.selections[row.id] ?? []);
                const cor = new Set(question.answer.correct[row.id] ?? []);
                return (
                  <tr key={row.id} className="border-t border-border">
                    <td className="px-3 py-2 text-foreground">{row.text}</td>
                    {columns.map((c) => {
                      const mark = markFor(sel.has(c.id), cor.has(c.id), revealed);
                      return (
                        <td key={c.id} className="px-3 py-2 text-center">
                          <CellMark mark={mark} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {revealed && (
            <div className="border-t border-border px-3 py-2">
              <Legend />
            </div>
          )}
        </div>
      );
    }
    case "bowtie": {
      const r = response?.type === "bowtie" ? response : null;
      const { conditions, actions, parameters, actionCount, parameterCount } = question.options;
      const groups = [
        {
          title: `Actions to take (${actionCount})`,
          choices: actions,
          selected: new Set(r?.actions ?? []),
          correct: new Set(question.answer.actions),
        },
        {
          title: "Condition most likely",
          choices: conditions,
          selected: new Set(r?.condition ? [r.condition] : []),
          correct: new Set([question.answer.condition]),
        },
        {
          title: `Parameters to monitor (${parameterCount})`,
          choices: parameters,
          selected: new Set(r?.parameters ?? []),
          correct: new Set(question.answer.parameters),
        },
      ];
      return (
        <div className="grid gap-4 md:grid-cols-3">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="text-xs font-medium text-muted mb-1.5">{g.title}</p>
              <ChoiceList choices={g.choices} selected={g.selected} correct={g.correct} revealed={revealed} />
            </div>
          ))}
        </div>
      );
    }
    case "drag_drop": {
      const r = response?.type === "drag_drop" ? response : null;
      const tokenText = new Map(question.options.tokens.map((t) => [t.id, t.text]));
      const isOrder = question.options.mode === "order";
      return (
        <div className="flex flex-col gap-2">
          {question.options.mode === "cloze" && question.options.template && (
            <p className="rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground">
              {question.options.template.split(/(\[\[[^\]]+\]\])/).map((part, i) => {
                const m = part.match(/^\[\[([^\]]+)\]\]$/);
                if (!m) return <span key={i}>{part}</span>;
                const label = question.options.targets.find((t) => t.id === m[1])?.label ?? m[1];
                return (
                  <span key={i} className="mx-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-muted">
                    {label}
                  </span>
                );
              })}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {question.options.targets.map((t) => {
              const picked = r?.placements[t.id] ?? null;
              const key = question.answer.placements[t.id];
              const right = picked !== null && picked === key;
              const mark: Mark = !revealed ? (picked ? "picked" : "none") : right ? "picked-right" : picked ? "picked-wrong" : "missed";
              return (
                <li key={t.id} className={cn("rounded-xl border px-4 py-2.5 text-sm", MARK_CLASS[mark])}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-medium text-muted">{isOrder ? `Step ${t.label}` : t.label}</span>
                    <MarkTag mark={mark === "missed" ? "none" : mark} />
                  </div>
                  <p className="mt-0.5 text-foreground">
                    {picked ? tokenText.get(picked) ?? picked : <span className="text-muted italic">Left blank</span>}
                  </p>
                  {revealed && !right && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-success">
                      <Check className="h-3.5 w-3.5" /> {tokenText.get(key) ?? key}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      );
    }
  }
}

function CellMark({ mark }: { mark: Mark }) {
  const base = "mx-auto flex h-6 w-6 items-center justify-center rounded-full border";
  switch (mark) {
    case "picked":
      return <span className={cn(base, "border-brand bg-brand text-white")} aria-label="Your answer"><Check className="h-3.5 w-3.5" /></span>;
    case "picked-right":
      return <span className={cn(base, "border-success bg-success text-white")} aria-label="Your answer, correct"><Check className="h-3.5 w-3.5" /></span>;
    case "picked-wrong":
      return <span className={cn(base, "border-danger bg-danger text-white")} aria-label="Your answer, incorrect"><X className="h-3.5 w-3.5" /></span>;
    case "missed":
      return <span className={cn(base, "border-dashed border-success text-success")} aria-label="Correct answer"><Check className="h-3.5 w-3.5" /></span>;
    default:
      return <span className={cn(base, "border-border")} aria-hidden />;
  }
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-success" /> You got it right
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full bg-danger" /> Your wrong pick
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="h-2.5 w-2.5 rounded-full border border-dashed border-success" /> Correct, you missed it
      </span>
    </div>
  );
}
