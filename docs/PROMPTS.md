# SimpleRank: AI Coding Prompts (run in order)

**How to use these prompts:**
- Start every session by pasting **Prompt 0**, then exactly **one** task prompt.
- Don't move to the next prompt until the current one's **Done when** passes on the deployed app.
- Commit after each prompt.
- Section numbers (§) refer to `docs/BLUEPRINT.md`.

---

### Prompt 0: Session primer (paste first, every time)
```
You are a senior full-stack engineer building SimpleRank, an SEO monitoring SaaS.
Before writing code, read docs/BLUEPRINT.md and supabase/migrations/*.sql. They are the spec; follow them exactly.
Non-negotiable rules:
- Next.js App Router, TypeScript strict, Server Components by default, Server Actions for mutations.
- Pages never call Google APIs. Only jobs in lib/jobs/* do (§0.3).
- Browser code uses the Supabase publishable key and RLS. lib/supabase/admin.ts (secret key) is
  `import 'server-only'` and is used only in jobs and route handlers.
- All plan limits come from lib/plans.ts and are enforced on the server.
- Metrics math lives in the SQL functions get_overview / get_keywords. Don't re-implement it in TS.
- Change the schema only through a new migration file, and keep supabase/tests passing.
- Every piece of logic gets Vitest tests. No new dependencies outside §1 without asking me.
- When you finish, list what you did, how to verify it, and anything left undone.
```

### Prompt 1: Scaffold and design system ✅ done
Built with Next.js 16 (Cache Components + Partial Prefetching on). The shell runs on deterministic demo data
(`lib/demo/data.ts`) until Prompts 3–6 replace it with real data. Pages that read params/searchParams render inside
`<Suspense>`, which Cache Components requires.
```
Task: scaffold the app in the repo root, keeping the existing docs/ and supabase/ folders.
- create-next-app (TS, Tailwind, App Router, ESLint), shadcn/ui, lucide-react, Recharts, zod, Vitest, Playwright.
- Folder layout exactly as in §2 (empty stubs are fine).
- Design tokens: Inter, neutral greys plus one accent (indigo), light and dark. Components: KpiCard (value, delta,
  "lower is better" flag that inverts the colour), TrendChart (multi-metric, dashed provisional segment), DataTable,
  FreshnessBadge, EmptyState, OpportunityCard.
- (app)/layout.tsx: sidebar with the §10 items (Competitors and AI Visibility tagged "Soon"); top bar with a site
  switcher placeholder, date range picker (7/28/91 days, 6/12/16 months) and the freshness badge.
Done when: `npm run build` and `npm test` pass and the layout looks polished in both themes at 375 px and 1440 px.
```

### Prompt 2: Supabase, auth and landing page ✅ done
Email sign-in sends one email with a link (`/auth/confirm?token_hash=…`, works across browsers) and a 6-digit code.
`/login` never creates accounts; `/signup` does. `proxy.ts` gates routes, pages re-check with `requireUser()`, and
`/app` routes a user to their first site or `/onboarding`. Real sites show "first sync pending" until Prompt 5.
Verified locally against `supabase start` (Playwright: sign-up → `/onboarding`, link sign-in, sign-out, route guards).
The "on the Vercel URL" check needs a Supabase project and Vercel env vars (README → Go live).
```
Task: wire up Supabase and authentication, and build the public pages.
- Add lib/supabase/{server,browser,admin}.ts using @supabase/ssr, plus session refresh in middleware/proxy
  (whichever the installed Next.js version uses).
- /signup and /login with an email magic link and "Sign in with Google" (Supabase provider, identity only).
- Protect the (app) group. A user with no website goes to /onboarding.
- Landing page per §10 (hero, KNOW/COMPARE/IMPROVE, pricing from lib/plans.ts, FAQ), plus /privacy and /terms.
  The privacy page must include Google API Services User Data Policy (Limited Use) wording (§12).
- Create lib/plans.ts exactly as in §11.
Done when: sign up → land in /onboarding on the Vercel URL; logged-out users can't reach app routes; landing Lighthouse ≥ 95.
```

### Prompt 3: Google connect (OAuth) ✅ done (fixture mode)
Built and tested end to end with `GSC_FIXTURES=1`, where "Connect" attaches a sample Search Console account
(`lib/google/fixtures`) instead of opening Google. Fixture mode is ignored on Vercel production. Tokens are AES-256-GCM
(`v1:` ciphertext only, checked by Playwright). Onboarding queues the 16-month backfill as `sync_jobs` rows; Prompt 4
runs them. Disconnecting pauses websites; reconnecting the same Google account resumes them.
The "connect a real site" check needs a Google Cloud OAuth client (README → Go live, step 6).
```
Task: build the Search Console connection, §4.1–4.2.
- lib/crypto.ts: AES-256-GCM encrypt/decrypt using TOKEN_ENCRYPTION_KEY, format v1:iv:tag:ciphertext (base64).
  Unit-test the round trip and tamper detection.
- lib/google/oauth.ts: buildAuthUrl, exchangeCode, refreshAccessToken (throw TokenRevokedError on invalid_grant), revoke.
- /api/google/connect and /api/google/callback with a state cookie, a check that the granted scopes include
  webmasters.readonly, and upserts of google_connections + google_tokens through the admin client.
- Onboarding steps 1–3 (§10): list sites (hide siteUnverifiedUser, pre-select sc-domain), verify the chosen site on
  the server, insert websites, then brand terms and keyword picks.
- Settings: list connections, reconnect, disconnect (revoke + delete).
Done when: I can connect merjaanglobal.com's Google account and see its property in onboarding, and
google_tokens contains only ciphertext.
```

