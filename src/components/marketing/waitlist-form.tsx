"use client";

import { useActionState, useId, type CSSProperties } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { joinWaitlist, type WaitlistState } from "@/app/waitlist-actions";
import { useT } from "@/components/i18n/lang-provider";

const INITIAL_STATE: WaitlistState = { status: "idle" };

export function WaitlistForm() {
  const t = useT();
  const [state, formAction, pending] = useActionState(joinWaitlist, INITIAL_STATE);
  const id = useId();

  if (state.status === "success") {
    return (
      <div role="status" className="enter" style={{ "--rise": "8px" } as CSSProperties}>
        <CheckCircle2 className="play-pick h-6 w-6 text-success" strokeWidth={1.5} aria-hidden />
        <p className="mt-4 text-title-2 text-foreground">{t("Thanks, you're on the list")}</p>
        <p className="mt-2 text-body text-muted">
          {t("We'll email you when there is news.")}
        </p>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const emailError = errors?.email;
  const dateError = errors?.examDate;
  // After an action React resets the form to each field's defaultValue, so
  // feeding back what was submitted keeps the visitor's input on errors.
  const values = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} noValidate className="grid max-w-2xl gap-x-4 gap-y-5 sm:grid-cols-2">
      {/* Honeypot for bots: hidden from people and assistive tech */}
      <div aria-hidden className="sr-only">
        <label htmlFor={`${id}-company`}>{t("Company")}</label>
        <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label htmlFor={`${id}-email`} className="mb-2 block text-small font-medium text-foreground">
          {t("Email")}
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          dir="ltr"
          autoComplete="email"
          required
          defaultValue={values?.email}
          placeholder={"you@example.com"}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? `${id}-email-error` : undefined}
          className={`${inputClass} ${inputBorder(Boolean(emailError))}`}
        />
        {emailError ? (
          <p id={`${id}-email-error`} className="mt-2 text-small text-danger">
            {t(emailError)}
          </p>
        ) : null}
      </div>

        <div>
          <label htmlFor={`${id}-date`} className="mb-2 block text-small font-medium text-foreground">
            {t.rich("Interview date {value}", {
              value: <span className="font-normal text-muted">{t("(optional)")}</span>,
            })}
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
              {t(dateError)}
            </p>
          ) : null}
        </div>

      <Button type="submit" variant="secondary" size="lg" disabled={pending} className="sm:justify-self-start">
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t("Joining…")}
          </>
        ) : (
          t("Join the waitlist")
        )}
      </Button>

      <p aria-live="polite" className="min-h-5 self-center text-small">
        {state.status === "error" ? (
          <span className="text-danger">{t(state.message)}</span>
        ) : (
          <span className="text-muted">{t("No spam. We only email about PassN400.")}</span>
        )}
      </p>
    </form>
  );
}
