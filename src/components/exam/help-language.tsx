"use client";

import { createContext, use, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, Languages } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { HearIcon } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { findHelp, loadHelp, splitSource, type Help, type HelpText } from "@/lib/exam/help";
import { LANGUAGES, direction, type Lang } from "@/lib/i18n/languages";
import { cn } from "@/lib/utils";

const EnglishContext = createContext(false);

/** A running practice test or mock interview: English only, like the real thing. */
export function EnglishOnly({ children }: { children: ReactNode }) {
  return <EnglishContext value={true}>{children}</EnglishContext>;
}
/** The result after it: from here on the learner's language helps again. */
export function HelpAgain({ children }: { children: ReactNode }) {
  return <EnglishContext value={false}>{children}</EnglishContext>;
}

// The texts are one file per language, loaded once by people who read in that language.
const files = new Map<Lang, Help | "loading" | "error">();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
function store(lang: Lang, value: Help | "loading" | "error") {
  files.set(lang, value);
  listeners.forEach((l) => l());
}
function request(lang: Lang) {
  const now = files.get(lang);
  if (now && now !== "error") return;
  store(lang, "loading");
  loadHelp(lang).then(
    (help) => store(lang, help ?? "error"),
    () => store(lang, "error"),
  );
}

/** The texts in the learner's language. `off` in English and during a test. */
export function useHelp(): { help: Help | null; state: "off" | "loading" | "error" | "ready" } {
  const { lang } = useT();
  const off = use(EnglishContext) || lang === "en";
  const file = useSyncExternalStore(subscribe, () => (off ? undefined : files.get(lang)), () => undefined);
  useEffect(() => {
    if (!off) request(lang);
  }, [off, lang]);
  if (off) return { help: null, state: "off" };
  if (file === "error") return { help: null, state: "error" };
  return typeof file === "object" ? { help: file, state: "ready" } : { help: null, state: "loading" };
}

/** Who translated it. People must be able to tell USCIS's words from ours. */
function Source({ official }: { official: boolean }) {
  const t = useT();
  return (
    <span className="text-caption font-normal text-muted">
      {official ? t("Official USCIS translation") : t("Our translation, not official")}
    </span>
  );
}

/** One translated text, with its language and direction. */
export function OwnText({ text, className }: { text: string; className?: string }) {
  const { lang } = useT();
  return (
    <span lang={LANGUAGES[lang].tag} dir={direction(lang)} className={cn("block whitespace-pre-line", className)}>
      {text}
    </span>
  );
}

/** The meaning of an official English text, right under it. Nothing in English or without a translation. */
export function Meaning({ text, source = true, className }: { text: string; source?: boolean; className?: string }) {
  const { help } = useHelp();
  const found = findHelp(help, text);
  if (!found || found.text === text) return null;
  return (
    <span className={cn("block", className)}>
      <OwnText text={found.text} className="max-w-[68ch] text-body text-foreground" />
      {source && <Source official={found.official} />}
    </span>
  );
}

/** One word of a vocabulary list, quieter than a sentence. */
export function WordMeaning({ text }: { text: string }) {
  const { help } = useHelp();
  const found = findHelp(help, text);
  return found && found.text !== text ? <OwnText text={found.text} className="text-small text-muted" /> : null;
}

const OPEN = "help-open";
function wasOpen() {
  try {
    return localStorage.getItem(OPEN) === "1";
  } catch {
    return false;
  }
}
let open: boolean | undefined;
function setOpen(next: boolean) {
  open = next;
  try {
    localStorage.setItem(OPEN, next ? "1" : "0");
  } catch {
    // Private mode: it stays open until the page is closed.
  }
  listeners.forEach((l) => l());
}

/**
 * The question in the learner's language, one tap away, so they can try the English first. Once
 * opened it stays open for the next questions, until they close it. Goes into a wrapping flex row.
 */
export function QuestionHelp({ text }: { text: string }) {
  const t = useT();
  const { help, state } = useHelp();
  const shown = useSyncExternalStore(subscribe, () => (open ??= wasOpen()), () => false);
  const found = findHelp(help, text);
  if (state === "off" || (state === "ready" && !found)) return null;
  const { name, tag } = LANGUAGES[t.lang];

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={shown}
        onClick={() => {
          if (state === "error") request(t.lang);
          setOpen(!shown);
        }}
        className="-ms-4 text-brand-text"
      >
        <Languages className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        <span className="sr-only">{t("What it means")}: </span>
        <bdi lang={tag}>{name}</bdi>
        <ChevronDown
          className={cn("h-4 w-4 transition-transform duration-(--dur-fast) motion-reduce:transition-none", shown && "rotate-180")}
          strokeWidth={1.5}
          aria-hidden
        />
      </Button>
      {shown && (
        <div className="basis-full py-2">
          {found ? (
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <OwnText text={found.text} className="max-w-[68ch] text-reading text-foreground" />
                <Source official={found.official} />
              </div>
              <HearIcon text={found.text} lang={t.lang} />
            </div>
          ) : (
            <p role="status" className="text-small text-muted">
              {state === "error" ? t("The translation didn't load. Check your connection.") : t("Loading…")}
            </p>
          )}
        </div>
      )}
    </>
  );
}

/** One line for a whole list of answers: only "official" when every one of them is. */
export function ListSource({ texts }: { texts: readonly (HelpText | null)[] }) {
  const found = texts.filter((x) => x !== null);
  return found.length > 0 ? (
    <p>
      <Source official={found.every((x) => x.official)} />
    </p>
  ) : null;
}

/** Why the answer is right: in the learner's language first, with the English one tap away. */
export function Explanation({ text, className }: { text: string; className?: string }) {
  const t = useT();
  const { help } = useHelp();
  const { body, source } = splitSource(text);
  const found = findHelp(help, body);
  const english = (
    <p lang="en" className={cn("max-w-[68ch] whitespace-pre-line text-foreground", className)}>
      {text}
    </p>
  );
  if (!found) return <div className="mt-1">{english}</div>;
  return (
    <div className="mt-1 flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <OwnText text={found.text} className={cn("min-w-0 max-w-[68ch] flex-1 text-foreground", className)} />
        <HearIcon text={found.text} lang={t.lang} />
      </div>
      <p className="flex flex-col">
        <Source official={found.official} />
        {source && <span lang="en" className="text-caption font-normal text-muted">{source}</span>}
      </p>
      <details className="group/english">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-small text-brand-text [&::-webkit-details-marker]:hidden">
          {t("Read it in English")}
          <ChevronDown
            className="h-4 w-4 transition-transform duration-(--dur-fast) group-open/english:rotate-180 motion-reduce:transition-none"
            strokeWidth={1.5}
            aria-hidden
          />
        </summary>
        {english}
      </details>
    </div>
  );
}
