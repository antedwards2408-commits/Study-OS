# Mock interview, English practice, state answers, Spanish and tutor

All texts are official (USCIS lists, Form N-400, USCIS interview video and textbook). Nothing is made up; keep it that way.

| Feature | Page | Code | Free plan |
| --- | --- | --- | --- |
| Mock interview | `/interview`, `/interview/run` | `src/lib/interview/`, `src/components/interview/`, `src/lib/ai/officer.ts` | explained only |
| Reading and writing | `/english` | `src/lib/exam/english-test.ts`, `src/components/english/` | 3 sentences of each |
| Your state | `/state` | `src/lib/gov/`, `src/lib/exam/local-answers.ts` | all |
| Spanish | Settings | `src/lib/exam/spanish.json`, `src/components/exam/help-language.tsx` | all |
| Tutor | `/tutor` | `src/lib/ai/tutor.ts`, `src/lib/ai/tutor-context.ts` | 3 messages a day, no personal results |

- **The mock interview** has four stages: 3 questions about the learner, their Form N-400 and a word on it; 1 sentence to read; 1 sentence to write; 5 civics questions from the 2025 or 2008 list. Rules and order: `src/lib/interview/scores.ts` and `state.ts`.
- **One answer:** the browser records (`recorder.ts`; webm in Chrome, mp4 on iPhones, chosen with `MediaRecorder.isTypeSupported`) and posts to `/api/interview/turn` (`src/lib/interview/turn.ts`). Groq `whisper-large-v3-turbo` writes it down, then the officer (`src/lib/ai/officer.ts`) answers in JSON: verdict, reply, feedback. Clear cases (yes, no, an official answer, "please repeat") are decided without the AI. One answer counts as one of the 40 AI requests a day.
- **Models:** `MODEL_CHAIN` in `src/lib/ai/groq.ts` starts with `llama-3.3-70b-versatile`. Groq has announced its end (August 16, 2026), so `openai/gpt-oss-120b` takes over when Groq refuses it. `GROQ_MODEL` puts another one first.
- **What is stored:** only scores (`mock_interviews.scores`) and the civics answers, as a normal practice session. Recordings and what people say about themselves go to Groq and are never stored or logged by us; the browser tab doesn't keep them either.
- **Without the AI** people can type. Yes/no and civics answers are checked against the official list, other answers count as understood, and the scorecard says which ones nobody checked.
- **Marking:** civics 3 of 5, the official share (12 of 20, 6 of 10). Reading and writing: all content words. About the learner: 2 of 3 understood; USCIS gives no number for that, this one is ours. The scorecard says that the real interview is longer.
- **People in office** come from senate.gov, clerk.house.gov and nga.org, cached for a day. If a site can't be read, the page links to the official one instead of showing a name.
- **Spanish:** `python3 scripts/build-spanish.py <docx from uscis.gov>`. USCIS has all 100 questions of the 2008 test and nothing for the 2025 test, so only questions that are the same on both lists have Spanish text there (45 of 128).
- **Before migration 0010 has run** everything opens, but the state, the language, reminders and interview scores are not remembered.
- **Checks:** `npx tsx scripts/interview-selftest.ts`
