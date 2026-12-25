"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { saveReview, type ReviewState } from "@/lib/actions/review";
import { HOME_STATES } from "@/lib/gov/states";
import { cn } from "@/lib/utils";

export type ReviewValues = NonNullable<ReviewState["values"]>;

/** `saved`: this person sent a review before. */
export function ReviewForm({ initial, saved }: { initial: ReviewValues; saved: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState<ReviewState, FormData>(saveReview, { status: "idle" });
  const [editing, setEditing] = useState(!saved);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.status === "saved") setEditing(false);
  }
  const thanks = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "saved") thanks.current?.focus();
  }, [state]);

  if (!editing)
    return (
      <div ref={thanks} tabIndex={-1} className="outline-none">
        <CheckCircle2 className="play-pick h-6 w-6 text-success" strokeWidth={1.5} aria-hidden />
        <h2 className="mt-4 text-title-2 text-foreground">{t("Thank you")}</h2>
        <p className="mt-2 text-body text-muted">
          {t("Your words help the next person. We read every review before it goes on the site.")}
        </p>
        <Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => setEditing(true)}>
          {t("Change my review")}
        </Button>
      </div>
    );
  return <Fields state={state} action={action} pending={pending} values={state.status === "error" && state.values ? state.values : initial} />;
}

function Fields({
  state,
  action,
  pending,
  values,
}: {
  state: ReviewState;
  action: (form: FormData) => void;
  pending: boolean;
  values: ReviewValues;
}) {
  const t = useT();
  const id = useId();
  const invalid = (field: ReviewState["field"]) => state.status === "error" && state.field === field;
  const label = "mb-2 block text-small font-medium text-foreground";
  return (
    <form action={action} className="flex flex-col gap-6">
      <h2 className="text-title-2 text-foreground">{t("Tell others how it went")}</h2>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className={label}>
            {t("Your first name")}
          </label>
          <input
            id={`${id}-name`}
            name="firstName"
            autoComplete="given-name"
            required
            maxLength={40}
            dir="auto"
            defaultValue={values.firstName}
            aria-invalid={invalid("firstName") || undefined}
            aria-describedby={`${id}-status`}
            className={cn(inputClass, inputBorder(invalid("firstName")))}
          />
        </div>
        <div>
          <label htmlFor={`${id}-state`} className={label}>
            {t("Your state (optional)")}
          </label>
          {/* The key brings the choice back after an error: React resets the form. */}
          <select key={values.state} id={`${id}-state`} name="state" defaultValue={values.state} className={cn(inputClass, inputBorder(false))}>
            <option value="">{t("Don't show my state")}</option>
            {HOME_STATES.map((s) => (
              <option key={s.code} value={s.code} lang="en">
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-message`} className={label}>
          {t("How was your interview? What helped you?")}
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          rows={4}
          maxLength={500}
          dir="auto"
          defaultValue={values.message}
          aria-invalid={invalid("message") || undefined}
          aria-describedby={`${id}-status`}
          className={cn(inputClass, inputBorder(invalid("message")), "h-auto py-3")}
        />
      </div>
      <label className="flex cursor-pointer items-start gap-3 text-body text-foreground">
        <input
          key={String(values.mayPublish)}
          type="checkbox"
          name="mayPublish"
          defaultChecked={values.mayPublish}
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
        />
        {t("PassN400 may show my first name, state and review on its website.")}
      </label>
      <div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {pending ? t("Sending…") : t("Send my review")}
        </Button>
        <p id={`${id}-status`} role="alert" className="mt-3 min-h-5 text-small text-danger">
          {state.status === "error" && state.message && t(state.message)}
        </p>
      </div>
    </form>
  );
}
