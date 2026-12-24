# Exam-prep data contract (NCLEX-RN)

This is the single source of truth for the exam-prep data layer. If you are building UI,
engines (adaptive selection, FSRS, readiness), billing or marketing on top of it, code
against what is written here. If you need a schema change, add a **new** migration
(`supabase/migrations/0004_*.sql` or later) — never edit `0003_exam_prep.sql`.

## Files

| Path | What it is |
| --- | --- |
| `supabase/migrations/0003_exam_prep.sql` | Tables, enums, RLS, indexes, NCLEX-RN + 8 category seed rows |
| `supabase/migrations/0006_security_hardening.sql` | Answer keys and session/attempt/review writes are server-only (`trustedClient()`); daily AI cap. Run after the matching deploy, with `SUPABASE_SERVICE_ROLE_KEY` set |
| `supabase/seed/nclex_sample.sql` | 40 live sample questions + 1 case study. **Placeholder content pending nurse review.** Not auto-applied: run with psql / service role after the migration. Idempotent. |
| `src/types/exam.ts` | Enums, row types, jsonb payload types, the `Question` discriminated union |
| `src/types/database.ts` | `Database` type (now includes every exam-prep table + RPC functions) |
| `src/lib/exam/constants.ts` | Fixed exam/category ids and slugs, plan constants |
| `src/lib/exam/schemas.ts` | zod validators: `parseQuestion`, `safeParseQuestion`, `parseResponse`, `parseCaseScenario`, `toDeliverable` |
| `src/lib/exam/scoring.ts` | `scoreResponse(question, response)`, `maxPoints(question)` — pure, safe on client or server |
| `src/lib/exam/queries.ts` | Typed server-only data helpers (imports `server-only`) |

Import paths use the repo alias: `@/types/exam`, `@/lib/exam/scoring`, etc.

## Conventions

- All ids are `uuid`; all timestamps are `timestamptz` returned as ISO strings. `date` columns are `"YYYY-MM-DD"` strings.
- `numeric` columns are typed as `number` in TS.
- Ability / difficulty values are on the **logit (theta) scale** (IRT 2PL). `0` = NCLEX-RN passing standard.
- Probabilities / scores / weights are fractions `0..1`, never percentages.
- `country_code` is ISO 3166-1 alpha-2, **upper case** (`'PH'`, `'IN'`, `'NG'`, `'KE'`…); enforced by a CHECK.
- `updated_at` is maintained by a trigger on `questions`, `case_studies`, `exam_profiles`; elsewhere set it yourself.

## Access model (RLS)

| Who | Can |
| --- | --- |
| everyone (anon + authenticated) | read `exams`, `exam_categories`; insert into `waitlist` |
| authenticated user | read `questions` with `status = 'live'`; read `case_studies` that have ≥1 live question; full CRUD on **own** rows in user-owned tables (see per-table notes) |
| content staff (row in `staff_roles`) | read/insert/update all `questions` + `case_studies` (any status), read/insert `question_reviews`, read/update all `question_reports` |
| org owner/admin | update their `organizations` row; add/update/remove non-owner `org_members` |
| service role (server secrets only) | everything — used for `entitlements`, `organizations` creation, `staff_roles`, seeding |

SQL helper functions (callable via `supabase.rpc`): `is_content_staff()`, `is_org_member(p_org_id)`, `is_org_admin(p_org_id)` → `boolean`.

**Security note:** live questions are readable with their `answer` and `rationale` by any authenticated user (RLS is row-level, not column-level). Never send the raw row to the browser before the learner answers — send `toDeliverable(question)` and score on the server with `recordAttempt`. Moving the key behind an RPC is a possible later hardening.

## Enums

