"use client";

import { useId, useState } from "react";
import { DictateButton, HearButton, HearIcon, useCanDictate } from "@/components/exam/speech";
import { ListSource, OwnText, QuestionHelp, useHelp } from "@/components/exam/help-language";
import { AcceptAnswer } from "@/components/exam/accept-answer";
import { inputBorder, inputClass } from "@/components/ui/field";
import { findHelp, findNoteHelp } from "@/lib/exam/help";
import { countInOwnLanguage } from "@/lib/exam/help/own-language";
import { isBlank } from "@/lib/exam/short-answer";
import { cn } from "@/lib/utils";
import { Ticket } from "@/components/ui/ticket";
import { questionNumber } from "@/lib/exam/civics";
import { RevealPanel, scoreRevealed } from "./item-shell";
import type { ShortAnswerItemProps } from "./types";
import { useT } from "@/components/i18n/lang-provider";

const COUNT_WORDS = ["", "", "two", "three", "four", "five"];

/** An open question from the civics test: say or type the answer, no choices to pick from. */
export function ShortAnswerItem({ question, value, onChange, disabled, reveal }: ShortAnswerItemProps) {
  const t = useT();
  const uid = useId();
  const stemId = `${uid}-stem`;
  const canDictate = useCanDictate();
  const [micError, setMicError] = useState<string | null>(null);
  const { need } = question.options;
  const locked = !!disabled || !!reveal;
  const answers = Array.from({ length: need }, (_, i) => value?.answers[i] ?? "");

  const set = (index: number, text: string) =>
    onChange({ type: "short_answer", answers: answers.map((a, i) => (i === index ? text : a)) });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-4 sm:gap-6">
          <Ticket number={questionNumber(question.id)} className="mt-1" />
          <div className="min-w-0">
            <p id={stemId} lang="en" className="text-question text-balance whitespace-pre-line text-foreground">
              {question.stem}
            </p>
            {need > 1 && (
              <p className="mt-2 text-body text-muted">
                {t("Give {count} different answers.", { count: t(COUNT_WORDS[need]) })}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <HearButton text={question.stem} />
          <QuestionHelp text={question.stem} />
        </div>
      </div>

      <div role="group" aria-labelledby={stemId} className="flex flex-col gap-3">
        {answers.map((answer, i) => {
          const label = need > 1 ? t("Answer {n}", { n: i + 1 }) : t("Your answer");
          return (
            <div key={i}>
              <label htmlFor={`${uid}-${i}`} className="mb-2 block text-small font-medium text-foreground">
                {label}
              </label>
              <div className="flex gap-2">
                <input
                  id={`${uid}-${i}`}
                  type="text"
                  lang="en"
                  value={answer}
                  onChange={(e) => set(i, e.target.value)}
                  readOnly={locked}
                  maxLength={500}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  aria-describedby={i === 0 ? stemId : undefined}
                  className={cn(inputClass, inputBorder(false), locked && "bg-surface-sunken")}
                />
                {!locked && (
                  <DictateButton label={label} onText={(text) => set(i, text)} onError={setMicError} />
                )}
              </div>
            </div>
          );
        })}
        {!locked && (
          <p role="status" className="text-small text-muted">
            {micError !== null
              ? t(micError)
              : canDictate
                ? t("Type it, or tap the microphone and say it. Your browser may send the recording to its speech service.")
                : t("Spelling doesn't have to be perfect.")}
            {micError === null && canDictate && t.lang !== "en" && ` ${t("The microphone understands English.")}`}
          </p>
        )}
      </div>

      {reveal && <Result question={question} reveal={reveal} value={value} />}
    </div>
  );
}

function Result({ question, reveal, value }: Pick<ShortAnswerItemProps, "question" | "value"> & {
  reveal: NonNullable<ShortAnswerItemProps["reveal"]>;
}) {
  const t = useT();
  const response = value ?? { type: "short_answer" as const, answers: [] };
  const blank = isBlank(response.answers);
  const score = reveal.accepted ? { correct: true, partialScore: 1 } : scoreRevealed(question, reveal, response);
  const { accepted, note } = reveal.answer;
  const selfCheck = accepted.length === 0;
  const { help } = useHelp();
  const { need } = question.options;
  // They know the answer, only not in English yet. It isn't counted, but it isn't "wrong" either.
  const known =
    score.correct || blank
      ? 0
      : countInOwnLanguage(
          response.answers,
          accepted.flatMap((english) => {
            const found = findHelp(help, english);
            return found ? [{ english, text: found.text }] : [];
          }),
          t.lang,
        );
  // Questions that ask for two or three need all of them, in either language.
  const right = known > 0 && known + Math.round(score.partialScore * need) >= need;

  return (
    <RevealPanel
      score={score}
      title={score.correct
          ? undefined
          : right
            ? t("Right, but not in English yet")
            : known > 0
              ? t("Partly correct")
          : selfCheck && !blank
            ? t("Check this one yourself")
            : blank
              ? t("Not answered")
              : score.partialScore > 0
                ? undefined
                : t("No match with the official answers")}
      neutral={(selfCheck || known > 0) && !blank && !score.correct}
      rationale={reveal.rationale}
    >
      <OfficialAnswers accepted={accepted} note={note} need={need} />
      {right && (
        <p className="max-w-[68ch] text-body text-foreground">
          {t("You know this one. On the test, say it in English.")}
          {reveal.onAccept && ` ${t("If you are allowed to take the civics test in your language, count it.")}`}
        </p>
      )}
      {!score.correct && !blank && reveal.onAccept && (
        <AcceptAnswer selfCheck={selfCheck} onAccept={reveal.onAccept} />
      )}
    </RevealPanel>
  );
}

/** The answers on the official list with their meaning, and the note USCIS adds to some of them. */
export function OfficialAnswers({ accepted, note, need }: { accepted: string[]; note?: string; need: number }) {
  const t = useT();
  const { help } = useHelp();
  const own = accepted.map((a) => findHelp(help, a));
  const ownNote = note ? findNoteHelp(help, note, t) : null;
  return (
    <div>
      <h2 className="text-small font-medium text-muted">
        {accepted.length > need
          ? t("Official answers, any {word} of these", { word: need === 1 ? t("one") : t(COUNT_WORDS[need]) })
          : accepted.length > 1
            ? t("Official answers")
            : t("Official answer")}
      </h2>
      {accepted.length > 0 && (
        <ul className={cn("mt-1 max-w-[68ch] text-reading text-foreground", accepted.length > 1 && "divide-y divide-border")}>
          {accepted.map((a, i) => (
            <li key={a} className={cn("flex items-start gap-2", accepted.length > 1 && "py-2")}>
              <span className="min-w-0 flex-1">
                <span lang="en" className="block">{a}</span>
                {own[i] && own[i].text !== a && <OwnText text={own[i].text} className="text-body text-muted" />}
              </span>
              <HearIcon text={a.replace(/[()]/g, "")} />
            </li>
          ))}
        </ul>
      )}
      <ListSource texts={own.filter((o, i) => o?.text !== accepted[i])} />
      {note && (
        <div className={cn("mt-1 max-w-[68ch]", accepted.length > 0 ? "text-small text-muted" : "text-reading text-foreground")}>
          <p lang="en" >{note}</p>
          {ownNote && <OwnText text={ownNote.text} className="mt-1" />}
        </div>
      )}
    </div>
  );
}
