"use client";

import { useActionState, useSyncExternalStore } from "react";
import { saveExamProfile, type SaveExamProfileState } from "@/app/(app)/exam/actions";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import type { CivicsVersion } from "@/lib/exam/civics";
import { cn } from "@/lib/utils";

const initialState: SaveExamProfileState = { status: "idle" };

const VERSIONS: { id: CivicsVersion; label: string; hint: string }[] = [
  { id: "2025", label: "On or after October 20, 2025, or not yet", hint: "2025 test: 20 questions, pass with 12" },
  { id: "2008", label: "Before October 20, 2025", hint: "2008 test: 10 questions, pass with 6" },
];

const MINUTE_PRESETS = [10, 15, 20, 30, 45];

const noopSubscribe = () => () => {};
/** Browser IANA zone (e.g. "Asia/Manila"); empty during SSR. */
function useBrowserTimeZone(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
    () => "",
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-small text-danger">
      {message}
    </p>
  );
}

/**
 * Exam profile form. Used full-size for onboarding (no exam_profiles row yet)
 * and compact on the exam home under "Plan settings".
 */
export function OnboardingForm({
  defaults,
  submitLabel = "Build my plan",
  compact = false,
}: {
  defaults?: { examDate: string | null; minutesPerDay: number | null; version: CivicsVersion };
  submitLabel?: string;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveExamProfile, initialState);
  const timeZone = useBrowserTimeZone();
  const errors = state.fieldErrors ?? {};
  // After a submission, re-show what the user typed (React resets forms after an action).
  const values = state.values ?? {
    examDate: defaults?.examDate ?? "",
    minutesPerDay: String(defaults?.minutesPerDay ?? 20),
    version: defaults?.version ?? "",
  };

  return (
    <form
      key={state.submission ?? 0}
      action={formAction}
      className={"flex flex-col gap-6"}
      noValidate
    >
      <input type="hidden" name="timeZone" value={timeZone} />
      <fieldset>
        <legend className="mb-2 text-small font-medium text-foreground">When did you file Form N-400?</legend>
        <div className={cn("grid gap-2", compact && "sm:grid-cols-2")}>
          {VERSIONS.map((v) => (
            <label
              key={v.id}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border-control bg-surface px-4 py-3 transition-colors duration-(--dur-fast) hover:bg-surface-sunken has-checked:border-brand has-checked:bg-brand-soft has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand-text"
            >
              <input
                type="radio"
                name="version"
                value={v.id}
                defaultChecked={values.version === v.id}
                aria-describedby={errors.version ? "version-error" : undefined}
                className="size-5 shrink-0 accent-brand"
              />
              <span>
                <span className="block text-body text-foreground">{v.label}</span>
                <span className="block text-small text-muted">{v.hint}</span>
              </span>
            </label>
          ))}
        </div>
        <FieldError id="version-error" message={errors.version} />
      </fieldset>

      <div className={cn("grid gap-6", compact && "sm:grid-cols-2")}>
        <div>
          <label htmlFor="examDate" className="mb-2 block text-small font-medium text-foreground">
            Interview date
          </label>
          <input
            id="examDate"
            name="examDate"
            type="date"
            defaultValue={values.examDate}
            aria-invalid={!!errors.examDate}
            aria-describedby={errors.examDate ? "examDate-error" : "examDate-hint"}
            className={cn(inputClass, inputBorder(Boolean(errors.examDate)))}
          />
          {errors.examDate ? (
            <FieldError id="examDate-error" message={errors.examDate} />
          ) : (
            <p id="examDate-hint" className="mt-2 text-small text-muted">
              No appointment yet? Leave it blank and add it later.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="minutesPerDay" className="mb-2 block text-small font-medium text-foreground">
            Minutes per day
          </label>
          <input
            id="minutesPerDay"
            name="minutesPerDay"
            type="number"
            inputMode="numeric"
            min={5}
            max={600}
            step={5}
            list="minute-presets"
            defaultValue={values.minutesPerDay}
            aria-invalid={!!errors.minutesPerDay}
            aria-describedby={errors.minutesPerDay ? "minutesPerDay-error" : undefined}
            className={cn(inputClass, inputBorder(Boolean(errors.minutesPerDay)))}
          />
          <datalist id="minute-presets">
            {MINUTE_PRESETS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <FieldError id="minutesPerDay-error" message={errors.minutesPerDay} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" size={compact ? "md" : "lg"} variant={compact ? "secondary" : "primary"} disabled={pending}>
          {pending ? "Saving..." : submitLabel}
        </Button>
        <span aria-live="polite" className="text-small">
          {state.status === "success" && <span className="text-success">Saved</span>}
          {state.status === "error" && <span className="text-danger">{state.message}</span>}
        </span>
      </div>
    </form>
  );
}
