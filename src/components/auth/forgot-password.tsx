"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AuthLink, AuthShell } from "@/components/auth/auth-shell";
import { FormError, FormField, authErrorMessage } from "@/components/auth/form-field";
import { ResendEmail } from "@/components/auth/resend-email";
import { Button } from "@/components/ui/button";
import { sendPasswordReset } from "@/lib/supabase/password-reset";
import { useT } from "@/components/i18n/lang-provider";

/** Asks for an email address, then says a reset link is on its way. */
export function ForgotPassword() {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sentTo) return;
    window.scrollTo(0, 0);
    sentRef.current?.focus({ preventScroll: true });
  }, [sentTo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();

    setLoading(true);
    const failure: unknown = await sendPasswordReset(email).catch((thrown: unknown) => thrown);
    setLoading(false);
    if (failure) {
      setError(authErrorMessage(failure));
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div ref={sentRef} tabIndex={-1} className="outline-none">
        <AuthShell
          title={t("Check your email")}
          description={t("If {sentTo} has an account, we sent it a link to choose a new password. If it isn't there, look in your spam folder.", { sentTo })}
          footer={<AuthLink href="/sign-in">{t("Back to sign in")}</AuthLink>}
        >
          <ResendEmail email={sentTo} kind="recovery" justSent />
        </AuthShell>
      </div>
    );
  }

  return (
    <AuthShell
      title={t("Reset your password")}
      description={t("Enter your email and we'll send you a link to choose a new one.")}
      footer={<AuthLink href="/sign-in">{t("Back to sign in")}</AuthLink>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <FormError>{t(error)}</FormError>}
        <FormField label={t("Email")} id="email" type="email" autoComplete="email" required />
        <Button type="submit" aria-disabled={loading} aria-busy={loading} className="mt-2 w-full">
          {loading ? t("Sending…") : t("Send link")}
        </Button>
      </form>
    </AuthShell>
  );
}
