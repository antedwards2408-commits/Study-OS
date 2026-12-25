"use client";

import { useState, type InputHTMLAttributes, type Ref } from "react";
import { inputBorder, inputClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

/** Labelled input with an optional hint and error; passwords get a Show button. */
export function FormField({
  label,
  id,
  type,
  hint,
  error,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  id: string;
  hint?: string;
  error?: string | null;
  ref?: Ref<HTMLInputElement>;
}) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const note = error ?? hint;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-small font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={isPassword && visible ? "text" : type}
          dir={type === "email" || isPassword ? "ltr" : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cn(inputClass, inputBorder(!!error), isPassword && "pe-20", className)}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={`${visible ? t("Hide") : t("Show")}: ${label}`}
            className="press absolute inset-y-0.5 end-0.5 rounded-xl px-4 text-small font-medium text-brand-text"
          >
            {visible ? t("Hide") : t("Show")}
          </button>
        )}
      </div>
      {note && (
        <p
          id={`${id}-note`}
          role={error ? "alert" : undefined}
          className={cn("text-small", error ? "text-danger" : "text-muted")}
        >
          {t(note)}
        </p>
      )}
    </div>
  );
}

/** Error for the whole form, such as a refused sign-in. */
export function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-xl bg-danger-soft p-4 text-body text-danger">
      {children}
    </p>
  );
}

const NETWORK_ERROR = "We couldn't reach the server. Check your connection and try again.";

/**
 * What to tell someone when signing in or up fails. Supabase returns most
 * connection failures as a retryable error instead of throwing them.
 */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof Error) || error instanceof TypeError || error.name === "AuthRetryableFetchError") {
    return NETWORK_ERROR;
  }
  const code = "code" in error ? error.code : undefined;
  if (code === "invalid_credentials") return "That email and password don't match. Try again.";
  if (code === "email_not_confirmed") return "Confirm your email first. The link is in your inbox.";
  if (code === "same_password") return "That's your current password. Choose a different one.";
  if (code === "over_email_send_rate_limit") {
    return "We can't send another email yet. Try again later.";
  }
  return error.message;
}
