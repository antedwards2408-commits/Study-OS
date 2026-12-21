"use client";

import { Highlighter } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { ItemStem, RevealPanel, markLabel, markState, type MarkState, scoreRevealed } from "./item-shell";
import type { HighlightItemProps } from "./types";

const segmentClasses: Record<MarkState, string> = {
  idle: "decoration-slate-400 underline decoration-dotted underline-offset-4 hover:bg-amber-100",
  selected: "bg-amber-200 text-foreground ring-1 ring-amber-300",
  correct: "bg-green-100 text-foreground ring-1 ring-success",
  incorrect: "bg-red-100 text-foreground ring-1 ring-danger line-through decoration-danger/60",
  missed: "underline decoration-success decoration-2 underline-offset-4 bg-green-50/60",
  neutral: "",
};

/**
 * Highlight-text item. The passage is rendered in order; only selectable segments are
 * toggle buttons (aria-pressed), so Tab walks the highlightable phrases and Enter/Space toggles.
 */
export function HighlightItem({ question, value, onChange, disabled, reveal }: HighlightItemProps) {
  const uid = useId();
  const stemId = `${uid}-stem`;
  const selected = value?.selected ?? [];
  const revealed = !!reveal;
  const locked = !!disabled || revealed;
  const key = new Set(reveal?.answer.correct ?? []);
  const passage = question.options.passage;

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({
      type: "highlight",
      selected: passage.filter((s) => s.selectable && next.has(s.id)).map((s) => s.id),
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <ItemStem
        id={stemId}
        stem={question.stem}
        instruction={
          <span className="inline-flex items-center gap-1.5">
            <Highlighter className="size-4" aria-hidden />
            Click or tap to highlight. Select all that apply.
          </span>
        }
      />

      <div
        role="group"
        aria-labelledby={stemId}
        className="rounded-xl border border-border bg-surface p-4 text-[0.95rem] leading-8 text-foreground sm:p-5"
      >
        <p className="whitespace-pre-wrap">
          {passage.map((seg) => {
            if (!seg.selectable) return <span key={seg.id}>{seg.text}</span>;
            const isSelected = selected.includes(seg.id);
            const state = markState(isSelected, key.has(seg.id), revealed);
            const sr = markLabel(state);
            return (
              <button
                key={seg.id}
                type="button"
                aria-pressed={isSelected}
                disabled={locked}
                onClick={() => toggle(seg.id)}
                className={cn(
                  "inline rounded px-0.5 text-left transition-colors [box-decoration-break:clone] [-webkit-box-decoration-break:clone]",
                  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand",
                  locked ? "cursor-default" : "cursor-pointer",
                  segmentClasses[state],
                )}
              >
                {seg.text}
                {sr && <span className="sr-only"> ({sr})</span>}
              </button>
            );
          })}
        </p>
      </div>

      {!revealed && (
        <p className="text-xs text-muted" aria-live="polite">
          {selected.length} highlighted
        </p>
      )}

      {revealed && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-sm bg-green-100 ring-1 ring-success" /> Correct highlight
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-sm bg-red-100 ring-1 ring-danger" /> Incorrect highlight
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 bg-success" /> Missed
          </span>
        </p>
      )}

      {reveal && (
        <RevealPanel
          score={scoreRevealed(question, reveal, value ?? { type: "highlight", selected: [] })}
          rationale={reveal.rationale}
        />
      )}
    </div>
  );
}
