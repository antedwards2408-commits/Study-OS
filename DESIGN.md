# PassN400 design contract

**Status: approved, option A.** Every UI change follows this file. If a screen needs something that isn't here, change this file first.

**Product:** PassN400, a calm, focused workspace for people preparing for the US citizenship (naturalization) civics test. Many study on a phone around work and family, in their second or third language. Clarity beats cleverness.

**Languages:** English and ten others, picked in the menu in the header ([docs/languages.md](docs/languages.md)). English test texts always stand first, with their meaning in the learner's language under them and who translated it (`Meaning`, `QuestionHelp`, `Explanation`). Texts in other languages run up to 40% longer, and Arabic runs from right to left: use `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-` and `text-start` instead of left and right, and check new layouts in Spanish, Russian and Arabic.

---

## 1. Audit: where the repo stands

| Area | Today | Decision |
|---|---|---|
| Stack | Next.js 16 App Router, React 19, Tailwind v4 (`@theme inline` in `globals.css`), lucide icons, no UI or animation library | Keep. Add no dependencies |
| Tokens | 11 colour tokens; no type, spacing, radius or motion tokens | Keep the names, change the values, add the missing groups |
| Accent | Violet `#6d28d9`; violet classes hard-coded in marketing and review files | Replace with one accent |
| Raw colours | 144 raw Tailwind colour classes (`bg-slate-100`, `text-red-700`...) across 43 files | Move to tokens, view by view |
| Decoration | Blurred blobs, gradient headline text, tinted glow shadows, a floating mock-up | Remove |
| Status colours | `success` 3.3:1 and `warning` 3.2:1 on white, which fails AA for text | Darken |
| Primitives | `Button`, `LinkButton`, `Card`, `Badge`, `ProgressBar`, `EmptyState` | Restyle in place, keep the props |
| Duplicates | Several marketing buttons re-implement `Button` by hand | Use `LinkButton` |
| App navigation | Sidebar on desktop; **7 tabs** at 11px on mobile | 4 tabs plus "More" |
| Small text | 18 uses of 10-11px text | 12px minimum |
| Motion | Good base: transform/opacity only, respects reduced motion. But it has endless float, ping and sweep loops | Keep the reveal, delete the loops |

## 2. Foundations

### Palette and type (A was chosen; B is kept for the record)

| | **A. Clear** (recommended) | **B. Editorial** |
|---|---|---|
| Accent fill | `#0071e3` blue | `#0f6b63` deep teal |
| Accent text and links | `#0066cc` | `#0f6b63` |
| Accent tint | `#eef5fd` | `#edf5f4` |
| Headings | Geist 600, tight tracking | Newsreader 500 serif, tight tracking |
| Body | Geist | Geist |
| Numbers, timers, keys | Geist Mono | Geist Mono |
| Feel | Precise, closest to Apple | Warmer, like a good textbook |
| Cost | No new font | One extra font on every page |

Recommendation: **A**. It is closest to the brief, loads nothing new, and a sans heading is easier to scan in a second language.

### Colour tokens (shared by A and B)

| Token | Value | Use | Contrast on white |
|---|---|---|---|
| `--background` | `#fafafa` | Page canvas | |
| `--surface` | `#ffffff` | Cards, sheets, inputs | |
| `--surface-sunken` | `#f5f5f7` | Neutral badges, alternate bands | |
| `--fill` / `--fill-strong` | ink at 6% / 10% | Secondary buttons, active nav / their hover, progress tracks. Sunken grey is invisible on the canvas | |
| `--foreground` | `#0a0a0a` | Text | 19:1 |
| `--muted` | `#6e6e73` | Secondary text | 5.1:1 |
| `--border` | `#e5e5e7` | Hairlines; decorative only | 1.3:1 |
| `--border-control` | `#86868b` | Inputs, checkboxes, answer choices | 3.6:1 |
| `--brand` | A or B | Primary button, active state, progress | |
| `--brand-hover` | A `#0066cc` / B `#0b5750` | Hover on accent fill | |
| `--brand-text` | A or B | Links and accent text | 5.6 / 6.4:1 |
| `--brand-soft` | A or B | Selected row, tinted background | |
| `--success` / `-soft` | `#1d7a3a` / `#eef7f0` | Correct, on track | 5.4:1 |
| `--warning` / `-soft` | `#9a5b00` / `#fdf5e8` | Partial credit, due soon | 5.4:1 |
| `--danger` / `-soft` | `#c4281c` / `#fdf0ef` | Incorrect, destructive | 5.7:1 |

