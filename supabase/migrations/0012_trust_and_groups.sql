-- PassN400: messages to us, "I passed" reviews, N-400 word cards, and group access.
-- Safe to run twice. The site works without it, but these four things can't save anything
-- until it has run.

-- 1. Messages from the contact page. Read them in Table Editor > support_messages.
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the account goes, so a refund that was asked for still gets paid.
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (char_length(email) <= 254),
  topic text not null check (topic in ('question', 'refund', 'group', 'problem')),
  message text not null check (char_length(message) between 1 and 4000),
  -- Tick this once you have answered.
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists support_messages_created_idx on public.support_messages (created_at desc);
alter table public.support_messages enable row level security;
revoke all on public.support_messages from anon, authenticated;
grant select, insert, update, delete on public.support_messages to service_role;

-- 2. Reviews from people who passed the real test. Tick "approved" to show one on the home page.
create table if not exists public.reviews (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  home_state text check (home_state ~ '^[A-Z]{2}$'),
  message text not null default '' check (char_length(message) <= 500),
  -- They said we may show it. Without this it never appears, approved or not.
  may_publish boolean not null default false,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
revoke all on public.reviews from anon, authenticated;
grant select, insert, update, delete on public.reviews to service_role;

-- 3. Which N-400 words a learner knows.
create table if not exists public.word_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null check (char_length(word) <= 60),
  known boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, word)
);
alter table public.word_progress enable row level security;
drop policy if exists "word_progress_own" on public.word_progress;
create policy "word_progress_own" on public.word_progress
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.word_progress from anon, authenticated;
grant select, insert, update on public.word_progress to authenticated;
grant select, insert, update, delete on public.word_progress to service_role;

-- 4. Groups: one payment, a number of places, one link to join. Uses the organizations tables
-- from 0003, which nothing used until now. Only the server reads and writes them.
alter table public.organizations add column if not exists join_code text;
-- The Paddle transaction that paid for it.
alter table public.organizations add column if not exists external_ref text;
-- Set when it was refunded: nobody can join any more.
alter table public.organizations add column if not exists closed_at timestamptz;
create unique index if not exists organizations_join_code_key on public.organizations (join_code);
create unique index if not exists organizations_external_ref_key on public.organizations (external_ref);
create index if not exists entitlements_org_idx on public.entitlements (org_id) where org_id is not null;
revoke all on public.organizations, public.org_members from anon, authenticated;
grant select, insert, update, delete on public.organizations, public.org_members to service_role;

-- Gives one person a place. Answers 'joined', 'already', 'full' or 'closed'.
create or replace function public.join_group(p_code text, p_user uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  org public.organizations%rowtype;
begin
  -- Locked, so two people can't take the last place.
  select * into org from public.organizations where join_code = p_code for update;
  if not found or org.closed_at is not null then
    return 'closed';
  end if;
  if exists (
    select 1 from public.entitlements e
    where e.user_id = p_user and e.plan <> 'free' and e.starts_at <= now() and e.ends_at is null
  ) then
    return 'already';
  end if;
  if (
    select count(*) from public.entitlements e
    where e.org_id = org.id and (e.ends_at is null or e.ends_at > now())
  ) >= org.seats then
    return 'full';
  end if;
  insert into public.entitlements (user_id, plan, source, org_id)
  values (p_user, 'pass_180', 'agency', org.id);
  insert into public.org_members (org_id, user_id) values (org.id, p_user) on conflict do nothing;
  return 'joined';
end;
$$;
revoke all on function public.join_group(text, uuid) from public, anon, authenticated;
grant execute on function public.join_group(text, uuid) to service_role;

notify pgrst, 'reload schema';