| Postgres type | TS type | Values |
| --- | --- | --- |
| `question_type` | `QuestionType` | `mcq`, `sata`, `matrix`, `bowtie`, `drag_drop`, `highlight` |
| `question_status` | `QuestionStatus` | `draft`, `review`, `live`, `retired` |
| `exam_session_mode` | `ExamSessionMode` | `diagnostic`, `daily`, `simulation`, `practice` |
| `review_decision` | `ReviewDecision` | `approve`, `request_changes`, `reject` |
| `report_status` | `ReportStatus` | `open`, `resolved`, `dismissed` |
| `review_card_state` | `ReviewCardState` | `new`, `learning`, `review`, `relearning` (FSRS) |
| `plan_tier` | `PlanTier` | `free`, `pass_30`, `pass_90`, `pass_180` |
| `entitlement_source` | `EntitlementSource` | `consumer`, `agency`, `promo` |
| `org_role` | `OrgRole` | `owner`, `admin`, `member` |
| `staff_role` | `StaffRole` | `reviewer`, `editor`, `admin` |

## Tables

Notation: `col type [default] — note`. PK = primary key. "Own" = `auth.uid() = user_id`.
Every TS row type is exported from `@/types/exam` with the name given.

### exams — `ExamRow` (read: everyone; write: service role)
`id uuid PK`, `slug text unique`, `name text`, `passing_ability numeric [0]` (logits), `min_items int`, `max_items int`, `created_at`.
Seeded: `id = 'a0000000-0000-4000-8000-000000000001'`, `slug = 'nclex-rn'`, `passing_ability 0.00`, `min_items 85`, `max_items 150`.

### exam_categories — `ExamCategoryRow` (read: everyone)
`id uuid PK`, `exam_id → exams`, `slug text` (unique per exam), `name text`, `weight numeric` (0..1, share of exam), `sort_order int`.

Seeded (also in `NCLEX_RN_CATEGORIES` in `src/lib/exam/constants.ts`):

| sort | id | slug | name | weight |
| --- | --- | --- | --- | --- |
| 1 | `c0000000-0000-4000-8000-000000000001` | `management-of-care` | Management of Care | 0.18 |
| 2 | `c0000000-0000-4000-8000-000000000002` | `safety-infection-control` | Safety and Infection Prevention and Control | 0.13 |
| 3 | `c0000000-0000-4000-8000-000000000003` | `health-promotion-maintenance` | Health Promotion and Maintenance | 0.09 |
| 4 | `c0000000-0000-4000-8000-000000000004` | `psychosocial-integrity` | Psychosocial Integrity | 0.09 |
| 5 | `c0000000-0000-4000-8000-000000000005` | `basic-care-comfort` | Basic Care and Comfort | 0.09 |
| 6 | `c0000000-0000-4000-8000-000000000006` | `pharmacological-parenteral` | Pharmacological and Parenteral Therapies | 0.16 |
| 7 | `c0000000-0000-4000-8000-000000000007` | `reduction-of-risk-potential` | Reduction of Risk Potential | 0.12 |
| 8 | `c0000000-0000-4000-8000-000000000008` | `physiological-adaptation` | Physiological Adaptation | 0.14 |

Weights sum to 1.00.

### case_studies — `CaseStudyRow` (read: authenticated if it has a live question; write: staff)
`id uuid PK`, `exam_id → exams`, `title text`, `scenario jsonb` (`CaseScenario`), `created_at`, `updated_at`.
```ts
type CaseScenario = { intro: string; tabs: { id: string; title: string; body: string }[] };
```
Tabs are the NGN chart tabs (e.g. "Nurses' Notes", "Vital Signs", "Laboratory Results"). Bodies are plain text.

### questions — `QuestionRow` / typed as `Question` (read: authenticated when live; write: staff)
| column | type | notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `exam_id` | uuid → exams | |
| `category_id` | uuid → exam_categories | |
| `case_study_id` | uuid null → case_studies | null = standalone item |
| `case_position` | int null | 1-based order inside its case study |
| `type` | question_type | discriminator for `options`/`answer` |
| `stem` | text | plain text |
| `options` | jsonb | shape per type, see payloads |
| `answer` | jsonb | answer key, shape per type |
| `rationale` | text [''] | shown after answering |
| `references` | jsonb ['[]'] | `{ title: string; url?: string }[]` (column name is quoted in SQL: `"references"`) |
| `difficulty` | numeric [0] | IRT b, logits |
| `discrimination` | numeric [1] | IRT a, > 0 |
| `status` | question_status ['draft'] | only `live` is visible to learners |
| `version` | int [1] | bump when content changes; reviews record the version |
| `created_at`, `updated_at` | timestamptz | |