Rules:
- `#0071e3` is only 4.5:1 on the canvas and drops below AA on tints. Use it for fills with white text; use `--brand-text` for words.
- At most one primary (filled) button per view. The public header is the exception: "Start free" is always filled so people notice it. The hero panel is the one large blue surface on the site.
- Status colours mean status only, and always come with an icon or a word.
- **Banned:** purple/indigo, gradients on text or surfaces, glows, blurred blobs, raw Tailwind palette classes (`slate-*`, `red-*`...), hex values in components.
- Light theme only.

### Type

| Token | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | clamp(40px, 6vw, 72px) / 1.04 | 600 | -0.04em | Landing headline only |
| `metric` | 56 / 56, mono | 600 | -0.06em | The one large number on a screen |
| `title-1` | clamp(28px, 4vw, 40px) / 1.1 | 600 | -0.03em | Page title |
| `title-2` | 24 / 32 | 600 | -0.02em | Section |
| `title-3` | 17 / 24 | 600 | -0.01em | Card or group |
| `body` | 16 / 24 | 400 | 0 | Default |
| `reading` | 18 / 30, max 68ch | 400 | 0 | Question stems, rationales, notes |
| `small` | 14 / 20 | 400 | 0 | Supporting text |
| `caption` | 12 / 16 | 500 | 0 | Metadata; the minimum size |

- Option B uses Newsreader 500 for `display`, `title-1` and `title-2` only.
- `font-mono tabular-nums` for timers, counters, scores, percentages and shortcuts.
- Sentence case everywhere. No uppercase eyebrow labels above headings.
- Build hierarchy by pairing a strong heading with muted regular text, not two medium weights.

### Space, shape, depth

- **8px grid:** 8, 16, 24, 32, 48, 64, 96, 128. 4px only inside a control.
- **Section padding:** 64px mobile, 96px tablet, 128px desktop (landing). App views: 32px between groups.
- **Page gutter:** 16px at 375, 32px at 768, 48px at 1280. Max width 1120px; reading and question views 720px.
- **Radius:** 8px small controls, 12px inputs and answer choices, 16px cards and sheets, full for buttons and pills.
- **Depth:** hairlines, not shadows. One shadow token, `0 8px 24px rgb(0 0 0 / 0.08)`, for things that truly float (sheets, dialogs, a dragged item) and the hover states in section 5.

## 3. Layout

- **Top bar:** 56px, sticky, `rgb(250 250 250 / 0.8)` with `backdrop-filter: blur(20px) saturate(180%)` and a hairline. Solid `--background` when `backdrop-filter` is unsupported or `prefers-reduced-transparency` is set.
- **App, 1024px and up:** 232px sidebar on the canvas colour with a hairline. Exam prep, Practice tests, Mock interview, Question bank, Listen, Reading and writing, N-400 words, Your state, Interview day, Tutor and Progress at the top; I passed!, Billing and Settings at the bottom. Without full access, everything but Practice tests, Mock interview (one is free), Interview day, I passed!, Billing and Settings has a small lock and leads to `/pricing`.
- **App, below 1024px:** bottom bar with Prep, Tests, Questions, Tutor and More (a sheet with Mock interview, Listen, Reading and writing, N-400 words, Your state, Interview day, Progress, I passed!, Billing, Settings and Sign out). Respects the safe-area inset.
- **No default three-card row.** Group with space and hairlines first; use a card only when the content is a separate object. Prefer asymmetric splits (7/5, 8/4), divided lists and one large number.
- **One focal point per screen**, visible at 375px without scrolling.

## 4. Components

