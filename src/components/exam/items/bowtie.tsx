"use client";

import { useId } from "react";
import { Check, X } from "lucide-react";
import type {
  BowtieAnswer,
  BowtieResponse,
  Choice,
  DeliverableQuestion,
} from "@/types/exam";
import { cn } from "@/lib/utils";

/**
 * Local mirror of `ItemProps<Q, R>` from `./types` (kept inline so this file
 * has no dependency on it). Shapes are identical.
 */
type BowtieDeliverable = Extract<DeliverableQuestion, { type: "bowtie" }>;
export type BowtieItemProps = {
  question: BowtieDeliverable;
  value: BowtieResponse | null;
  onChange: (r: BowtieResponse) => void;
  disabled?: boolean;
  reveal?: { answer: BowtieAnswer; rationale: string } | null;
};

type Group = "actions" | "condition" | "parameters";

const EMPTY: BowtieResponse = { type: "bowtie", condition: null, actions: [], parameters: [] };

const GROUP_LABEL: Record<Group, string> = {
  actions: "Actions to take",
  condition: "Potential condition",
  parameters: "Parameters to monitor",
};

/** Per-option reveal state. */
type Mark = "correct" | "incorrect" | "missed" | null;

function markFor(selected: boolean, isKey: boolean | undefined): Mark {
  if (isKey === undefined) return null;
  if (selected && isKey) return "correct";
  if (selected && !isKey) return "incorrect";
  if (!selected && isKey) return "missed";
  return null;
}