### Prompt 4: Job queue and data sync ✅ done (fixture mode)
Each sync window is written by one SQL function per table (`20261219000000_sync_engine.sql`), which replaces that
window in a single transaction: idempotent, and readers never see half a window. The backfill is cut to the plan's
history (Free: 90 days, 4 windows; Pro: 16 months, 17 windows). Fixture data is generated, not stored as JSON: it
is deterministic and always ends yesterday. Verified with Playwright through `/api/jobs/run`: Pro imports 480 days,
and two daily syncs leave every row count unchanged. Real sites show import progress and a first summary; the
full dashboard is Prompt 5. Enqueuing `recommendations` and `audit` after the backfill waits for Prompts 6–7.
```
Task: build the sync engine, §5 and §4.3–4.4.
- lib/google/gsc.ts: searchAnalytics() exactly as in §4.3, plus listSites and listSitemaps. GSC_FIXTURES=1 reads
  JSON from lib/google/fixtures instead (generate realistic 16-month fixtures for a small site).
- lib/jobs/runner.ts + /api/jobs/run: Bearer CRON_SECRET (timing-safe), claim_jobs(3), concurrent execution,
  exponential backoff, 45 s budget, maxDuration 60.
- lib/jobs/backfill.ts and daily-sync.ts per the §5.3 algorithm: Pacific-Time dates, provisional flag, top-N queries
  per day plus tracked ones, brand matching, chunked upserts, retention purge, website date fields.
- On website creation, enqueue the backfill (last 28 days first, then 15 monthly jobs).
- An onboarding progress screen that reads sync_jobs ("Importing history… 9/16") and polls every 3 s.
- A dev-only button to run the queue locally.
Done when: merjaanglobal.com has 16 months of data; running daily_sync twice leaves row counts unchanged;
unit tests cover the date windows, top-N selection and brand matching.
```

### Prompt 5: Overview dashboard ✅ done (fixture mode)
Real sites get the full Overview as soon as the first window lands. Totals come from `get_overview`, movers from
the new `get_movers`, both in `20261220000000_dashboard.sql`. The read functions are `security definer` with one
ownership check up front, because RLS checked every row and made them ~20× slower (6 ms vs 123 ms on 28 days). "Last
year" compares with the same weekdays 52 weeks earlier (364 days), only for ranges of 28 days or more, and only when
that period is fully imported; otherwise the page says why. Playwright checks the 28-day KPIs against the fixture's
Search Console totals (within 1%). Opportunities stay an empty state until Prompt 8.
```
Task: build sites/[siteId]/overview, §6 and §10.
- KPIs from rpc('get_overview'). The range ends at websites.latest_data_date, not today. Compare with the previous
  period or the same period last year (toggle).
- TrendChart from search_performance: metric toggle, previous-period overlay, provisional days dashed.
- "Top 3 opportunities" (empty state until Prompt 8) · biggest movers (top 5 up/down by clicks_change from get_keywords).
- Every metric has a plain-English tooltip, e.g. "Average position: where you usually appear. 1–10 = page one."
- Loading skeletons; empty state while the backfill runs.
Done when: for the same 28-day range, clicks, impressions, CTR and position match the Search Console UI within 1%.
```

### Prompt 6: Keywords ✅ done (fixture mode)
`get_keywords` (replaced) and `get_pages` filter, sort and page in SQL and return the total and a 28-day click sparkline
for the visible rows (`20261221000000_keywords.sql`). On a 12,000-query, 480k-row site a page takes 15–110 ms
(`supabase/bench/keywords.sql`). One change from the task: the ★ toggle does NOT write through RLS. The browser could
then skip the plan limit by calling the API itself, so the browser grant on `is_tracked` is revoked and a server action
calls `set_keyword_tracked`, which locks the site row and checks the limit in the same transaction. All view state is in
the URL, and the CSV export uses it to reproduce the view (every page, up to 10,000 rows, formula-safe). The drawer
shows the query's or page's daily chart; "which pages rank for the query" needs query×page data, which isn't stored
(blueprint decision 5), so it waits for the opportunity engine. Starring a keyword doesn't backfill the days it was
outside the daily top N; the plan's top-N already covers small sites.
```
Task: build sites/[siteId]/keywords, §10.
- Queries tab: server-side paging through rpc('get_keywords'), sorting, search, filters (tracked,
  branded/non-branded, position buckets), a 28-day sparkline per row, and a ★ toggle that updates keywords.is_tracked
  directly through RLS and enforces plans.trackedKeywords in a server action.
- Pages tab: the same idea from page_performance (add a get_pages SQL function in a NEW migration and extend
  supabase/tests for it).
- Row drawer: daily clicks/position chart for the query.
- CSV export of the current view.
Done when: 10k+ queries stay fast (<300 ms per page server time), tracking limits hold, and tests pass.
```

