-- NCLEX exam-prep data foundation.
--
-- Contract for app code: docs/exam-prep-contract.md (keep it in sync with this
-- file and src/types/exam.ts).
--
-- Access model
--   * Reference data (exams, exam_categories) is readable by everyone.
--   * Question content (questions, case_studies) is readable by authenticated
--     users only when the question is 'live'. Content staff (staff_roles) can
--     read and write every status.
--   * Every user-owned table is restricted to auth.uid() = user_id.
--   * Billing-controlled tables (entitlements, organizations) are written by the
--     service role only (webhooks / admin tooling); users can read their own.
--   * waitlist accepts inserts from anon + authenticated and exposes no reads.

-- ============================================================================
-- helpers
-- ============================================================================
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- enums
-- ============================================================================
create type public.question_type as enum
  ('mcq', 'sata', 'matrix', 'bowtie', 'drag_drop', 'highlight');
create type public.question_status as enum ('draft', 'review', 'live', 'retired');
create type public.exam_session_mode as enum ('diagnostic', 'daily', 'simulation', 'practice');
create type public.review_decision as enum ('approve', 'request_changes', 'reject');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.review_card_state as enum ('new', 'learning', 'review', 'relearning');
create type public.plan_tier as enum ('free', 'pass_30', 'pass_90', 'pass_180');
create type public.entitlement_source as enum ('consumer', 'agency', 'promo');
create type public.org_role as enum ('owner', 'admin', 'member');
create type public.staff_role as enum ('reviewer', 'editor', 'admin');

-- ============================================================================
-- staff_roles (content team; managed by service role only)
-- ============================================================================
create table public.staff_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.staff_role not null,
  created_at timestamptz not null default now()
);

alter table public.staff_roles enable row level security;
create policy "staff_roles_select_own" on public.staff_roles
  for select using (auth.uid() = user_id);

-- security definer so policies on other tables can call it without recursion
create or replace function public.is_content_staff()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (select 1 from public.staff_roles where user_id = auth.uid());
$$;

-- ============================================================================
-- exams + exam_categories (reference data)
-- ============================================================================
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  -- passing standard on the logit (ability) scale
  passing_ability numeric not null default 0,
  min_items int not null,
  max_items int not null,
  created_at timestamptz not null default now(),
  check (min_items > 0 and max_items >= min_items)
);

alter table public.exams enable row level security;
create policy "exams_select_all" on public.exams for select using (true);

create table public.exam_categories (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  slug text not null,
  name text not null,
  -- share of the exam (0..1); weights for one exam sum to ~1
  weight numeric not null check (weight >= 0 and weight <= 1),
  sort_order int not null default 0,
  unique (exam_id, slug)
);

create index exam_categories_exam_id_idx on public.exam_categories(exam_id);

alter table public.exam_categories enable row level security;
create policy "exam_categories_select_all" on public.exam_categories for select using (true);

-- Seed: NCLEX-RN with fixed ids so app code and seeds can reference them.
-- Passing standard 0.00 logits; 85-150 items (2023 NGN test plan).
insert into public.exams (id, slug, name, passing_ability, min_items, max_items)
values ('a0000000-0000-4000-8000-000000000001', 'nclex-rn', 'NCLEX-RN', 0.00, 85, 150)
on conflict (slug) do nothing;

insert into public.exam_categories (id, exam_id, slug, name, weight, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'management-of-care',          'Management of Care',                       0.18, 1),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'safety-infection-control',    'Safety and Infection Control',             0.13, 2),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'health-promotion-maintenance','Health Promotion and Maintenance',         0.09, 3),
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'psychosocial-integrity',      'Psychosocial Integrity',                   0.09, 4),
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001', 'basic-care-comfort',          'Basic Care and Comfort',                   0.09, 5),
  ('c0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001', 'pharmacological-parenteral',  'Pharmacological and Parenteral Therapies', 0.16, 6),
  ('c0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000001', 'reduction-of-risk-potential', 'Reduction of Risk Potential',              0.12, 7),
  ('c0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000001', 'physiological-adaptation',    'Physiological Adaptation',                 0.14, 8)
on conflict (exam_id, slug) do nothing;

