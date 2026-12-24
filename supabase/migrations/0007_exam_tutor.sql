-- 0007_exam_tutor.sql
-- Lets the tutor save chats that don't belong to a course. Run BEFORE deploying the
-- app version that ships with this file; the older version keeps working after it.
-- Also gives one exam category its name from the 2026 NCLEX-RN test plan.
-- Deletes nothing. Safe to run more than once.

alter table public.chat_messages alter column course_id drop not null;

create index if not exists chat_messages_tutor_idx
  on public.chat_messages (user_id, created_at desc)
  where course_id is null;

update public.exam_categories
set name = 'Safety and Infection Prevention and Control'
where slug = 'safety-infection-control';

notify pgrst, 'reload schema';
