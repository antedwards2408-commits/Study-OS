import { Children, type ReactNode } from "react";

export type Lang = "en" | "es";
export const LANG_COOKIE = "lang";

/** Spanish by English text. Null in English, where every text is its own translation. */
export type Dict = Record<string, string> | null;

type Value = string | number | null | undefined | false;

export interface T {
  /** The text in the visitor's language; `{name}` is replaced by `values.name`. */
  (text: string, values?: Record<string, Value>): string;
  /** The same for a sentence with elements inside, such as a link. */
  rich: (text: string, values: Record<string, ReactNode>) => ReactNode;
  lang: Lang;
  /** For dates and numbers. */
  locale: "en-US" | "es-US";
}

const PLACEHOLDER = /\{(\w+)\}/;

/** A text without a translation is shown in English. scripts/i18n-selftest.ts finds those. */
export function makeT(lang: Lang, dict: Dict): T {
  const find = (text: string) => (dict && Object.hasOwn(dict, text) ? dict[text] : text);
  const t = (text: string, values?: Record<string, Value>) =>
    values
      ? find(text).replace(new RegExp(PLACEHOLDER, "g"), (_, name: string) => {
          const value = values[name];
          return value === null || value === undefined || value === false ? "" : String(value);
        })
      : find(text);
  return Object.assign(t, {
    // Splitting on a group keeps the names, at the odd places. toArray gives each part its key.
    rich: (text: string, values: Record<string, ReactNode>) =>
      Children.toArray(find(text).split(PLACEHOLDER).map((part, i) => (i % 2 ? values[part] : part))),
    lang,
    locale: lang === "es" ? ("es-US" as const) : ("en-US" as const),
  });
}
