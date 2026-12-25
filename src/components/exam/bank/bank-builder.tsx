"use client";

import { useState } from "react";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import type { BankCount } from "@/lib/exam/bank";
import type { BankFilter } from "@/types/exam";
import { useT } from "@/components/i18n/lang-provider";

const SHOW: { id: BankFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "Unanswered" },
  { id: "missed", label: "Got wrong" },
];

const LISTS = [
  { senior: false, label: "Full list" },
  { senior: true, label: "65/20 list" },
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
  categories: readonly { id: string; name: string }[];
  counts: BankCount[];
}) {
  const t = useT();
  const [categoryId, setCategoryId] = useState("");
  const [senior, setSenior] = useState(false);
  const [show, setShow] = useState<BankFilter>("all");
  const [length, setLength] = useState(10);

  const matching = counts
    .filter(
      (c) =>
        (!categoryId || c.categoryId === categoryId) &&
        (!senior || c.senior) &&
        (show === "all" || c.progress === show),
    )
    .reduce((total, c) => total + c.count, 0);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-title-2 text-foreground">{t("Make a practice set")}</h2>

      <div>
        <label htmlFor="bank-category" className="mb-2 block text-small font-medium text-foreground">
          {t("Topic")}
        </label>
        <select
          id="bank-category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={cn(inputClass, inputBorder(false))}
        >
          <option value="">{t("All topics")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {t(c.name)}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">{t("Questions")}</legend>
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
              {t(label)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">{t("List")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {LISTS.map((list) => (
            <label key={list.label} className={chipClass(senior === list.senior)}>
              <input
                type="radio"
                name="bank-list"
                checked={senior === list.senior}
                onChange={() => setSenior(list.senior)}
                className="sr-only"
              />
              {t(list.label)}
            </label>
          ))}
        </div>
        {senior && (
          <p className="mt-2 text-small text-muted">
            {t("The shorter list for people 65 or older who have been permanent residents for at least 20 years.")}
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">{t("How many")}</legend>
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
          categoryId={categoryId || undefined}
          senior={senior}
          show={show}
          count={length}
          disabled={matching === 0}
        >
          {t("Start")}
        </StartSessionButton>
        <p role="status" className="text-small text-muted">
          {matching === 0
            ? t("No questions match. Try fewer filters.")
            : matching < length
              ? matching === 1
                ? t("Only 1 question matches, so the set will be shorter.")
                : t("Only {matching} questions match, so the set will be shorter.", { matching })
              : t("{value} questions match.", { value: matching.toLocaleString(t.locale) })}
        </p>
      </div>
    </div>
  );
}
