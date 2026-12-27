-- PassN400: the free days last through January 15, 2027 (Pacific time) instead of December 30, 2026.
-- Needs 0013. The paywall is back by itself after that. Safe to run twice.
-- The date is also in src/lib/billing/free-days.ts, for what the site says. Keep them equal.

-- New accounts get a pass with this end.
create or replace function public.free_days_end()
returns timestamptz
language sql
immutable
set search_path = ''
as $$ select timestamptz '2027-01-16 08:00:00+00' $$;
revoke all on function public.free_days_end() from public, anon, authenticated;

-- Everybody who has the free pass already. Paid and group access is not touched.
update public.entitlements
set ends_at = public.free_days_end()
where source = 'promo'
  and external_ref like 'free-days-2026-12:%'
  and ends_at < public.free_days_end();

-- Anybody who has no free pass yet.
insert into public.entitlements (user_id, plan, source, external_ref, ends_at)
select u.id, 'pass_180', 'promo', 'free-days-2026-12:' || u.id, public.free_days_end()
from auth.users u
where now() < public.free_days_end()
on conflict do nothing;

-- Accounts, accounts with the free pass, and when the passes end. The two counts should be equal.
select
  (select count(*) from auth.users) as accounts,
  count(*) as free_passes,
  min(ends_at) as first_end,
  max(ends_at) as last_end
from public.entitlements
where source = 'promo';
