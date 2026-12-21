"use client";

import { useActionState, useSyncExternalStore } from "react";
import { saveExamProfile, type SaveExamProfileState } from "@/app/(app)/exam/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const initialState: SaveExamProfileState = { status: "idle" };

const COUNTRIES: { code: string; name: string }[] = [
  { code: "PH", name: "Philippines" },
  { code: "IN", name: "India" },
  { code: "NG", name: "Nigeria" },
  { code: "KE", name: "Kenya" },
  { code: "GH", name: "Ghana" },
  { code: "NP", name: "Nepal" },
  { code: "ZW", name: "Zimbabwe" },
  { code: "ZA", name: "South Africa" },
  { code: "JM", name: "Jamaica" },
  { code: "PK", name: "Pakistan" },
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
];

const MINUTE_PRESETS = [30, 45, 60, 90, 120];

const noopSubscribe = () => () => {};
/** Browser IANA zone (e.g. "Asia/Manila"); empty during SSR. */
function useBrowserTimeZone(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
    () => "",
  );
}

const inputClass =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs text-danger mt-1">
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
  defaults?: { examDate: string | null; minutesPerDay: number | null; countryCode: string | null };
  submitLabel?: string;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveExamProfile, initialState);
  const timeZone = useBrowserTimeZone();
  const errors = state.fieldErrors ?? {};
  // After a submission, re-show what the user typed (React resets forms after an action).
  const values = state.values ?? {
    examDate: defaults?.examDate ?? "",
    minutesPerDay: String(defaults?.minutesPerDay ?? 60),
    countryCode: defaults?.countryCode ?? "",
  };
  const knownCountry = COUNTRIES.some((c) => c.code === values.countryCode);

  return (
    <form
      key={state.submission ?? 0}
      action={formAction}
      className={cn("flex flex-col", compact ? "gap-4" : "gap-5")}
      noValidate
    >
      <input type="hidden" name="timeZone" value={timeZone} />
      <div className={cn("grid gap-4", compact && "sm:grid-cols-3")}>
        <div>
          <label htmlFor="examDate" className="block text-sm font-medium text-foreground mb-1">
            Exam date
          </label>
          <input
            id="examDate"
            name="examDate"
            type="date"
            defaultValue={values.examDate}
            aria-invalid={!!errors.examDate}
            aria-describedby={errors.examDate ? "examDate-error" : "examDate-hint"}
            className={cn(inputClass, errors.examDate && "border-danger")}
          />
          {errors.examDate ? (
            <FieldError id="examDate-error" message={errors.examDate} />
          ) : (
            <p id="examDate-hint" className="text-xs text-muted mt-1">
              Not booked yet? Leave it blank — you can add it later.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="minutesPerDay" className="block text-sm font-medium text-foreground mb-1">
            Minutes per day
          </label>
          <input
            id="minutesPerDay"
            name="minutesPerDay"
            type="number"
            inputMode="numeric"
            min={10}
            max={600}
            step={5}
            list="minute-presets"
            defaultValue={values.minutesPerDay}
            aria-invalid={!!errors.minutesPerDay}
            aria-describedby={errors.minutesPerDay ? "minutesPerDay-error" : undefined}
            className={cn(inputClass, errors.minutesPerDay && "border-danger")}
          />
          <datalist id="minute-presets">
            {MINUTE_PRESETS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <FieldError id="minutesPerDay-error" message={errors.minutesPerDay} />
        </div>

        <div>
          <label htmlFor="countryCode" className="block text-sm font-medium text-foreground mb-1">
            Country you&apos;re studying from
          </label>
          <select
            id="countryCode"
            name="countryCode"
            defaultValue={values.countryCode}
            aria-invalid={!!errors.countryCode}
            aria-describedby={errors.countryCode ? "countryCode-error" : undefined}
            className={cn(inputClass, errors.countryCode && "border-danger")}
          >
            <option value="">Prefer not to say</option>
            {!knownCountry && values.countryCode && (
              <option value={values.countryCode}>{values.countryCode}</option>
            )}
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          <FieldError id="countryCode-error" message={errors.countryCode} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" size={compact ? "sm" : "md"} disabled={pending}>
          {pending ? "Saving..." : submitLabel}
        </Button>
        <span aria-live="polite" className="text-sm">
          {state.status === "success" && <span className="text-success">Saved</span>}
          {state.status === "error" && <span className="text-danger">{state.message}</span>}
        </span>
      </div>
    </form>
  );
}
