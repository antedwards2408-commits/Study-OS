# The site in other languages

English, Spanish, Simplified Chinese, Tagalog, Vietnamese, Arabic, Haitian Creole, Korean, Russian, Brazilian Portuguese and Hindi. Chosen from the countries most new citizens come from; nobody publishes a list by language.

The menu (`src/components/i18n/language-menu.tsx`) is in the header of every page, and in a line above it on phones. It sets the `lang` cookie for a year. The tutor and the officer's written feedback use the same language. The official USCIS text next to a question exists in Spanish only, so "Extra help" in Settings turns on with Spanish and off with any other language. Reminder emails are in English or Spanish.

- **Write texts in English in the code:** `t("Practice {name}", { name })`. Use `getT()` in server components and actions, `useT()` in client components, `t.rich()` when a value is an element, and `pageMeta()` for page titles.
- **Add the translation** to each `src/lib/i18n/<code>.json` under the same English text, with the same `{placeholders}`. A missing text shows in English.
- **Numbers:** `{n}` can be 1. Russian and Arabic have many plural forms, so write "Questions: {n}" there.
- **Check:** `npx tsx scripts/i18n-selftest.ts` finds texts with no translation, wrong placeholders and entries nobody uses. `npx tsx scripts/i18n-selftest.ts ru` checks one language.
- **Add a language:** a line in `src/lib/i18n/languages.ts`, one in `src/lib/i18n/server.ts`, and its JSON file.
- **Stays in English, with `lang="en"`:** the official questions and answers, reading and writing sentences, and what the officer says. The real test is in English. In Arabic, `lang="en"` also makes the text run from left to right.
- The translations were made by AI. Have a native speaker read a language before advertising in it.
- Every page reads the cookie, so no page is static any more.
