# Mock interview, English practice, state answers and tutor

All texts are official (USCIS lists, Form N-400, USCIS interview video and textbook). Nothing is made up; keep it that way. All of it comes with full access (`docs/billing.md`), except one free mock interview.

| Feature | Page | Code |
| --- | --- | --- |
| Mock interview | `/interview`, `/interview/run` | `src/lib/interview/`, `src/components/interview/`, `src/lib/ai/officer.ts` |
| Free mock interview | `/interview/free` | `src/lib/interview/free.ts`, `judge.ts` |
| Own Form N-400 | `/interview/form` | `src/lib/interview/my-form.ts`, `src/components/interview/my-form-*` |
| Listen | `/listen` | `src/lib/exam/listen.ts`, `src/components/listen/` |
| Interview day | `/guide` | `src/lib/guide.ts` |
| Reading and writing | `/english` | `src/lib/exam/english-test.ts`, `src/components/english/` |
| Your state | `/state` | `src/lib/gov/`, `src/lib/exam/local-answers.ts` |
| What the officer says | `/interview/officer` | `OFFICER_LINES` in `src/lib/interview/script.ts` |
| Learning in one's own language | everywhere | [languages.md](languages.md) |
| Tutor | `/tutor` | `src/lib/ai/tutor.ts`, `src/lib/ai/tutor-context.ts` |

- **The mock interview** has four parts in two lengths. Short: 3 questions about the learner, their Form N-400 and a word on it; 1 sentence to read; 1 to write; 5 civics questions. Full: how are you, the oath and 13 more questions; up to 3 sentences to read and 3 to write (one right is enough); civics with the official rules of the chosen list (2025: up to 20, 12 right; 2008: up to 10, 6 right), and like a real officer it stops when the result is clear. If the learner then counts a wrong answer as right, the scorecard offers to go on. Without the oath the first part is not passed. Rules and order: `src/lib/interview/scores.ts`, `script.ts` and `state.ts`.
- **The officer's voice** is Groq `canopylabs/orpheus-v1-english`, voice `troy` (`GROQ_VOICE` changes it: autumn, diana, hannah, austin, daniel, troy). **The owner of the Groq account has to accept the model's terms once**, at https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english; until then Groq answers `model_terms_required`. When the voice isn't available, the voice of the phone or computer speaks instead and nothing else changes.
- **What the voice costs:** about $22 per million characters. Lines of the script and civics questions (`src/lib/interview/lines.ts`) come from `GET /api/interview/voice/{line}`, which are made once and kept in the private Supabase Storage bucket `officer-voice` (`src/lib/ai/voice-store.ts`, it makes the bucket itself), so each of them is paid once ever. Vercel's CDN also keeps them. All questions and answers of both lists together cost less than $1 and take about 120 MB. Only what the AI writes for one learner is made each time (`POST /api/interview/voice`), and only with a signature from our own server. While storage doesn't answer, people without full access get the voice of their own device, so nothing is paid for twice (`keepsVoice`).
- **The free interview** is one per account, for people without full access. Its questions are the same for everybody (`FREE_SPEAKING`, `FREE_CIVICS`), the browser's speech service writes the answers down, `free.ts` judges them in the browser, and every line of the officer is a saved recording. It never calls the AI, so it costs nothing after the first person has taken it. Its scores have `free: true`; `saveInterview` refuses a second one. Without full access the voice route only gives the lines in `FREE_LINES`.
- **The own form** is in the browser's localStorage (`my-n400:<user id>`) and never saved by us. An answer posts only what the form says about that question; a plain yes or no is compared without the AI, the rest by the officer (`matches_form`). When an answer is different the officer says so and asks again, like after any unclear answer (`REPEATS`), then it counts as not clear.
- **Listen** joins the question, silence and the answer into one WAV file for each question in the browser, so that it goes on while the phone is locked. The address of an answer (`a-<question>-<hash>`) changes with its text, so a new governor gets a new recording. Without recordings the device reads.
- **The interview day guide** is free and public (`src/app/guide`), so search engines can show it. Visitors get the site's header, people who are signed in the app's menu. It has only facts from the USCIS pages in `SOURCES`. Check them again when USCIS changes something, and change the date at the bottom of the page.
- **Progress:** `/interview` compares the first and the newest of the last 10 interviews, the scorecard compares with the last one. Different lengths are compared by share (`changes` in `scores.ts`).
- **One answer:** the browser records (`recorder.ts`; webm in Chrome, mp4 on iPhones, chosen with `MediaRecorder.isTypeSupported`) and posts to `/api/interview/turn` (`src/lib/interview/turn.ts`). Groq `whisper-large-v3` writes it down (the turbo model is the fallback; the careful one costs about a cent per full interview). It gets the same list of hard words for every question (`HARD_WORDS`), and none for reading, so it never leans towards the right answer. A mostly guessed answer isn't judged: the learner is asked once to say it again. Then the officer (`src/lib/ai/officer.ts`) answers in JSON: verdict, reply, feedback. Clear cases (yes, no, an official answer, "please repeat") are decided without the AI. One answer counts as one of the 150 AI requests a day (`src/lib/ai/limit.ts`), and so does each AI reply that needs a new recording; a full interview takes about 60.
- **Models:** `MODEL_CHAIN` in `src/lib/ai/groq.ts` starts with `llama-3.3-70b-versatile`. Groq has announced its end (August 16, 2026), so `openai/gpt-oss-120b` takes over when Groq refuses it. `GROQ_MODEL` puts another one first.
- **What is stored:** only scores (`mock_interviews.scores`) and the civics answers, as a normal practice session. Recordings and what people say about themselves go to Groq and are never stored or logged by us; the browser tab doesn't keep them either.
- **Without the AI** people can type. Yes/no and civics answers are checked against the official list, other answers count as understood, and the scorecard says which ones nobody checked.
- **Marking:** civics 3 of 5 in the short one, the official share (12 of 20, 6 of 10). Reading and writing: all content words. About the learner: two thirds understood; USCIS gives no number for that, this one is ours.
- **People in office** come from senate.gov, clerk.house.gov and nga.org, cached for a day. If a site can't be read, the page links to the official one instead of showing a name.
- **Before migration 0010 has run** everything opens, but the state, the language, reminders and interview scores are not remembered.
- **Checks:** `npx tsx scripts/interview-selftest.ts`

## The tutor and Form N-400

The tutor is not a trained model. Before each answer it looks things up in official USCIS texts and may state facts about the form, the rules and the process only from those.

- `src/lib/ai/uscis/library.json`: Form N-400, its instructions, six uscis.gov pages and the USCIS Policy Manual, Volume 12 (without parts H and L), word for word, in short passages.
- `lookup.ts` lets a small model put the question, in any language, into USCIS's words; `search.ts` finds the passages. If the small model fails, it searches with the question itself.
- The AI marks facts with the number of a passage. `sources.ts` turns the numbers into links, so the AI can't invent a source.
- It explains rules in general and sends people with an arrest, a long trip and the like to a lawyer. It never says whether someone qualifies.
- Fees are not in the library, because USCIS keeps them on a separate page (G-1055).

**Update it** when USCIS changes the form or the rules, at least every few months: `python3 scripts/build-uscis-library.py`, read the diff, then `npx tsx scripts/tutor-selftest.ts`.
