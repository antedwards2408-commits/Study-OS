"use client";

import { cn } from "@/lib/utils";
import { useT } from "./lang-provider";

/** For people who read the site in another language: why the English stays. */
export function EnglishNote({ className }: { className?: string }) {
  const t = useT();
  if (t.lang === "en") return null;
  return (
    <p className={cn("max-w-prose text-small text-muted", className)}>
      {t("The real test is in English, so learn the answers in English. The translation helps you understand them.")}
    </p>
  );
}
