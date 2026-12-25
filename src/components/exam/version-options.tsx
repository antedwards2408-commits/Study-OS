"use client";

import type { CivicsVersion } from "@/lib/exam/civics";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

const VERSIONS: { id: CivicsVersion; label: string; hint: string }[] = [
  { id: "2025", label: "On or after October 20, 2025, or not yet", hint: "2025 test: 20 questions, pass with 12" },
  { id: "2008", label: "Before October 20, 2025", hint: "2008 test: 10 questions, pass with 6" },
];

/** Radio buttons that lead to the right list of questions. */
export function VersionOptions({
  value,
  wide = false,
  errorId,
  onPick,
}: {
  value: string;
  /** Side by side where there is room. */
  wide?: boolean;
  /** Id of the error message shown next to it, if any. */
  errorId?: string;
  onPick?: (version: CivicsVersion) => void;
}) {
  const t = useT();
  return (
    <>
      <legend className="mb-2 text-small font-medium text-foreground">{t("When did you file Form N-400?")}</legend>
      <div className={cn("grid gap-2", wide && "sm:grid-cols-2")}>
        {VERSIONS.map((v) => (
          <label
            key={v.id}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border-control bg-surface px-4 py-3 transition-colors duration-(--dur-fast) hover:bg-surface-sunken has-checked:border-brand has-checked:bg-brand-soft has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand-text"
          >
            <input
              type="radio"
              name="version"
              value={v.id}
              defaultChecked={value === v.id}
              onChange={onPick && (() => onPick(v.id))}
              aria-describedby={errorId}
              className="size-5 shrink-0 accent-brand"
            />
            <span>
              <span className="block text-body text-foreground">{t(v.label)}</span>
              <span className="block text-small text-muted">{t(v.hint)}</span>
            </span>
          </label>
        ))}
      </div>
    </>
  );
}
