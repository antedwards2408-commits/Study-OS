"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { HearButton } from "@/components/exam/speech";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { SentenceCheck } from "@/lib/exam/english-test";
import { ReadingTask, WritingTask } from "./tasks";

type Outcome = { result: SentenceCheck; heard: string | null };

/** Practice, one sentence after another. */
export function SentencePractice({
  kind,
  sentences,
  total,
}: {
  kind: "reading" | "writing";
  sentences: readonly string[];
  /** All sentences there are; more than `sentences.length` on the free plan. */
  total: number;
}) {
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [passed, setPassed] = useState<number[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const done = index >= sentences.length;
  const sentence = sentences[index];
  const Task = kind === "reading" ? ReadingTask : WritingTask;

  // The buttons just used are gone: move focus to what replaced them.
  useEffect(() => {
    if (outcome || done || round > 0 || index > 0) panel.current?.focus({ preventScroll: true });
  }, [outcome, done, round, index]);

  function record(result: SentenceCheck, heard: string | null) {
    if (result.passed) setPassed((p) => (p.includes(index) ? p : [...p, index]));
    setOutcome({ result, heard });
  }
  function retry() {
    setOutcome(null);
    setRound((r) => r + 1);
  }
  function next() {
    setOutcome(null);
    setIndex((i) => i + 1);
  }

  if (done) {
    const locked = total - sentences.length;
    return (
      <Card>
        <div ref={panel} tabIndex={-1} className="flex flex-col gap-4 outline-none">
          <h2 className="text-title-2 text-foreground">
            <span className="font-mono tabular-nums">{passed.length}</span> of{" "}
            <span className="font-mono tabular-nums">{sentences.length}</span> right
          </h2>
          <p className="text-body text-muted">
            On the real test you get three tries and need one right.
            {locked > 0 && ` Full access has ${locked} more sentences.`}
          </p>
          <div className="flex flex-wrap gap-3">
            {locked > 0 && <LinkButton href="/pricing">See full access</LinkButton>}
            <Button
              type="button"
              variant={locked > 0 ? "secondary" : "primary"}
              onClick={() => {
                setPassed([]);
                setIndex(0);
                setRound((r) => r + 1);
              }}
            >
              Start again
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-2 text-small text-muted">
          Sentence <span className="font-mono tabular-nums">{index + 1}</span> of{" "}
          <span className="font-mono tabular-nums">{sentences.length}</span>
        </p>
        <ProgressBar value={(index / sentences.length) * 100} label="Sentences done" />
      </div>
      <Card>
        <div ref={panel} tabIndex={-1} className="outline-none">
          {outcome ? (
            <SentenceResult
              kind={kind}
              sentence={sentence}
              {...outcome}
              onOverrule={() => record({ passed: true, missing: [] }, outcome.heard)}
            >
              {!outcome.result.passed && (
                <Button type="button" onClick={retry}>
                  Try again
                </Button>
              )}
              <Button type="button" variant={outcome.result.passed ? "primary" : "secondary"} onClick={next}>
                Next sentence
              </Button>
            </SentenceResult>
          ) : (
            <Task key={`${index}-${round}`} sentence={sentence} onResult={record} />
          )}
        </div>
      </Card>
    </div>
  );
}

/** How one try went. */
export function SentenceResult({
  kind,
  sentence,
  result,
  heard,
  onOverrule,
  children,
}: Outcome & {
  kind: "reading" | "writing";
  sentence: string;
  /** Speech recognition mishears accents, so the learner has the last word. */
  onOverrule: () => void;
  children: React.ReactNode;
}) {
  const Icon = result.passed ? CheckCircle2 : XCircle;
  return (
    <div className="flex flex-col gap-6">
      <div role="status">
        <p className={`flex items-center gap-2 text-title-3 ${result.passed ? "text-success" : "text-danger"}`}>
          <Icon className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />
          {result.passed ? "That passes" : "Not yet"}
        </p>
        {result.missing.length > 0 && (
          <p className="mt-2 text-body text-muted">
            Missing or different:{" "}
            <span className="text-foreground">{result.missing.map((w) => (w === "us" ? "U.S." : w)).join(", ")}</span>
          </p>
        )}
      </div>
      <dl className="flex flex-col gap-4 text-body">
        <div>
          <dt className="text-small font-medium text-muted">The sentence</dt>
          <dd className="mt-1 text-reading text-foreground">{sentence}</dd>
        </div>
        {heard && (
          <div>
            <dt className="text-small font-medium text-muted">
              {kind === "reading" ? "What we heard" : "What you wrote"}
            </dt>
            <dd className="mt-1 text-reading wrap-anywhere text-foreground">{heard}</dd>
          </div>
        )}
      </dl>
      {kind === "reading" && <HearButton text={sentence} label="Hear it" />}
      <div className="flex flex-wrap gap-3">{children}</div>
      {kind === "reading" && heard && !result.passed && (
        <button
          type="button"
          onClick={onOverrule}
          className="min-h-11 self-start text-small text-brand-text underline underline-offset-4"
        >
          I read it right, the microphone got it wrong
        </button>
      )}
    </div>
  );
}
