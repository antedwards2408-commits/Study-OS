"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { AcceptAnswer, postAccept } from "@/components/exam/accept-answer";
import { OfficialAnswers } from "@/components/exam/items";
import { speak } from "@/components/exam/speech";
import { Button, LinkButton } from "@/components/ui/button";
import { saveInterview } from "@/lib/actions/interview";
import { givesUp } from "@/lib/interview/script";
import {
  PARTS,
  PART_NAMES,
  SPEAKING_NEEDED,
  passedAll,
  passedParts,
  type InterviewPart,
  type InterviewScores,
} from "@/lib/interview/scores";
import { scoresOf, type InterviewState, type TurnResult } from "@/lib/interview/state";
import { isMuted } from "./officer";

function summary(part: InterviewPart, s: InterviewScores): string {
  switch (part) {
    case "speaking": {
      const { clear, asked, unchecked = 0 } = s.speaking;
      return `${clear} of ${asked} answers understood, ${SPEAKING_NEEDED} needed${unchecked > 0 ? `. ${unchecked} could not be checked today` : ""}`;
    }
    case "civics":
      return `${s.civics.correct} of ${s.civics.asked} right, ${s.civics.need} needed`;
    case "reading":
      return s.reading.passed ? "Sentence read" : "Sentence not read clearly yet";
    case "writing":
      return s.writing.passed ? "Sentence written" : "Sentence not written correctly yet";
  }
}

function Mark({ passed, words }: { passed: boolean; words: [yes: string, no: string] }) {
  const Icon = passed ? CheckCircle2 : XCircle;
  return (
    <span
      className={`flex shrink-0 items-center gap-2 text-small font-medium ${passed ? "text-success" : "text-danger"}`}
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      {words[passed ? 0 : 1]}
    </span>
  );
}

/** Passed or not, then every part with what was said and how to do better. */
export function Scorecard({ state, onAccept }: { state: InterviewState; onAccept: (turn: TurnResult) => void }) {
  const scores = scoresOf(state);
  const passed = passedAll(scores);
  const parts = passedParts(scores);
  const { plan, sessionId, turns, said } = state;
  const closing = `${said} That is the end of the interview. Thank you for coming in today.`.trim();
  const [saved, setSaved] = useState<"saving" | "saved" | "error">("saving");
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const json = JSON.stringify(scores);

  // Again when an answer gets counted, or after "Save again".
  useEffect(() => {
    let current = true;
    saveInterview({ id: plan.id, sessionId, test: plan.test, scores: JSON.parse(json) })
      .catch(() => ({ ok: false }))
      .then(({ ok }) => current && setSaved(ok ? "saved" : "error"));
    return () => {
      current = false;
    };
  }, [plan.id, plan.test, sessionId, json, attempt]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!isMuted()) speak(closing);
  }, [closing]);

  return (
    <main className="page flex-1 py-12 md:py-16">
      <div className="mx-auto flex max-w-[720px] flex-col gap-12">
        <div>
          <p className="mb-6 text-body text-foreground">
            <span className="mb-1 block text-small font-medium text-muted">Officer Taylor</span>
            {closing}
          </p>
          <h1 ref={heading} tabIndex={-1} className="text-title-1 text-foreground outline-none">
            {passed ? "You passed this interview" : "Not passed yet"}
          </h1>
          <p className="mt-2 max-w-prose text-body text-muted">
            {passed
              ? "All four parts. That was practice, not a promise, so do it again on another day."
              : `Passed: ${PARTS.filter((p) => parts[p]).length} of 4 parts. On the real interview you need all of them, and you get one more try at the parts you failed.`}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton href="/interview">Done</LinkButton>
            {sessionId && (
              <LinkButton href={`/exam/sessions/${sessionId}/results`} variant="secondary">
                Civics by topic
              </LinkButton>
            )}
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
        </div>

        {PARTS.map((part) => (
          <section key={part} aria-labelledby={`part-${part}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 id={`part-${part}`} className="text-title-2 text-foreground">
                  {PART_NAMES[part]}
                </h2>
                <p className="mt-1 text-body tabular-nums text-muted">{summary(part, scores)}</p>
              </div>
              <div className="pt-1.5">
                <Mark passed={parts[part]} words={["Passed", "Not yet"]} />
              </div>
            </div>
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {turns
                .filter((t) => t.part === part)
                .map((turn, i) => (
                  <TurnRow
                    key={turn.questionId ?? i}
                    turn={turn}
                    onAccept={async () => {
                      if (turn.part === "civics" && sessionId && turn.questionId)
                        await postAccept(sessionId, turn.questionId);
                      onAccept(turn);
                    }}
                  />
                ))}
            </ul>
          </section>
        ))}

        <p className="max-w-prose text-small text-muted">
          The real interview is longer: the oath, more questions about your form, up to 20 civics questions, and three
          tries each for reading and writing. If the true answer to a form question is yes, for example about an arrest
          or taxes, talk to an immigration lawyer or accredited representative first. This is practice, not legal
          advice.
        </p>
      </div>
    </main>
  );
}

function TurnRow({ turn, onAccept }: { turn: TurnResult; onAccept: () => Promise<void> }) {
  const { part, question, passed, heard, feedback, official, unchecked } = turn;
  return (
    <li className="flex flex-col gap-3 py-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="min-w-0 text-title-3 text-foreground">{question}</h3>
        <Mark
          passed={passed}
          words={part === "speaking" && !official ? ["Clear", "Not clear"] : ["Right", "Not yet"]}
        />
      </div>
      {heard && (
        <p className="text-body text-muted">
          {part === "writing" ? "You wrote: " : "We heard: "}
          <span className="wrap-anywhere text-foreground">{heard}</span>
        </p>
      )}
      {(unchecked || feedback) && (
        <p className="text-body text-muted">
          {unchecked ? "The AI was not available, so nobody checked this answer." : feedback}
        </p>
      )}
      {official && !passed && <OfficialAnswers {...official} />}
      {!passed && heard && !givesUp(heard) && part !== "writing" && <AcceptAnswer onAccept={onAccept} />}
    </li>
  );
}
