"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const VIEWS = [
  { value: "text", label: "Read" },
  { value: "chat", label: "Ask" },
] as const;

/**
 * The text with a tutor beside it. Under 1024px they take turns, because a long
 * text would otherwise push the tutor far down the page.
 */
export function MaterialReader({ text, chat }: { text: ReactNode; chat: ReactNode }) {
  const [view, setView] = useState<"text" | "chat">("text");
  return (
    <div>
      <div role="group" aria-label="View" className="mb-6 grid max-w-xs grid-cols-2 gap-1 rounded-xl bg-fill p-1 lg:hidden">
        {VIEWS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => setView(value)}
            className={cn(
              "min-h-11 rounded-lg text-body text-foreground transition-colors duration-(--dur-fast)",
              view === value && "bg-surface font-medium",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-12">
        <div className={cn("min-w-0 lg:block", view !== "text" && "hidden")}>{text}</div>
        <div
          className={cn(
            "h-[calc(100dvh-25rem)] min-h-96 min-w-0 lg:sticky lg:top-20 lg:block lg:h-[calc(100dvh-7rem)] lg:border-l lg:border-border lg:pl-8",
            view !== "chat" && "hidden",
          )}
        >
          {chat}
        </div>
      </div>
    </div>
  );
}
