"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_AFTER_AUTH } from "@/lib/safe-next";
import { ResendEmail } from "@/components/auth/resend-email";
import { Button } from "@/components/ui/button";
import { FormError, FormField, authErrorMessage } from "@/components/auth/form-field";

export function SignInForm({ next = DEFAULT_AFTER_AUTH }: { next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setUnconfirmed(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    setLoading(true);
    try {
      const { error: signInError } = await createClient().auth.signInWithPassword({ email, password });
      if (signInError) {
        setLoading(false);
        setError(authErrorMessage(signInError));
        if (signInError.code === "email_not_confirmed") setUnconfirmed(email);
        return;
      }
    } catch (thrown) {
      setLoading(false);
      setError(authErrorMessage(thrown));
      return;
    }

    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && <FormError>{error}</FormError>}
      {unconfirmed && <ResendEmail email={unconfirmed} next={next} />}

      <FormField label="Email" id="email" type="email" autoComplete="email" required />
      <FormField label="Password" id="password" type="password" autoComplete="current-password" required />
      <Link
        href="/forgot-password"
        className="-my-2 flex min-h-11 items-center self-start text-body text-brand-text underline underline-offset-4"
      >
        Forgot your password?
      </Link>

      <Button type="submit" aria-disabled={loading} aria-busy={loading} className="mt-2 w-full">
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
