# Keeping the site fast

The database is the slowest part of a page: every question to it is a trip across the internet, and trips one after another add up.

- **Region.** The site's functions must run in the Vercel region closest to the Supabase project (`regions` in `vercel.json`). Each trip takes a few milliseconds then, and 100 to 400 when they are on different continents.
- **Ask together.** `readWithFullAccess` (`lib/billing/gate.ts`) starts a page's own reads while access is still being checked. Use `Promise.all` for what doesn't depend on each other. `createClient` and `getExamProfile` are kept for the whole page, so asking twice costs nothing.
- **Official questions** come from `lib/exam/live-questions.ts`, which keeps them for five minutes. A change made with SQL shows after that time, up to ten minutes later.
- **Session tokens** are checked in `lib/supabase/claims.ts` and trusted for a minute. Actions that change an account or money still use `auth.getUser()`.
- **Languages.** Client components get their texts from a file per language that the browser keeps (`components/i18n/lang-provider.tsx`). Never pass a whole dictionary or help file as a prop: it would be inside every page.
