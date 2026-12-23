-- 0006_security_hardening.sql
-- Run AFTER deploying the app version that ships with this file AND setting
-- SUPABASE_SERVICE_ROLE_KEY on the server. Without that key, exam practice stops working.
-- Safe to run more than once.
--
--   1. Answer keys can only be read by the server, not through the public API.
--   2. Learners can no longer write their own exam sessions, attempts or review cards
--      (deleting sessions or backdating attempts reset the free question limit),
--      and parallel requests can't slip past that limit.
--   3. A daily cap on AI requests per person.
--   4. Organization admins can't demote an owner or change the seat count.
--   5. The materials bucket only accepts PDFs up to 25 MB.

begin;

-- 1. Questions: only the columns the app needs to pick items. RLS still applies.
--    Content staff edit questions in the Supabase dashboard.
revoke all on public.questions, public.case_studies from anon, authenticated;
grant select (id, exam_id, category_id, case_study_id, case_position, type,
              difficulty, discrimination, status, version)
  on public.questions to authenticated;

-- 2. Read-only for learners; the server writes with the service role.
revoke all on public.exam_sessions, public.attempts, public.review_queue from anon, authenticated;
grant select on public.exam_sessions, public.attempts, public.review_queue to authenticated;

-- The app checks the free limit first; this stops answers sent at the same moment from all
-- passing that check. 50 must match FREE_MONTHLY_QUESTION_LIMIT in src/lib/billing/pricing.ts.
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
  ) >= 50 then
    raise exception 'free_limit_reached';
  end if;
  return new;
end;
$$;
drop trigger if exists attempts_free_limit on public.attempts;
create trigger attempts_free_limit before insert on public.attempts
  for each row execute function public.enforce_free_question_limit();

-- 3. AI requests per person per UTC day.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  uses int not null default 0,
  primary key (user_id, day)
);
-- No policies on purpose: only take_ai_use() and the service role touch it.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Counts one AI request for the caller. False once they have used p_limit today.
create or replace function public.take_ai_use(p_limit int)
returns boolean
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null or p_limit < 1 then
    return false;
  end if;
  insert into public.ai_usage as u (user_id, day, uses)
  values (auth.uid(), (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update
    set uses = u.uses + 1
    where u.uses < p_limit;
  return found;
end;
$$;
revoke all on function public.take_ai_use(int) from public, anon;
grant execute on function public.take_ai_use(int) to authenticated;

-- 4. Organizations
drop policy if exists "org_members_update_admin" on public.org_members;
create policy "org_members_update_admin" on public.org_members
  for update using (public.is_org_admin(org_id) and role <> 'owner')
  with check (public.is_org_admin(org_id) and role <> 'owner');
revoke all on public.organizations from anon, authenticated;
grant select, update (name, slug) on public.organizations to authenticated;

-- 5. Uploads
update storage.buckets
set file_size_limit = 25 * 1024 * 1024,
    allowed_mime_types = array['application/pdf']
where id = 'materials';

commit;

notify pgrst, 'reload schema';
