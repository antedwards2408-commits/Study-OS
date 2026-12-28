# PassN400 design contract

**Status: approved, "the interview room".** Every UI change follows this file. If a screen needs something that isn't here, change this file first.

**Product:** PassN400, a calm, focused workspace for people preparing for the US citizenship (naturalization) civics test. Many study on a phone around work and family, in their second or third language. Clarity beats cleverness.

**Languages:** English and ten others, picked in the menu in the header ([docs/languages.md](docs/languages.md)). English test texts always stand first, with their meaning in the learner's language under them and who translated it (`Meaning`, `QuestionHelp`, `Explanation`). Texts in other languages run up to 40% longer, and Arabic runs from right to left: use `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-` and `text-start` instead of left and right, and check new layouts in Spanish, Russian and Arabic.

---

## 1. The idea

The site is one room: a yellow wall with the name PassN400 standing on it, a wooden desk, a red chair and a take-a-number machine. The visitor sits across from the officer, pulls a ticket and is asked the official question with that number.

Everything after the landing page is in the same room:

| Thing in the room | What it is on the site |
|---|---|
| **Wall** (yellow, `.wall`) | The top of a page: its title, and a picture of what lies on the desk |
| **Wood** (dark, `.wood`) | What belongs to the desk: header, sidebar, session bar, the officer talking, footer |
| **Paper** (the canvas) | Where people read and write |
| **Ticket** (`Ticket`, `TicketStub`) | A question and its official number. A used ticket is green with a check or red with a cross |
| **Pictures** | Our own 3D room and objects, and three photos of people studying at their own tables |

It replaced a blue and white design in December 2026.

## 2. Foundations

### Colour tokens

All of them are in `globals.css`. `.wall` and `.wood` give the same tokens other values, so a button, link or badge works on every ground without a prop.

| Token | Paper | `.wall` | `.wood` | Use |
|---|---|---|---|---|
| `--background` | `#fbf8f1` | `#eeb13f` | `#2a1a10` | The ground |
| `--surface` | `#ffffff` | `#fbf8f1` | `#37251a` | Cards, inputs |
| `--surface-sunken` | `#f3ecdd` | | | Neutral badges, bands |
| `--foreground` | `#21180d` ink | ink | `#fbf8f1` | Text |
| `--muted` | `#645a49` | `#54390a` | `#c5b49c` | Secondary text, 5.5:1 or more |
| `--border` | `#dcd5c5` | ink 24% | `#513b28` | Hairlines |
| `--border-control` | `#857a66` | ink | `#8f7759` | Inputs and choices, 3:1 or more |
| `--brand` / `--on-brand` | ink / paper | ink / paper | yellow / ink | Primary button, progress, chosen thing |
| `--brand-soft` | `#fbe7bd` | | `#4a3418` | Chosen row |
| `--brand-text` | ink, underlined | ink | yellow | Links |
| `--success`, `--warning`, `--danger` and `-soft` | `#1d6146`, `#8a4d00`, `#b5300f` | | lighter | Status |

Fixed colours: `--color-wall`, `--color-wood`, `--color-ticket` (`#cf3a1f`, the number on a ticket).

Rules:
- The yellow button on wood and the ink button on paper are the same primary button. At most one per view. The header is the exception: "Start free" is always filled.
- Yellow never carries text on paper, and nothing on paper is yellow alone when it means something: 1.8:1.
- Links are underlined, because they have the colour of the text.
- Red and green mean wrong and right, always with an icon or a word. The one other red is a ticket's number.
- **Banned:** blue and purple accents, gradients on text or surfaces, glows, blur, raw Tailwind palette classes, hex values in components.
- Light theme only.

### Type

**Young Serif** 400 for what is said and named: titles, questions, big numbers. **Albert Sans** for everything else, also for timers and scores (`font-mono` is Albert Sans with even figures; the name is kept).

| Token | Size / line | Font | Use |
|---|---|---|---|
| `display` | clamp(34px, 4.3vw, 62px) / 1.06 | Serif | Landing sections |
| `metric` | 64 / 64 | Serif | The one large number on a screen |
| `title-1` | clamp(30px, 4vw, 46px) / 1.1 | Serif | Page title |
| `title-2` | 25 / 32 | Serif | Section |
| `question` | clamp(24px, 3vw, 32px) / 1.22 | Serif | What the officer asks |
| `title-3` | 17 / 24, 650 | Sans | Card or group |
| `body` | 16 / 24 | Sans | Default |
| `reading` | 18 / 29, max 68ch | Sans | Rationales, notes |
| `small` | 14 / 20 | Sans | Supporting text |
| `caption` | 12 / 16, 550 | Sans | Metadata; the minimum size |

