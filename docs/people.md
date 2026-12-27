# Messages, reviews, deleted accounts and the public pages

Needs `supabase/migrations/0012_trust_and_groups.sql`. Before it has run, the pages open and say that saving didn't work.

| What | Where |
| --- | --- |
| **Messages** from `/contact` | Supabase → Table Editor → `support_messages`. Answer by email, then tick `done`. `user_id` is empty when nobody was signed in: then anyone could have typed that address, so compare it with the payment in Paddle before refunding. Nothing deletes messages by itself; delete the rows of people who ask. |
| **Reviews** from `/passed` | Table Editor → `reviews`. Tick `approved` to show one on the home page (within 10 minutes). Only rows with `may_publish` can appear. A review that is changed has to be approved again. |

Optional variables in Vercel:

| Name | Notes |
| --- | --- |
| `SUPPORT_EMAIL` | Shown on `/contact`. With Resend set up ([reminders.md](reminders.md)), every message is also emailed there. |
| `SITE_URL` | The address in shared links, the sitemap and search results. Only needed when it differs from Vercel's production domain. |

**Deleting an account** (Settings → Delete account) removes the user, and with it every row that refers to the user (`on delete cascade`), their uploads and their waitlist entry. Messages stay without the link to the account. **A new table with user data needs `on delete cascade`,** or deletion fails. Paddle keeps its own records.

**Privacy, terms and refunds** are in `src/app/{privacy,terms,refunds}`. They describe what the code does: when a feature stores or sends something new, change the privacy page and the date in `src/components/public/legal-page.tsx`. A lawyer has not read them.

**Search engines:** `/sitemap.xml` lists the public pages and one page for each of the 228 official questions. After connecting the final domain, add the site in Google Search Console and submit that address.

**Questions to print:** `public/pdf/` has a PDF for each test, linked on `/civics-questions`. They are free and hold only the USCIS questions, answers and notes. Names of people in office are left out, with a line to write them on, because paper can't be corrected. The site's address is printed on every page and in the QR code: after connecting a domain, run `npx tsx scripts/build-question-pdfs.ts https://the-domain.com` and commit the PDFs.
