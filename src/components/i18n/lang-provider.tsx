"use client";

import dynamic from "next/dynamic";
import { createContext, use, useContext, useMemo, type ComponentType, type ReactNode } from "react";
import { surviveBrowserTranslator } from "@/lib/browser-translator";
import { makeT, type Dict, type Lang } from "@/lib/i18n/translate";

// Here because this file is on every page, and runs before React touches it.
if (typeof window !== "undefined") surviveBrowserTranslator();

/**
 * Each language is a file of its own that the browser downloads once and keeps. It used to be
 * inside every page, which made pages four to ten times as large in any language but English.
 */
const FILES: Record<Exclude<Lang, "en">, () => Promise<{ default: Record<string, string> }>> = {
  es: () => import("@/lib/i18n/es.json"),
  zh: () => import("@/lib/i18n/zh.json"),
  tl: () => import("@/lib/i18n/tl.json"),
  vi: () => import("@/lib/i18n/vi.json"),
  ar: () => import("@/lib/i18n/ar.json"),
  ht: () => import("@/lib/i18n/ht.json"),
  ko: () => import("@/lib/i18n/ko.json"),
  ru: () => import("@/lib/i18n/ru.json"),
  pt: () => import("@/lib/i18n/pt.json"),
  hi: () => import("@/lib/i18n/hi.json"),
};

const nothing = () => ({ default: () => null });

/**
 * Renders nothing. `dynamic` puts the address of the file in the page, so the browser fetches it
 * together with the scripts and not after them. It only does so for an import() written inside it.
 */
const EARLY: Record<Exclude<Lang, "en">, ComponentType> = {
  es: dynamic(() => import("@/lib/i18n/es.json").then(nothing)),
  zh: dynamic(() => import("@/lib/i18n/zh.json").then(nothing)),
  tl: dynamic(() => import("@/lib/i18n/tl.json").then(nothing)),
  vi: dynamic(() => import("@/lib/i18n/vi.json").then(nothing)),
  ar: dynamic(() => import("@/lib/i18n/ar.json").then(nothing)),
  ht: dynamic(() => import("@/lib/i18n/ht.json").then(nothing)),
  ko: dynamic(() => import("@/lib/i18n/ko.json").then(nothing)),
  ru: dynamic(() => import("@/lib/i18n/ru.json").then(nothing)),
  pt: dynamic(() => import("@/lib/i18n/pt.json").then(nothing)),
  hi: dynamic(() => import("@/lib/i18n/hi.json").then(nothing)),
};

const english: Promise<Dict> = Promise.resolve(null);
const loaded = new Map<Lang, Promise<Dict>>();

/** The texts of a language. Call it early, such as when a language is picked, to have them sooner. */
export function loadTexts(lang: Lang): Promise<Dict> {
  if (lang === "en") return english;
  let texts = loaded.get(lang);
  if (!texts) {
    texts = FILES[lang]().then((file) => file.default);
    loaded.set(lang, texts);
    // A download that failed is tried again the next time.
    texts.catch(() => loaded.delete(lang));
  }
  return texts;
}

const LangContext = createContext(makeT("en", null));

/** Hands the visitor's language to client components. */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const dict = use(loadTexts(lang));
  const t = useMemo(() => makeT(lang, dict), [lang, dict]);
  const Early = lang === "en" ? null : EARLY[lang];
  return (
    <LangContext value={t}>
      {Early && <Early />}
      {children}
    </LangContext>
  );
}

/** For client components. Server components use `getT`. */
export const useT = () => useContext(LangContext);
