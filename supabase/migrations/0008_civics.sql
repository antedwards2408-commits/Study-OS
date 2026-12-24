-- US citizenship civics test: a new question type and the two exams with their topics.
-- Safe to run more than once. Run this first, on its own, then supabase/seed/civics.sql:
-- Postgres can't use a new enum value in the transaction that adds it.
--
-- The NCLEX-RN exam and everything learners did in it stay in the database. The app no longer
-- shows them.

alter type public.question_type add value if not exists 'short_answer';

-- Ids match src/lib/exam/civics.ts. Both tests are passed with 60% of the answers right, which
-- is ln(0.6 / 0.4) on the ability scale.
insert into public.exams (id, slug, name, passing_ability, min_items, max_items) values
  ('a0000000-0000-4000-8000-000000000002', 'civics-2025', 'US 2025 civics test', 0.405, 20, 20),
  ('a0000000-0000-4000-8000-000000000003', 'civics-2008', 'US 2008 civics test', 0.405, 10, 10)
on conflict (id) do update set
  slug = excluded.slug, name = excluded.name, passing_ability = excluded.passing_ability,
  min_items = excluded.min_items, max_items = excluded.max_items;

-- Weights are each topic's share of the official list.
insert into public.exam_categories (id, exam_id, slug, name, weight, sort_order) values
  ('c0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000002', 'principles', 'Principles of American Government', 0.1172, 1),
  ('c0000000-0000-4000-8000-000000000102', 'a0000000-0000-4000-8000-000000000002', 'system', 'System of Government', 0.3672, 2),
  ('c0000000-0000-4000-8000-000000000103', 'a0000000-0000-4000-8000-000000000002', 'rights', 'Rights and Responsibilities', 0.0781, 3),
  ('c0000000-0000-4000-8000-000000000104', 'a0000000-0000-4000-8000-000000000002', 'colonial', 'Colonial Period and Independence', 0.1328, 4),
  ('c0000000-0000-4000-8000-000000000105', 'a0000000-0000-4000-8000-000000000002', '1800s', '1800s', 0.0781, 5),
  ('c0000000-0000-4000-8000-000000000106', 'a0000000-0000-4000-8000-000000000002', 'recent', 'Recent American History', 0.1484, 6),
  ('c0000000-0000-4000-8000-000000000107', 'a0000000-0000-4000-8000-000000000002', 'symbols', 'Symbols', 0.0469, 7),
  ('c0000000-0000-4000-8000-000000000108', 'a0000000-0000-4000-8000-000000000002', 'holidays', 'Holidays', 0.0313, 8),
  ('c0000000-0000-4000-8000-000000000201', 'a0000000-0000-4000-8000-000000000003', 'principles', 'Principles of American Democracy', 0.12, 1),
  ('c0000000-0000-4000-8000-000000000202', 'a0000000-0000-4000-8000-000000000003', 'system', 'System of Government', 0.35, 2),
  ('c0000000-0000-4000-8000-000000000203', 'a0000000-0000-4000-8000-000000000003', 'rights', 'Rights and Responsibilities', 0.1, 3),
  ('c0000000-0000-4000-8000-000000000204', 'a0000000-0000-4000-8000-000000000003', 'colonial', 'Colonial Period and Independence', 0.13, 4),
  ('c0000000-0000-4000-8000-000000000205', 'a0000000-0000-4000-8000-000000000003', '1800s', '1800s', 0.07, 5),
  ('c0000000-0000-4000-8000-000000000206', 'a0000000-0000-4000-8000-000000000003', 'recent', 'Recent American History', 0.1, 6),
  ('c0000000-0000-4000-8000-000000000207', 'a0000000-0000-4000-8000-000000000003', 'geography', 'Geography', 0.08, 7),
  ('c0000000-0000-4000-8000-000000000208', 'a0000000-0000-4000-8000-000000000003', 'symbols', 'Symbols', 0.03, 8),
  ('c0000000-0000-4000-8000-000000000209', 'a0000000-0000-4000-8000-000000000003', 'holidays', 'Holidays', 0.02, 9)
on conflict (id) do update set
  exam_id = excluded.exam_id, slug = excluded.slug, name = excluded.name,
  weight = excluded.weight, sort_order = excluded.sort_order;
