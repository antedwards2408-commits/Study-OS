"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import {
  ItemStem,
  MarkBadge,
  RevealPanel,
  markClasses,
  markLabel,
  markState,
  scoreRevealed,
} from "./item-shell";
import type { McqItemProps } from "./types";

/** Single best answer. Native radio group: Tab into the group, arrow keys move + select. */
export function McqItem({ question, value, onChange, disabled, reveal }: McqItemProps) {
  const uid = useId();
  const stemId = `${uid}-stem`;
  const selected = value?.selected ?? null;
  const revealed = !!reveal;
  const locked = !!disabled || revealed;

  return (
    <div className="flex flex-col gap-5">
      <ItemStem id={stemId} stem={question.stem} instruction="Select one answer." />

      <fieldset aria-labelledby={stemId} disabled={locked} className="flex flex-col gap-2.5">
        {question.options.choices.map((choice) => {
          const isSelected = selected === choice.id;
          const state = markState(isSelected, reveal?.answer.correct === choice.id, revealed);
          const sr = markLabel(state);
          return (
            <label
              key={choice.id}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-sm text-foreground transition-colors",
                "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand",
                locked ? "cursor-default" : "cursor-pointer",
                markClasses[state],
              )}
            >
              <input
                type="radio"
                name={`${uid}-mcq`}
                value={choice.id}
                checked={isSelected}
                onChange={() => onChange({ type: "mcq", selected: choice.id })}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border-2 bg-surface transition-colors",
                  isSelected ? "border-current" : "border-slate-300",
                  state === "selected" && "text-brand-text",
                  state === "correct" && "text-success",
                  state === "incorrect" && "text-danger",
                )}
              >
                {isSelected && <span className="size-2.5 rounded-full bg-current" />}
              </span>
              <span className={cn("flex-1 leading-snug", isSelected && "font-medium")}>{choice.text}</span>
              {sr && <span className="sr-only">({sr})</span>}
              <MarkBadge state={state} />
            </label>
          );
        })}
      </fieldset>

      {reveal && (
        <RevealPanel
          score={scoreRevealed(question, reveal, value ?? { type: "mcq", selected: null })}
          rationale={reveal.rationale}
        />
      )}
    </div>
  );
}
