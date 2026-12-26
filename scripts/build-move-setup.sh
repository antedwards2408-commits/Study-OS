#!/bin/bash
# Makes one file that sets up an empty Supabase project: bash scripts/build-move-setup.sh > setup.sql
set -euo pipefail
cd "$(dirname "$0")/../supabase"
cat <<'SQL'
-- PassN400: sets up a new, empty Supabase project. Run it once, in the NEW project only.
do $$ begin
  if to_regclass('public.profiles') is not null then
    raise exception 'Stopped, nothing changed: this project already has the PassN400 tables. Are you in the new one?';
  end if;
end $$;

-- New projects no longer let the site reach new tables by themselves. Every table below has its
-- own row level security, and the hardening further down takes away what the site must not do.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
SQL
for f in migrations/*.sql seed/civics.sql; do
  printf '\n-- ===== %s =====\n' "$f"
  # All in one go: the later question type is there from the start, and no file commits by itself.
  sed -E '/^(begin|commit);$/d; /^alter type public\.question_type add value/d' "$f" |
    sed -E "/^create type public\.question_type as enum/,/;/ s/\);/, 'short_answer');/"
done
printf '\n'; cat move/import.sql
