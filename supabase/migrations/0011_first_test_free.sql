-- StudyOS: without full access, only practice test 1 can be answered, as often as people like.
-- Replaces the monthly limit of 0009; the trigger from 0006 that calls this function stays.
-- Safe to run twice. "Practice test 1" must match isFreeTest in src/lib/exam/exam-sets.ts.

create or replace function public.enforce_free_question_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.entitlements e
    where e.user_id = new.user_id and e.plan <> 'free'
      and e.starts_at <= now() and (e.ends_at is null or e.ends_at > now())
  ) then
    return new;
  end if;
  -- Only the server writes sessions (0006), so nobody can call another test "number 1".
  if exists (
    select 1 from public.exam_sessions s
    where s.id = new.session_id and s.user_id = new.user_id and s.mode = 'simulation'
      and s.result -> 'exam' ->> 'format' = 'standard'
      and s.result -> 'exam' ->> 'number' = '1'
  ) then
    return new;
  end if;
  raise exception 'free_limit_reached';
end;
$$;
