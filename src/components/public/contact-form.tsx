"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { sendMessage, type ContactState } from "@/lib/actions/contact";
import { TOPICS, type TopicId } from "@/lib/support/topics";
import { cn } from "@/lib/utils";

export function ContactForm({ topic, email, message = "" }: { topic: TopicId; email: string; message?: string }) {
  const t = useT();
  const id = useId();
  const [state, action, pending] = useActionState<ContactState, FormData>(sendMessage, { status: "idle" });

  // The form and its focused button are gone then.
  const sent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "sent") sent.current?.focus();
  }, [state.status]);

  if (state.status === "sent")
    return (
      <div ref={sent} tabIndex={-1} className="outline-none">
        <CheckCircle2 className="play-pick h-6 w-6 text-success" strokeWidth={1.5} aria-hidden />
        <p className="mt-4 text-title-2 text-foreground">{t("We got your message")}</p>
        <p className="mt-2 text-body text-muted">{t("We'll answer by email. Look in your spam folder too.")}</p>
      </div>
    );

  const values = state.values ?? { topic, email, message };
  const invalid = (field: ContactState["field"]) => state.status === "error" && state.field === field;
  const label = "mb-2 block text-small font-medium text-foreground";
  return (
    <form action={action} className="flex flex-col gap-6">
      <div aria-hidden className="sr-only">
        <label htmlFor={`${id}-empty`}>{t("Leave this empty")}</label>
        <input id={`${id}-empty`} name="leave_empty" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label htmlFor={`${id}-topic`} className={label}>
          {t("What is it about?")}
        </label>
        {/* The key brings the choice back after an error: React resets the form. */}
        <select key={values.topic} id={`${id}-topic`} name="topic" defaultValue={values.topic} className={cn(inputClass, inputBorder(false))}>
          {TOPICS.map((option) => (
            <option key={option.id} value={option.id}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-email`} className={label}>
          {t("Your email")}
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          defaultValue={values.email}
          aria-invalid={invalid("email") || undefined}
          aria-describedby={`${id}-status`}
          className={cn(inputClass, inputBorder(invalid("email")))}
        />
      </div>
      <div>
        <label htmlFor={`${id}-message`} className={label}>
          {t("Your message")}
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          rows={6}
          maxLength={4000}
          required
          dir="auto"
          defaultValue={values.message}
          aria-invalid={invalid("message") || undefined}
          aria-describedby={`${id}-status`}
          className={cn(inputClass, inputBorder(invalid("message")), "h-auto py-3")}
        />
        <p className="mt-2 text-small text-muted">{t("Write in any language. Please don't send your A-Number or other papers.")}</p>
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto sm:self-start">
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {pending ? t("Sending…") : t("Send message")}
      </Button>
      <p id={`${id}-status`} role="alert" className="min-h-5 text-small text-danger">
        {state.status === "error" && state.message && t(state.message)}
      </p>
    </form>
  );
}