| Component | Rule |
|---|---|
| `Button` | Pill. `sm` 36px, `md` 44px, `lg` 52px high; `sm` gets a 44px hit area on touch. Primary = accent fill, secondary = `--fill`, ghost = text, danger = red text until the confirm step |
| `Card` | Surface, hairline, 16px radius, 24px padding (16px under 640px), no shadow at rest. Never a card inside a card |
| `ProgressBar` | 4px, `--fill-strong` track, one fill colour. Animates `transform: scaleX`, not `width` |
| `Badge` | Soft tint with matching text, 12px |
| `EmptyState` | Left-aligned, no dashed box: what belongs here, and one action |
| Inputs | 48px high, 16px text (stops iOS zoom), visible label, error text below |
| Answer choice | Full-width row, 56px minimum, `--border-control`. Selected = accent border and tint. Result = icon, word and colour |
| Written answer | One input per answer asked for, with a round microphone button where the browser can listen. "Hear the question" under the stem. Result = the official answers, then "Count mine as correct" when we may have missed a paraphrase |
| Section breakdown (`DomainBreakdown`) | One block per official section: name, a word badge (Strong, Close, Needs work), its share of the list, then a bar with **one segment per question** (a plain bar above 20). Topics beneath as a divided list with a Practice button where there were mistakes |
| Question grid | 48px squares. Answered = accent border and tint, not answered = dashed, for review = bookmark on the corner |
| Focus ring | 2px `--brand-text`, 2px offset, on `:focus-visible` everywhere |
| Icons | lucide, 1.5 stroke, 20px. Not inside coloured tiles. Exception: Google's logo on its sign-in button keeps its own colours |
| Sheet / dialog | Sheet from the bottom under 768px, centred dialog above. Native `<dialog>`, so focus is trapped and Esc closes it |

## 5. Motion

**Motion explains the product, or answers a touch. Otherwise it isn't there.** All of it lives in `src/app/motion.css`; there is no animation library.

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Everything entering |
| `--dur-press` | 100ms | Press: `scale(0.97)`, starts on pointer down, returns over 240ms |
| `--dur-fast` | 160ms | Hover colour, selection |
| `--dur-sheet` | 320ms | Sheets, dialogs, answers unfolding |
| `--dur-reveal` | 600ms | Default scroll reveal: 16px rise and fade, once |

Each landing section moves in its own way:

| Section | Behaviour |
|---|---|
| Hero | Text rises, then the blue panel settles and plays the end of a test once, in under five seconds: a question, its answer, "Correct", the card leaves, the next one, and the score reaches the pass mark. The product view below arrives as one object and its range narrows when it is seen |
| How it works | Each hairline is drawn, then its step appears |
| Practice tests | Hairlines are drawn beside each point; the sample result arrives as one object |
| Built for applicants | A plain fade, no movement |
| Pricing teaser | Heading, line and button follow each other |
| FAQ | Rows are still. The heading stays alongside; answers unfold |
| Waitlist | The form arrives as one object |

- Animate `transform`, `opacity` and `clip-path`. Colour may fade. Two exceptions: the header's nav highlight (its width) and unfolding answers (their height).
- Elements that arrive together are staggered by 70ms; one arriving alone never waits.
- Scroll-linked motion uses CSS scroll timelines only, never a scroll listener. Where they are unsupported, nothing moves.
- One ambient movement on the whole site: the slow light behind the hero cards, from 768px up. No other endless loops (loading spinners aside), and no count-up numbers.
- Hover: filled and grey buttons grow 2%, row chevrons move 3px, the hero cards and the featured plan gain `--shadow-float`.
- **During any session (`data-calm`), hover moves nothing and only press feedback moves.** Nothing competes with the question.
- The finished, static page is the default. Hidden and moving states exist only under `prefers-reduced-motion: no-preference`, so reduced motion, print and no JavaScript all show everything.

## 6. Core features and their focal point

PassN400 does one thing: practice for the US civics test, in its 2025 and 2008 versions. It was an NCLEX-RN app until December 2026, and a general study app before that. Until December 2026 it was called StudyOS; the repository, package and stored keys keep that name. The database rows and tables of both are kept, unused, and the components for the NCLEX question types are still in `src/components/exam/items`.

