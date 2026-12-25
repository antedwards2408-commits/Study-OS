# Reminders

Two kinds. Both are in Settings.

- **Calendar file** (`GET /api/calendar`): a study slot every day at 6 pm until the interview, and the interview day. Works without any setup.
- **Email**: one email a day to people who turned it on and haven't studied in the last 12 hours. Stays hidden until it is set up.

## Turn on email

1. Run `supabase/migrations/0010_interview_and_settings.sql` in Supabase.
2. Make an account at resend.com and add **your own domain** there (a `vercel.app` address can't send email).
3. In Vercel → Settings → Environment Variables, add:

| Name | Value |
| --- | --- |
| `RESEND_API_KEY` | API key from Resend |
| `REMINDER_FROM_EMAIL` | `PassN400 <hello@your-domain.com>` |
| `CRON_SECRET` | any long random text |

   Links in the emails use the production domain Vercel knows. Set `SITE_URL` (for example `https://your-domain.com`) to use another one.

4. Redeploy. The switch appears in Settings. Vercel calls `/api/cron/reminders` every day at 15:00 UTC (`vercel.json`).

`SUPABASE_SERVICE_ROLE_KEY` must be set too. Changing `CRON_SECRET` breaks the unsubscribe links in old emails.

## Code

| File | Purpose |
| --- | --- |
| `src/lib/reminders/calendar.ts` | The calendar file |
| `src/lib/reminders/email.ts` | Email text, Resend call, signed unsubscribe links |
| `src/app/api/cron/reminders/route.ts` | Picks who gets an email |
| `src/app/unsubscribe`, `src/app/api/unsubscribe` | Stops the emails without signing in |
