"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** Asks the server again whether the payment has arrived. */
export function CheckAgainButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      aria-disabled={pending}
      aria-busy={pending}
      onClick={() => {
        if (!pending) startTransition(() => router.refresh());
      }}
    >
      {pending ? "Checking…" : "Check again"}
    </Button>
  );
}
