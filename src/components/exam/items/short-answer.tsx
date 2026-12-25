"use client";

import { useId, useState } from "react";
import { DictateButton, HearButton, useCanDictate } from "@/components/exam/speech";
import { SpanishHelp } from "@/components/exam/help-language";
import { AcceptAnswer } from "@/components/exam/accept-answer";
import { inputBorder, inputClass } from "@/components/ui/field";
import { isBlank } from "@/lib/exam/short-answer";
import { cn } from "@/lib/utils";
import { ItemStem, RevealPanel, scoreRevealed } from "./item-shell";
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
        <ItemStem
          id={stemId}
          stem={question.stem}
          instruction={need > 1 ? t("Give {count} different answers.", { count: t(COUNT_WORDS[need]) }) : undefined}
        />
        <div className="flex flex-wrap gap-x-6">
          <HearButton text={question.stem} />
          <SpanishHelp questionId={question.id} part="question" />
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

  return (
    <RevealPanel
      score={score}
      title={score.correct
          ? undefined
          : selfCheck && !blank
            ? t("Check this one yourself")
            : blank
              ? t("Not answered")
              : score.partialScore > 0
                ? undefined
                : t("No match with the official answers")}
      neutral={selfCheck && !blank && !score.correct}
      rationale={reveal.rationale}
    >
      <OfficialAnswers accepted={accepted} note={note} need={question.options.need} />
      <SpanishHelp questionId={question.id} part="answers" />
      {!score.correct && !blank && reveal.onAccept && (
        <AcceptAnswer selfCheck={selfCheck} onAccept={reveal.onAccept} />
      )}
    </RevealPanel>
  );
}

/** The answers on the official list, with the note USCIS adds to some of them. */
export function OfficialAnswers({ accepted, note, need }: { accepted: string[]; note?: string; need: number }) {
  const t = useT();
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
        <ul lang="en" className={cn("mt-1 max-w-[68ch] text-reading text-foreground", accepted.length > 1 && "list-disc ps-5")}>
          {accepted.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}
      {note && (
        <p lang="en" className={cn("mt-1 max-w-[68ch]", accepted.length > 0 ? "text-small text-muted" : "text-reading text-foreground")}>
          {note}
        </p>
      )}
    </div>
  );
}
