import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Small pieces shared by the full-screen views (session runner, review).

/** 44px round close control at the left edge of the top bar. */
export const exitClass =
  "press -ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-fill";

export function Key({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("rounded-lg border border-border bg-surface px-1.5 py-0.5 font-mono text-caption", className)}>
      {children}
    </kbd>
  );
}
