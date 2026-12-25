# The site in Spanish

The **Español / English** button (`src/components/i18n/language-button.tsx`) is in the header of every page, and in a line above it on phones. It sets the `lang` cookie for a year. Signed in, it also changes "Extra help" in Settings, so the tutor, the officer's feedback and the "En español" buttons follow.

- **Write texts in English in the code:** `t("Practice {name}", { name })`. Use `getT()` in server components and actions, `useT()` in client components, `t.rich()` when a value is an element, and `pageMeta()` for page titles.
- **Add the Spanish** to `src/lib/i18n/es.json` under the same English text, with the same `{placeholders}`. A missing text shows in English.
- **Check:** `npx tsx scripts/i18n-selftest.ts` finds texts with no Spanish, wrong placeholders and entries nobody uses.
- **Stays in English, with `lang="en"`:** the official questions and answers, reading and writing sentences, and what the officer says. The real test is in English.
- **Words we use:** examen de práctica, entrevista de práctica, banco de preguntas, acceso completo, educación cívica, "tú".
- Every page reads the cookie, so no page is static any more.
