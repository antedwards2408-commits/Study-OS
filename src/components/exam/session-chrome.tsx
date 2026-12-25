import type { ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

// Small pieces shared by the full-screen views (session runner, review).

/** 44px round close control at the left edge of the top bar. */
export const exitClass =
  "press -ms-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-fill";

export function Key({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("rounded-lg border border-border bg-surface px-1.5 py-0.5 font-mono text-caption", className)}>
      {children}
    </kbd>
  );
}

/** Centred message for a full-screen view that is empty or finished. */
export function FocusMessage({
  ref,
  title,
  children,
  action,
}: {
  ref?: Ref<HTMLDivElement>;
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-6 py-24 text-center">
      <div ref={ref} tabIndex={-1} className="outline-none">
        <h2 className="text-title-1 text-foreground">{title}</h2>
        <p className="mt-2 max-w-prose text-body text-muted">{children}</p>
      </div>
      {action}
    </main>
  );
}
