-- 5. Moving house: takes in what supabase/move/export.sql made in the old project.
-- Can be run again until people start using the new project; then it refuses, so nothing is lost.
create schema if not exists move;
revoke all on schema move from public;

create or replace function move.take_in(packed text) returns text
language plpgsql set search_path = '' as $$
declare
  data jsonb := convert_from(decode(packed, 'base64'), 'UTF8')::jsonb;
  part jsonb;
  target regclass;
  cols text;
  wanted bigint;
  n bigint;
  report text := 'All copied.';
begin
  if exists (
    select 1 from auth.users u
    where not exists (
      select 1 from jsonb_array_elements(data #> '{0,rows}') o where (o ->> 'id')::uuid = u.id
    )
  ) then
    raise exception 'Stopped, nothing changed: the new project already has an account that the old one does not have.';
  end if;

  -- Children first; deleting an account takes most of its rows along.
  for part in select value from jsonb_array_elements(data) with ordinality order by ordinality desc loop
    execute format('delete from %s', (part ->> 'table')::regclass);
  end loop;

  for part in select value from jsonb_array_elements(data) with ordinality order by ordinality loop
    target := (part ->> 'table')::regclass;
    -- A new account gets a profile by itself; the real one comes next.
    if target = 'public.profiles'::regclass then delete from public.profiles; end if;
    -- Columns that both projects have and that the database doesn't fill in itself.
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into cols
    from pg_catalog.pg_attribute a
    where a.attrelid = target and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
      and (part #> '{rows,0}') ? a.attname::text;
    wanted := jsonb_array_length(part -> 'rows');
    n := 0;
    if wanted > 0 then
      -- The limit on free questions must not count old answers again.
      if target = 'public.attempts'::regclass then
        alter table public.attempts disable trigger attempts_free_limit;
      end if;
      execute format('insert into %s (%s) select %s from jsonb_populate_recordset(null::%s, $1)', target, cols, cols, target)
        using part -> 'rows';
      get diagnostics n = row_count;
      if target = 'public.attempts'::regclass then
        alter table public.attempts enable trigger attempts_free_limit;
      end if;
    end if;
    if n <> wanted then raise exception '% has % rows instead of %', target, n, wanted; end if;
    if n > 0 then report := report || format(' %s: %s.', replace(target::text, 'public.', ''), n); end if;
  end loop;
  return report;
end;
$$;
revoke all on function move.take_in(text) from public;

-- 6. Check
select 'New database is ready' as result,
  (select count(*) from public.questions where status = 'live') as questions,
  (select count(*) from pg_catalog.pg_tables where schemaname = 'public' and rowsecurity) as protected_tables;
