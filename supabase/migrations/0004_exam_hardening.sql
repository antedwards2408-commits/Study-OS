-- 0004_exam_hardening.sql
-- Hardening on top of 0003_exam_prep.sql:
--   1. Learners can no longer delete their own attempts (deleting them would reset
--      the free-tier monthly question counter).
--   2. At most one attempt per (session, question): the session API relies on this
--      to reject duplicate answers atomically.
--   3. exam_profiles.time_zone (IANA name, e.g. 'Asia/Manila') for day boundaries.

drop policy if exists "attempts_delete_own" on public.attempts;

-- Remove any pre-existing duplicates (keep the earliest attempt) so the index can be built.
delete from public.attempts a
using public.attempts b
where a.session_id is not null
  and a.session_id = b.session_id
  and a.question_id = b.question_id
  and (a.created_at, a.id) > (b.created_at, b.id);

create unique index if not exists attempts_session_question_uniq
  on public.attempts(session_id, question_id)
  where session_id is not null;

alter table public.exam_profiles
  add column if not exists time_zone text;

comment on column public.exam_profiles.time_zone is
  'IANA time zone name (e.g. Asia/Manila); null = unknown, treat as UTC.';
