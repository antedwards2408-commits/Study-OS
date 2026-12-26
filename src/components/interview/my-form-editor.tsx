"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Meaning } from "@/components/exam/help-language";
import { HearIcon } from "@/components/exam/speech";
import { useT } from "@/components/i18n/lang-provider";
import { Button, LinkButton } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { ABOUT_FIELDS, EVER_FIELDS, MAX_ANSWER, type FormField, type MyForm } from "@/lib/interview/my-form";
import { cn } from "@/lib/utils";
import { deleteMyForm, saveMyForm, useMyForm } from "./my-form-store";

/** The learner's Form N-400, as far as the officer asks about it. Every change is saved in this browser. */
export function MyFormEditor({ userId }: { userId: string }) {
  const t = useT();
  const form = useMyForm(userId);
  const [status, setStatus] = useState<"idle" | "saved" | "deleted" | "error">("idle");
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  const count = Object.keys(form).length;

  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);

  /** The buttons go away, so the keyboard needs a place to go on from. */
  function close() {
    flushSync(() => setAsking(false));
    remove.current?.focus();
  }

  function change(id: string, value: string) {
    const next: Record<string, string> = { ...form };
    if (value.trim()) next[id] = value;
    else delete next[id];
    setStatus(saveMyForm(userId, next) ? "saved" : "error");
  }

  return (
    <form className="flex flex-col gap-12" onSubmit={(e) => e.preventDefault()} autoComplete="off">
      <fieldset>
        <legend className="text-title-2 text-foreground">{t("About you")}</legend>
        <div className="mt-4 flex flex-col gap-6">
          {ABOUT_FIELDS.map((field) => (
            <Field key={field.id} field={field} form={form} onChange={change} />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-title-2 text-foreground">{t("Questions with yes or no")}</legend>
        <p className="mt-1 text-body text-muted">{t("These are the official questions, as the officer reads them out.")}</p>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {EVER_FIELDS.map(({ id, question }) => (
            <li key={id} className="py-4">
              <YesNo id={id} question={question} value={form[id] ?? ""} onChange={change} />
            </li>
          ))}
        </ul>
      </fieldset>

      <div>
        <div className="flex flex-wrap gap-3">
          {count > 0 && <LinkButton href="/interview/run">{t("Start the interview")}</LinkButton>}
          {count > 0 && !asking && (
            <Button ref={remove} type="button" variant="secondary" onClick={() => setAsking(true)}>
              {t("Delete my answers")}
            </Button>
          )}
        </div>
        {asking && count > 0 && (
          <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-border bg-surface p-4">
            <p className="text-body text-foreground">{t("Delete all {count} answers from this browser?", { count })}</p>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  deleteMyForm(userId);
                  setAsking(false);
                  setStatus("deleted");
                  note.current?.focus();
                }}
              >
                {t("Delete them")}
              </Button>
              <Button ref={keep} type="button" variant="secondary" size="sm" onClick={close}>
                {t("Keep them")}
              </Button>
            </div>
          </div>
        )}
        <p ref={note} tabIndex={-1} role="status" className={cn("mt-3 outline-none min-h-5 text-small", status === "error" ? "text-danger" : "text-muted")}>
          {status === "saved" && t("Saved in this browser.")}
          {status === "deleted" && t("Deleted from this browser.")}
          {status === "error" && t("This browser doesn't let us save. Private windows often don't.")}
        </p>
      </div>
    </form>
  );
}

type FieldProps = { field: FormField; form: MyForm; onChange: (id: string, value: string) => void };

function Field({ field: { id, label, hint, choices }, form, onChange }: FieldProps) {
  const t = useT();
  const input = useId();
  const saved = form[id] ?? "";
  // What is being typed: spaces at the end are not saved, and must not disappear under the cursor.
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div>
      <label htmlFor={input} className="mb-2 block text-small font-medium text-foreground">
        {t(label)}
      </label>
      {choices ? (
        <select
          id={input}
          value={saved}
          onChange={(e) => onChange(id, e.target.value)}
          className={cn(inputClass, inputBorder(false))}
        >
          <option value="">{t("Not filled in")}</option>
          {choices.map((choice) => (
            <option key={choice} value={choice}>
              {t(choice)}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={input}
          lang="en"
          dir="ltr"
          type="text"
          value={typed ?? saved}
          onChange={(e) => {
            setTyped(e.target.value);
            onChange(id, e.target.value);
          }}
          onBlur={() => setTyped(null)}
          maxLength={MAX_ANSWER}
          autoComplete="off"
          aria-describedby={hint && `${input}-hint`}
          className={cn(inputClass, inputBorder(false))}
        />
      )}
      {hint && (
        <p id={`${input}-hint`} className="mt-2 text-small text-muted">
          {t(hint)}
        </p>
      )}
    </div>
  );
}

function YesNo({
  id,
  question,
  value,
  onChange,
}: {
  id: string;
  question: string;
  value: string;
  onChange: (id: string, value: string) => void;
}) {
  const t = useT();
  const name = useId();
  return (
    <fieldset>
      <legend className="text-body text-foreground">
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span lang="en" className="block">{question}</span>
            <Meaning text={question} source={false} />
          </span>
          <HearIcon text={question} />
        </span>
      </legend>
      <div className="mt-2 flex flex-wrap gap-x-6">
        {(["No", "Yes", ""] as const).map((choice) => (
          <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-2 text-body text-foreground">
            <input
              type="radio"
              name={name}
              checked={value === choice}
              onChange={() => onChange(id, choice)}
              className="h-5 w-5 accent-brand"
            />
            {choice ? t(choice) : <span className="text-muted">{t("Not filled in")}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
