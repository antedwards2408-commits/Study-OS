"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";

/**
 * "Plan settings" disclosure. `defaultOpen` only sets the first state: saving an
 * exam date revalidates the page, and the panel must stay open to show "Saved".
 */
export function PlanSettings({
  defaultOpen,
  children,
}: {
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  const details = useRef<HTMLDetailsElement>(null);

  // Settings links here; a link to a closed panel would show nothing.
  useEffect(() => {
    if (details.current && window.location.hash === `#${details.current.id}`) {
      details.current.open = true;
      details.current.scrollIntoView();
    }
  }, []);

  return (
    <details
      ref={details}
      id="plan-settings"
      className="group mt-8 border-y border-border"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-title-3 text-foreground [&::-webkit-details-marker]:hidden">
        {t("Plan settings")}
        <ChevronDown
          className="h-5 w-5 text-muted transition-transform duration-(--dur-fast) group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={1.5}
          aria-hidden
        />
      </summary>
      <div className="pt-2 pb-8">{children}</div>
    </details>
  );
}