Indexes: `(exam_id, status)`, `(category_id, status)`, `(case_study_id, case_position)`, `(type)`.

### question_reviews — `QuestionReviewRow` (staff only)
`id`, `question_id → questions`, `reviewer_id → auth.users` (must equal auth.uid() on insert), `question_version int`, `decision review_decision`, `notes text null`, `created_at`.

### question_reports — `QuestionReportRow` (insert/read own; staff read/update all)
`id`, `user_id`, `question_id`, `reason text` (free text or a UI code such as `'wrong_answer'`, `'typo'`, `'unclear'`, `'outdated'`), `details text null`, `status report_status ['open']`, `created_at`, `resolved_at null`.

### exam_sessions — `ExamSessionRow` (own, full CRUD)
`id`, `user_id`, `exam_id`, `mode exam_session_mode`, `started_at [now()]`, `finished_at null`, `score numeric null` (fraction 0..1 = sum of partial scores / items), `ability_estimate numeric null` (theta), `result jsonb ['{}']` (free-form per mode — e.g. `{ passPrediction, perCategory: {slug: theta}, itemCount }`; document what you write in your team's code).
Index: `(user_id, started_at desc)`.

### attempts — `AttemptRow` (own: select/insert; no update; learners can no longer delete attempts (0004))
`id`, `user_id`, `question_id`, `session_id null → exam_sessions` (must be the user's own session), `response jsonb` (`QuestionResponse`), `correct bool`, `partial_score numeric 0..1`, `time_ms int null`, `created_at`.
Indexes: `(user_id, created_at desc)`, `(user_id, question_id)`, `(session_id)`.
Constraint: unique `(session_id, question_id)` where `session_id is not null` (migration 0004) — one attempt per item per session; a duplicate insert fails and `/answer` returns 409.
Write via `recordAttempt` so scoring is server-side and consistent.

### category_mastery — `CategoryMasteryRow` (own, full CRUD)
PK `(user_id, category_id)`. `ability numeric [0]` (theta), `uncertainty numeric [1]` (posterior SD, ≥0), `attempts_count int [0]`, `updated_at`.
The **computation** belongs to the adaptive/analytics team; this table only stores the result (`upsertCategoryMastery`).

### review_queue — `ReviewQueueRow` (own, full CRUD) — FSRS
PK `(user_id, question_id)`. `due_at [now()]`, `stability numeric [0]`, `difficulty numeric [0]` (FSRS card difficulty, not IRT), `reps int [0]`, `lapses int [0]`, `state review_card_state ['new']`, `last_review_at null`.
Index: `(user_id, due_at)` → "due now" query: `.eq('user_id', uid).lte('due_at', nowIso).order('due_at')`.

### readiness_snapshots — `ReadinessSnapshotRow` (own: select/insert)
`id`, `user_id`, `exam_id`, `probability`, `low`, `high` (all 0..1, CHECK `low ≤ probability ≤ high`), `created_at`.
Index: `(user_id, exam_id, created_at desc)`.

### exam_profiles — `ExamProfileRow` (own, full CRUD; one row per user)
PK `user_id`. `exam_id → exams`, `exam_date date null`, `minutes_per_day int null` (0..1440), `country_code text null`, `time_zone text null` (IANA name such as `'Asia/Manila'`; null = unknown, treat as UTC; added in `0004_exam_hardening.sql`), `created_at`, `updated_at`.
A missing row means the user has not onboarded.

### exam_results — `ExamResultRow` (own, full CRUD)
`id`, `user_id`, `exam_id null`, `exam_date date`, `passed bool`, `attempt_number int [1]`, `created_at`. Self-reported real NCLEX outcomes (used for pass-guarantee + model calibration).

### entitlements — `EntitlementRow` (own: select only; write: service role)
`id`, `user_id`, `plan plan_tier`, `starts_at [now()]`, `ends_at null` (null = no expiry; CHECK `ends_at > starts_at`), `source entitlement_source ['consumer']`, `external_ref text null` (payment/contract/promo id; **unique per source** when not null → use it for webhook idempotency), `org_id null → organizations`, `created_at`.
Active = `starts_at ≤ now AND (ends_at IS NULL OR ends_at > now)`. No active row ⇒ plan is `free`. Paid plan durations: `PLAN_DURATION_DAYS` in constants.
Billing code must write with a **service-role** client (not created by this foundation — use `SUPABASE_SERVICE_ROLE_KEY` server-side only).

### organizations — `OrganizationRow` (members read; owner/admin update; create: service role)
`id`, `name`, `slug unique`, `seats int [0]`, `created_at`.

### org_members — `OrgMemberRow`
PK `(org_id, user_id)`. `role org_role ['member']`, `created_at`. Members can read their org's member list; owner/admin can insert/update/delete members but cannot create, edit or remove `owner` rows (owners are set by service role).

### staff_roles — `StaffRoleRow` (user can read own row; write: service role)
PK `user_id`. `role staff_role`, `created_at`. Presence of a row = content staff.

### waitlist — `WaitlistRow` (insert: anon + authenticated; **no select**)
`id`, `email text unique` (must be lower case; CHECK), `country_code null`, `exam_date date null`, `source text null`, `created_at`.
Because there is no SELECT policy, never chain `.select()` after the insert (RETURNING is denied). Use `insertWaitlist`.

## Question payloads (`src/types/exam.ts`)

All ids inside payloads are short strings unique within the question. Arrays are in **display order**; the UI may shuffle choices but must keep ids. `Choice = { id: string; text: string }`.

| type | `options` | `answer` | `response` (what the UI submits) |
| --- | --- | --- | --- |
| `mcq` | `{ choices: Choice[] }` | `{ correct: string }` | `{ type: "mcq"; selected: string \| null }` |
| `sata` | `{ choices: Choice[] }` | `{ correct: string[] }` | `{ type: "sata"; selected: string[] }` |
| `matrix` | `{ rows: Choice[]; columns: Choice[]; multiple: boolean }` | `{ correct: Record<rowId, columnId[]> }` (every row keyed; length 1 when `multiple=false`) | `{ type: "matrix"; selections: Record<rowId, columnId[]> }` |
| `bowtie` | `{ conditions: Choice[]; actions: Choice[]; parameters: Choice[]; actionCount: number; parameterCount: number }` (NCLEX: 2 and 2) | `{ condition: string; actions: string[]; parameters: string[] }` | `{ type: "bowtie"; condition: string \| null; actions: string[]; parameters: string[] }` |
| `drag_drop` | `{ mode: "order" \| "cloze"; tokens: Choice[]; targets: { id; label }[]; template?: string }` | `{ placements: Record<targetId, tokenId> }` (every target keyed) | `{ type: "drag_drop"; placements: Record<targetId, tokenId \| null> }` |
| `highlight` | `{ passage: { id; text; selectable: boolean }[] }` | `{ correct: segmentId[] }` (only selectable ids) | `{ type: "highlight"; selected: segmentId[] }` |

Rendering notes:
- `matrix`: `multiple=false` → one radio per row; `true` → checkboxes.
- `bowtie`: left = actions (pick `actionCount`), centre = condition (pick 1), right = parameters (pick `parameterCount`).
- `drag_drop` `"order"`: targets are positions labelled `"1"…"n"`, place every token. `"cloze"`: `template` contains `[[targetId]]` placeholders to replace with drop zones; there are more tokens than targets (distractors). Tokens are used at most once.
- `highlight`: concatenate every segment's `text` in order to render the passage; only `selectable` segments are clickable.

Union types:
```ts
type QuestionOptions  = McqOptions | SataOptions | MatrixOptions | BowtieOptions | DragDropOptions | HighlightOptions;
type QuestionAnswer   = McqAnswer  | SataAnswer  | MatrixAnswer  | BowtieAnswer  | DragDropAnswer  | HighlightAnswer;
type QuestionResponse = McqResponse | SataResponse | MatrixResponse | BowtieResponse | DragDropResponse | HighlightResponse;

type Question = McqQuestion | SataQuestion | MatrixQuestion | BowtieQuestion | DragDropQuestion | HighlightQuestion;
// each = Omit<QuestionRow, "type"|"options"|"answer"> & { type: "<t>"; options: <T>Options; answer: <T>Answer }
type QuestionOf<T extends QuestionType>  // Extract<Question, { type: T }>
type ResponseOf<T extends QuestionType>  // Extract<QuestionResponse, { type: T }>
type DeliverableQuestion                 // Question without answer, rationale, references (distributive)
type ScoreResult = { correct: boolean; partialScore: number };
```
Switch on `question.type` and TS narrows `options`/`answer` for you.

## Validation — `src/lib/exam/schemas.ts`

```ts
safeParseQuestion(row: QuestionRow): { ok: true; question: Question } | { ok: false; error: string }
parseQuestion(row: QuestionRow): Question                 // throws on invalid
parseResponse(input: unknown): QuestionResponse | null    // validate browser/form input before scoring
parseCaseScenario(input: unknown): CaseScenario | null
toDeliverable(question: Question): DeliverableQuestion   // strip key before sending to the client
questionResponseSchema, caseScenarioSchema                // zod schemas, if you need them directly
```
`safeParseQuestion` also cross-checks the key (every answer id exists in options, every matrix row / drag target keyed, bowtie counts match).

## Scoring — `src/lib/exam/scoring.ts` (pure, isomorphic)

```ts
scoreResponse(question: Question, response: QuestionResponse): ScoreResult
maxPoints(question: Question): number
```
NCSBN-style rules; `partialScore = points / maxPoints`, `correct = partialScore === 1`:

| type | rule |
| --- | --- |
| mcq | 0/1 |
| sata | +/-: +1 per correct option selected, −1 per incorrect option selected, floor 0 |
| matrix | single-select: 0/1 per row; multi-select: +/- per row (floor 0 per row) |
| bowtie | 0/1 per slot (1 condition + actionCount + parameterCount); picks beyond the slot count are ignored (first N counted) |
| drag_drop | 0/1 per target |
| highlight | +/- (same as sata) |

A response whose `type` differs from the question scores `{ correct: false, partialScore: 0 }`. Duplicate ids in a selection count once.

## Data helpers — `src/lib/exam/queries.ts` (server only)

Every helper takes a typed Supabase client first:
```ts
import { createClient } from "@/lib/supabase/server";
const supabase = await createClient();                 // cookie-authenticated, RLS as the user
const { data: { user } } = await supabase.auth.getUser();
```
Errors: not-found → `null` / `[]`; any database error → `throw new Error("<helper>: <message>")` (except `insertWaitlist`, which never throws). `userId` must be the signed-in user's id or RLS rejects the write.

```ts
type Client = SupabaseClient<Database>;

getExamBySlug(supabase: Client, slug?: string /* default "nclex-rn" */): Promise<ExamRow | null>
getExamCategories(supabase: Client, examId: string): Promise<ExamCategoryRow[]>          // ordered by sort_order

getLiveQuestionsByCategory(supabase: Client, filter: {
  categoryId: string;
  limit?: number;              // default 20
  excludeIds?: string[];
  types?: QuestionType[];
  includeCaseItems?: boolean;  // default false (standalone items only)
}): Promise<Question[]>        // ordered by created_at — shuffle/select in your engine; invalid rows are skipped + logged
getLiveQuestion(supabase: Client, questionId: string): Promise<Question | null>
getCaseStudy(supabase: Client, caseStudyId: string):
  Promise<{ caseStudy: CaseStudyRow; questions: Question[] } | null>                     // questions by case_position

recordAttempt(supabase: Client, input: {
  userId: string; question: Question; response: QuestionResponse;
  sessionId?: string | null; timeMs?: number | null;
}): Promise<{ attempt: AttemptRow; score: ScoreResult }>                                  // scores with scoreResponse, inserts

getCategoryMastery(supabase: Client, userId: string): Promise<CategoryMasteryRow[]>
upsertCategoryMastery(supabase: Client, input: {
  userId: string; categoryId: string; ability: number; uncertainty: number; attemptsCount: number;
}): Promise<CategoryMasteryRow>

getExamProfile(supabase: Client, userId: string): Promise<ExamProfileRow | null>
setExamProfile(supabase: Client, input: {
  userId: string; examId: string;
  examDate?: string | null; minutesPerDay?: number | null; countryCode?: string | null;  // omitted = unchanged
}): Promise<ExamProfileRow>                                                               // upsert; country upper-cased

getActiveEntitlement(supabase: Client, userId: string, now?: Date): Promise<EntitlementRow | null>  // longest-lasting active
getCurrentPlan(supabase: Client, userId: string): Promise<PlanTier>                       // "free" if none

insertWaitlist(supabase: Client, input: {
  email: string; countryCode?: string | null; examDate?: string | null; source?: string | null;
}): Promise<{ ok: true; alreadyJoined: boolean } | { ok: false; error: "invalid_email" | "invalid_country" | "unknown" }>
```
`insertWaitlist` works without a signed-in user (anon key) — call it from a server action with the normal server client.

Typical answer flow (server action):
```ts
const response = parseResponse(JSON.parse(String(formData.get("response"))));
const question = await getLiveQuestion(supabase, questionId);
if (!response || !question) return { error: "Invalid" };
const { score } = await recordAttempt(supabase, { userId: user.id, question, response, sessionId, timeMs });
```

## Constants — `src/lib/exam/constants.ts`

```ts
NCLEX_RN_SLUG = "nclex-rn"
NCLEX_RN_EXAM_ID = "a0000000-0000-4000-8000-000000000001"
NCLEX_RN_CATEGORIES: readonly { id; slug; name; weight }[]   // the 8 rows above
type NclexCategorySlug
PAID_PLANS = ["pass_30", "pass_90", "pass_180"]
PLAN_DURATION_DAYS = { pass_30: 30, pass_90: 90, pass_180: 180 }
QUESTION_TYPES  // exported from @/types/exam
```

## Sample content (`supabase/seed/nclex_sample.sql`)

- 40 live questions, 5 per category: 16 mcq, 7 sata, 5 matrix (1 multi-select), 2 bowtie, 5 drag_drop (3 order, 2 cloze), 5 highlight.
- 1 case study `e0000000-0000-4000-8000-000000000001` ("Older adult with a urinary tract infection and new confusion", sepsis) with 3 items (highlight → matrix → bowtie), all in Physiological Adaptation, `case_position` 1–3.
- Question ids `d0000000-0000-4000-8000-000000000001` … `…000000000040`.
- `difficulty` values are rough guesses in [-1, 1]; `discrimination` = 1.
- **Placeholder content pending nurse review.** Original, not copied from NCSBN or any commercial bank, but not yet RN-reviewed. Do not market as reviewed content.

## Applying locally

```bash
psql "$DATABASE_URL" -f supabase/migrations/0003_exam_prep.sql
psql "$DATABASE_URL" -f supabase/seed/nclex_sample.sql
```
(or paste both into the Supabase SQL editor, in that order). To make someone content staff:
`insert into public.staff_roles (user_id, role) values ('<uuid>', 'editor');`
