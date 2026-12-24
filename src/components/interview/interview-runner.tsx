"use client";

import Link from "next/link";
import { useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { Volume2, X } from "lucide-react";
import { AcceptAnswer, postAccept } from "@/components/exam/accept-answer";
import { SentenceResult } from "@/components/english/sentence-practice";
import { ReadingTask, WritingTask } from "@/components/english/tasks";
import { OfficialAnswers } from "@/components/exam/items";
import { exitClass } from "@/components/exam/session-chrome";
import { speak, useCanSpeak } from "@/components/exam/speech";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { saveInterview } from "@/lib/actions/interview";
import type { SentenceCheck } from "@/lib/exam/english-test";
import { isBlank } from "@/lib/exam/short-answer";
import { GREETING, OATH_INTRO, speakingQuestion } from "@/lib/interview/script";
import { passedAll } from "@/lib/interview/scores";
import { scoresOf, startState, step, type InterviewPlan, type InterviewState } from "@/lib/interview/state";
import { CivicsStep } from "./civics-step";
import { PartScores } from "./result";
import { SpeakingStep } from "./speaking-step";

const PHASES = {
  speaking: "Speaking",
  civics: "Civics",
  reading: "Reading",
  writing: "Writing",
  done: "Result",
} as const;
/** Where each part begins on the progress bar. */
const START = { speaking: 0, civics: 40, reading: 85, writing: 92, done: 100 } as const;

const noSubscription = () => () => {};

function readSaved(raw: string | null): InterviewState | null {
  try {
    const saved = raw ? (JSON.parse(raw) as InterviewState) : null;
    return saved?.plan?.speaking && saved.phase !== "done" ? saved : null;
  } catch {
    return null;
  }
}

/** The whole interview, one question at a time. Nothing about the learner's application is kept. */
export function InterviewRunner({ plan, storageKey }: { plan: InterviewPlan; storageKey: string }) {
  const [active, setActive] = useState<InterviewState | null>(null);
  const raw = useSyncExternalStore(
    noSubscription,
    () => {
      try {
        return sessionStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const saved = useMemo(() => readSaved(raw), [raw]);

  if (active) return <Interview initial={active} storageKey={storageKey} />;
  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">
          {saved ? "Your interview is still open" : "Ready for your interview?"}
        </h1>
        <p className="mx-auto mt-2 max-w-prose text-body text-muted">
          Turn your sound on and find a quiet place. It takes about 15 to 20 minutes. The officer is a computer voice,
          not USCIS.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" size="lg" onClick={() => setActive(saved ?? startState(plan))}>
          {saved ? "Go on" : "Start the interview"}
        </Button>
        {saved && (
          <Button type="button" size="lg" variant="secondary" onClick={() => setActive(startState(plan))}>
            Start a new one
          </Button>
        )}
        {!saved && (
          <LinkButton href="/interview" size="lg" variant="secondary">
            Not now
          </LinkButton>
        )}
      </div>
    </main>
  );
}

function Interview({ initial, storageKey }: { initial: InterviewState; storageKey: string }) {
  const [state, dispatch] = useReducer(step, initial);
  const { plan, phase, index, said } = state;
  const canSpeak = useCanSpeak();

  useEffect(() => {
    try {
      if (phase === "done") sessionStorage.removeItem(storageKey);
      // The officer's last words can repeat what the learner said, so they are not kept.
      else sessionStorage.setItem(storageKey, JSON.stringify({ ...state, said: "" }));
    } catch {
      // Private mode: the interview just can't survive a reload.
    }
  }, [state, phase, storageKey]);

  // The civics part is over: its answers become a normal finished practice session.
  const { sessionId } = state;
  const civicsDone = phase === "reading" || phase === "writing" || phase === "done";
  useEffect(() => {
    if (!sessionId || !civicsDone) return;
    fetch(`/api/exam/sessions/${sessionId}/finish`, { method: "POST" }).catch(() => undefined);
  }, [sessionId, civicsDone]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  useEffect(() => {
    // In braces: browsers may return a promise here, and React would take it for a cleanup.
    window.scrollTo({ top: 0 });
  }, [phase, index]);

  const question = phase === "speaking" ? speakingQuestion(plan.speaking[index]) : undefined;
  const lead = [
    said,
    index === 0 && phase === "speaking" && state.unclear === 0 && GREETING,
    question?.id === "oath" && state.unclear === 0 && OATH_INTRO,
  ]
    .filter(Boolean)
    .join(" ");
  const task =
    phase === "reading"
      ? `Please read line number ${index + 1} out loud for me.`
      : phase === "writing"
        ? `Now, I need you to write line number ${index + 1} for me.`
        : "";
  // Said another way, the question is already in the officer's reply.
  const spoken = question ? (state.unclear > 0 && said ? said : `${lead} ${question.text}`) : `${lead} ${task}`;

  // The officer speaks at every new question. A civics question is read by its own step.
  useEffect(() => {
    if (phase === "civics" || phase === "done") return;
    speak(phase === "writing" ? `${spoken} ${plan.writing[index]}` : spoken);
  }, [spoken, phase, index, plan.writing]);

  if (phase === "done")
    return <InterviewResult state={state} onAccept={(questionId) => dispatch({ type: "accept", questionId })} />;

  const parts = phase === "speaking" ? plan.speaking.length : phase === "civics" ? plan.rules.asked : 3;
  const phases = Object.keys(START) as (keyof typeof START)[];
  const end = START[phases[phases.indexOf(phase) + 1]];
  const percent = START[phase] + ((end - START[phase]) * index) / parts;

  return (
    <>
      <header className="bar sticky top-0 z-30 border-b border-border">
        <div className="page flex h-14 items-center gap-2">
          <Link href="/interview" className={exitClass}>
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            <span className="sr-only">Leave the interview</span>
          </Link>
          <h1 className="truncate text-small tabular-nums text-foreground">
            <span className="text-muted">Mock interview, </span>
            {PHASES[phase]}
          </h1>
        </div>
        <ProgressBar
          value={percent}
          label="Interview progress"
          className="absolute inset-x-0 -bottom-px rounded-none"
        />
      </header>
      <main className="page flex-1 py-8 md:py-12">
        <div className="mx-auto flex max-w-[720px] flex-col gap-8">
          <div role="status" className="flex flex-col items-start gap-3">
            <p className="text-small font-medium text-muted">Officer</p>
            {(lead || task) && <p className="text-body text-foreground">{`${lead} ${task}`.trim()}</p>}
            {question && <p className="text-title-1 text-balance text-foreground">{question.text}</p>}
            {canSpeak && question && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-4 text-brand-text"
                onClick={() => speak(question.text)}
              >
                <Volume2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                Say it again
              </Button>
            )}
          </div>

          {question && (
            <SpeakingStep
              key={`${index}-${state.unclear}`}
              question={question}
              onRepeat={() => speak(question.text, { rate: 0.75 })}
              onReply={(reply) => dispatch({ type: "spoke", ...reply })}
            />
          )}
          {phase === "civics" && (
            <CivicsStep
              key={index}
              sessionId={sessionId}
              resumed={index === initial.index && initial.phase === "civics"}
              said={said}
              onEvent={dispatch}
            />
          )}
          {(phase === "reading" || phase === "writing") && (
            <SentenceStep
              key={`${phase}-${index}`}
              kind={phase}
              sentence={plan[phase][index]}
              onDone={(passed) => dispatch({ type: "sentence", passed })}
            />
          )}
        </div>
      </main>
    </>
  );
}

function SentenceStep({
  kind,
  sentence,
  onDone,
}: {
  kind: "reading" | "writing";
  sentence: string;
  onDone: (passed: boolean) => void;
}) {
  const [outcome, setOutcome] = useState<{ result: SentenceCheck; heard: string | null } | null>(null);
  const Task = kind === "reading" ? ReadingTask : WritingTask;
  if (!outcome) return <Task sentence={sentence} onResult={(result, heard) => setOutcome({ result, heard })} />;
  return (
    <SentenceResult
      kind={kind}
      sentence={sentence}
      {...outcome}
      onOverrule={() => setOutcome({ ...outcome, result: { passed: true, missing: [] } })}
    >
      <Button type="button" autoFocus onClick={() => onDone(outcome.result.passed)}>
        Go on
      </Button>
    </SentenceResult>
  );
}

function InterviewResult({ state, onAccept }: { state: InterviewState; onAccept: (questionId: string) => void }) {
  const scores = scoresOf(state);
  const passed = passedAll(scores);
  const { plan, sessionId, missed } = state;
  const [saved, setSaved] = useState<"saving" | "saved" | "error">("saving");
  const heading = useRef<HTMLHeadingElement>(null);
  const json = JSON.stringify(scores);

  const [attempt, setAttempt] = useState(0);

  // Again when an answer gets counted, or after "Save again".
  useEffect(() => {
    let current = true;
    saveInterview({ id: plan.id, sessionId, scores: JSON.parse(json) })
      .catch(() => ({ ok: false }))
      .then(({ ok }) => current && setSaved(ok ? "saved" : "error"));
    return () => {
      current = false;
    };
  }, [plan.id, sessionId, json, attempt]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className="page flex-1 py-12 md:py-16">
      <div className="mx-auto flex max-w-[720px] flex-col gap-12">
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-title-1 text-foreground outline-none">
            {passed ? "You passed all four parts" : "Not every part passed yet"}
          </h1>
          <p className="mt-2 max-w-prose text-body text-muted">
            {passed
              ? "That was practice, not a promise. Do it again on another day to be sure."
              : "On the real interview you must pass all four. You would get one more try at the parts you failed, 60 to 90 days later."}
          </p>
          <div className="mt-6">
            <PartScores scores={scores} />
          </div>
          <p role="status" className="mt-3 text-small text-muted">
            {saved === "saved"
              ? "Scores saved. What you said about yourself was not."
              : saved === "error"
                ? "We couldn't save your scores."
                : ""}
          </p>
          {saved === "error" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-2"
              onClick={() => {
                setSaved("saving");
                setAttempt((n) => n + 1);
              }}
            >
              Save again
            </Button>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton href="/interview">Done</LinkButton>
            {sessionId && (
              <LinkButton href={`/exam/sessions/${sessionId}/results`} variant="secondary">
                Civics by topic
              </LinkButton>
            )}
          </div>
        </div>

        {missed.length > 0 && (
          <section aria-labelledby="missed-title">
            <h2 id="missed-title" className="text-title-2 text-foreground">
              Civics questions to look at
            </h2>
            <ul className="mt-4 border-b border-border">
              {missed.map((m) => (
                <li key={m.questionId} className="flex flex-col gap-3 border-t border-border py-6">
                  <h3 className="text-title-3 text-foreground">{m.stem}</h3>
                  <p className="text-body text-muted">
                    Your answer:{" "}
                    <span className="wrap-anywhere text-foreground">
                      {isBlank(m.answers) ? "none" : m.answers.filter((a) => a.trim()).join(", ")}
                    </span>
                  </p>
                  <OfficialAnswers accepted={m.accepted} note={m.note} need={m.need} />
                  {!isBlank(m.answers) && sessionId && (
                    <AcceptAnswer
                      onAccept={async () => {
                        await postAccept(sessionId, m.questionId);
                        onAccept(m.questionId);
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="max-w-prose text-small text-muted">
          If the true answer to one of the form questions is yes, for example about an arrest or taxes, talk to an
          immigration lawyer or accredited representative before your interview. This is practice, not legal advice.
        </p>
      </div>
    </main>
  );
}
