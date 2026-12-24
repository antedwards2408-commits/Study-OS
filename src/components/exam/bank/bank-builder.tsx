"use client";

import { useState } from "react";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import type { BankCount } from "@/lib/exam/bank";
import type { BankFilter, QuestionType } from "@/types/exam";

const TYPES: { id: QuestionType; label: string }[] = [
  { id: "mcq", label: "Multiple choice" },
  { id: "sata", label: "Select all" },
  { id: "matrix", label: "Matrix" },
  { id: "bowtie", label: "Bowtie" },
  { id: "drag_drop", label: "Drag and drop" },
  { id: "highlight", label: "Highlight" },
];

const SHOW: { id: BankFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "Unanswered" },
  { id: "missed", label: "Got wrong" },
];

const LENGTHS = [10, 20, 40, 60];

const chipClass = (on: boolean) =>
  cn(
    "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 text-center text-small text-foreground transition-colors duration-(--dur-fast)",
    "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand-text",
    on ? "border-brand bg-brand-soft font-medium" : "border-border-control bg-surface hover:bg-fill",
  );

/** Pick what to practice, see how many questions match, start. */
export function BankBuilder({
  categories,
  counts,
}: {
  categories: { id: string; name: string }[];
  counts: BankCount[];
}) {
  const [categoryId, setCategoryId] = useState("");
  const [types, setTypes] = useState<QuestionType[]>([]);
  const [show, setShow] = useState<BankFilter>("all");
  const [length, setLength] = useState(10);

  const available = TYPES.filter(({ id }) => counts.some((c) => c.type === id));
  const matching = counts
    .filter(
      (c) =>
        (!categoryId || c.categoryId === categoryId) &&
        (types.length === 0 || types.includes(c.type)) &&
        (show === "all" || c.progress === show),
    )
    .reduce((total, c) => total + c.count, 0);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-title-2 text-foreground">Make a practice set</h2>

      <div>
        <label htmlFor="bank-category" className="mb-2 block text-small font-medium text-foreground">
          Category
        </label>
        <select
          id="bank-category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={cn(inputClass, inputBorder(false))}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">Questions</legend>
        <div className="grid grid-cols-3 gap-2">
          {SHOW.map(({ id, label }) => (
            <label key={id} className={chipClass(show === id)}>
              <input
                type="radio"
                name="bank-show"
                checked={show === id}
                onChange={() => setShow(id)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">
          Type <span className="font-normal text-muted">(pick none for every type)</span>
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {available.map(({ id, label }) => {
            const on = types.includes(id);
            return (
              <label key={id} className={chipClass(on)}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setTypes(on ? types.filter((t) => t !== id) : [...types, id])}
                  className="sr-only"
                />
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">How many</legend>
        <div className="grid grid-cols-4 gap-2">
          {LENGTHS.map((n) => (
            <label key={n} className={cn(chipClass(length === n), "font-mono tabular-nums")}>
              <input
                type="radio"
                name="bank-length"
                checked={length === n}
                onChange={() => setLength(n)}
                className="sr-only"
              />
              {n}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <StartSessionButton
          mode="practice"
          bank
          categoryId={categoryId || undefined}
          types={types}
          show={show}
          count={length}
          disabled={matching === 0}
        >
          Start
        </StartSessionButton>
        <p role="status" className="text-small text-muted">
          {matching === 0
            ? "No questions match. Try fewer filters."
            : matching < length
              ? `Only ${matching} ${matching === 1 ? "matches" : "match"}, so the set will be shorter.`
              : `${matching.toLocaleString("en-US")} questions match.`}
        </p>
      </div>
    </div>
  );
}
