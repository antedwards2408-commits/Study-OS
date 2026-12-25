"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/lang-provider";

export type CheckoutStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "soon" }
  | { kind: "owned" }
  | { kind: "error"; message: string };

/**
 * Starts a one-time checkout. Redirects the browser to the hosted checkout URL returned by
 * POST /api/billing/checkout.
 *  - 401 → send the user to sign up, then back to `next`
 *  - 409 already_paid → say so instead of charging twice
 *  - 503 billing_not_configured → friendly "launching soon" message
 */
export function useCheckout(): {
  status: CheckoutStatus;
  start: (next: string, group?: { name: string; places: number }) => Promise<void>;
} {
  const router = useRouter();
  const [status, setStatus] = useState<CheckoutStatus>({ kind: "idle" });

  // If the user presses Back from the checkout page, the browser may restore
  // this page from the back/forward cache with the spinner still showing.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        setStatus((s) => (s.kind === "loading" ? { kind: "idle" } : s));
      }
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function start(next: string, group?: { name: string; places: number }) {
    if (status.kind === "loading") return;
    setStatus({ kind: "loading" });
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        ...(group && { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ group }) }),
      });

      if (res.status === 401) {
        router.push(`/sign-up?next=${encodeURIComponent(next)}`);
        return;
      }

      const data = (await res.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;

      if (res.status === 503 || data?.error === "billing_not_configured") {
        setStatus({ kind: "soon" });
        return;
      }

      if (res.status === 409) {
        setStatus({ kind: "owned" });
        return;
      }

      if (!res.ok || !data?.url) {
        setStatus({
          kind: "error",
          message: "We couldn't start checkout. Please try again in a moment.",
        });
        return;
      }

      // Keep the spinner while the browser navigates away.
      window.location.assign(data.url);
    } catch {
      setStatus({
        kind: "error",
        message: "Network error. Check your connection and try again.",
      });
    }
  }

  return { status, start };
}

/** What came of it, under the button. */
export function CheckoutMessage({ status, soon, className }: { status: CheckoutStatus; soon: string; className?: string }) {
  const t = useT();
  return (
    <div aria-live="polite" className={className}>
      {status.kind === "soon" && <p className="text-small text-muted">{t(soon)}</p>}
      {status.kind === "owned" && (
        <p className="text-small text-muted">{t("You already have full access. There is nothing to pay.")}</p>
      )}
      {status.kind === "error" && <p className="text-small text-danger">{t(status.message)}</p>}
    </div>
  );
}