export function BowtieItem({ question, value, onChange, disabled, reveal }: BowtieItemProps) {
  const { conditions, actions, parameters, actionCount, parameterCount } = question.options;
  const v = value ?? EMPTY;
  const locked = disabled || !!reveal;
  const baseId = useId();

  const byId = (list: Choice[], id: string | null) =>
    id ? (list.find((c) => c.id === id) ?? null) : null;

  const emit = (next: Partial<BowtieResponse>) => onChange({ ...v, ...next, type: "bowtie" });

  const toggle = (group: Group, id: string) => {
    if (locked) return;
    if (group === "condition") {
      emit({ condition: v.condition === id ? null : id });
      return;
    }
    const current = v[group];
    const limit = group === "actions" ? actionCount : parameterCount;
    if (current.includes(id)) {
      emit({ [group]: current.filter((x) => x !== id) });
    } else if (current.length < limit) {
      emit({ [group]: [...current, id] });
    }
  };

  const clearSlot = (group: Group, id: string | null) => {
    if (locked || !id) return;
    toggle(group, id);
  };

  const focusGroup = (group: Group) => {
    const el = document.getElementById(`${baseId}-${group}`);
    el?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
  };

  // ---- reveal scoring (mirrors scoring.ts: 0/1 per slot, first N counted) ----
  const keyActions = reveal ? new Set(reveal.answer.actions) : null;
  const keyParams = reveal ? new Set(reveal.answer.parameters) : null;
  const pickedActions = v.actions.slice(0, actionCount);
  const pickedParams = v.parameters.slice(0, parameterCount);
  const earned = reveal
    ? (v.condition === reveal.answer.condition ? 1 : 0) +
      new Set(pickedActions.filter((a) => keyActions!.has(a))).size +
      new Set(pickedParams.filter((p) => keyParams!.has(p))).size
    : 0;
  const possible = 1 + actionCount + parameterCount;

  const slotMark = (group: Group, id: string | null): Mark => {
    if (!reveal) return null;
    if (!id) return "incorrect";
    if (group === "condition") return id === reveal.answer.condition ? "correct" : "incorrect";
    const key = group === "actions" ? keyActions! : keyParams!;
    return key.has(id) ? "correct" : "incorrect";
  };

  const slots = (group: Group, count: number, list: Choice[], picked: (string | null)[]) =>
    Array.from({ length: count }, (_, i) => {
      const id = picked[i] ?? null;
      return (
        <Slot
          key={`${group}-${i}`}
          label={group === "condition" ? "Condition" : `${group === "actions" ? "Action" : "Parameter"} ${i + 1}`}
          choice={byId(list, id)}
          mark={slotMark(group, id)}
          disabled={locked}
          onClick={() => (id ? clearSlot(group, id) : focusGroup(group))}
          emphasis={group === "condition"}
        />
      );
    });

  return (
    <div className="space-y-5">
      <p className="text-base leading-relaxed text-foreground whitespace-pre-wrap">{question.stem}</p>

      {/* ---------- Bowtie diagram ---------- */}
      <div
        className="relative isolate rounded-2xl border border-border bg-slate-50/60 p-3 sm:p-5"
        aria-label="Your bowtie"
        role="group"
      >
        <BowtieConnectors />
        <div className="grid grid-cols-[1fr_minmax(0,1.15fr)_1fr] items-center gap-2 sm:gap-4">
          <div className="space-y-2">
            {slots("actions", actionCount, actions, v.actions)}
          </div>
          <div>{slots("condition", 1, conditions, [v.condition])}</div>
          <div className="space-y-2">
            {slots("parameters", parameterCount, parameters, v.parameters)}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-[1fr_minmax(0,1.15fr)_1fr] gap-2 sm:gap-4 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
          <span>Actions</span>
          <span>Condition</span>
          <span>Monitor</span>
        </div>
      </div>

      {/* ---------- Option lists ---------- */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* DOM order: condition first (most natural reasoning order on mobile and
            for keyboard users); on desktop it is placed in the centre column. */}
        <OptionGroup
          id={`${baseId}-condition`}
          className="md:col-start-2 md:row-start-1"
          title={GROUP_LABEL.condition}
          hint="Select 1"
          single
          choices={conditions}
          isSelected={(id) => v.condition === id}
          isFull={false}
          onToggle={(id) => toggle("condition", id)}
          markOf={(id, sel) => markFor(sel, reveal ? reveal.answer.condition === id : undefined)}
          disabled={locked}
        />
        <OptionGroup
          id={`${baseId}-actions`}
          className="md:col-start-1 md:row-start-1"
          title={GROUP_LABEL.actions}
          hint={`Select ${actionCount}`}
          choices={actions}
          isSelected={(id) => v.actions.includes(id)}
          isFull={v.actions.length >= actionCount}
          onToggle={(id) => toggle("actions", id)}
          markOf={(id, sel) => markFor(sel, keyActions ? keyActions.has(id) : undefined)}
          disabled={locked}
        />
        <OptionGroup
          id={`${baseId}-parameters`}
          className="md:col-start-3 md:row-start-1"
          title={GROUP_LABEL.parameters}
          hint={`Select ${parameterCount}`}
          choices={parameters}
          isSelected={(id) => v.parameters.includes(id)}
          isFull={v.parameters.length >= parameterCount}
          onToggle={(id) => toggle("parameters", id)}
          markOf={(id, sel) => markFor(sel, keyParams ? keyParams.has(id) : undefined)}
          disabled={locked}
        />
      </div>

      {reveal && (
        <RevealPanel earned={earned} possible={possible} rationale={reveal.rationale} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function BowtieConnectors() {
  // Decorative "bow" lines from the centre slot out to the side columns.
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full text-slate-300"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <path
        d="M18 30 L50 45 L18 62 M82 30 L50 45 L82 62"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        strokeDasharray="4 4"
      />
    </svg>
  );
}

function Slot({
  label,
  choice,
  mark,
  disabled,
  onClick,
  emphasis,
}: {
  label: string;
  choice: Choice | null;
  mark: Mark;
  disabled?: boolean;
  onClick: () => void;
  emphasis?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={
        choice
          ? `${label}: ${choice.text}.${disabled ? "" : " Activate to remove."}`
          : `${label}: empty.${disabled ? "" : " Activate to choose."}`
      }
      className={cn(
        "group relative flex w-full items-center justify-center rounded-xl border-2 px-2 py-2 text-center text-xs sm:text-sm leading-snug transition-[transform,opacity] duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
        "enabled:active:scale-[0.98] disabled:cursor-default",
        emphasis ? "min-h-20 sm:min-h-24" : "min-h-14 sm:min-h-16",
        !choice && "border-dashed border-slate-300 bg-surface text-muted",
        choice && !mark && "border-brand/40 bg-brand-soft text-foreground",
        mark === "correct" && "border-success bg-green-50 text-foreground",
        mark === "incorrect" && "border-danger bg-red-50 text-foreground",
      )}
    >
      {choice ? (
        <span key={choice.id} className="block opacity-100 transition-[opacity,transform] duration-200 starting:opacity-0 starting:scale-95">
          {choice.text}
        </span>
      ) : (
        <span className="text-[11px] sm:text-xs">{label}</span>
      )}
      {mark && (
        <span
          className={cn(
            "absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full text-white",
            mark === "correct" ? "bg-success" : "bg-danger",
          )}
          aria-hidden
        >
          {mark === "correct" ? <Check className="size-3" /> : <X className="size-3" />}
        </span>
      )}
    </button>
  );
}

function OptionGroup({
  id,
  className,
  title,
  hint,
  single,
  choices,
  isSelected,
  isFull,
  onToggle,
  markOf,
  disabled,
}: {
  id: string;
  className?: string;
  title: string;
  hint: string;
  single?: boolean;
  choices: Choice[];
  isSelected: (id: string) => boolean;
  isFull: boolean;
  onToggle: (id: string) => void;
  markOf: (id: string, selected: boolean) => Mark;
  disabled?: boolean;
}) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} className={cn("rounded-2xl border border-border bg-surface p-3 sm:p-4", className)}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h4 id={headingId} className="text-sm font-semibold text-foreground">
          {title}
        </h4>
        <span className="text-xs text-muted">{hint}</span>
      </div>
      <ul role="list" aria-labelledby={headingId} className="space-y-2">
        {choices.map((c) => {
          const selected = isSelected(c.id);
          const mark = markOf(c.id, selected);
          const blocked = !selected && isFull && !single;
          return (
            <li key={c.id}>
              <button
                type="button"
                role={single ? "radio" : "checkbox"}
                aria-checked={selected}
                aria-disabled={blocked || disabled || undefined}
                disabled={disabled}
                onClick={() => !blocked && onToggle(c.id)}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-[transform,opacity] duration-150",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1",
                  "enabled:active:scale-[0.99] disabled:cursor-default",
                  !mark && selected && "border-brand bg-brand-soft",
                  !mark && !selected && "border-border hover:bg-slate-50",
                  blocked && !disabled && "opacity-50",
                  mark === "correct" && "border-success bg-green-50",
                  mark === "incorrect" && "border-danger bg-red-50",
                  mark === "missed" && "border-dashed border-success",
                  disabled && !mark && !selected && "opacity-70",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 flex size-4 shrink-0 items-center justify-center border transition-colors",
                    single ? "rounded-full" : "rounded",
                    selected ? "border-brand bg-brand text-white" : "border-slate-300 bg-surface",
                    mark === "incorrect" && selected && "border-danger bg-danger",
                    mark === "correct" && "border-success bg-success",
                  )}
                >
                  {selected && <Check className="size-3" />}
                </span>
                <span className="flex-1 text-foreground">{c.text}</span>
                {mark === "correct" && <span className="sr-only">(correct)</span>}
                {mark === "incorrect" && <span className="sr-only">(incorrect)</span>}
                {mark === "missed" && (
                  <span className="shrink-0 text-xs font-medium text-success">Correct answer</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RevealPanel({
  earned,
  possible,
  rationale,
}: {
  earned: number;
  possible: number;
  rationale: string;
}) {
  const full = earned === possible;
  return (
    <div
      role="status"
      className={cn(
        "rounded-2xl border p-4 transition-[opacity,transform] duration-300 starting:translate-y-1 starting:opacity-0",
        full ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50",
      )}
    >
      <p className={cn("text-sm font-semibold", full ? "text-success" : "text-warning")}>
        {full ? "Correct" : earned === 0 ? "Incorrect" : "Partially correct"} — {earned} / {possible} points
      </p>
      {rationale && (
        <p className="mt-2 text-sm leading-relaxed text-foreground whitespace-pre-wrap">{rationale}</p>
      )}
    </div>
  );
}
