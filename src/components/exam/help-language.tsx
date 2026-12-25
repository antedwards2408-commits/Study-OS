"use client";

import { Suspense, createContext, use, useEffect, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

type HelpLanguage = "en" | "es";
type SpanishText = Record<string, { q: string; a: string[] }>;

const ENGLISH = Promise.resolve<HelpLanguage>("en");
const LanguageContext = createContext<Promise<HelpLanguage>>(ENGLISH);

/** Passes on the learner's help language without holding up the page. */
export function HelpLanguageProvider({ language, children }: { language: Promise<HelpLanguage>; children: ReactNode }) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

/** Practice tests and the mock interview are in English only, like the real thing. */
export function EnglishOnly({ children }: { children: ReactNode }) {
  return <LanguageContext value={ENGLISH}>{children}</LanguageContext>;
}

/** The official Spanish text of a question, or of its answers, for people who chose Spanish. */
export function SpanishHelp({ questionId, part }: { questionId: string; part: "question" | "answers" }) {
  return (
    <Suspense>
      <Spanish key={questionId} questionId={questionId} part={part} />
    </Suspense>
  );
}

function Spanish({ questionId, part }: { questionId: string; part: "question" | "answers" }) {
  const t = useT();
  const language = use(use(LanguageContext));
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<SpanishText[string] | null | "error">();
  const wanted = language === "es" && (open || part === "answers");

  // The Spanish list is only loaded by people who use it.
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    import("@/lib/exam/spanish.json").then(
      (m) => current && setText((m.default as SpanishText)[questionId] ?? null),
      () => current && setText("error"),
    );
    return () => {
      current = false;
    };
  }, [wanted, questionId]);

  if (language !== "es") return null;

  if (part === "answers") {
    if (!text || text === "error" || text.a.length === 0) return null;
    return (
      <div lang="es">
        <h2 className="text-small font-medium text-muted">{t("En español")}</h2>
        <ul className={cn("mt-1 max-w-[68ch] text-body text-muted", text.a.length > 1 && "list-disc pl-5")}>
          {text.a.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="-ml-4 text-brand-text"
      >
        <Languages className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        <span lang="es">{open ? t("Ocultar español") : t("En español")}</span>
      </Button>
      {open && text !== undefined && (
        <p role="status" className="max-w-[68ch] text-body text-muted" lang={text && text !== "error" ? "es" : undefined}>
          {text === "error"
            ? t("The Spanish text didn't load. Check your connection.")
            : (text?.q ?? t("USCIS has no Spanish text for this question. The tutor can explain it in Spanish."))}
        </p>
      )}
    </div>
  );
}
