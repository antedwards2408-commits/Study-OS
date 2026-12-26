"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Meaning } from "@/components/exam/help-language";
import { HearButton } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { SentenceCheck } from "@/lib/exam/english-test";
import { ReadingTask, WritingTask } from "./tasks";
import { useT } from "@/components/i18n/lang-provider";

type Outcome = { result: SentenceCheck; heard: string | null };

/** Practice, one sentence after another. */
export function SentencePractice({
  kind,
  sentences,
}: {
  kind: "reading" | "writing";
  sentences: readonly string[];
}) {
  const t = useT();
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
    return (
      <Card>
        <div ref={panel} tabIndex={-1} className="flex flex-col gap-4 outline-none">
          <h2 className="text-title-2 text-foreground">
            {t.rich("{value} of {value2} right", {
              value: <span className="font-mono tabular-nums">{passed.length}</span>,
              value2: <span className="font-mono tabular-nums">{sentences.length}</span>,
            })}
          </h2>
          <p className="text-body text-muted">
            {t("On the real test you get three tries and need one right.")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => {
                setPassed([]);
                setIndex(0);
                setRound((r) => r + 1);
              }}
            >
              {t("Start again")}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-2 text-small tabular-nums text-muted">
          {t("Sentence {n} of {total}", { n: index + 1, total: sentences.length })}
        </p>
        <ProgressBar value={(index / sentences.length) * 100} label={t("Sentences done")} />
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
                  {t("Try again")}
                </Button>
              )}
              <Button type="button" variant={outcome.result.passed ? "primary" : "secondary"} onClick={next}>
                {t("Next sentence")}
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
  const t = useT();
  const Icon = result.passed ? CheckCircle2 : XCircle;
  return (
    <div className="flex flex-col gap-6">
      <div role="status">
        <p className={`flex items-center gap-2 text-title-3 ${result.passed ? "text-success" : "text-danger"}`}>
          <Icon className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />
          {result.passed ? t("That passes") : t("Not yet")}
        </p>
        {result.missing.length > 0 && (
          <p className="mt-2 text-body text-muted">
            {t("Missing or different:")}{" "}
            <span className="text-foreground">{result.missing.join(", ")}</span>
          </p>
        )}
      </div>
      <dl className="flex flex-col gap-4 text-body">
        <div>
          <dt className="text-small font-medium text-muted">{t("The sentence")}</dt>
          <dd className="mt-1">
            <span lang="en" className="block text-reading text-foreground">{sentence}</span>
            <Meaning text={sentence} className="mt-1" />
          </dd>
        </div>
        {heard && (
          <div>
            <dt className="text-small font-medium text-muted">
              {kind === "reading" ? t("What we heard") : t("What you wrote")}
            </dt>
            <dd className="mt-1 text-reading wrap-anywhere text-foreground">{heard}</dd>
          </div>
        )}
      </dl>
      {kind === "reading" && <HearButton text={sentence} label={t("Hear it")} />}
      <div className="flex flex-wrap gap-3">{children}</div>
      {kind === "reading" && heard && !result.passed && (
        <button
          type="button"
          onClick={onOverrule}
          className="min-h-11 self-start text-small text-brand-text underline underline-offset-4"
        >
          {t("I read it right, the microphone got it wrong")}
        </button>
      )}
    </div>
  );
}
