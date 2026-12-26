"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { confirmLink } from "@/lib/supabase/confirm-link";
import { AuthLink, AuthShell } from "@/components/auth/auth-shell";
import { FormError, FormField, authErrorMessage } from "@/components/auth/form-field";
import { GoogleButton } from "@/components/auth/google-button";
import { ResendEmail } from "@/components/auth/resend-email";
import { Button, LinkButton } from "@/components/ui/button";
import { useT } from "@/components/i18n/lang-provider";

/** The sign-up page: the form, then "check your email" when confirmation is required. */
export function SignUp({ next, google }: { next: string; google: boolean }) {
  const t = useT();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  const signInHref = `/sign-in?next=${encodeURIComponent(next)}`;

  useEffect(() => {
    if (!sentTo) return;
    window.scrollTo(0, 0);
    sentRef.current?.focus({ preventScroll: true });
  }, [sentTo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setTaken(false);

    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("full_name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");

    if (password !== confirmPassword) {
      setMismatch(true);
      confirmRef.current?.focus();
      return;
    }

    setLoading(true);
    let hasSession = false;
    try {
      const { data, error: signUpError } = await createClient().auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: confirmLink(next),
        },
      });
      if (signUpError) {
        setLoading(false);
        setError(authErrorMessage(signUpError));
        return;
      }
      hasSession = data.session !== null;
      // Supabase answers like this, without sending anything, when the address already has a
      // confirmed account. "Check your email" would leave people waiting for nothing.
      if (!hasSession && data.user?.identities?.length === 0) {
        setLoading(false);
        setTaken(true);
        return;
      }
    } catch (thrown) {
      setLoading(false);
      setError(authErrorMessage(thrown));
      return;
    }

    // If email confirmation is required, Supabase returns a user but no
    // active session yet - send the person to check their inbox instead of
    // assuming they're logged in.
    if (!hasSession) {
      setLoading(false);
      setSentTo(email);
      return;
    }

    router.push(next);
    router.refresh();
  }

  if (sentTo) {
    return (
      <div ref={sentRef} tabIndex={-1} className="outline-none">
        <AuthShell
          title={t("Check your email")}
          description={t("We sent a link to {sentTo}. Open it on any device, then come back here and sign in. If it isn't there, look in your spam folder.", { sentTo })}
        >
          <div className="flex flex-col items-start gap-6">
            <LinkButton href={signInHref} className="w-full">
              {t("I opened the link, sign in")}
            </LinkButton>
            <ResendEmail email={sentTo} next={next} justSent />
          </div>
        </AuthShell>
      </div>
    );
  }

  return (
    <AuthShell
      title={t("Create your account")}
      description={t("Practice test 1 and one mock interview are free. No card needed.")}
      footer={
        <>
          {t.rich("Have an account? {link}", { link: <AuthLink href={signInHref}>{t("Sign in")}</AuthLink> })}
        </>
      }
    >
      {google && <GoogleButton next={next} />}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <FormError>{t(error)}</FormError>}
        {taken && (
          <p role="alert" className="rounded-xl bg-fill p-4 text-body text-foreground">
            {t.rich("This email already has an account. {link}", {
              link: <AuthLink href={signInHref}>{t("Sign in instead")}</AuthLink>,
            })}
          </p>
        )}

        <FormField label={t("Full name")} id="full_name" type="text" autoComplete="name" required />
        <FormField label={t("Email")} id="email" type="email" autoComplete="email" required />
        <FormField
          label={t("Password")}
          id="password"
          type="password"
          autoComplete="new-password"
          hint={t("At least 6 characters.")}
          minLength={6}
          onChange={() => setMismatch(false)}
          required
        />
        <FormField
          ref={confirmRef}
          label={t("Confirm password")}
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          error={mismatch ? t("The passwords don't match.") : null}
          onChange={() => setMismatch(false)}
          required
        />

        <Button type="submit" aria-disabled={loading} aria-busy={loading} className="mt-2 w-full">
          {loading ? t("Creating account…") : t("Create account")}
        </Button>
      </form>
      <p className="mt-4 text-small text-muted">
        {t.rich("When you create an account, you agree to our rules: {terms}, {privacy}.", {
          terms: <AuthLink href="/terms">{t("Terms")}</AuthLink>,
          privacy: <AuthLink href="/privacy">{t("Privacy")}</AuthLink>,
        })}
      </p>
    </AuthShell>
  );
}
