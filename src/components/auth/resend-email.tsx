"use client";

import { useEffect, useState } from "react";
import { authErrorMessage } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { DEFAULT_AFTER_AUTH } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";
import { confirmLink } from "@/lib/supabase/confirm-link";
import { sendPasswordReset } from "@/lib/supabase/password-reset";
import { useT } from "@/components/i18n/lang-provider";

/** Supabase refuses a second email to the same address within a minute. */
const WAIT_SECONDS = 60;

/** Sends the confirmation or password-reset email again, at most once a minute. */
export function ResendEmail({
  email,
  kind = "signup",
  justSent = false,
  next = DEFAULT_AFTER_AUTH,
}: {
  email: string;
  kind?: "signup" | "recovery";
  justSent?: boolean;
  /** Where the confirmation link leads in the end. */
  next?: string;
}) {
  const t = useT();
  const [wait, setWait] = useState(justSent ? WAIT_SECONDS : 0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    if (sending || wait > 0) return;
    setSending(true);
    setResult(null);
    let failure: unknown = null;
    try {
      failure =
        kind === "recovery"
          ? await sendPasswordReset(email)
          : (await createClient().auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: confirmLink(next) },
            })).error;
    } catch (thrown) {
      failure = thrown;
    }
    setSending(false);
    if (failure) {
      setResult({ ok: false, text: authErrorMessage(failure) });
      return;
    }
    setWait(WAIT_SECONDS);
    setResult({ ok: true, text: "Sent. Use the newest email, because older links may stop working." });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button
        type="button"
        variant="secondary"
        onClick={resend}
        aria-disabled={sending || wait > 0}
        aria-busy={sending}
      >
        {sending ? t("Sending…") : t("Send it again")}
        {wait > 0 && <span className="font-mono tabular-nums">{wait}s</span>}
      </Button>
      <p role="status" className={result?.ok === false ? "text-small text-danger" : "text-small text-muted"}>
        {result && t(result.text)}
      </p>
    </div>
  );
}
