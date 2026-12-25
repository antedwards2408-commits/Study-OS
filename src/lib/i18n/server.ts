import "server-only";

import { cache } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import es from "./es.json";
import { LANG_COOKIE, makeT, type Dict, type Lang } from "./translate";

export const getLang = cache(async (): Promise<Lang> =>
  (await cookies()).get(LANG_COOKIE)?.value === "es" ? "es" : "en",
);

export const dictionary = (lang: Lang): Dict => (lang === "es" ? es : null);

/** For server components and actions. Client components use `useT`. */
export const getT = cache(async () => {
  const lang = await getLang();
  return makeT(lang, dictionary(lang));
});

/** A page's title and description in the visitor's language. */
export const pageMeta = (title: string, description?: string) => async (): Promise<Metadata> => {
  const t = await getT();
  return { title: `${t(title)} - PassN400`, ...(description && { description: t(description) }) };
};