-- ============================================================================
-- case_studies (NGN unfolding cases; questions point at them)
-- ============================================================================
create table public.case_studies (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  title text not null,
  -- CaseScenario: { intro: string, tabs: { id, title, body }[] }
  scenario jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index case_studies_exam_id_idx on public.case_studies(exam_id);

create trigger case_studies_touch_updated_at
  before update on public.case_studies
  for each row execute procedure public.touch_updated_at();

-- ============================================================================
-- questions
-- ============================================================================
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  category_id uuid not null references public.exam_categories(id) on delete restrict,
  case_study_id uuid references public.case_studies(id) on delete set null,
  -- 1-based position inside the case study (null for standalone items)
  case_position int,
  type public.question_type not null,
  stem text not null,
  -- shape depends on `type`; see QuestionOptions / QuestionAnswer in src/types/exam.ts
  options jsonb not null,
  answer jsonb not null,
  rationale text not null default '',
  -- [{ title, url? }]
  "references" jsonb not null default '[]'::jsonb,
  -- IRT 2PL parameters (b on the logit scale, a > 0)
  difficulty numeric not null default 0,
  discrimination numeric not null default 1 check (discrimination > 0),
  status public.question_status not null default 'draft',
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index questions_exam_status_idx on public.questions(exam_id, status);
create index questions_category_status_idx on public.questions(category_id, status);
create index questions_case_study_idx on public.questions(case_study_id, case_position)
  where case_study_id is not null;
create index questions_type_idx on public.questions(type);

create trigger questions_touch_updated_at
  before update on public.questions
  for each row execute procedure public.touch_updated_at();

alter table public.questions enable row level security;
create policy "questions_select_live" on public.questions
  for select to authenticated using (status = 'live' or public.is_content_staff());
create policy "questions_insert_staff" on public.questions
  for insert to authenticated with check (public.is_content_staff());
create policy "questions_update_staff" on public.questions
  for update to authenticated using (public.is_content_staff())
  with check (public.is_content_staff());

alter table public.case_studies enable row level security;
create policy "case_studies_select_live" on public.case_studies
  for select to authenticated using (
    public.is_content_staff()
    or exists (
      select 1 from public.questions q
      where q.case_study_id = case_studies.id and q.status = 'live'
    )
  );
create policy "case_studies_write_staff" on public.case_studies
  for all to authenticated using (public.is_content_staff())
  with check (public.is_content_staff());

-- ============================================================================
-- question_reviews (content QA by staff)
-- ============================================================================
create table public.question_reviews (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  question_version int not null,
  decision public.review_decision not null,
  notes text,
  created_at timestamptz not null default now()
);

create index question_reviews_question_id_idx on public.question_reviews(question_id);

alter table public.question_reviews enable row level security;
create policy "question_reviews_select_staff" on public.question_reviews
  for select to authenticated using (public.is_content_staff());
create policy "question_reviews_insert_staff" on public.question_reviews
  for insert to authenticated
  with check (public.is_content_staff() and auth.uid() = reviewer_id);

-- ============================================================================
-- question_reports (learner-flagged problems)
-- ============================================================================
create table public.question_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  reason text not null,
  details text,
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index question_reports_question_id_idx on public.question_reports(question_id);
create index question_reports_status_idx on public.question_reports(status) where status = 'open';
create index question_reports_user_id_idx on public.question_reports(user_id);

alter table public.question_reports enable row level security;
create policy "question_reports_select_own" on public.question_reports
  for select using (auth.uid() = user_id or public.is_content_staff());
create policy "question_reports_insert_own" on public.question_reports
  for insert with check (auth.uid() = user_id);
create policy "question_reports_update_staff" on public.question_reports
  for update to authenticated using (public.is_content_staff())
  with check (public.is_content_staff());

-- ============================================================================
-- exam_sessions
-- ============================================================================
create table public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  mode public.exam_session_mode not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  -- fraction correct 0..1 (sum of partial scores / items); null while in progress
  score numeric,
  -- theta on the logit scale at the end of the session
  ability_estimate numeric,
  -- free-form per-mode summary (e.g. pass/fail call, per-category breakdown)
  result jsonb not null default '{}'::jsonb
);

create index exam_sessions_user_started_idx on public.exam_sessions(user_id, started_at desc);

alter table public.exam_sessions enable row level security;
create policy "exam_sessions_all_own" on public.exam_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- attempts (one row per answered item)
-- ============================================================================
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  session_id uuid references public.exam_sessions(id) on delete cascade,
  response jsonb not null,
  correct boolean not null,
  partial_score numeric not null check (partial_score >= 0 and partial_score <= 1),
  time_ms int check (time_ms is null or time_ms >= 0),
  created_at timestamptz not null default now()
);

create index attempts_user_created_idx on public.attempts(user_id, created_at desc);
create index attempts_user_question_idx on public.attempts(user_id, question_id);
create index attempts_session_idx on public.attempts(session_id) where session_id is not null;

alter table public.attempts enable row level security;
create policy "attempts_select_own" on public.attempts
  for select using (auth.uid() = user_id);
create policy "attempts_insert_own" on public.attempts
  for insert with check (
    auth.uid() = user_id
    and (
      session_id is null
      or exists (
        select 1 from public.exam_sessions s
        where s.id = session_id and s.user_id = auth.uid()
      )
    )
  );
