"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { AcceptAnswer, postAccept } from "@/components/exam/accept-answer";
import { Meaning } from "@/components/exam/help-language";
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
import { useT } from "@/components/i18n/lang-provider";
import type { T } from "@/lib/i18n/translate";

type Sentence = InterviewScores["reading"];

function readSentence({ passed, tries }: Sentence, t: T): string {
  if (passed) return tries > 1 ? t("Sentence read on try {tries}", { tries }) : t("Sentence read");
  return tries > 1 ? t("Sentence not read clearly yet, {tries} tries", { tries }) : t("Sentence not read clearly yet");
}

function writtenSentence({ passed, tries }: Sentence, t: T): string {
  if (passed) return tries > 1 ? t("Sentence written on try {tries}", { tries }) : t("Sentence written");
  return tries > 1
    ? t("Sentence not written correctly yet, {tries} tries", { tries })
    : t("Sentence not written correctly yet");
}

export function summary(part: InterviewPart, s: InterviewScores, t: T): string {
  switch (part) {
    case "speaking": {
      const { clear, asked, unchecked = 0, oath } = s.speaking;
      return [
        oath === false && t("Without the oath no officer can go on."),
        t("{clear} of {asked} answers understood, {need} needed", { clear, asked, need: speakingNeeded(asked) }),
        unchecked > 0 &&
          (s.free
            ? t("{unchecked} not checked, because the free interview has no AI", { unchecked })
            : t("{unchecked} could not be checked today", { unchecked })),
      ]
        .filter(Boolean)
        .join("\n");
    }
    case "civics":
      return t("{correct} of {asked} right, {need} needed", { ...s.civics });
    case "reading":
      return readSentence(s.reading, t);
    case "writing":
      return writtenSentence(s.writing, t);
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
  const t = useT();
  const scores = scoresOf(state);
  const passed = passedAll(scores);
  const parts = passedParts(scores);
  const since = previous && changes(previous, scores, t);
  const news = since && goodNews(since, t);
  const { plan, sessionId, turns, said } = state;
  const closing = [...said, line(PHRASES.closing)];
  const [saved, setSaved] = useState<"saving" | "saved" | "used" | "error">("saving");
  const [finished, setFinished] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reopening, setReopening] = useState<"no" | "yes" | "error">("no");
  const heading = useRef<HTMLHeadingElement>(null);
  const json = JSON.stringify(scores);

  // Again when an answer gets counted, or after "Save again".
  useEffect(() => {
    let current = true;
    saveInterview({ id: plan.id, sessionId, test: plan.test, scores: JSON.parse(json) })
      .catch(() => ({ ok: false, finished: false, used: false }))
      .then((result) => {
        if (!current) return;
        setSaved(result.ok ? "saved" : result.used ? "used" : "error");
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
    <main className="paper flex-1">
      <div className="page py-12 md:py-16">
      <div className="mx-auto flex max-w-[720px] flex-col gap-12">
        <div>
          <p className="mb-6 text-body text-foreground">
            <span className="mb-1 block text-small font-medium text-muted">{t("Officer Taylor")}</span>
            <span lang="en">{textOf(closing)}</span>
            <Meaning text={textOf(closing)} source={false} />
          </p>
          <h1 ref={heading} tabIndex={-1} className="text-title-1 text-foreground outline-none">
            {passed ? t("You passed this interview") : t("Not passed yet")}
          </h1>
          <p className="mt-2 max-w-prose text-body text-muted">
            {passed
              ? t("All four parts. That was practice, not a promise, so do it again on another day.")
              : t("Passed: {length} of 4 parts. On the real interview you need all of them, and you get one more try at the parts you failed.", { length: PARTS.filter((p) => parts[p]).length })}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {plan.free && <LinkButton href="/pricing">{t("Get full access")}</LinkButton>}
            <LinkButton href="/interview" variant={plan.free ? "secondary" : "primary"}>
              {t("Done")}
            </LinkButton>
            {sessionId && finished && (
              <LinkButton href={`/exam/sessions/${sessionId}/results`} variant="secondary">
                {t("Civics by topic")}
              </LinkButton>
            )}
          </div>
          <p role="status" className="mt-3 text-small text-muted">
            {saved === "saved"
              ? t("Scores saved. What you said about yourself was not.")
              : saved === "error"
                ? t("We couldn't save your scores.")
                : saved === "used"
                  ? t("Not saved: this account has already had its free interview.")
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
              {t("Save again")}
            </Button>
          )}
        </div>

        {canGoOn(state) && sessionId && (
          <section aria-labelledby="go-on" className="rounded-2xl border border-border bg-surface p-6">
            <h2 id="go-on" className="text-title-3 text-foreground">
              {t("Your civics test isn’t over")}
            </h2>
            <p className="mt-1 mb-4 max-w-prose text-body text-muted">
              {t("With the answers you counted, the officer would have asked more questions.")}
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
              {t("Go on with civics")}
            </Button>
            {reopening === "error" && (
              <p role="alert" className="mt-3 text-small text-danger">
                {t("That didn’t work. Try again.")}
              </p>
            )}
          </section>
        )}

        {since && (
          <section aria-labelledby="since">
            <h2 id="since" className="mb-4 text-title-2 text-foreground">
              {t("Since your last interview")}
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
                  {t(PART_NAMES[part])}
                </h2>
                <p className="mt-1 text-body whitespace-pre-line tabular-nums text-muted">{summary(part, scores, t)}</p>
              </div>
              <div className="shrink-0 pt-1.5">
                <Mark passed={parts[part]} words={[t("Passed"), t("Not yet")]} />
              </div>
            </div>
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {turns
                .filter((turn) => turn.part === part)
                .map((turn, i) => (
                  <TurnRow
                    key={turn.questionId ?? i}
                    turn={turn}
                    free={plan.free}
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
          {plan.free
            ? t("The real interview is longer: the oath, more questions about your form, up to 20 civics questions, and three tries each for reading and writing. With full access you can practice all of that. ")
            : plan.full
            ? t("On the real interview the officer has your file and can ask more about your own case. ")
            : t("The real interview is longer: the oath, more questions about your form, up to 20 civics questions, and three tries each for reading and writing. Choose full length to practice that. ")}
          {t("If the true answer to a form question is yes, for example about an arrest or taxes, talk to an immigration lawyer or accredited representative first. This is practice, not legal advice.")}
        </p>
      </div>
      </div>
    </main>
  );
}

function TurnRow({
  turn,
  free = false,
  onAccept,
}: {
  turn: TurnResult;
  free?: boolean;
  onAccept: () => Promise<void>;
}) {
  const t = useT();
  const { part, question, passed, heard, feedback, official, unchecked, mismatch, form } = turn;
  return (
    <li className="flex flex-col gap-3 py-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 lang="en" className="text-title-3 text-foreground">{question}</h3>
          <Meaning text={question} className="mt-1" />
        </div>
        <Mark
          passed={passed}
          words={
            part === "speaking" && !official
              ? [t("Clear"), mismatch ? t("Not what your form says") : t("Not clear")]
              : [t("Right"), t("Not yet")]
          }
        />
      </div>
      {heard && (
        <p className="text-body text-muted">
          {part === "writing" ? t("You wrote: ") : t("We heard: ")}
          <span lang="en" className="wrap-anywhere text-foreground">{heard}</span>
        </p>
      )}
      {mismatch && !passed && (
        <p className="text-body text-muted">
          {form && (
            <>
              {t("Your form: ")}
              <span lang="en" className="wrap-anywhere text-foreground">{form}</span>
              <br />
            </>
          )}
          {t("Know what you wrote on your form. If something on it is wrong or has changed, tell the officer: your answers at the interview become part of the record.")}
        </p>
      )}
      {(unchecked || feedback) && (
        <p className="text-body text-muted">
          {unchecked
            ? free
              ? t("Nobody checked this answer. With full access the AI officer does.")
              : t("The AI was not available, so nobody checked this answer.")
            : t(feedback ?? "")}
        </p>
      )}
      {official && !passed && <OfficialAnswers {...official} />}
      {!passed && heard && !givesUp(heard) && part !== "writing" && <AcceptAnswer onAccept={onAccept} />}
    </li>
  );
}
