"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckoutMessage, useCheckout } from "./use-checkout";

/** Buys full access for the person who is signed in. */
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
  const { status, start } = useCheckout();
  const loading = status.kind === "loading";

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => start(next)}
        aria-disabled={loading}
        aria-busy={loading}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {children}
      </Button>
      <CheckoutMessage
        status={status}
        soon="Payments are launching soon. Until then, practice test 1 is free."
        className={messageClassName}
      />
    </div>
  );
}
