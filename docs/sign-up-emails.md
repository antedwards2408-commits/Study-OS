# Sign-up emails

Supabase sends the confirmation email. Two settings under **Authentication → URL Configuration** decide where its link leads:

| Setting | Value |
| --- | --- |
| Site URL | `https://study-os-phi-eight.vercel.app` (or your own domain) |
| Redirect URLs | `https://study-os-phi-eight.vercel.app/**` |

The Site URL must be the public address. The long addresses Vercel makes for each deployment ask visitors to sign in to Vercel.

- The link leads to `/auth/callback?from=email`. In the browser that signed up it also signs the person in. On another device it confirms the address and leads to the sign-in form, which says so.
- Without the redirect URL, Supabase uses the Site URL. `src/proxy.ts` passes those visits on to the callback.
- Someone who signs up with an address that already has a confirmed account gets no email from Supabase; the form tells them to sign in.