| View | Focal point | Notes |
|---|---|---|
| Landing `/` | Headline and "Start free diagnostic" | One still, real product view, then a sample practice test result |
| Exam home `/exam` | Today's plan and one Start button | Readiness beside it as a large number **with its range**; topics as a divided list |
| Session runner | The question | 720px column; mono timer; no sidebar |
| Mock interview `/interview/run` | What the officer says | 720px column, no sidebar. Choose the length and the civics list first. The voice first, then the caption. One 96px button: tap to record (blue), tap to send (red). Writing has a text box and no microphone. Mute in the top bar. Scorecard: passed or not, what changed since the last interview, then each part with every answer |
| Reading and writing `/english` | The two practice cards | One filled button; rules and official word lists below |
| N-400 words `/words` | One card | Three groups as a choice above it, the whole list below. Word, "Hear the word" and an official sentence first; the meaning after a tap, with ours in the reader's language under it. Meanings come from USCIS, never from us |
| Your state `/state` | The answers | One select; big names; a link to the official site where a name can't be known |
| Practice tests `/practice-tests` | The numbered tests | One filled button: the test to go on with. Without full access test 1 is marked "Free", the rest have a lock and lead to `/pricing`. "Work on these first" beside it; results by section, added up, below; 65/20 tests last |
| Practice test runner | The question | Free movement with Back and Next, "Mark for review", a clock you can hide, the question grid in a sheet and a "Check your work" page before Submit. Nothing is scored until then |
| Practice test results | Passed or not, and the score | Section breakdown, weakest topics, then every answer (mistakes first). Practising the weakest topic is the primary action; without full access it is the $10 offer |
| Results of other sessions | Outcome sentence, then range | Review mistakes is the primary action |
| Review (spaced repetition) | One card | Recall buttons show their shortcut keys on desktop |
| Topic progress | Weakest topic | Every official topic with its section and share of the list |
| Question bank | "Make a practice set" | Filters show how many questions match before starting. Topics beside it as a divided list |
| Tutor | The conversation | 720px column that fills the screen; the civics test only |
| Free diagnostic `/try` | The question, then the score | Five questions without an account. The score names what to study and shows the whole list as squares (`BankMap`), the five filled in. One way on: the $10 offer |
| Civics questions `/civics-questions` | The question, then its official answers | Public, one page each, for people who search for a question. The filled button is "Try 5 questions". The explanations stay in full access |
| Groups `/groups` | The total | Three steps beside a card with name, number of people and the total. The link and the places taken are on Billing. `/join/<code>` says who pays and has one button |
| I passed! `/passed` | The review form | Sharing beside it. A review shows on the landing page only with the writer's consent and after we approved it; without any, the section isn't there |
| Privacy, terms, refunds, contact | The first sentence | It gives the answer; titled sections below for the details |
| Pricing and billing | The one price | One card with one button; what's inside as a `BankMap` beside it. State the price plainly, no countdowns or crossed-out prices |

A standalone focus timer doesn't exist in the product. It is a new feature, so it is **out of scope** for this redesign.

## 7. Voice

- Plain, short, specific. "12 mistakes are due today", not "Supercharge your review".
- Never overstate readiness: always show the range, never promise a pass.
- No lorem ipsum, invented testimonials or invented statistics.
- **Official questions only.** Wording and answers come from the USCIS lists. Never write a question, an answer or an answer choice.
- Never look like a government site: no seals, no flags. Say that PassN400 is independent, that USCIS publishes the questions for free, and that nothing here is legal advice.
- Neutral on politics.

## 8. Build order

One view per step, each checked before the next begins:

1. Tokens, primitives, app shell and **exam home**
2. Landing and pricing
3. Session runner and item types
4. Results, review, diagnostic and practice tests
5. Tutor and progress
6. Sign-in, sign-up, settings and billing

The token change in step 1 recolours every page at once, so later views will look partly updated until their step.

**Done means:** no banned styles or raw colours in the view; screenshots checked at 375, 768 and 1280px; keyboard-only pass; AA contrast; reduced-motion checked; type check, lint and build pass; short self-critique with assumptions listed. No changes to API, database or scoring logic.
