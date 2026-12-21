"use client";

import { useActionState, useId } from "react";
import { ArrowRight, CheckCircle2, Loader2, MailCheck } from "lucide-react";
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

const inputBase =
  "block w-full rounded-xl border bg-white px-3.5 py-3 text-base text-foreground shadow-sm outline-none transition-colors placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 sm:text-sm";

export function WaitlistForm() {
  const [state, formAction, pending] = useActionState(joinWaitlist, INITIAL_STATE);
  const id = useId();

  if (state.status === "success") {
    const Icon = state.alreadyJoined ? MailCheck : CheckCircle2;
    return (
      <div
        role="status"
        className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center"
      >
        <Icon className="h-10 w-10 text-success" aria-hidden />
        <p className="mt-4 text-lg font-semibold text-foreground">
          {state.alreadyJoined ? "You're already on the list" : "You're on the list"}
        </p>
        <p className="mt-2 max-w-sm text-sm text-muted">
          {state.alreadyJoined
            ? "That email is already on our waitlist, so there's nothing more to do. We'll be in touch."
            : "Thanks for joining. We'll email you when StudyOS opens up in your country."}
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
    <form action={formAction} noValidate className="space-y-4 text-left">
      {/* Honeypot for bots: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-company`}>Company</label>
        <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label htmlFor={`${id}-email`} className="text-sm font-medium text-foreground">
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
          className={`${inputBase} mt-1.5 ${emailError ? "border-danger" : "border-border"}`}
        />
        {emailError ? (
          <p id={`${id}-email-error`} className="mt-1.5 text-sm text-danger">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-country`} className="text-sm font-medium text-foreground">
            Country <span className="font-normal text-muted">(optional)</span>
          </label>
          <select
            id={`${id}-country`}
            name="country"
            key={values?.country ?? ""}
            defaultValue={values?.country ?? ""}
            aria-invalid={countryError ? true : undefined}
            aria-describedby={countryError ? `${id}-country-error` : undefined}
            className={`${inputBase} mt-1.5 ${countryError ? "border-danger" : "border-border"}`}
          >
            <option value="">Select a country</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          {countryError ? (
            <p id={`${id}-country-error`} className="mt-1.5 text-sm text-danger">
              {countryError}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`${id}-date`} className="text-sm font-medium text-foreground">
            Planned exam date <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id={`${id}-date`}
            name="examDate"
            type="date"
            defaultValue={values?.examDate}
            aria-invalid={dateError ? true : undefined}
            aria-describedby={dateError ? `${id}-date-error` : undefined}
            className={`${inputBase} mt-1.5 ${dateError ? "border-danger" : "border-border"}`}
          />
          {dateError ? (
            <p id={`${id}-date-error`} className="mt-1.5 text-sm text-danger">
              {dateError}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-medium text-white shadow-lg shadow-violet-700/20 transition-colors hover:bg-brand-light disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Joining…
          </>
        ) : (
          <>
            Join the waitlist
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden
            />
          </>
        )}
      </button>

      <p aria-live="polite" className="min-h-5 text-center text-sm">
        {state.status === "error" ? (
          <span className="text-danger">{state.message}</span>
        ) : (
          <span className="text-muted">No spam. Unsubscribe any time.</span>
        )}
      </p>
    </form>
  );
}
