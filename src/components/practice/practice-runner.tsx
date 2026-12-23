"use client";

import { useEffect, useRef, useState } from "react";
import { MasteryMeter } from "@/components/course/topic-list";
import { Button } from "@/components/ui/button";
import { ChoiceQuestion } from "@/components/ui/choice-list";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  startPracticeSession,
  submitPracticeSession,
  type PracticeAnswer,
  type PracticeQuestionView,
  type ScoredPracticeQuestion,
} from "@/lib/actions/practice";
import { ResultsSummary } from "@/components/practice/results-summary";

type Phase = "idle" | "starting" | "quiz" | "submitting" | "results" | "error";

interface CompletedResult {
  score: number;
  total: number;
  mastery: number | null;
  questions: ScoredPracticeQuestion[];
}

export function PracticeRunner({
  courseId,
  topicId,
  topicName,
  topicDescription,
  initialMastery,
}: {
  courseId: string;
  topicId: string;
  topicName: string;
  topicDescription: string | null;
  initialMastery: number | null;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestionView[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selections, setSelections] = useState<Record<string, number>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<CompletedResult | null>(null);

  // What the last finished session changed it to, so "Practice again" isn't out of date.
  const [mastery, setMastery] = useState(initialMastery);
  const top = useRef<HTMLDivElement>(null);

  const total = questions.length;
  // Take the learner to each new question and to the results.
  const shown = useRef("idle-0");
  useEffect(() => {
    const now = `${phase === "results" ? "results" : questions.length > 0 && phase !== "idle" ? "quiz" : "idle"}-${currentIndex}`;
    if (shown.current === now) return;
    shown.current = now;
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [phase, currentIndex, questions.length]);

  async function handleStart() {
    if (phase === "starting") return;
    setPhase("starting");
    setErrorMessage(null);
    const res = await startPracticeSession(courseId, topicId).catch(() => ({
      ok: false as const,
      error: "generation-failed" as const,
      message: "We couldn't reach the server. Check your connection.",
    }));
    if (!res.ok) {
      setErrorMessage(
        res.error === "no-chunks"
          ? "None of this course's materials cover this topic yet."
          : res.message || "We couldn't write your questions.",
      );
      setPhase("error");
      return;
    }
    setSessionId(res.sessionId);
    setQuestions(res.questions);
    setCurrentIndex(0);
    setSelections({});
    setPhase("quiz");
  }

  async function handleNext() {
    if (phase === "submitting") return;
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      return;
    }
    if (!sessionId) return;

    setPhase("submitting");
    setErrorMessage(null);
    const answers: PracticeAnswer[] = questions.map((q) => ({
      questionId: q.id,
      selectedIndex: selections[q.id] ?? -1,
    }));
    const res = await submitPracticeSession(sessionId, answers).catch(() => ({
      ok: false as const,
      message: undefined,
    }));
    if (!res.ok) {
      // Stay on the last question: the answers are still here to send again.
      setErrorMessage(res.message || "We couldn't mark your answers. They're still here, so try again.");
      setPhase("quiz");
      return;
    }
    setResult({
      score: res.score,
      total: res.total,
      mastery: res.mastery,
      questions: res.questions,
    });
    setPhase("results");
  }

  if (phase === "results" && result) {
    return (
      <div ref={top} tabIndex={-1} className="outline-none">
        <ResultsSummary
          topicName={topicName}
          score={result.score}
          total={result.total}
          initialMastery={mastery}
          mastery={result.mastery}
          questions={result.questions}
          courseId={courseId}
          onPracticeAgain={() => {
            setMastery(result.mastery ?? mastery);
            setResult(null);
            setQuestions([]);
            setCurrentIndex(0);
            setPhase("idle");
          }}
        />
      </div>
    );
  }

  if (phase === "quiz" || phase === "submitting") {
    const question = questions[currentIndex];
    const isLast = currentIndex === total - 1;
    const selected = selections[question.id] ?? null;

    return (
      <div data-calm className="max-w-[720px]">
        <div
          ref={top}
          tabIndex={-1}
          role="group"
          aria-label={`Question ${currentIndex + 1} of ${total}`}
          className="outline-none"
        >
          <p className="mb-2 text-small text-muted">
            {topicName}, question <span className="font-mono tabular-nums">{currentIndex + 1}</span> of{" "}
            <span className="font-mono tabular-nums">{total}</span>
          </p>
          <ProgressBar value={(Object.keys(selections).length / total) * 100} label="Questions answered" />
          <div className="mt-6">
            <ChoiceQuestion
              key={question.id}
              question={question.question}
              choices={question.choices}
              selected={selected}
              onSelect={(choice) => setSelections((prev) => ({ ...prev, [question.id]: choice }))}
              disabled={phase === "submitting"}
            />
          </div>
        </div>
        {errorMessage && (
          <p role="alert" className="mt-6 text-small text-danger">
            {errorMessage}
          </p>
        )}
        <div className="mt-6 flex justify-end">
          <Button
            onClick={handleNext}
            disabled={selected === null}
            aria-disabled={phase === "submitting"}
            aria-busy={phase === "submitting"}
            className="w-full sm:w-auto"
          >
            {phase === "submitting" ? "Marking…" : isLast ? "Finish" : "Next question"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={top} tabIndex={-1} className="max-w-[720px] outline-none">
      <h2 className="text-title-2 wrap-anywhere text-foreground">{topicName}</h2>
      {topicDescription && <p className="mt-1 text-body text-muted">{topicDescription}</p>}
      <div className="mt-6 max-w-sm">
        <MasteryMeter value={mastery} name={topicName} />
      </div>
      <p className="mt-6 text-body text-muted">
        A short set of multiple-choice questions, written by AI from your materials. You see the answers at the
        end.
      </p>
      {errorMessage && (
        <p role="alert" className="mt-6 text-body text-danger">
          {errorMessage}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button onClick={handleStart} aria-disabled={phase === "starting"} aria-busy={phase === "starting"}>
          {phase === "starting" ? "Writing questions…" : phase === "error" ? "Try again" : "Start"}
        </Button>
        <p role="status" className="text-small text-muted">
          {phase === "starting" && "This can take a moment."}
        </p>
      </div>
    </div>
  );
}
