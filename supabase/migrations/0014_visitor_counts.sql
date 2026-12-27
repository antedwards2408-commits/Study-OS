-- PassN400: how many people come to the site, and how far they get. Only totals per day: no names,
-- addresses, cookies or IP numbers. Look at it in Table Editor -> visitor_report. Safe to run twice.

create table if not exists public.visit_counts (
  day date not null,
  -- 'visit': opened the site. 'quiz': opened the free diagnostic. 'sign_up': opened the sign-up page.
  step text not null check (step in ('visit', 'quiz', 'sign_up')),
  source text not null check (source in ('instagram', 'facebook', 'tiktok', 'youtube', 'whatsapp', 'google', 'other', 'direct')),
  count integer not null default 0,
  primary key (day, step, source)
);
alter table public.visit_counts enable row level security;
revoke all on public.visit_counts from public, anon, authenticated;
grant select, insert, update on public.visit_counts to service_role;

create or replace function public.count_visit(p_step text, p_source text)
returns void
language sql
set search_path = ''
as $$
  insert into public.visit_counts as v (day, step, source, count)
  values ((now() at time zone 'America/New_York')::date, p_step, p_source, 1)
  on conflict (day, step, source) do update set count = v.count + 1;
$$;
revoke all on function public.count_visit(text, text) from public, anon, authenticated;
grant execute on function public.count_visit(text, text) to service_role;

-- One row per day (New York time), newest first.
create or replace view public.visitor_report with (security_invoker = on) as
with counted as (
  select day,
    sum(count) filter (where step = 'visit') as visitors,
    sum(count) filter (where step = 'quiz') as opened_free_quiz,
    sum(count) filter (where step = 'sign_up') as opened_sign_up,
    sum(count) filter (where step = 'visit' and source = 'instagram') as from_instagram,
    sum(count) filter (where step = 'visit' and source = 'facebook') as from_facebook,
    sum(count) filter (where step = 'visit' and source = 'tiktok') as from_tiktok,
    sum(count) filter (where step = 'visit' and source = 'youtube') as from_youtube,
    sum(count) filter (where step = 'visit' and source = 'whatsapp') as from_whatsapp,
    sum(count) filter (where step = 'visit' and source = 'google') as from_google,
    sum(count) filter (where step = 'visit' and source in ('other', 'direct')) as from_elsewhere
  from public.visit_counts group by day
), accounts as (
  select (created_at at time zone 'America/New_York')::date as day,
    count(*) as new_accounts, count(email_confirmed_at) as confirmed_email
  from auth.users group by 1
)
select day,
  coalesce(c.visitors, 0) as visitors,
  coalesce(c.opened_free_quiz, 0) as opened_free_quiz,
  coalesce(c.opened_sign_up, 0) as opened_sign_up,
  coalesce(a.new_accounts, 0) as new_accounts,
  coalesce(a.confirmed_email, 0) as confirmed_email,
  coalesce(c.from_instagram, 0) as from_instagram,
  coalesce(c.from_facebook, 0) as from_facebook,
  coalesce(c.from_tiktok, 0) as from_tiktok,
  coalesce(c.from_youtube, 0) as from_youtube,
  coalesce(c.from_whatsapp, 0) as from_whatsapp,
  coalesce(c.from_google, 0) as from_google,
  coalesce(c.from_elsewhere, 0) as from_elsewhere
from counted c full join accounts a using (day)
order by day desc;
revoke all on public.visitor_report from public, anon, authenticated;

notify pgrst, 'reload schema';