create policy "attempts_delete_own" on public.attempts
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- category_mastery
-- ============================================================================
create table public.category_mastery (
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.exam_categories(id) on delete cascade,
  ability numeric not null default 0,
  uncertainty numeric not null default 1 check (uncertainty >= 0),
  attempts_count int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id)
);

alter table public.category_mastery enable row level security;
create policy "category_mastery_all_own" on public.category_mastery
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- review_queue (FSRS spaced repetition, one card per user x question)
-- ============================================================================
create table public.review_queue (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  due_at timestamptz not null default now(),
  stability numeric not null default 0,
  difficulty numeric not null default 0,
  reps int not null default 0,
  lapses int not null default 0,
  state public.review_card_state not null default 'new',
  last_review_at timestamptz,
  primary key (user_id, question_id)
);

create index review_queue_user_due_idx on public.review_queue(user_id, due_at);

alter table public.review_queue enable row level security;
create policy "review_queue_all_own" on public.review_queue
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- readiness_snapshots (pass-probability history)
-- ============================================================================
create table public.readiness_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  probability numeric not null check (probability >= 0 and probability <= 1),
  low numeric not null check (low >= 0 and low <= 1),
  high numeric not null check (high >= 0 and high <= 1),
  created_at timestamptz not null default now(),
  check (low <= probability and probability <= high)
);

create index readiness_snapshots_user_exam_idx
  on public.readiness_snapshots(user_id, exam_id, created_at desc);

alter table public.readiness_snapshots enable row level security;
create policy "readiness_snapshots_select_own" on public.readiness_snapshots
  for select using (auth.uid() = user_id);
create policy "readiness_snapshots_insert_own" on public.readiness_snapshots
  for insert with check (auth.uid() = user_id);

-- ============================================================================
-- exam_profiles (onboarding answers; one per user)
-- ============================================================================
create table public.exam_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete restrict,
  exam_date date,
  minutes_per_day int check (minutes_per_day is null or minutes_per_day between 0 and 1440),
  -- ISO 3166-1 alpha-2, upper case (e.g. 'PH', 'IN', 'NG')
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger exam_profiles_touch_updated_at
  before update on public.exam_profiles
  for each row execute procedure public.touch_updated_at();

alter table public.exam_profiles enable row level security;
create policy "exam_profiles_all_own" on public.exam_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- exam_results (self-reported real exam outcomes)
-- ============================================================================
create table public.exam_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  exam_date date not null,
  passed boolean not null,
  attempt_number int not null default 1 check (attempt_number >= 1),
  created_at timestamptz not null default now()
);

create index exam_results_user_idx on public.exam_results(user_id, exam_date desc);

alter table public.exam_results enable row level security;
create policy "exam_results_all_own" on public.exam_results
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- organizations + org_members (agencies / schools buying seats)
-- ============================================================================
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  seats int not null default 0 check (seats >= 0),
  created_at timestamptz not null default now()
);

create table public.org_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create index org_members_user_id_idx on public.org_members(user_id);

create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.org_members
    where org_id = p_org_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.org_members
    where org_id = p_org_id and user_id = auth.uid() and role in ('owner', 'admin')
  );
$$;

alter table public.organizations enable row level security;
create policy "organizations_select_member" on public.organizations
  for select using (public.is_org_member(id));
create policy "organizations_update_admin" on public.organizations
  for update using (public.is_org_admin(id)) with check (public.is_org_admin(id));

alter table public.org_members enable row level security;
create policy "org_members_select_member" on public.org_members
  for select using (auth.uid() = user_id or public.is_org_member(org_id));
create policy "org_members_insert_admin" on public.org_members
  for insert with check (public.is_org_admin(org_id) and role <> 'owner');
create policy "org_members_update_admin" on public.org_members
  for update using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id) and role <> 'owner');
create policy "org_members_delete_admin" on public.org_members
  for delete using (public.is_org_admin(org_id) and role <> 'owner');

-- ============================================================================
-- entitlements (paid access; written by service role from billing webhooks)
-- ============================================================================
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan public.plan_tier not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  source public.entitlement_source not null default 'consumer',
  -- id in the external system (payment provider checkout/subscription id, agency contract, promo code)
  external_ref text,
  org_id uuid references public.organizations(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index entitlements_user_window_idx on public.entitlements(user_id, ends_at desc);
create unique index entitlements_source_ref_key on public.entitlements(source, external_ref)
  where external_ref is not null;

alter table public.entitlements enable row level security;
create policy "entitlements_select_own" on public.entitlements
  for select using (auth.uid() = user_id);

-- ============================================================================
-- waitlist (public marketing capture; insert-only for anon)
-- ============================================================================
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and position('@' in email) > 1),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  exam_date date,
  source text,
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;
create policy "waitlist_insert_anyone" on public.waitlist
  for insert to anon, authenticated with check (true);
