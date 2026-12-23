"use client";

import { useActionState, useId, type CSSProperties } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { joinWaitlist, type WaitlistState } from "@/app/waitlist-actions";

const INITIAL_STATE: WaitlistState = { status: "idle" };

const COUNTRIES: { code: string; name: string }[] = [
  { code: "PH", name: "Philippines" },
  { code: "IN", name: "India" },
  { code: "NG", name: "Nigeria" },
  { code: "KE", name: "Kenya" },
  { code: "NP", name: "Nepal" },
  { code: "GH", name: "Ghana" },
  { code: "ZW", name: "Zimbabwe" },
  { code: "ZA", name: "South Africa" },
  { code: "UG", name: "Uganda" },
  { code: "CM", name: "Cameroon" },
  { code: "PK", name: "Pakistan" },
  { code: "BD", name: "Bangladesh" },
  { code: "LK", name: "Sri Lanka" },
  { code: "JM", name: "Jamaica" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "US", name: "United States" },
];

export function WaitlistForm() {
  const [state, formAction, pending] = useActionState(joinWaitlist, INITIAL_STATE);
  const id = useId();

  if (state.status === "success") {
    return (
      <div role="status" className="enter" style={{ "--rise": "8px" } as CSSProperties}>
        <CheckCircle2 className="play-pick h-6 w-6 text-success" strokeWidth={1.5} aria-hidden />
        <p className="mt-4 text-title-2 text-foreground">Thanks, you&apos;re on the list</p>
        <p className="mt-2 text-body text-muted">
          We&apos;ll email you when StudyOS opens in your country.
        </p>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const emailError = errors?.email;
  const dateError = errors?.examDate;
  const countryError = errors?.country;
  // After an action React resets the form to each field's defaultValue, so
  // feeding back what was submitted keeps the visitor's input on errors.
  const values = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      {/* Honeypot for bots: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-company`}>Company</label>
        <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label htmlFor={`${id}-email`} className="mb-2 block text-small font-medium text-foreground">
          Email
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={values?.email}
          placeholder="you@example.com"
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? `${id}-email-error` : undefined}
          className={`${inputClass} ${inputBorder(Boolean(emailError))}`}
        />
        {emailError ? (
          <p id={`${id}-email-error`} className="mt-2 text-small text-danger">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-country`} className="mb-2 block text-small font-medium text-foreground">
            Country <span className="font-normal text-muted">(optional)</span>
          </label>
          <select
            id={`${id}-country`}
            name="country"
            key={values?.country ?? ""}
            defaultValue={values?.country ?? ""}
            aria-invalid={countryError ? true : undefined}
            aria-describedby={countryError ? `${id}-country-error` : undefined}
            className={`${inputClass} ${inputBorder(Boolean(countryError))}`}
          >
            <option value="">Select a country</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          {countryError ? (
            <p id={`${id}-country-error`} className="mt-2 text-small text-danger">
              {countryError}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`${id}-date`} className="mb-2 block text-small font-medium text-foreground">
            Planned exam date <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id={`${id}-date`}
            name="examDate"
            type="date"
            defaultValue={values?.examDate}
            aria-invalid={dateError ? true : undefined}
            aria-describedby={dateError ? `${id}-date-error` : undefined}
            className={`${inputClass} ${inputBorder(Boolean(dateError))}`}
          />
          {dateError ? (
            <p id={`${id}-date-error`} className="mt-2 text-small text-danger">
              {dateError}
            </p>
          ) : null}
        </div>
      </div>

      <Button type="submit" variant="secondary" size="lg" disabled={pending} className="w-full">
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Joining…
          </>
        ) : (
          "Join the waitlist"
        )}
      </Button>

      <p aria-live="polite" className="min-h-5 text-small">
        {state.status === "error" ? (
          <span className="text-danger">{state.message}</span>
        ) : (
          <span className="text-muted">No spam. We only email about StudyOS.</span>
        )}
      </p>
    </form>
  );
}
