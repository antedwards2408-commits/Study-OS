"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ChoiceQuestion } from "@/components/ui/choice-list";
import { ProgressBar } from "@/components/ui/progress-bar";
import { submitQuizAttempt } from "@/lib/actions/quizzes";

export interface RunnerQuestion {
  id: string;
  question: string;
  choices: string[];
}

export function QuizRunner({
  quizId,
  courseId,
  questions,
}: {
  quizId: string;
  courseId: string;
  questions: RunnerQuestion[];
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const total = questions.length;
  const current = questions[index];
  const isLast = index === total - 1;
  const answeredCount = Object.keys(answers).length;
  const firstBlank = questions.findIndex((q) => answers[q.id] === undefined);

  // Start each question at its beginning, for sight and screen readers alike.
  const shown = useRef(0);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    top.current?.focus();
  }, [index]);

  function handleSubmit() {
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      try {
        const payload = questions.map((q) => ({
          questionId: q.id,
          selectedIndex: answers[q.id] ?? null,
        }));
        const { attemptId } = await submitQuizAttempt({ quizId, courseId, answers: payload });
        router.push(`/courses/${courseId}/quizzes/${quizId}/results/${attemptId}`);
      } catch {
        setError("We couldn't submit your quiz. Your answers are still here, so try again.");
      }
    });
  }

  return (
    <div data-calm>
      <div
        ref={top}
        tabIndex={-1}
        role="group"
        aria-label={`Question ${index + 1} of ${total}`}
        className="scroll-mt-20 outline-none"
      >
        <div className="mb-2 flex items-baseline justify-between gap-4 text-small text-muted">
          <p>
            Question <span className="font-mono tabular-nums">{index + 1}</span> of{" "}
            <span className="font-mono tabular-nums">{total}</span>
          </p>
          <p>
            <span className="font-mono tabular-nums">{answeredCount}</span> answered
          </p>
        </div>
        <ProgressBar value={(answeredCount / total) * 100} label="Questions answered" />
        <div className="mt-6">
          <ChoiceQuestion
            key={current.id}
            question={current.question}
            choices={current.choices}
            selected={answers[current.id] ?? null}
            onSelect={(choice) => setAnswers((prev) => ({ ...prev, [current.id]: choice }))}
            disabled={isPending}
          />
        </div>
      </div>

      {isLast && firstBlank !== -1 && (
        <p className="mt-6 text-small text-muted">
          {total - answeredCount} not answered. Blank questions count as wrong.
          {firstBlank !== index && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => setIndex(firstBlank)}
                className="min-h-11 text-brand-text underline underline-offset-4"
              >
                Go to question {firstBlank + 1}
              </button>
            </>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-6 text-small text-danger">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button variant="secondary" onClick={() => setIndex(index - 1)} disabled={index === 0 || isPending}>
          Previous
        </Button>
        {isLast ? (
          <Button onClick={handleSubmit} aria-disabled={isPending} aria-busy={isPending}>
            {isPending ? "Submitting…" : "Submit quiz"}
          </Button>
        ) : (
          <Button onClick={() => setIndex(index + 1)}>Next question</Button>
        )}
      </div>
    </div>
  );
}
