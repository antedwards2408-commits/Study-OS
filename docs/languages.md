# The site in other languages

English, Spanish, Simplified Chinese, Tagalog, Vietnamese, Arabic, Haitian Creole, Korean, Russian, Brazilian Portuguese and Hindi. Chosen from the countries most new citizens come from; nobody publishes a list by language.

The menu (`src/components/i18n/language-menu.tsx`) is in the header of every page, and in a line above it on phones. It sets the `lang` cookie for a year. The tutor and the officer's written feedback use the same language. Reminder emails are in English or Spanish.

- **Write texts in English in the code:** `t("Practice {name}", { name })`. Use `getT()` in server components and actions, `useT()` in client components, `t.rich()` when a value is an element, and `pageMeta()` for page titles.
- **Add the translation** to each `src/lib/i18n/<code>.json` under the same English text, with the same `{placeholders}`. A missing text shows in English.
- **Numbers:** `{n}` can be 1. Russian and Arabic have many plural forms, so write "Questions: {n}" there.
- **Check:** `npx tsx scripts/i18n-selftest.ts` finds texts with no translation, wrong placeholders and entries nobody uses. `npx tsx scripts/i18n-selftest.ts ru` checks one language.
- **Add a language:** a line in `src/lib/i18n/languages.ts`, one in `src/lib/i18n/server.ts` and one in `src/lib/exam/help/index.ts`, and its two JSON files.
- **Stays in English, with `lang="en"`:** the official questions and answers, reading and writing sentences, the official vocabulary lists, the questions of Form N-400 and what the officer says. The real test is in English. In Arabic, `lang="en"` also makes the text run from left to right.
- The translations were made by AI. Have a native speaker read a language before advertising in it.
- Every page reads the cookie, so no page is static any more.

## Browser translators

Chrome's own translator replaces the texts on a page, which crashes React. Pages in any language but English say `translate="no"`, picking a language on a page that a browser has translated loads it again, and `lib/browser-translator.ts` keeps React going on English pages.

## Learning in one's own language

The test is in English, so the English is always there. Next to it people see what it means in the language they read the site in: every question, answer, note and explanation, the reading and writing sentences, the examples on the word cards, and what the officer says.

- **Texts:** `src/lib/exam/help/<code>.json`, by their exact English. `official` is USCIS's own translation of the 100 questions of the 2008 test, also used for 2025 questions that are the same. It exists in Spanish, Chinese (USCIS uses traditional characters, we show simplified ones), Tagalog, Vietnamese, Arabic, Haitian Creole and Korean. `ours` was made by AI. The page says which of the two people see. Never move a text from `ours` to `official`.
- **When the English of a question changes** its translation no longer shows, until the new English is in all ten files.
- **Check:** `npx tsx scripts/help-selftest.ts` (or with language codes).
- **In practice** the question's meaning is behind a button, so people can try the English first. It stays open once opened (`help-open` in the browser). Answers and explanations show both languages.
- **An answer in one's own language** (`src/lib/exam/help/own-language.ts`) isn't counted, because the test is in English, but the page says that it is right and shows the English. People who may take the civics test in their language can count it. It has to be the whole answer: "vice president" is not "the president". `TRICKY` in the self-test has such cases for every language.
- **During a practice test or mock interview** there is no help (`EnglishOnly`). The results have it (`HelpAgain`).
- **Reading aloud** in another language uses a voice of the device. Without one, as for Haitian Creole on most devices, the button isn't there. Listen says the meaning after each answer, only while the screen is on.
- **The tutor** finds official questions also when it is asked in one of these languages.
- `/interview/officer` has everything the officer says in the mock interview, to hear and understand beforehand.
- Who may take the civics test in their own language: `src/components/exam/own-language-rule.tsx`, from USCIS's page on exceptions (read December 26, 2026).
