-- 0005_exam_grants.sql
-- Supabase no longer grants Data API access to new tables in `public` by default,
-- so tables from 0003 fail with "permission denied for table ..." without these.
-- Grants mirror the RLS policies in 0003/0004; RLS still decides which rows are visible.
-- Safe to run more than once. Any later migration that creates a table needs its own grants.

grant usage on schema public to anon, authenticated, service_role;

-- Public reference data
grant select on public.exams, public.exam_categories to anon, authenticated;

-- Waitlist: sign up only, never readable
grant insert on public.waitlist to anon, authenticated;

-- Content (writes limited to content staff by RLS)
grant select, insert, update on public.questions to authenticated;
grant select, insert, update, delete on public.case_studies to authenticated;
grant select, insert on public.question_reviews to authenticated;
grant select, insert, update on public.question_reports to authenticated;
grant select on public.staff_roles to authenticated;

-- Learner-owned data
grant select, insert, update, delete on
  public.exam_sessions,
  public.category_mastery,
  public.review_queue,
  public.exam_profiles,
  public.exam_results
to authenticated;
grant select, insert on public.attempts, public.readiness_snapshots to authenticated;

-- Organizations
grant select, update on public.organizations to authenticated;
grant select, insert, update, delete on public.org_members to authenticated;

-- Entitlements: read-only for users; the billing webhook writes with service_role
grant select on public.entitlements to authenticated;

-- Trusted server code
grant select, insert, update, delete on
  public.staff_roles, public.exams, public.exam_categories, public.case_studies,
  public.questions, public.question_reviews, public.question_reports,
  public.exam_sessions, public.attempts, public.category_mastery, public.review_queue,
  public.readiness_snapshots, public.exam_profiles, public.exam_results,
  public.organizations, public.org_members, public.entitlements, public.waitlist
to service_role;

-- Helpers called from RLS policies
grant execute on function
  public.is_content_staff(), public.is_org_member(uuid), public.is_org_admin(uuid)
to anon, authenticated, service_role;

-- Make the API pick up the new tables immediately
notify pgrst, 'reload schema';
