# Moving the database to another region

Supabase can't change a project's region, so the site moves into a new project.

1. Make a project in the region closest to the Vercel functions (`iad1` is East US, North Virginia).
2. New project, SQL Editor: run the output of `bash scripts/build-move-setup.sh`. It ends with 228 questions.
3. New project, Authentication: copy the settings by hand (URL configuration, sign-in providers, sender email, email templates).
4. Old project: run `supabase/move/export.sql`. Run its one-line result in the new project. This can be repeated until someone signs up in the new one.
5. Vercel: put in the new `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the publishable key) and `SUPABASE_SERVICE_ROLE_KEY` (the secret key), and redeploy.
6. When all is well, in the new project: `drop schema move cascade;`. Pause the old project later.

Passwords and purchases move along. Everyone has to sign in once more. Old nursing practice history and uploaded course files stay in the old project.
