"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const TABS = [
  { slug: "", label: "Overview" },
  { slug: "materials", label: "Materials" },
  { slug: "flashcards", label: "Flashcards" },
  { slug: "quizzes", label: "Quizzes" },
  { slug: "practice", label: "Practice" },
  { slug: "tutor", label: "Tutor" },
];

export function CourseTabs({ courseId }: { courseId: string }) {
  const pathname = usePathname();
  const base = `/courses/${courseId}`;
  const nav = useRef<HTMLElement>(null);

  // The row scrolls sideways on phones: keep the current tab in view.
  useEffect(() => {
    const row = nav.current;
    const tab = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav
      ref={nav}
      aria-label="Course"
      className="relative -mx-4 flex gap-6 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] md:mx-0 md:px-0"
    >
      {TABS.map((tab) => {
        const href = tab.slug ? `${base}/${tab.slug}` : base;
        const active = pathname === href || (tab.slug !== "" && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={tab.slug}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 shrink-0 items-center pb-0.5 text-body transition-colors duration-(--dur-fast) focus-visible:-outline-offset-2",
              "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand after:transition-[scale,opacity] after:duration-240 after:ease-out motion-reduce:after:transition-none",
              active
                ? "font-medium text-foreground"
                : "text-muted after:scale-x-0 after:opacity-0 hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
