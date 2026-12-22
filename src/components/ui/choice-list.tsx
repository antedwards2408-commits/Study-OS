"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { MarkBadge, markClasses, markLabel, markState } from "@/components/exam/items/item-shell";
import { cn } from "@/lib/utils";

const rowClass =
  "flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-body text-foreground";

/** Question with one right answer. Native radios: Tab into the group, arrow keys to choose. */
export function ChoiceQuestion({
  question,
  choices,
  selected,
  onSelect,
  disabled,
}: {
  question: string;
  choices: string[];
  selected: number | null;
  onSelect: (index: number) => void;
  disabled?: boolean;
}) {
  const uid = useId();
  return (
    <div className="flex flex-col gap-6">
      <p id={`${uid}-q`} className="max-w-[68ch] whitespace-pre-line text-reading text-foreground">
        {question}
      </p>
      <fieldset aria-labelledby={`${uid}-q`} disabled={disabled} className="flex flex-col gap-2">
        {choices.map((choice, i) => {
          const isSelected = selected === i;
          return (
            <label
              key={i}
              className={cn(
                rowClass,
                "cursor-pointer transition-colors duration-(--dur-fast) has-[input:disabled]:cursor-default",
                "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand-text",
                markClasses[isSelected ? "selected" : "idle"],
              )}
            >
              <input
                type="radio"
                name={uid}
                checked={isSelected}
                onChange={() => onSelect(i)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border-2 bg-surface",
                  isSelected ? "border-current text-brand-text" : "border-border-control",
                )}
              >
                {isSelected && <span className="size-2.5 rounded-full bg-current" />}
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">{choice}</span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}

/** The same choices after marking: the learner's answer against the right one. */
export function MarkedChoices({
  choices,
  selected,
  correct,
}: {
  choices: string[];
  selected: number | null;
  correct: number;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {choices.map((choice, i) => {
        const state = markState(selected === i, correct === i, true);
        const label = markLabel(state);
        return (
          <li key={i} className={cn(rowClass, markClasses[state])}>
            <span className="min-w-0 flex-1 wrap-anywhere">{choice}</span>
            {label && <span className="sr-only">({label})</span>}
            {state === "missed" ? (
              // "Missed" on its own reads as the wrong answer in a list of results.
              <span aria-hidden className="inline-flex shrink-0 items-center gap-1 text-caption text-success">
                <Check className="size-4" />
                Correct answer
              </span>
            ) : (
              <MarkBadge state={state} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A marked question in a results list: verdict, stem, choices, explanation. */
export function MarkedQuestion({
  number,
  question,
  choices,
  selected,
  correct,
  explanation,
  topic,
}: {
  number: number;
  question: string;
  choices: string[];
  /** null, or an index outside the list, when it was left blank. */
  selected: number | null;
  correct: number;
  explanation: string | null;
  topic?: string;
}) {
  const blank = selected === null || choices[selected] === undefined;
  const right = selected === correct;
  return (
    <li className="py-8">
      <p className="text-small text-muted">
        Question <span className="font-mono tabular-nums">{number}</span>,{" "}
        <span className={cn("font-medium", right ? "text-success" : "text-danger")}>
          {right ? "correct" : blank ? "not answered" : "incorrect"}
        </span>
        {topic && `, ${topic}`}
      </p>
      <p className="mt-2 mb-4 max-w-[68ch] whitespace-pre-line text-reading text-foreground">{question}</p>
      <MarkedChoices choices={choices} selected={blank ? null : selected} correct={correct} />
      {explanation && (
        <p className="mt-4 max-w-[68ch] whitespace-pre-line text-reading text-foreground">{explanation}</p>
      )}
    </li>
  );
}
