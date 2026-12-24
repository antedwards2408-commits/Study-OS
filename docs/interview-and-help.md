# Mock interview, English practice, state answers, Spanish and tutor

All texts are official (USCIS lists, Form N-400, USCIS interview video and textbook). Nothing is made up; keep it that way.

| Feature | Page | Code | Free plan |
| --- | --- | --- | --- |
| Mock interview | `/interview`, `/interview/run` | `src/lib/interview/`, `src/components/interview/`, `src/lib/ai/officer.ts` | explained only |
| Reading and writing | `/english` | `src/lib/exam/english-test.ts`, `src/components/english/` | 3 sentences of each |
| Your state | `/state` | `src/lib/gov/`, `src/lib/exam/local-answers.ts` | all |
| Spanish | Settings | `src/lib/exam/spanish.json`, `src/components/exam/help-language.tsx` | all |
| Tutor | `/tutor` | `src/lib/ai/tutor.ts`, `src/lib/ai/tutor-context.ts` | 3 messages a day, no personal results |

- **What is stored:** only scores (`mock_interviews.scores`) and the civics answers, as a normal practice session. What people say about their own application is never stored or logged. The AI only judges whether an answer can be understood. Without the AI the interview goes on, counts the answer as understood, and the result says how many answers were not checked.
- **Marking:** civics stops at 12 right / 9 wrong (2008 test: 6 / 5). Reading and writing: one right in three tries, all content words needed. Speaking: 75% of the answers understood. USCIS gives no number for speaking; this one is ours.
- **People in office** come from senate.gov, clerk.house.gov and nga.org, cached for a day. If a site can't be read, the page links to the official one instead of showing a name.
- **Spanish:** `python3 scripts/build-spanish.py <docx from uscis.gov>`. USCIS has all 100 questions of the 2008 test and nothing for the 2025 test, so only questions that are the same on both lists have Spanish text there (45 of 128).
- **Before migration 0010 has run** everything opens, but the state, the language, reminders and interview scores are not remembered.
- **Checks:** `npx tsx scripts/interview-selftest.ts`
