"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, ClipboardList } from "lucide-react";
import type { CaseScenario } from "@/types/exam";
import { cn } from "@/lib/utils";

export type CaseStudyPanelProps = {
  scenario: CaseScenario;
  /** 1-based position of the current item inside the case study. */
  position?: number;
  /** Number of items in the case study. */
  total?: number;
  className?: string;
};

/**
 * NGN case-study chart: intro + tabbed chart (Nurses' Notes, Vital Signs, Labs,
 * Orders… — whatever `scenario.tabs` holds). Sticky beside the item on large
 * screens (place it in a `lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]` style
 * grid next to the item); collapsible on small screens.
 */
export function CaseStudyPanel({ scenario, position, total, className }: CaseStudyPanelProps) {
  const baseId = useId();
  const tabs = scenario.tabs;
  const [activeId, setActiveId] = useState<string | null>(tabs[0]?.id ?? null);
  const [open, setOpen] = useState(true);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const active = tabs.find((t) => t.id === activeId) ?? tabs[0] ?? null;
  const contentId = `${baseId}-content`;
  const showCounter = typeof position === "number" && typeof total === "number" && total > 0;

  const selectByIndex = (i: number) => {
    const t = tabs[(i + tabs.length) % tabs.length];
    if (!t) return;
    setActiveId(t.id);
    tabRefs.current[t.id]?.focus();
  };

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        selectByIndex(index + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        selectByIndex(index - 1);
        break;
      case "Home":
        e.preventDefault();
        selectByIndex(0);
        break;
      case "End":
        e.preventDefault();
        selectByIndex(tabs.length - 1);
        break;
    }
  };

  return (
    <aside
      aria-label="Case study"
      className={cn(
        "rounded-2xl border border-border bg-surface shadow-sm",
        "lg:sticky lg:top-0 lg:flex lg:max-h-[calc(100dvh-8rem)] lg:flex-col",
        className,
      )}
    >
      {/* Header — a toggle on mobile, a plain heading on desktop */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <ClipboardList aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground">Case study</h3>
          {showCounter && (
            <p className="text-xs text-muted">
              Item {position} of {total}
            </p>
          )}
        </div>
        {showCounter && (
          <div aria-hidden className="hidden items-center gap-1 sm:flex">
            {Array.from({ length: total! }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 w-4 rounded-full",
                  i + 1 < position! ? "bg-brand/40" : i + 1 === position ? "bg-brand" : "bg-slate-200",
                )}
              />
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={contentId}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:hidden"
        >
          {open ? "Hide chart" : "Show chart"}
          <ChevronDown
            aria-hidden
            className={cn("size-4 transition-transform duration-200", open && "rotate-180")}
          />
        </button>
      </div>

      <div
        id={contentId}
        className={cn(
          "transition-[opacity,transform] duration-200 starting:-translate-y-1 starting:opacity-0",
          open ? "block" : "hidden",
          "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col",
        )}
      >
        {scenario.intro && (
          <p className="border-b border-border px-4 py-3 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
            {scenario.intro}
          </p>
        )}

        {tabs.length > 0 && active && (
          <>
            <div
              role="tablist"
              aria-label="Patient chart"
              className="flex gap-1 overflow-x-auto border-b border-border px-2 pt-2 [scrollbar-width:none]"
            >
              {tabs.map((t, i) => {
                const selected = t.id === active.id;
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tabRefs.current[t.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`${baseId}-tab-${t.id}`}
                    aria-selected={selected}
                    aria-controls={`${baseId}-panel`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveId(t.id)}
                    onKeyDown={(e) => onTabKeyDown(e, i)}
                    className={cn(
                      "relative shrink-0 whitespace-nowrap rounded-t-lg px-3 pb-2.5 pt-2 text-sm font-medium transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand",
                      selected ? "text-brand-text" : "text-muted hover:text-foreground",
                    )}
                  >
                    {t.title}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-2 bottom-0 h-0.5 origin-center rounded-full bg-brand transition-[transform,opacity] duration-200",
                        selected ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id={`${baseId}-panel`}
              aria-labelledby={`${baseId}-tab-${active.id}`}
              tabIndex={0}
              className="max-h-[60vh] overflow-y-auto px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand lg:max-h-none lg:min-h-0 lg:flex-1"
            >
              <div
                key={active.id}
                className="text-sm leading-relaxed text-foreground whitespace-pre-wrap tabular-nums transition-[opacity,transform] duration-200 starting:translate-y-1 starting:opacity-0"
              >
                {active.body}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
