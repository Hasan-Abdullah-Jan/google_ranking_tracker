# SimpleRank

**Understand your website. Improve your rankings.**
Simple, AI-assisted SEO monitoring: connect Google Search Console and get a clear dashboard, keyword trends, a site audit, and a ranked list of what to fix next.

## Plan
1. **[docs/BLUEPRINT.md](docs/BLUEPRINT.md)**: the build plan (architecture, data model, Google integration, sync engine, opportunity engine, UX, security, costs, milestones).
2. **[docs/PROMPTS.md](docs/PROMPTS.md)**: AI coding prompts to run in order (Prompts 1–2 are done).
3. **[supabase/](supabase)**: tested database schema, scheduler and DB tests.
4. **[.env.example](.env.example)**: every setting and where it comes from.

## Run it
Requires Node 22+, and Docker for the local Supabase stack.
```bash
npm install
npx supabase start          # local Postgres + Auth + Mailpit; applies supabase/migrations
npx supabase status         # copy the API URL, publishable key and secret key into .env.local
npm run dev
```
`.env.local` needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` (see `.env.example`).
Add `TOKEN_ENCRYPTION_KEY` (any 32 random bytes, base64) and `GSC_FIXTURES=1` to try the Google connection without a
Google Cloud project: "Connect Google Search Console" then attaches a sample account with three properties.
There is no pg_cron locally, so imports wait in the queue: press **Run queue now (dev)** on the site page, or call the
worker like cron does (set `CRON_SECRET` in `.env.local` first):
```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/jobs/run
```
Sign-in emails land in Mailpit at http://127.0.0.1:54324. Without Supabase configured, the landing page and the demo
(http://localhost:3000/demo) still work and everyone is treated as signed out.

After changing the schema, regenerate the types:
```bash
npx supabase gen types typescript --local > lib/supabase/database.types.ts
```

## Check it
```bash
npm run lint && npm run typecheck && npm test && npm run build
```
End-to-end tests (Playwright, desktop 1440px and mobile 375px) run against the production build. The sign-in and onboarding tests
run when `.env.local` points at the local Supabase stack, and are skipped otherwise. Tests tagged `@queue` drain the
shared job queue, so they run one at a time in their own project:
```bash
npx playwright install chromium   # first time only
npm run build && npm run test:e2e
```

## Test the database schema
```bash
psql "$TEST_DB_URL" -q -o /dev/null -v ON_ERROR_STOP=1 \
  -f supabase/tests/00_supabase_stub.sql \
  -f supabase/migrations/20261218000000_init.sql \
  -f supabase/migrations/20261219000000_sync_engine.sql \
  -f supabase/migrations/20261220000000_dashboard.sql \
  -f supabase/migrations/20261221000000_keywords.sql \
  -f supabase/tests/10_security_and_metrics.test.sql \
  -f supabase/tests/20_sync_engine.test.sql \
  -f supabase/tests/30_dashboard.test.sql \
  -f supabase/tests/40_keywords.test.sql
```
Use a throwaway Postgres 15+ database, never production. `supabase/bench/keywords.sql` seeds a 12,000-query site and
times the Keywords page's queries (instructions at the top of the file).

## Go live: Supabase Auth and Vercel
1. **Supabase project** (supabase.com → New project). Run `npx supabase link --project-ref <ref>` then `npx supabase db push`
   to apply the migrations. Copy the project URL, publishable key and secret key from Project Settings → API Keys.
2. **Auth → URL Configuration:** Site URL = your production URL (e.g. `https://simplerank.vercel.app`). Add redirect URLs
   `https://<your-domain>/**` and, for preview deployments, `https://*-<your-team>.vercel.app/**`.
3. **Auth → Email Templates:** paste `supabase/templates/magic-link.html` into *Magic Link* and
   `supabase/templates/confirmation.html` into *Confirm signup*. They link to `/auth/confirm?token_hash=…`, which works
   even when the email opens in another browser, and show a 6-digit code as a fallback.
4. **Custom SMTP (required for real users):** Supabase's built-in email sender allows only a few emails per hour and is
   meant for testing. Add Resend (or any SMTP provider) in Auth → SMTP Settings, then raise the email rate limit.
5. **Google sign-in (optional):** Auth → Providers → Google, using an OAuth client whose authorized redirect URI is
   `https://<project-ref>.supabase.co/auth/v1/callback`. Request only the basic profile scopes; Search Console access is
   asked for separately in onboarding (step 6). While Google is off, the button shows a friendly "use email" message.
   Locally: set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`/`_SECRET` and flip `auth.external.google.enabled` in `supabase/config.jsonc`.
6. **Google Search Console connection:** Google Cloud → enable the *Google Search Console API*, set up the OAuth consent
   screen with the scope `.../auth/webmasters.readonly`, and create an OAuth client (type "Web application") with the
   redirect URIs `http://localhost:3000/api/google/callback` and `https://<your-domain>/api/google/callback`. Set
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY`. Until verification, add yourself as a test user.
7. **Vercel:** import the repo, add the env vars from `.env.example` (at least the three Supabase ones and
   `NEXT_PUBLIC_APP_URL`), deploy, and sign up on the production URL. You should land on `/onboarding`.
8. **Before launch:** replace every `[bracketed]` value in `lib/site-config.ts` (legal name, contact emails, jurisdiction)
   and have a lawyer review `/privacy` and `/terms`.

## Project notes
- **Next.js 16 with Cache Components.** Anything that reads `params`, `searchParams`, cookies or the clock must render inside `<Suspense>`. Read `AGENTS.md` and the docs bundled in `node_modules/next/dist/docs/` before changing routing or data fetching.
- **Design tokens** live in `app/globals.css` (light and dark chosen separately; text colours checked for WCAG AA). Components use semantic classes such as `bg-card`, `text-good` and `text-muted-foreground`, never raw colours.
- **Auth.** `proxy.ts` refreshes the Supabase session on every request and does the optimistic redirect (signed out →
  `/login?next=…`; signed in on `/login` → home). That is only a first gate: pages call `requireUser()` from
  `lib/auth.ts`, and Row Level Security guards every row. `/app` sends a user to their first site or `/onboarding`.
- **Google tokens.** Refresh tokens are encrypted (`lib/crypto.ts`) and live in `google_tokens`, which has no RLS
  policies, so only server code with the secret key can read them. Access tokens are fetched per job and never stored.
  Onboarding never trusts the form: the chosen property must be in the list Google returns for that connection.
- **Sync engine.** `sync_jobs` is the queue; `/api/jobs/run` (Bearer `CRON_SECRET`) claims 3 jobs at a time and stops
  claiming new ones after about 20 s, so every run ends inside its 60 s limit. Failures back off 2, 4, 8 and 16 minutes, then
  fail; revoked Google access fails at once. Each window is replaced by SQL functions in one transaction, so any job can
  safely run again. The pure decisions (date windows, top-N, chunks, retries) live in `lib/jobs/plan.ts`.
- **Plans** come only from `lib/plans.ts`; pricing pages and Billing derive their feature lists from the limits there.
