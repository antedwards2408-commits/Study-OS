"use client";

import { Check, CircleAlert, X } from "lucide-react";
import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
  ItemStem,
  RevealPanel,
  markClasses,
  markLabel,
  markState,
  scoreRevealed,
} from "./item-shell";
import type { MatrixItemProps } from "./types";

/**
 * Matrix / grid. `multiple=false` -> one radio per row; `true` -> checkboxes.
 * Mobile: each row is a card with labelled option chips. sm+: a grid with column headers.
 * Keyboard: Tab moves between rows (radio) or cells (checkbox); arrows move within a radio row.
 */
export function MatrixItem({ question, value, onChange, disabled, reveal }: MatrixItemProps) {
  const uid = useId();
  const stemId = `${uid}-stem`;
  const { rows, columns, multiple } = question.options;
  const selections = value?.selections ?? {};
  const revealed = !!reveal;
  const locked = !!disabled || revealed;
  const answeredRows = rows.filter((r) => (selections[r.id]?.length ?? 0) > 0).length;

  const gridStyle = { "--matrix-cols": columns.length } as CSSProperties;
  const gridCols =
    "sm:grid sm:items-center sm:gap-2 sm:[grid-template-columns:minmax(9rem,1.6fr)_repeat(var(--matrix-cols),minmax(4.5rem,1fr))]";

  function select(rowId: string, colId: string) {
    let nextRow: string[];
    if (multiple) {
      const current = new Set(selections[rowId] ?? []);
      if (current.has(colId)) current.delete(colId);
      else current.add(colId);
      nextRow = columns.map((c) => c.id).filter((id) => current.has(id));
    } else {
      nextRow = [colId];
    }
    onChange({ type: "matrix", selections: { ...selections, [rowId]: nextRow } });
  }

  return (
    <div className="flex flex-col gap-5">
      <ItemStem
        id={stemId}
        stem={question.stem}
        instruction={
          multiple
            ? "For each row, select all options that apply."
            : "For each row, select one option."
        }
      />

      <fieldset
        aria-labelledby={stemId}
        disabled={locked}
        style={gridStyle}
        className="flex flex-col gap-3 sm:gap-0 sm:overflow-hidden sm:rounded-xl sm:border sm:border-border"
      >
        {/* Column headers (visual only on sm+; each input is labelled by its own column text). */}
        <div
          aria-hidden
          className={cn(
            "hidden border-b border-border bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted",
            gridCols,
          )}
        >
          <span>Item</span>
          {columns.map((col) => (
            <span key={col.id} className="text-center normal-case tracking-normal text-sm text-foreground">
              {col.text}
            </span>
          ))}
        </div>

        {rows.map((row, rowIndex) => {
          const rowLabelId = `${uid}-row-${row.id}`;
          const picked = selections[row.id] ?? [];
          const key = new Set(reveal?.answer.correct[row.id] ?? []);
          // Per-row verdict mirrors scoring: single-select 0/1; multi-select +/- floored at 0.
          const hits = picked.filter((id) => key.has(id)).length;
          const rowPoints = multiple ? Math.max(0, hits - (picked.length - hits)) : 0;
          const rowStatus: "correct" | "partial" | "incorrect" =
            picked.length === key.size && hits === key.size
              ? "correct"
              : multiple && rowPoints > 0
                ? "partial"
                : "incorrect";
          return (
            <div
              key={row.id}
              role={multiple ? "group" : "radiogroup"}
              aria-labelledby={rowLabelId}
              className={cn(
                "rounded-xl border border-border bg-surface p-3 sm:rounded-none sm:border-0 sm:px-4 sm:py-2.5",
                rowIndex > 0 && "sm:border-t sm:border-border",
                rowIndex % 2 === 1 && "sm:bg-slate-50/50",
                gridCols,
              )}
            >
              <div className="mb-2 flex items-start gap-2 sm:mb-0">
                {revealed && rowStatus === "correct" && (
                  <>
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    <span className="sr-only">Row correct:</span>
                  </>
                )}
                {revealed && rowStatus === "partial" && (
                  <>
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    <span className="sr-only">Row partly correct:</span>
                  </>
                )}
                {revealed && rowStatus === "incorrect" && (
                  <>
                    <X className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                    <span className="sr-only">Row incorrect:</span>
                  </>
                )}
                <span id={rowLabelId} className="text-sm font-medium leading-snug text-foreground">
                  {row.text}
                </span>
                {revealed && rowStatus === "partial" && (
                  <span
                    aria-hidden
                    className="ml-auto shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-warning sm:ml-1"
                  >
                    Partly correct
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 sm:contents">
                {columns.map((col) => {
                  const isSelected = picked.includes(col.id);
                  const state = markState(isSelected, key.has(col.id), revealed);
                  const sr = markLabel(state);
                  return (
                    <label
                      key={col.id}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors sm:justify-center sm:px-2",
                        "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand",
                        locked ? "cursor-default" : "cursor-pointer",
                        markClasses[state],
                        (state === "idle" || state === "neutral") && "sm:border-transparent sm:bg-transparent",
                      )}
                    >
                      <input
                        type={multiple ? "checkbox" : "radio"}
                        name={multiple ? undefined : `${uid}-${row.id}`}
                        value={col.id}
                        checked={isSelected}
                        onChange={() => select(row.id, col.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-5 shrink-0 place-items-center border-2 transition-colors",
                          multiple ? "rounded-md" : "rounded-full",
                          isSelected ? "border-current" : "border-slate-300 bg-surface",
                          state === "selected" && "text-brand-text",
                          state === "correct" && "text-success",
                          state === "incorrect" && "text-danger",
                          state === "missed" && "border-success border-dashed",
                        )}
                      >
                        {isSelected &&
                          (multiple ? (
                            <Check className="size-3.5" strokeWidth={3} />
                          ) : (
                            <span className="size-2.5 rounded-full bg-current" />
                          ))}
                      </span>
                      <span className="sm:sr-only">{col.text}</span>
                      {sr && <span className="sr-only">({sr})</span>}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </fieldset>

      {!revealed && (
        <p className="text-xs text-muted" aria-live="polite">
          {answeredRows} of {rows.length} rows answered
        </p>
      )}

      {revealed && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-success bg-green-50" /> Correct pick
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-danger bg-red-50" /> Incorrect pick
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-dashed border-success" /> Missed answer
          </span>
        </p>
      )}

      {reveal && (
        <RevealPanel
          score={scoreRevealed(question, reveal, value ?? { type: "matrix", selections: {} })}
          rationale={reveal.rationale}
        />
      )}
    </div>
  );
}
