"use client";

import { cn } from "@/lib/utils";
import { useT } from "./lang-provider";

/** For people who read the site in Spanish: why the questions don't change. */
export function EnglishNote({ className }: { className?: string }) {
  const t = useT();
  if (t.lang === "en") return null;
  return (
    <p className={cn("max-w-prose text-small text-muted", className)}>
      {t("The questions and answers stay in English, because the real test is in English.")}
    </p>
  );
}