- Neither font has Cyrillic, Vietnamese, Arabic, Hindi, Chinese or Korean letters. Those pages use the reader's own fonts, a serif for titles in Russian and Vietnamese and a bold sans in the others. English test texts keep ours.
- Sentence case everywhere. No uppercase labels above headings. No slogans: the product's name is what the landing page shows.

### Space, shape, depth

- **8px grid:** 8, 16, 24, 32, 48, 64, 96, 128. 4px only inside a control.
- **Page gutter:** 16px at 375, 32px at 768, 48px at 1280. Max width 1216px; the landing page 1400px; reading and question views 720px.
- **Radius:** paper and wood have small corners. 4px badges, 6px buttons and inputs, 8px cards, 10px sheets. Round only for the round icon buttons.
- **Depth:** hairlines, not shadows. The depth is in the pictures. One shadow token, `--shadow-float`, for things that truly float.

## 3. Layout

- **Header:** wood, 60px, sticky: name, links, language, **Log in** and **Start free**. On the landing page it stands on the wall instead and scrolls away with it. Below 1024px the language has its own line. On the landing page all of it stays on one line: small phones show only the language icon. A used-ticket row (`TicketRow`) opens every test result.
- **App, 1024px and up:** 232px sidebar in wood. Exam prep, Practice tests, Mock interview, Question bank, Listen, Reading and writing, N-400 words, Your state, Interview day, Tutor and Progress at the top; I passed!, Billing and Settings at the bottom. Without full access, everything but Practice tests, Mock interview (one is free), Interview day, I passed!, Billing and Settings has a small lock and leads to `/pricing`.
- **App, below 1024px:** wood header, and a wood bottom bar with Prep, Tests, Questions, Tutor and More (a sheet with the rest and Sign out). Respects the safe-area inset.
- **Page top (`PageTop`):** a wall-coloured panel with the title, one or two lines, and one object from the desk at its end: papers, form, pen or tiles. For the main pages of the app; settings, billing and forms have a plain title.
- **No default three-card row.** Group with space and hairlines first; use a card only when the content is a separate object.
- **One focal point per screen**, visible at 375px without scrolling.

## 4. Components

| Component | Rule |
|---|---|
| `Button` | 6px corners. `sm` 36px, `md` 44px, `lg` 52px high; `sm` gets a 44px hit area on touch. Primary = `--brand`, secondary = `--fill`, ghost = text, danger = red text until the confirm step |
| `Card` | Surface, hairline, 8px radius, 24px padding (16px under 640px), no shadow. Never a card inside a card |
| `Ticket` | Paper with a torn lower edge and the question's official number in red serif. Beside the question in every session |
| `TicketStub` | A used ticket: number, green with a check or red with a cross; an empty place is a dashed outline. For short rounds, up to 20 |
| `ProgressBar` | 4px, `--fill-strong` track, one fill colour. Animates `transform: scaleX`, not `width` |
| `Badge` | Soft tint with matching text, 12px |
| `EmptyState` | Left-aligned, no dashed box: what belongs here, and one action |
| Inputs | 48px high, 16px text (stops iOS zoom), visible label, error text below |
| Answer choice | Full-width row, 56px minimum, `--border-control`. Selected = accent border and tint. Result = icon, word and colour |
| Written answer | One input per answer asked for, with a round microphone button where the browser can listen. "Hear the question" under the stem. Result = the official answers, then "Count mine as correct" when we may have missed a paraphrase |
| Section breakdown (`DomainBreakdown`) | One block per official section: name, a word badge (Strong, Close, Needs work), its share of the list, then a bar with **one segment per question** (a plain bar above 20). Topics beneath as a divided list with a Practice button where there were mistakes |
| Question grid | 48px squares. Answered = accent border and tint, not answered = dashed, for review = bookmark on the corner |
| Focus ring | 2px `--focus`, 2px offset, on `:focus-visible` everywhere: ink on paper and wall, yellow on wood |
| Icons | lucide, 1.5 stroke, 20px. Not inside coloured tiles. Exception: Google's logo on its sign-in button keeps its own colours |
| Sheet / dialog | Sheet from the bottom under 768px, centred dialog above. Native `<dialog>`, so focus is trapped and Esc closes it |

