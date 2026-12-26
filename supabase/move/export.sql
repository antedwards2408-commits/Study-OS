-- Run in the OLD project. Only reads. The result is one line to run in the NEW project.
-- It holds everyone's email and scrambled password: paste it only into Supabase, never in a chat.
with civics as (
  select id from public.exams where slug in ('civics-2025', 'civics-2008')
), parts(n, tbl, rows) as (
  select 1, 'auth.users', (select jsonb_agg(to_jsonb(t)) from auth.users t)
  union all select 2, 'auth.identities', (select jsonb_agg(to_jsonb(t)) from auth.identities t)
  union all select 3, 'public.profiles', (select jsonb_agg(to_jsonb(t)) from public.profiles t)
  union all select 4, 'public.staff_roles', (select jsonb_agg(to_jsonb(t)) from public.staff_roles t)
  union all select 5, 'public.organizations', (select jsonb_agg(to_jsonb(t)) from public.organizations t)
  union all select 6, 'public.org_members', (select jsonb_agg(to_jsonb(t)) from public.org_members t)
  union all select 7, 'public.entitlements', (select jsonb_agg(to_jsonb(t)) from public.entitlements t)
  union all select 8, 'public.waitlist', (select jsonb_agg(to_jsonb(t)) from public.waitlist t)
  union all select 9, 'public.exam_profiles', (select jsonb_agg(to_jsonb(t)) from public.exam_profiles t)
  union all select 10, 'public.learner_settings', (select jsonb_agg(to_jsonb(t)) from public.learner_settings t)
  union all select 11, 'public.exam_sessions', (select jsonb_agg(to_jsonb(t)) from public.exam_sessions t where exam_id in (select id from civics))
  union all select 12, 'public.attempts', (select jsonb_agg(to_jsonb(t)) from public.attempts t
    where question_id in (select id from public.questions where exam_id in (select id from civics))
      and (session_id is null or session_id in (select id from public.exam_sessions where exam_id in (select id from civics))))
  union all select 13, 'public.category_mastery', (select jsonb_agg(to_jsonb(t)) from public.category_mastery t
    where category_id in (select id from public.exam_categories where exam_id in (select id from civics)))
  union all select 14, 'public.review_queue', (select jsonb_agg(to_jsonb(t)) from public.review_queue t
    where question_id in (select id from public.questions where exam_id in (select id from civics)))
  union all select 15, 'public.readiness_snapshots', (select jsonb_agg(to_jsonb(t)) from public.readiness_snapshots t where exam_id in (select id from civics))
  union all select 16, 'public.exam_results', (select jsonb_agg(to_jsonb(t)) from public.exam_results t where exam_id in (select id from civics))
  union all select 17, 'public.mock_interviews', (select jsonb_agg(to_jsonb(t)) from public.mock_interviews t)
  union all select 18, 'public.word_progress', (select jsonb_agg(to_jsonb(t)) from public.word_progress t)
  union all select 19, 'public.chat_messages', (select jsonb_agg(to_jsonb(t)) from public.chat_messages t where course_id is null)
  union all select 20, 'public.ai_usage', (select jsonb_agg(to_jsonb(t)) from public.ai_usage t)
  union all select 21, 'public.reviews', (select jsonb_agg(to_jsonb(t)) from public.reviews t)
  union all select 22, 'public.support_messages', (select jsonb_agg(to_jsonb(t)) from public.support_messages t)
)
select 'select move.take_in(''' || translate(encode(convert_to(
  jsonb_agg(jsonb_build_object('table', tbl, 'rows', coalesce(rows, '[]')) order by n)::text, 'UTF8'), 'base64'), E'\n', '')
  || ''');' as run_this_in_the_new_project
from parts;
