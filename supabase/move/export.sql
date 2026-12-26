-- Run in the OLD project. Changes nothing. The result is one line to run in the NEW project.
-- It holds everyone's email and scrambled password: paste it only into Supabase, never in a chat.
create or replace function pg_temp.pack(tbl text, filter text) returns jsonb language plpgsql as $$
declare found_rows jsonb;
begin
  -- A table that this project never got is simply empty.
  if to_regclass(tbl) is not null then
    execute format('select jsonb_agg(to_jsonb(t)) from %s t %s', tbl, filter) into found_rows;
  end if;
  return jsonb_build_object('table', tbl, 'rows', coalesce(found_rows, '[]'));
end;
$$;

select 'select move.take_in(''' || translate(encode(convert_to(
  jsonb_agg(pg_temp.pack(tbl, filter) order by n)::text, 'UTF8'), 'base64'), E'\n', '')
  || ''');' as run_this_in_the_new_project
from (values
  (1, 'auth.users', ''),
  (2, 'auth.identities', ''),
  (3, 'public.profiles', ''),
  (4, 'public.staff_roles', ''),
  (5, 'public.organizations', ''),
  (6, 'public.org_members', ''),
  (7, 'public.entitlements', ''),
  (8, 'public.waitlist', ''),
  (9, 'public.exam_profiles', ''),
  (10, 'public.learner_settings', ''),
  (11, 'public.exam_sessions', 'where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008''))'),
  (12, 'public.attempts', 'where question_id in (select id from public.questions where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008'')))
    and (session_id is null or session_id in (select id from public.exam_sessions where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008''))))'),
  (13, 'public.category_mastery', 'where category_id in (select id from public.exam_categories where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008'')))'),
  (14, 'public.review_queue', 'where question_id in (select id from public.questions where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008'')))'),
  (15, 'public.readiness_snapshots', 'where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008''))'),
  (16, 'public.exam_results', 'where exam_id in (select id from public.exams where slug in (''civics-2025'', ''civics-2008''))'),
  (17, 'public.mock_interviews', ''),
  (18, 'public.word_progress', ''),
  (19, 'public.chat_messages', 'where course_id is null'),
  (20, 'public.ai_usage', ''),
  (21, 'public.reviews', ''),
  (22, 'public.support_messages', '')
) as parts(n, tbl, filter);
