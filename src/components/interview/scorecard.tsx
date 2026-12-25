"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { AcceptAnswer, postAccept } from "@/components/exam/accept-answer";
import { OfficialAnswers } from "@/components/exam/items";
import { Button, LinkButton } from "@/components/ui/button";
import { reopenCivics, saveInterview } from "@/lib/actions/interview";
import { line, textOf } from "@/lib/interview/lines";
import { PHRASES, givesUp } from "@/lib/interview/script";
import {
  PARTS,
  PART_NAMES,
  changes,
  goodNews,
  passedAll,
  passedParts,
  speakingNeeded,
  type InterviewPart,
  type InterviewScores,
} from "@/lib/interview/scores";
import { canGoOn, scoresOf, type InterviewState, type TurnResult } from "@/lib/interview/state";
import { ChangeList } from "./progress";
import { isMuted, officerSays } from "./voice";

const sentence = ({ passed, tries }: InterviewScores["reading"], done: string, well: string): string =>
  passed
    ? `Sentence ${done}${tries > 1 ? ` on try ${tries}` : ""}`
    : `Sentence not ${well} yet${tries > 1 ? `, ${tries} tries` : ""}`;

function summary(part: InterviewPart, s: InterviewScores): string {
  switch (part) {
    case "speaking": {
      const { clear, asked, unchecked = 0, oath } = s.speaking;
      return `${oath === false ? "Without the oath no officer can go on. " : ""}${clear} of ${asked} answers understood, ${speakingNeeded(asked)} needed${unchecked > 0 ? `. ${unchecked} could not be checked today` : ""}`;
    }
    case "civics":
      return `${s.civics.correct} of ${s.civics.asked} right, ${s.civics.need} needed`;
    case "reading":
      return sentence(s.reading, "read", "read clearly");
    case "writing":
      return sentence(s.writing, "written", "written correctly");
  }
}

function Mark({ passed, words }: { passed: boolean; words: [yes: string, no: string] }) {
  const Icon = passed ? CheckCircle2 : XCircle;
  return (
    <span
      className={`flex shrink-0 items-center gap-2 text-small font-medium whitespace-nowrap ${passed ? "text-success" : "text-danger"}`}
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      {words[passed ? 0 : 1]}
    </span>
  );
}

/** Passed or not, then every part with what was said and how to do better. */
export function Scorecard({
  state,
  previous,
  onAccept,
  onGoOn,
}: {
  state: InterviewState;
  previous: InterviewScores | null;
  onAccept: (turn: TurnResult) => void;
  /** Back to the civics questions. */
  onGoOn: () => void;
}) {
  const scores = scoresOf(state);
  const passed = passedAll(scores);
  const parts = passedParts(scores);
  const since = previous && changes(previous, scores);
  const news = since && goodNews(since);
  const { plan, sessionId, turns, said } = state;
  const closing = [...said, line(PHRASES.closing)];
  const [saved, setSaved] = useState<"saving" | "saved" | "error">("saving");
  const [finished, setFinished] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reopening, setReopening] = useState<"no" | "yes" | "error">("no");
  const heading = useRef<HTMLHeadingElement>(null);
  const json = JSON.stringify(scores);

  // Again when an answer gets counted, or after "Save again".
  useEffect(() => {
    let current = true;
    saveInterview({ id: plan.id, sessionId, test: plan.test, scores: JSON.parse(json) })
      .catch(() => ({ ok: false, finished: false }))
      .then((result) => {
        if (!current) return;
        setSaved(result.ok ? "saved" : "error");
        if (result.finished) setFinished(true);
      });
    return () => {
      current = false;
    };
  }, [plan.id, plan.test, sessionId, json, attempt]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!isMuted()) officerSays(closing);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at the end
  }, []);

  return (
    <main className="page flex-1 py-12 md:py-16">
      <div className="mx-auto flex max-w-[720px] flex-col gap-12">
        <div>
          <p className="mb-6 text-body text-foreground">
            <span className="mb-1 block text-small font-medium text-muted">Officer Taylor</span>
            {textOf(closing)}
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
            {sessionId && finished && (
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

        {canGoOn(state) && sessionId && (
          <section aria-labelledby="go-on" className="rounded-2xl border border-border bg-surface p-6">
            <h2 id="go-on" className="text-title-3 text-foreground">
              Your civics test isn’t over
            </h2>
            <p className="mt-1 mb-4 max-w-prose text-body text-muted">
              With the answers you counted, the officer would have asked more questions.
            </p>
            <Button
              type="button"
              disabled={reopening === "yes"}
              onClick={async () => {
                setReopening("yes");
                const { ok } = await reopenCivics(sessionId).catch(() => ({ ok: false }));
                if (ok) onGoOn();
                else setReopening("error");
              }}
            >
              Go on with civics
            </Button>
            {reopening === "error" && (
              <p role="alert" className="mt-3 text-small text-danger">
                That didn’t work. Try again.
              </p>
            )}
          </section>
        )}

        {since && (
          <section aria-labelledby="since">
            <h2 id="since" className="mb-4 text-title-2 text-foreground">
              Since your last interview
            </h2>
            {news && <p className="mb-4 text-body text-muted">{news}</p>}
            <ChangeList changes={since} />
          </section>
        )}

        {PARTS.map((part) => (
          <section key={part} aria-labelledby={`part-${part}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 id={`part-${part}`} className="text-title-2 text-foreground">
                  {PART_NAMES[part]}
                </h2>
                <p className="mt-1 text-body tabular-nums text-muted">{summary(part, scores)}</p>
              </div>
              <div className="shrink-0 pt-1.5">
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
          {plan.full
            ? "On the real interview the officer has your file and can ask more about your own case. "
            : "The real interview is longer: the oath, more questions about your form, up to 20 civics questions, and three tries each for reading and writing. Choose full length to practice that. "}
          If the true answer to a form question is yes, for example about an arrest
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
