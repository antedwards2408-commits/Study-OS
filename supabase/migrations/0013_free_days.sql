-- PassN400: everything is free for everyone through December 30, 2026 (Pacific time).
-- Every account gets a pass that ends by itself; new accounts get one when they sign up.
-- The paywall stays as it is and is back when the passes end. Safe to run twice.
-- The date is also in src/lib/billing/free-days.ts, for what the site says. Keep them equal.

create or replace function public.free_days_end()
returns timestamptz
language sql
immutable
set search_path = ''
as $$ select timestamptz '2026-12-31 08:00:00+00' $$;

-- Somebody signs up during the free days.
create or replace function public.give_free_days()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if now() < public.free_days_end() then
    insert into public.entitlements (user_id, plan, source, external_ref, ends_at)
    values (new.id, 'pass_180', 'promo', 'free-days-2026-12:' || new.id, public.free_days_end())
    on conflict do nothing;
  end if;
  return new;
exception when others then
  -- A free pass must never stop somebody from signing up.
  raise warning 'give_free_days: %', sqlerrm;
  return new;
end;
$$;
revoke all on function public.give_free_days() from public, anon, authenticated;
revoke all on function public.free_days_end() from public, anon, authenticated;

drop trigger if exists on_auth_user_free_days on auth.users;
create trigger on_auth_user_free_days
  after insert on auth.users
  for each row execute function public.give_free_days();

-- Everybody who has an account already.
insert into public.entitlements (user_id, plan, source, external_ref, ends_at)
select u.id, 'pass_180', 'promo', 'free-days-2026-12:' || u.id, public.free_days_end()
from auth.users u
where now() < public.free_days_end()
on conflict do nothing;

-- How many accounts have the free pass now.
select count(*) as free_passes, max(ends_at) as they_end from public.entitlements where source = 'promo';
