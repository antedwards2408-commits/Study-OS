"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AuthLink, AuthShell } from "@/components/auth/auth-shell";
import { FormError, FormField, authErrorMessage } from "@/components/auth/form-field";
import { Button, LinkButton } from "@/components/ui/button";
import { DEFAULT_AFTER_AUTH } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";
import { createResetClient, parseResetLink, type ResetLink } from "@/lib/supabase/password-reset";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

// The link's tokens, kept in memory only so they can be wiped from the address bar.
let openedHash = "";

function readHash() {
  if (window.location.hash) openedHash = window.location.hash;
  return openedHash;
}

/** Moves focus to a view that replaced the form, so it is announced. */
function Focused({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}

/** Where the emailed link lands: choose a new password, or ask for another link. */
export function ResetPassword() {
  // The part after # never reaches the server, so it's unknown until the page is running.
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => null);
  const [expired, setExpired] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Someone else using this computer mustn't find a working link in the history.
  useEffect(() => {
    if (hash) window.history.replaceState(null, "", window.location.pathname);
  }, [hash]);

  if (hash === null) {
    return (
      <AuthShell
        title="Choose a new password"
        description="Checking your link…"
        footer={<AuthLink href="/sign-in">Back to sign in</AuthLink>}
      />
    );
  }

  if (saved) {
    return (
      <Focused>
        <AuthShell
          title="Password saved"
          description="Sign in with your new password."
          footer={<AuthLink href="/">Back to the home page</AuthLink>}
        >
          <LinkButton href="/sign-in" className="w-full">
            Sign in
          </LinkButton>
        </AuthShell>
      </Focused>
    );
  }

  const link = hash === expired ? null : parseResetLink(hash);
  if (!link) {
    return (
      <Focused>
        <AuthShell
          title="This link doesn't work"
          description="Reset links work once and for a short time. Ask for a new one and use the newest email."
          footer={<AuthLink href="/sign-in">Back to sign in</AuthLink>}
        >
          <LinkButton href="/forgot-password" className="w-full">
            Get a new link
          </LinkButton>
        </AuthShell>
      </Focused>
    );
  }

  return <NewPasswordForm key={hash} link={link} onExpired={() => setExpired(hash)} onSaved={() => setSaved(true)} />;
}

function NewPasswordForm({
  link,
  onExpired,
  onSaved,
}: {
  link: ResetLink;
  onExpired: () => void;
  /** The password was changed, but this browser couldn't be signed in with it. */
  onSaved: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState(false);
  const confirmRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    if (password !== String(formData.get("confirm_password") ?? "")) {
      setMismatch(true);
      confirmRef.current?.focus();
      return;
    }

    setLoading(true);
    const { auth } = createResetClient();
    try {
      const { data, error: linkError } = await auth.setSession({
        access_token: link.accessToken,
        refresh_token: link.refreshToken,
      });
      if (linkError || !data.session) {
        if (linkError?.name === "AuthRetryableFetchError" || linkError?.status === 429) throw linkError;
        onExpired();
        return;
      }
      const { error: updateError } = await auth.updateUser({ password });
      if (updateError) throw updateError;
    } catch (thrown) {
      setLoading(false);
      setError(authErrorMessage(thrown));
      return;
    }

    // The password is saved. Anyone still signed in elsewhere now has to use it.
    openedHash = "";
    const browser = createClient().auth;
    try {
      const { error: othersError } = await auth.signOut({ scope: "others" });
      if (othersError) console.error("[reset-password]", othersError.message);
      const { data } = await auth.getSession();
      if (!data.session) throw new Error("no session after reset");
      const { error: signInError } = await browser.setSession(data.session);
      if (signInError) throw signInError;
    } catch (thrown) {
      console.error("[reset-password]", thrown);
      // Whoever was signed in here before may be a different account.
      await browser.signOut({ scope: "local" }).catch(() => undefined);
      onSaved();
      return;
    }
    router.replace(DEFAULT_AFTER_AUTH);
    router.refresh();
  }

  return (
    <AuthShell
      title="Choose a new password"
      description={link.email ? `For ${link.email}. You'll be signed out on other devices.` : "You'll be signed out on other devices."}
      footer={<AuthLink href="/sign-in">Back to sign in</AuthLink>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <FormError>{error}</FormError>}
        {/* Lets password managers save the new password under the right account. */}
        <input type="text" name="username" autoComplete="username" value={link.email ?? ""} readOnly hidden />
        <FormField
          label="New password"
          id="password"
          type="password"
          autoComplete="new-password"
          hint="At least 6 characters."
          minLength={6}
          onChange={() => setMismatch(false)}
          required
        />
        <FormField
          ref={confirmRef}
          label="Confirm password"
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          error={mismatch ? "The passwords don't match." : null}
          onChange={() => setMismatch(false)}
          required
        />
        <Button type="submit" aria-disabled={loading} aria-busy={loading} className="mt-2 w-full">
          {loading ? "Saving…" : "Save password"}
        </Button>
      </form>
    </AuthShell>
  );
}