### Prompt 7: Website audit
```
Task: build the audit, §8.
- lib/audit/ssrf.ts: URL/IP guard with exhaustive unit tests (private ranges, IPv6, redirects to private IPs).
- lib/audit/crawler.ts: seeds from sitemaps → robots.txt → homepage; breadth-first on the same domain; robots.txt
  respected; limits; chunked at 40 pages per job with the frontier in payload; writes website_pages.
- lib/audit/rules.ts: every check in the §8 table, each with severity, whyItMatters and howToFix text; test each
  against HTML fixtures.
- lib/audit/score.ts per §8. pagespeed job (PSI mobile) for the homepage + top 5 pages; inspect_urls job.
- sites/[siteId]/audit page per §10 and a Re-run button (rate-limited to 1/hour).
Done when: auditing merjaanglobal.com finishes, shows a score, grouped issues and fixes, and the SSRF tests pass.
```

### Prompt 8: Opportunity engine
```
Task: build §7.
- lib/reco/ctr-curve.ts: the site's own median CTR by position, falling back to the default curve.
- lib/reco/rules.ts: the 7 rules with impact formulas; output {kind, fingerprint, title, detail, impact_clicks}.
  Data comes from the DB, plus one live [query,page] 28-day GSC request for cannibalization.
- recommendations job: upsert by fingerprint, auto-resolve items that no longer trigger (status done, "Fixed ✓"),
  respect the 90-day dismiss window, cap at 20 open, and run after the backfill and weekly.
- sites/[siteId]/opportunities page and the Overview top-3 widget. Free plan: show 3 and blur the rest with their summed
  impact plus an upgrade CTA.
Done when: each rule has fixture tests, and merjaanglobal.com shows ranked opportunities with ≈ impact.
```

### Prompt 9: Weekly report and alerts
```
Task: build the weekly_report job.
- React Email template: KPIs vs last week, wins ("Fixed ✓" items, keywords that moved up), drops, top 3 actions,
  and a "Google data through" date. Send with Resend to users whose profile.email_reports is on, if their plan
  allows reports.
- Pro and Agency: also generate a PDF with @react-pdf/renderer and store it in Supabase Storage (private bucket,
  signed URLs); record it in reports. Agency: logo and colours (white-label).
- Alert in the email when clicks are down ≥25% week over week.
- sites/[siteId]/reports page: list, preview, download.
Done when: running the job by hand delivers a good-looking email for merjaanglobal.com.
```

### Prompt 10: Billing and limits
```
Task: build billing, §0.10 and §11.
- Integrate a Merchant of Record (Paddle or Lemon Squeezy; I'll confirm which): checkout links per plan and a
  customer portal link.
- /api/billing/webhook: verify the signature and upsert subscriptions (plan, status, period end) through the admin
  client. This is the ONLY code path that changes plan.
- Enforce sites, trackedKeywords, auditPages, historyDays, opportunities, reports and aiPerMonth on the server. On
  downgrade, extra sites become read-only and stop syncing.
- /billing page: current plan, usage vs limits, upgrade/manage.
Done when: a sandbox purchase upgrades the plan, cancelling downgrades it, and limit tests pass.
```

### Prompt 11: AI explanations
```
Task: build §9.
- lib/ai/explain.ts, provider-agnostic (AI_API_KEY, AI_MODEL), with zod-validated JSON output. If no key is set,
  fall back to the templated rules.ts text.
- Generate ai_explanation for open recommendations (cached; regenerate when the numbers move by more than 20%),
  title/meta rewrites for low_ctr items, and a 3-sentence weekly summary.
- Count usage per user per month against plans.aiPerMonth (add an ai_usage table in a new migration + test).
Done when: explanations only use the numbers provided (assert in tests with a mocked provider), and caps hold.
```

### Prompt 12: Hardening before beta
```
Task: production readiness, §12.
- Work through every item in the §12 checklist, fix the gaps, and report on each.
- Security headers (CSP, frame-ancestors), rate limits, error boundaries, Sentry (optional), Vercel Analytics.
- Playwright e2e with GSC_FIXTURES=1: signup → connect → onboarding → overview → keywords → audit → opportunities.
- Run supabase/tests in GitHub Actions against a Postgres service container.
- Public /demo dashboard using fixture data, linked from the landing page.
Done when: CI is green, the checklist is fully ticked, and you've written docs/RUNBOOK.md for incidents
(revoked tokens, failed jobs, quota errors).
```
