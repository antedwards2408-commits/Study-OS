"use client";

import { Languages } from "lucide-react";
import { useFormStatus } from "react-dom";
import { switchLanguage } from "@/lib/actions/language";
import type { Lang } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { useT } from "./lang-provider";

/** Each label is in the language it switches to, for people who can't read the current one. */
const TO: Record<Lang, { short: string; long: string }> = {
  es: { short: "Español", long: "Ver en español" },
  en: { short: "English", long: "View in English" },
};

/** Switches the whole site between English and Spanish. A form, so it works before scripts load. */
export function LanguageButton({ long = false, className }: { long?: boolean; className?: string }) {
  const to = useT().lang === "es" ? "en" : "es";
  return (
    <form action={switchLanguage.bind(null, to)} className={cn("contents", className)}>
      <Submit to={to} long={long} />
    </form>
  );
}

function Submit({ to, long }: { to: Lang; long: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      lang={to}
      aria-busy={pending}
      className={cn(
        "press inline-flex shrink-0 items-center justify-center gap-2 text-small font-medium whitespace-nowrap text-brand-text",
        long ? "min-h-11 w-full bg-brand-soft" : "min-h-10 rounded-full border border-border-control bg-surface px-4 hover:bg-fill",
        pending && "opacity-60",
      )}
    >
      <Languages className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      {TO[to][long ? "long" : "short"]}
    </button>
  );
}
