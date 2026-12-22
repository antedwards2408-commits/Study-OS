"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlanId } from "@/lib/billing/pricing";

type PaidPlanId = Exclude<PlanId, "free">;

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "soon" }
  | { kind: "error"; message: string };

/**
 * Starts a one-time checkout for a pass. Redirects the browser to the hosted
 * checkout URL returned by POST /api/billing/checkout.
 *  - 401 → send the user to sign up, then back to /pricing
 *  - 503 billing_not_configured → friendly "launching soon" message
 */
export function CheckoutButton({
  plan,
  children,
  variant = "primary",
  size = "lg",
  className,
  messageClassName,
  next = "/pricing",
}: {
  plan: PaidPlanId;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Extra classes for the status message, e.g. a width cap in tight rows. */
  messageClassName?: string;
  /** Where to come back to after signing up if the user is signed out. */
  next?: string;
}) {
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
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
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
            Payments are launching soon. You can keep practicing on the free plan until then.
          </p>
        )}
        {status.kind === "error" && (
          <p className="text-small text-danger">{status.message}</p>
        )}
      </div>
    </div>
  );
}