## 5. Motion

**Motion explains the product, or answers a touch. Otherwise it isn't there.** It lives in `src/app/motion.css`, the ticket's flight in `ticket-machine.tsx`; there is no animation library.

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Everything entering |
| `--dur-press` | 100ms | Press: `scale(0.97)`, starts on pointer down, returns over 240ms |
| `--dur-fast` | 160ms | Hover colour, selection |
| `--dur-sheet` | 320ms | Sheets, dialogs, answers unfolding |

- **The ticket is the one big movement on the site.** Dragged down or tapped, it tears off, flies to its place under the answer (680ms) and the officer reads the question. Once, after 1.5 seconds, the paper nods to show that it can be pulled.
- The rest of the landing page is still: pictures don't fade in, and titles are there when you arrive.
- Animate `transform`, `opacity` and `clip-path`. Colour may fade. Exceptions: the header's highlight (its width) and unfolding answers (their height).
- No endless loops (loading spinners aside), and no count-up numbers.
- **During any session (`data-calm`), hover moves nothing and only press feedback moves.** Nothing competes with the question.
- The finished, static page is the default. Hidden and moving states exist only under `prefers-reduced-motion: no-preference`, so reduced motion, print and no JavaScript all show everything.

## 5b. The landing page

1. **The wall.** The name in giant letters (the picture is the `h1`), the machine at the end side, header on the wall. No slogan.
2. **The officer.** Wood: question, answer box, five ticket places. Questions with an answer that depends on the state or on who is in office are left out. After five: the score, and the way to an account.
3. **Four things happen across that desk.** Papers, form, reading and writing, civics.
4. **Practice at your own table first.** Three photos and a sample week.
5. **Languages.** One question in all eleven.
6. **Reviews**, only when there are approved ones.
7. **The price.** The number standing in the room.
8. **Questions**, then the waitlist line, then the footer in ink.

## 5c. DualGiven, the briefing room

`/dualgiven` is a waitlist page for another product: teaching practice for flight instructor applicants. It has the build of the landing page and its own room, a flight school's briefing room. It is in English only, links to nothing in PassN400, and has no log-in and no price.

- **Colours:** the same tokens with other values, only under `.briefing` (`src/app/dualgiven/dualgiven.css`): a sky-blue wall, a night-blue ground for the student, yellow buttons. The ban on blue is PassN400's.
- **Pictures:** our own 3D room in the same light and materials, in `src/images/briefing-room`. The name and the texts in them are part of the picture.
- **The paper airplane** does what the ticket does: it carries what the student says, and its flight is the one big movement.
- **Order:** the wall with the name, the student (five replies), four things on the desk, a sample report, questions, the waitlist in the room, footer.
- It says plainly that the product isn't built yet. No invented reviews, numbers or partners.

## 6. Core features and their focal point

PassN400 does one thing: practice for the US civics test, in its 2025 and 2008 versions. It was an NCLEX-RN app until December 2026, and a general study app before that. Until December 2026 it was called StudyOS; the repository, package and stored keys keep that name. The database rows and tables of both are kept, unused, and the components for the NCLEX question types are still in `src/components/exam/items`.

| View | Focal point | Notes |
|---|---|---|
| Landing `/` | The name on the wall, then the officer's question | See 5b |
| Exam home `/exam` | Today's plan and one Start button | Readiness beside it as a large number **with its range**; topics as a divided list |
| Session runner | The question | Its ticket beside it. 720px column under a wood bar; timer; no sidebar |
| Mock interview `/interview/run` | What the officer says | The whole view is wood. 720px column, no sidebar. Choose the length and the civics list first. The voice first, then the caption. One 96px button: tap to record (yellow), tap to send (red). Writing has a text box and no microphone. Mute in the top bar. Scorecard: passed or not, what changed since the last interview, then each part with every answer |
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

## 8. Done means

No banned styles or raw colours in the view; screenshots checked at 375, 768 and 1280px; keyboard-only pass; AA contrast; reduced motion checked; Spanish, Russian and Arabic checked; type check, lint and build pass.
