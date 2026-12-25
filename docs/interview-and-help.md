# Mock interview, English practice, state answers, Spanish and tutor

All texts are official (USCIS lists, Form N-400, USCIS interview video and textbook). Nothing is made up; keep it that way.

| Feature | Page | Code | Free plan |
| --- | --- | --- | --- |
| Mock interview | `/interview`, `/interview/run` | `src/lib/interview/`, `src/components/interview/`, `src/lib/ai/officer.ts` | explained only |
| Reading and writing | `/english` | `src/lib/exam/english-test.ts`, `src/components/english/` | 3 sentences of each |
| Your state | `/state` | `src/lib/gov/`, `src/lib/exam/local-answers.ts` | all |
| Spanish | Settings | `src/lib/exam/spanish.json`, `src/components/exam/help-language.tsx` | all |
| Tutor | `/tutor` | `src/lib/ai/tutor.ts`, `src/lib/ai/tutor-context.ts` | 3 messages a day, no personal results |

- **The mock interview** has four parts in two lengths. Short: 3 questions about the learner, their Form N-400 and a word on it; 1 sentence to read; 1 to write; 5 civics questions. Full: how are you, the oath and 13 more questions; up to 3 sentences to read and 3 to write (one right is enough); civics with the official rules of the chosen list (2025: up to 20, 12 right; 2008: up to 10, 6 right), and like a real officer it stops when the result is clear. If the learner then counts a wrong answer as right, the scorecard offers to go on. Without the oath the first part is not passed. Rules and order: `src/lib/interview/scores.ts`, `script.ts` and `state.ts`.
- **The officer's voice** is Groq `canopylabs/orpheus-v1-english`, voice `troy` (`GROQ_VOICE` changes it: autumn, diana, hannah, austin, daniel, troy). **The owner of the Groq account has to accept the model's terms once**, at https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english; until then Groq answers `model_terms_required`. When the voice isn't available, the voice of the phone or computer speaks instead and nothing else changes.
- **What the voice costs:** about $22 per million characters. Lines of the script and civics questions (`src/lib/interview/lines.ts`) come from `GET /api/interview/voice/{line}`, which Vercel's CDN keeps, so they are normally paid once per deployment and region. Only what the AI writes for one learner is made each time (`POST /api/interview/voice`), and only with a signature from our own server.
- **Progress:** `/interview` compares the first and the newest of the last 10 interviews, the scorecard compares with the last one. Different lengths are compared by share (`changes` in `scores.ts`).
- **One answer:** the browser records (`recorder.ts`; webm in Chrome, mp4 on iPhones, chosen with `MediaRecorder.isTypeSupported`) and posts to `/api/interview/turn` (`src/lib/interview/turn.ts`). Groq `whisper-large-v3-turbo` writes it down, then the officer (`src/lib/ai/officer.ts`) answers in JSON: verdict, reply, feedback. Clear cases (yes, no, an official answer, "please repeat") are decided without the AI. One answer counts as one of the 150 AI requests a day (`src/lib/ai/limit.ts`), and so does each AI reply that needs a new recording; a full interview takes about 60.
- **Models:** `MODEL_CHAIN` in `src/lib/ai/groq.ts` starts with `llama-3.3-70b-versatile`. Groq has announced its end (August 16, 2026), so `openai/gpt-oss-120b` takes over when Groq refuses it. `GROQ_MODEL` puts another one first.
- **What is stored:** only scores (`mock_interviews.scores`) and the civics answers, as a normal practice session. Recordings and what people say about themselves go to Groq and are never stored or logged by us; the browser tab doesn't keep them either.
- **Without the AI** people can type. Yes/no and civics answers are checked against the official list, other answers count as understood, and the scorecard says which ones nobody checked.
- **Marking:** civics 3 of 5 in the short one, the official share (12 of 20, 6 of 10). Reading and writing: all content words. About the learner: two thirds understood; USCIS gives no number for that, this one is ours.
- **People in office** come from senate.gov, clerk.house.gov and nga.org, cached for a day. If a site can't be read, the page links to the official one instead of showing a name.
- **Spanish:** `python3 scripts/build-spanish.py <docx from uscis.gov>`. USCIS has all 100 questions of the 2008 test and nothing for the 2025 test, so only questions that are the same on both lists have Spanish text there (45 of 128).
- **Before migration 0010 has run** everything opens, but the state, the language, reminders and interview scores are not remembered.
- **Checks:** `npx tsx scripts/interview-selftest.ts`
