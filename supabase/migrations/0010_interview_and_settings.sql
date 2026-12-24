-- StudyOS: mock interview scores, and each learner's state, language and reminder choice.
-- Adds two tables and changes nothing that exists. Safe to run twice. The app works without
-- it, but can't remember these things until it has run.

-- 1. Choices. One row per person.
create table if not exists public.learner_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- Two-letter code of the state, D.C. or territory they live in.
  home_state text check (home_state ~ '^[A-Z]{2}$'),
  -- Language of the extra help. The test itself stays in English.
  language text not null default 'en' check (language in ('en', 'es')),
  email_reminders boolean not null default false,
  -- Written by the server, so nobody gets two emails a day.
  last_reminder_on date,
  updated_at timestamptz not null default now()
);
alter table public.learner_settings enable row level security;
drop policy if exists "learner_settings_own" on public.learner_settings;
create policy "learner_settings_own" on public.learner_settings
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.learner_settings from anon, authenticated;
grant select on public.learner_settings to authenticated;
grant insert (user_id, home_state, language, email_reminders, updated_at),
      update (user_id, home_state, language, email_reminders, updated_at)
  on public.learner_settings to authenticated;
grant select, insert, update, delete on public.learner_settings to service_role;
create index if not exists learner_settings_reminders_idx
  on public.learner_settings (user_id) where email_reminders;

-- 2. Mock interviews: the scores only. What people say about their own application is never stored.
create table if not exists public.mock_interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id),
  -- The civics questions of this interview, in the practice session that holds the answers.
  session_id uuid references public.exam_sessions(id) on delete set null,
  scores jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists mock_interviews_user_idx on public.mock_interviews (user_id, created_at desc);
alter table public.mock_interviews enable row level security;
drop policy if exists "mock_interviews_own" on public.mock_interviews;
create policy "mock_interviews_own" on public.mock_interviews
  for select using (user_id = (select auth.uid()));
revoke all on public.mock_interviews from anon, authenticated;
grant select on public.mock_interviews to authenticated;
grant select, insert, update, delete on public.mock_interviews to service_role;

notify pgrst, 'reload schema';
