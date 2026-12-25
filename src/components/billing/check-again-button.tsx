"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/i18n/lang-provider";

/** Asks the server again whether the payment has arrived. */
export function CheckAgainButton() {
  const t = useT();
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
      {pending ? t("Checking…") : t("Check again")}
    </Button>
  );
}
