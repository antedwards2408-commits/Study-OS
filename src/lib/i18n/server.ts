import "server-only";

import { cache } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { isLang } from "./languages";
import { LANG_COOKIE, makeT, type Dict, type Lang } from "./translate";

export const getLang = cache(async (): Promise<Lang> => {
  const saved = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(saved) ? saved : "en";
});

/** Only the language that is asked for is loaded. */
const DICTIONARIES: Record<Exclude<Lang, "en">, () => Promise<{ default: Record<string, string> }>> = {
  es: () => import("./es.json"),
  zh: () => import("./zh.json"),
  tl: () => import("./tl.json"),
  vi: () => import("./vi.json"),
  ar: () => import("./ar.json"),
  ht: () => import("./ht.json"),
  ko: () => import("./ko.json"),
  ru: () => import("./ru.json"),
  pt: () => import("./pt.json"),
  hi: () => import("./hi.json"),
};

export const dictionary = async (lang: Lang): Promise<Dict> =>
  lang === "en" ? null : (await DICTIONARIES[lang]()).default;

/** For server components and actions. Client components use `useT`. */
export const getT = cache(async () => {
  const lang = await getLang();
  return makeT(lang, await dictionary(lang));
});

/** A page's title and description in the visitor's language. */
export const pageMeta = (title: string, description?: string) => async (): Promise<Metadata> => {
  const t = await getT();
  return { title: `${t(title)} - PassN400`, ...(description && { description: t(description) }) };
};
