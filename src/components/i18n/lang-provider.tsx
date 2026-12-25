"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { makeT, type Dict, type Lang } from "@/lib/i18n/translate";

const LangContext = createContext(makeT("en", null));

/** Hands the visitor's language to client components. */
export function LangProvider({ lang, dict, children }: { lang: Lang; dict: Dict; children: ReactNode }) {
  const t = useMemo(() => makeT(lang, dict), [lang, dict]);
  return <LangContext value={t}>{children}</LangContext>;
}

/** For client components. Server components use `getT`. */
export const useT = () => useContext(LangContext);
