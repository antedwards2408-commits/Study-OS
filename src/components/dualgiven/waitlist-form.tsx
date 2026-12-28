"use client";

import { useActionState, useId } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { joinDualGivenWaitlist, type WaitlistState } from "@/app/waitlist-actions";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";

const INITIAL_STATE: WaitlistState = { status: "idle" };

export function WaitlistForm() {
  const [state, formAction, pending] = useActionState(joinDualGivenWaitlist, INITIAL_STATE);
  const id = useId();

  if (state.status === "success") {
    return (
      <div role="status">
        <CheckCircle2 className="play-pick h-7 w-7" strokeWidth={1.5} aria-hidden />
        <p className="mt-3 text-title-2">You&apos;re on the list.</p>
        <p className="mt-2 text-body font-medium">We&apos;ll write when the first lesson is ready to try.</p>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  // React resets the form after an action: this keeps what was typed when there is an error.
  const values = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} noValidate className="grid gap-4">
      {/* For bots: hidden from people and assistive tech */}
      <div aria-hidden className="sr-only">
        <label htmlFor={`${id}-company`}>Company</label>
        <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <Field id={`${id}-email`} label="Email" error={errors?.email}>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={values?.email}
          placeholder="you@example.com"
          aria-invalid={errors?.email ? true : undefined}
          aria-describedby={errors?.email ? `${id}-email-error` : undefined}
          className={`${inputClass} ${inputBorder(Boolean(errors?.email))}`}
        />
      </Field>
      <Field id={`${id}-date`} label="Checkride date, if you have one" error={errors?.examDate}>
        <input
          id={`${id}-date`}
          name="examDate"
          type="date"
          defaultValue={values?.examDate}
          aria-invalid={errors?.examDate ? true : undefined}
          aria-describedby={errors?.examDate ? `${id}-date-error` : undefined}
          className={`${inputClass} ${inputBorder(Boolean(errors?.examDate))}`}
        />
      </Field>
      <Button type="submit" size="lg" disabled={pending} className="mt-1 sm:justify-self-start">
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {pending ? "Joining…" : "Join the waitlist"}
      </Button>
      <p aria-live="polite" className="min-h-5 text-small font-medium">
        {state.status === "error" ? (
          <span className="text-danger">{state.message}</span>
        ) : (
          "Free, and you're not committing to anything. We only email about DualGiven."
        )}
      </p>
    </form>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-small font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-small font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
