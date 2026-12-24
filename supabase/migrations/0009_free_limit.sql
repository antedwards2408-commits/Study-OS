-- StudyOS: the free plan goes from 50 to 10 answered questions a month.
-- Only replaces the function from 0006; the trigger that calls it stays. Safe to run twice.
-- 10 must match FREE_MONTHLY_QUESTION_LIMIT in src/lib/billing/pricing.ts.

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
  -- One answer at a time per person, so each count sees the answers before it.
  perform pg_advisory_xact_lock(hashtextextended('free_limit:' || new.user_id::text, 0));
  if (
    select count(*) from public.attempts a
    where a.user_id = new.user_id
      and a.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
  ) >= 10 then
    raise exception 'free_limit_reached';
  end if;
  return new;
end;
$$;
