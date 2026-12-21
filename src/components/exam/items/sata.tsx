"use client";

import { Check } from "lucide-react";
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
import type { SataItemProps } from "./types";

/** Select all that apply. Native checkboxes: Tab between options, Space toggles. */
export function SataItem({ question, value, onChange, disabled, reveal }: SataItemProps) {
  const uid = useId();
  const stemId = `${uid}-stem`;
  const selected = value?.selected ?? [];
  const revealed = !!reveal;
  const locked = !!disabled || revealed;
  const key = new Set(reveal?.answer.correct ?? []);

  function toggle(id: string) {
    // Keep selections in option order so responses are stable.
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({
      type: "sata",
      selected: question.options.choices.map((c) => c.id).filter((cid) => next.has(cid)),
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <ItemStem id={stemId} stem={question.stem} instruction="Select all that apply." />

      <fieldset aria-labelledby={stemId} disabled={locked} className="flex flex-col gap-2.5">
        {question.options.choices.map((choice) => {
          const isSelected = selected.includes(choice.id);
          const state = markState(isSelected, key.has(choice.id), revealed);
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
                type="checkbox"
                value={choice.id}
                checked={isSelected}
                onChange={() => toggle(choice.id)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors",
                  isSelected ? "border-transparent text-white" : "border-slate-300 bg-surface",
                  isSelected && (state === "selected" ? "bg-brand" : state === "correct" ? "bg-success" : "bg-danger"),
                )}
              >
                {isSelected && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={cn("flex-1 leading-snug", isSelected && "font-medium")}>{choice.text}</span>
              {sr && <span className="sr-only">({sr})</span>}
              <MarkBadge state={state} />
            </label>
          );
        })}
      </fieldset>

      {!revealed && (
        <p className="text-xs text-muted" aria-live="polite">
          {selected.length} selected
        </p>
      )}

      {reveal && (
        <RevealPanel
          score={scoreRevealed(question, reveal, value ?? { type: "sata", selected: [] })}
          rationale={reveal.rationale}
        />
      )}
    </div>
  );
}
