"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useFormStatus } from "react-dom";
import { switchLanguage } from "@/lib/actions/language";
import { isTranslatedByBrowser } from "@/lib/browser-translator";
import { LANGS, LANGUAGES, type Lang } from "@/lib/i18n/languages";
import { LANG_COOKIE } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";
import { loadTexts, useT } from "./lang-provider";

/** Shown on the closed menu in English, so people who can't read English see it is for them. */
const HINT: Record<"short" | "long", Lang[]> = { short: ["es", "zh"], long: ["es", "zh", "vi", "ar"] };

/**
 * The menu that switches the whole site to another language. Each language is written in itself.
 * `long` is the full-width line above the bar on phones. `hint` names other languages
 * on the closed menu; inside the app there is only room for the current one. `compact` shows only
 * the icon on the smallest phones. Works before scripts load.
 */
export function LanguageMenu({
  long = false,
  compact = false,
  hint = !compact,
}: {
  long?: boolean;
  compact?: boolean;
  hint?: boolean;
}) {
  const t = useT();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const box = menu.current;
      if (!box?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        if (box.contains(document.activeElement)) box.querySelector("summary")?.focus();
      } else if (box.contains(event.target as Node)) return;
      box.open = false;
    };
    const events = ["pointerdown", "focusin", "keydown"] as const;
    events.forEach((name) => document.addEventListener(name, close));
    return () => events.forEach((name) => document.removeEventListener(name, close));
  }, []);

  const hinted = hint && t.lang === "en";
  const shown = hinted ? HINT[long ? "long" : "short"] : [t.lang];
  return (
    <details ref={menu} className={cn("group relative shrink-0", long && "z-50")}>
      <summary
        className={cn(
          "press flex cursor-pointer list-none items-center justify-center text-small font-medium whitespace-nowrap text-foreground [&::-webkit-details-marker]:hidden",
          long
            ? "min-h-11 w-full gap-2 px-4"
            : "min-h-10 rounded-md border border-border-control bg-surface hover:border-foreground",
          !long && (compact ? "gap-1.5 px-2 sm:gap-2 sm:px-3" : "gap-2 px-3"),
        )}
      >
        <Languages className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="sr-only">{t("Language")}: </span>
        <span className={cn(compact && "max-w-18 truncate max-[24rem]:sr-only sm:max-w-none")}>
          {shown.map((lang, i) => (
            <span key={lang}>
              {i > 0 && ", "}
              <bdi lang={LANGUAGES[lang].tag}>{LANGUAGES[lang].name}</bdi>
            </span>
          ))}
          {hinted && "…"}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 transition-transform duration-(--dur-fast) group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={1.5}
          aria-hidden
        />
      </summary>
      <form
        action={switchLanguage}
        className={cn(
          "absolute top-full z-50 max-h-[min(24rem,70dvh)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-2 text-foreground shadow-(--shadow-float)",
          long ? "inset-x-4 mt-1" : cn("mt-2 w-60", compact ? "start-0 sm:start-auto sm:end-0" : "end-0"),
        )}
      >
        <Options
          current={t.lang}
          onDone={() => {
            if (!menu.current?.open) return;
            menu.current.querySelector("summary")?.focus();
            menu.current.open = false;
          }}
        />
      </form>
    </details>
  );
}

/** The menu stays open, dimmed, until the page is there in the new language. */
function Options({ current, onDone }: { current: Lang; onDone: () => void }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !pending) onDone();
    was.current = pending;
  }, [pending, onDone]);
  return (
    <ul aria-busy={pending} className={cn(pending && "pointer-events-none opacity-60")}>
      {LANGS.map((lang) => (
        <li key={lang}>
          <button
            type="submit"
            name="lang"
            value={lang}
            onClick={(event) => {
              if (isTranslatedByBrowser()) {
                // Texts the browser has replaced can't be changed any more: get a clean page.
                event.preventDefault();
                document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
                window.location.reload();
                return;
              }
              // The texts and the page then arrive side by side.
              void loadTexts(lang).catch(() => undefined);
            }}
            aria-current={lang === current ? "true" : undefined}
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-body text-foreground hover:bg-fill aria-[current=true]:font-medium aria-[current=true]:text-brand-text"
          >
            <bdi lang={LANGUAGES[lang].tag}>{LANGUAGES[lang].name}</bdi>
            {lang === current && <Check className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />}
          </button>
        </li>
      ))}
    </ul>
  );
}
