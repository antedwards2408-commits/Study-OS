/**
 * The languages the site can be read in: English and the ones many applicants speak at home.
 * `locale` is for dates and numbers. Haitian Creole has no date names in most browsers, so it uses
 * Haiti's French ones. Arabic keeps 0-9, the digits on the real test.
 */
export const LANGUAGES = {
  en: { name: "English", english: "English", tag: "en", locale: "en-US" },
  es: { name: "Español", english: "Spanish", tag: "es", locale: "es-US" },
  zh: { name: "简体中文", english: "Simplified Chinese", tag: "zh-Hans", locale: "zh-CN" },
  tl: { name: "Tagalog", english: "Tagalog", tag: "tl", locale: "fil-PH" },
  vi: { name: "Tiếng Việt", english: "Vietnamese", tag: "vi", locale: "vi-VN" },
  ar: { name: "العربية", english: "Arabic", tag: "ar", locale: "ar-EG-u-nu-latn" },
  ht: { name: "Kreyòl ayisyen", english: "Haitian Creole", tag: "ht", locale: "fr-HT" },
  ko: { name: "한국어", english: "Korean", tag: "ko", locale: "ko-KR" },
  ru: { name: "Русский", english: "Russian", tag: "ru", locale: "ru-RU" },
  pt: { name: "Português", english: "Portuguese", tag: "pt-BR", locale: "pt-BR" },
  hi: { name: "हिन्दी", english: "Hindi", tag: "hi", locale: "hi-IN" },
} as const;

export type Lang = keyof typeof LANGUAGES;
export const LANGS = Object.keys(LANGUAGES) as Lang[];
export const isLang = (value: unknown): value is Lang => typeof value === "string" && Object.hasOwn(LANGUAGES, value);
export const direction = (lang: Lang): "rtl" | "ltr" => (lang === "ar" ? "rtl" : "ltr");
