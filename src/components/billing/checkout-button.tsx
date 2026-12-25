"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/i18n/lang-provider";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "soon" }
  | { kind: "owned" }
  | { kind: "error"; message: string };

/**
 * Starts the one-time checkout for full access. Redirects the browser to the hosted
 * checkout URL returned by POST /api/billing/checkout.
 *  - 401 → send the user to sign up, then back to /pricing
 *  - 409 already_paid → say so instead of charging twice
 *  - 503 billing_not_configured → friendly "launching soon" message
 */
export function CheckoutButton({
  children,
  variant = "primary",
  size = "lg",
  className,
  messageClassName,
  next = "/pricing",
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Extra classes for the status message, e.g. a width cap in tight rows. */
  messageClassName?: string;
  /** Where to come back to after signing up if the user is signed out. */
  next?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ kind: "idle" });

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

  async function startCheckout() {
    if (status.kind === "loading") return;
    setStatus({ kind: "loading" });
    try {
      const res = await fetch("/api/billing/checkout", { method: "POST" });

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

  const loading = status.kind === "loading";

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={startCheckout}
        aria-disabled={loading}
        aria-busy={loading}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {children}
      </Button>
      <div aria-live="polite" className={messageClassName}>
        {status.kind === "soon" && (
          <p className="text-small text-muted">
            {t("Payments are launching soon. Until then, practice test 1 is free.")}
          </p>
        )}
        {status.kind === "owned" && (
          <p className="text-small text-muted">{t("You already have full access. There is nothing to pay.")}</p>
        )}
        {status.kind === "error" && (
          <p className="text-small text-danger">{t(status.message)}</p>
        )}
      </div>
    </div>
  );
}
