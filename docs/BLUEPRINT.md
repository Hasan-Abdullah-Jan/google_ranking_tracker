# SimpleRank: Technical Build Blueprint

> **Understand your website. Improve your rankings.**
> This is what we're building from. Each section is a decision plus the spec that comes with it. The SQL in `supabase/` is real and tested, and `docs/PROMPTS.md` turns the plan into 12 AI coding tasks to run in order.

| File | What it is |
|---|---|
| `supabase/migrations/20261218000000_init.sql` | Full MVP schema: tables, RLS, the job queue and the KPI functions |
| `supabase/cron.sql` | Scheduler (Supabase pg_cron), run once after the first deploy |
| `supabase/tests/` | 20 assertion tests covering security, metrics and the queue (all passing) |
| `.env.example` | Every secret and setting, with where it comes from |
| `docs/PROMPTS.md` | Prompts to paste into an AI coding tool, in build order |

---

## 0. The 10 decisions that shape everything

1. **One Next.js app on Vercel.** It holds the UI, API routes and background jobs. No separate backend until something forces one.
2. **Logging in is separate from connecting Google.** Supabase Auth handles login. Search Console access is a separate OAuth grant (`webmasters.readonly`) that we store encrypted. This lets an agency connect several Google accounts.
3. **The dashboard never calls Google.** Pages read Postgres only, and Google is called only by background jobs. That keeps pages fast and quota use predictable.
4. **The job queue is a Postgres table, driven by Supabase `pg_cron`.** Vercel Hobby cron can run only once a day. The queue gives retries, backoff, progress and deduplication for $0.
5. **Store aggregates, not everything.** We keep site/day, query/day (top N per day plus every tracked keyword) and page/day. The query×page view is fetched live only when the opportunity engine needs it.
6. **All metrics math lives in SQL, in one place.** CTR is Σclicks/Σimpressions. Position is weighted by impressions. Comparisons use a previous period of the same length.
7. **Rules find opportunities and AI only explains them.** Every recommendation carries an estimated click gain computed from the customer's own data. The AI never invents a number.
8. **The product's centre is the Opportunity Feed, not the charts:** "Do these 3 things this week ≈ +340 clicks/month."
9. **The MVP uses only free data:** Search Console, URL Inspection, PageSpeed Insights and our own crawler. Paid SERP data waits for paying customers.
10. **Billing goes through a Merchant of Record** (Paddle or Lemon Squeezy), which handles global sales tax. If you operate from Pakistan, Stripe can't onboard you directly. Confirm the MoR pays out to your country before building billing.

---

## 1. Architecture

```mermaid
flowchart LR
  B[Browser] -->|Server Components, user session| N[Next.js on Vercel]
  N -->|RLS-scoped reads| DB[(Supabase Postgres)]
  N <-->|OAuth consent| GO[Google OAuth]
  CR[pg_cron] -->|enqueue jobs| DB
  CR -->|POST /api/jobs/run only when work exists| N
  N -->|jobs: secret key| DB
  N --> GSC[Search Console API + URL Inspection]
  N --> PSI[PageSpeed Insights]
  N --> WEB[Customer site crawl]
  N --> AI[LLM API]
  N --> EM[Resend email]
```

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (latest, App Router), TypeScript `strict` | Server Components read the DB directly; Server Actions handle mutations |
| UI | Tailwind, shadcn/ui, lucide-react, **Recharts** | Fast to build, accessible, looks premium |
| DB / Auth / Files | Supabase (`@supabase/ssr`) | Postgres, RLS, Auth, Storage, pg_cron, Vault in one free tier |
| Validation | zod | Server actions, API inputs, AI output |
| HTML parsing | cheerio | Audit crawler |
| Email / PDF | Resend + React Email · `@react-pdf/renderer` | Free tiers; both work on serverless |
| Tests | Vitest (logic) · Playwright (e2e) · `supabase/tests` (DB) | |

## 2. Repository layout

```
app/
  (marketing)/  page.tsx · pricing/ · privacy/ · terms/ · demo/        ← public, fast, SEO'd
  (auth)/       login/ · signup/ · auth/callback/route.ts
  (app)/        layout.tsx  (sidebar, site switcher, date range, freshness badge)
                onboarding/ · billing/ · settings/
                sites/[siteId]/overview · keywords · opportunities · audit · reports · competitors · ai-visibility
  api/google/connect/route.ts     → redirect to Google consent (state cookie)
  api/google/callback/route.ts    → exchange code, encrypt + store refresh token
  api/jobs/run/route.ts           → queue worker (Bearer CRON_SECRET)
  api/billing/webhook/route.ts    → plan changes (signature verified)
lib/
  supabase/{server,browser,admin}.ts   admin = secret key, `import 'server-only'`
  google/{oauth,gsc,inspect,psi}.ts    + fixtures/ (GSC_FIXTURES=1 → no Google needed)
  jobs/{runner,backfill,daily-sync,audit,pagespeed,inspect-urls,recommendations,weekly-report}.ts
  audit/{crawler,ssrf,rules,score}.ts
  reco/{rules,ctr-curve}.ts
  ai/explain.ts · crypto.ts · plans.ts · dates.ts (Pacific-Time aware)
components/  kpi-card · trend-chart · data-table · freshness-badge · opportunity-card · empty-state
emails/      weekly-report.tsx
supabase/    migrations/ · cron.sql · tests/
tests/       unit/ · e2e/
```

## 3. Data model

The schema is in `supabase/migrations/20261218000000_init.sql`. Core tables:

`profiles`, `subscriptions` · `google_connections` (metadata) + `google_tokens` (encrypted, server-only) · `websites` · `search_performance` (site/day) · `keywords` (query dictionary) + `keyword_performance` (query/day) · `website_pages` + `page_performance` (page/day) · `seo_audits` + `audit_issues` · `recommendations` · `reports` · `sync_jobs`

Rules:
- **Every sync is idempotent.** Writes are upserts on natural keys (`(website_id, date)`, `(keyword_id, date)` and so on), so running a sync twice changes nothing.
- **Browsers only read.** RLS checks ownership through `owns_website()`. The only browser writes are whitelisted columns: a recommendation's status, the site name and brand terms, and profile fields. Tracking a keyword goes through a server action, so the plan limit can't be skipped. All other writes go through the server with the secret key.
- **`google_tokens` has RLS on and no policies.** Only the server can read it, and this is tested.
- **Retention is per plan.** It is enforced at the end of each `daily_sync`.
- **Size math:** a query/day row is about 140 B including indexes, so 1,000 queries/day × 365 ≈ **50 MB per site-year**. Supabase Free (500 MB) holds dozens of sites. Move to Pro (8 GB) when paying users arrive.

## 4. Google integration

### 4.1 Google Cloud setup (do this in week 1, because verification takes time)
1. Create a project and enable the **Google Search Console API** and the **PageSpeed Insights API**.
2. OAuth consent screen: user type External; scopes `openid`, `email`, `https://www.googleapis.com/auth/webmasters.readonly`.
3. Credentials:
   - A **Web** OAuth client, with redirect URIs `http://localhost:3000/api/google/callback`, `https://<domain>/api/google/callback`, and Supabase's `https://<project>.supabase.co/auth/v1/callback` (for "Sign in with Google").
   - An **API key** restricted to the PageSpeed Insights API.
4. ⚠️ While the app is in **"Testing"** status, refresh tokens **expire after 7 days** and only 100 listed test users can connect. That's fine for merjaanglobal.com, but submit for verification before the beta. `webmasters.readonly` is a *sensitive* scope (not *restricted*), so verification needs a privacy policy on your verified domain and a demo video, but no paid security assessment.

### 4.2 The Connect flow
1. **`/api/google/connect`:** generate a random `state`, store it in an httpOnly cookie for 10 minutes, then redirect to `https://accounts.google.com/o/oauth2/v2/auth` with `access_type=offline`, `prompt=consent`, `include_granted_scopes=true` and the scopes above.
2. **`/api/google/callback`:**
   - Check `state`, then exchange the code at `https://oauth2.googleapis.com/token`.
   - **Check that the granted scopes include `webmasters.readonly`.** Users can untick it; if they did, show "Please allow Search Console access".
   - Take the email from the `id_token` and upsert `google_connections`.
   - Encrypt `refresh_token` into `google_tokens`. If Google returns no refresh token, keep the existing one.
3. **List the user's sites** with `GET https://www.googleapis.com/webmasters/v3/sites`. Hide sites where `permissionLevel = siteUnverifiedUser`. If both forms exist, pre-select the `sc-domain:` property, which covers every protocol and subdomain.
4. **When the user picks a site,** the server confirms the site came from that list, inserts the `websites` row and enqueues the backfill (§5).

### 4.3 API calls used (all free)

| Call | Endpoint | Used for | Limits to respect |
|---|---|---|---|
| Search Analytics | `POST https://www.googleapis.com/webmasters/v3/sites/{encodeURIComponent(siteUrl)}/searchAnalytics/query` | All performance data | 25,000 rows per request (page with `startRow`); about 50k rows/day are exposed per property; 1,200 queries/min per site and per user |
| Sites | `GET …/webmasters/v3/sites` | Onboarding | |
| Sitemaps | `GET …/webmasters/v3/sites/{siteUrl}/sitemaps` | Crawler seeds | |
| URL Inspection | `POST https://searchconsole.googleapis.com/v1/urlInspection/index:inspect` | Index status per page | 2,000/day and 600/min per site |
| PageSpeed Insights | `GET https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=…&strategy=mobile&key=…` | Performance and Core Web Vitals | Free with a key (25k/day) |

```ts
// lib/google/gsc.ts: the one function everything else uses
export async function searchAnalytics(accessToken: string, siteUrl: string, q: {
  startDate: string; endDate: string; dimensions: ('date' | 'query' | 'page')[];
}) {
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const rows: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[] = [];
  for (let startRow = 0; ; startRow += 25_000) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...q, type: 'web', dataState: 'all', rowLimit: 25_000, startRow }),
    });
    if (res.status === 429 || res.status >= 500) throw new RetryableError(`GSC ${res.status}`);
    if (!res.ok) throw new Error(`GSC ${res.status}: ${await res.text()}`);
    const json = await res.json();
    rows.push(...(json.rows ?? []));
    if (!json.rows || json.rows.length < 25_000) return { rows, metadata: json.metadata };
  }
}
```

### 4.4 Gotchas to build in from day one
- **GSC dates are Pacific Time.** Compute "today" in `America/Los_Angeles`.
- **Data lags 2–3 days.** `dataState: "all"` also returns fresh, still-changing days. Store those with `provisional = true` and re-fetch the last 4 days on every sync. Draw them as a dashed line and show **"Google data through Dec 15"**.
- **Search Console hides rare (anonymized) queries,** so query rows add up to less than the site total. Headline KPIs always come from the `[date]`-only request. Label the table "Top searches (Google hides rare ones)".
- **"Average position" is not a rank.** It's Google's impression-weighted average of the top position. Use that exact wording.
- **`invalid_grant` when refreshing a token means the user revoked access.** Set the connection's `status` to `'revoked'`, show a banner, send a "Reconnect Google" email, and **don't retry**.
- **Access tokens live in memory for one job only.** Only the refresh token is stored, and it's encrypted with AES-256-GCM using `TOKEN_ENCRYPTION_KEY`, in the format `v1:iv:tag:ciphertext`. The `v1` version prefix lets you rotate keys later.

## 5. Sync engine

### 5.1 Queue mechanics
- `pg_cron` enqueues jobs into `sync_jobs` (deduplicated by `(website_id, kind, dedupe_key)`). Every 2 minutes it calls `/api/jobs/run`, **but only when runnable jobs exist**, so an idle system makes no calls. See `supabase/cron.sql`.
- The runner (`export const maxDuration = 60`):
  1. Compare `Authorization: Bearer CRON_SECRET` with a timing-safe check.
  2. Loop: `claim_jobs(3)` → run them concurrently → mark each `done`.
  3. On error: if `attempts < 5`, set `queued` with `run_after = now() + 2^attempts minutes` and save `last_error`. Otherwise set `failed`.
  4. Stop at about 45 seconds of wall clock.
- **Each job must finish in under ~40 seconds and be safe to re-run.** Bigger work re-enqueues itself with a cursor in `payload`.
- `sync_jobs` is also the progress bar the user sees ("Importing history… 9/16").

### 5.2 Jobs

| Kind | Enqueued by | Does |
|---|---|---|
| `backfill` | New website | Runs the last 28 days first (the dashboard is live in about a minute), then 15 month-sized jobs reaching back 16 months (`dedupe_key = 'YYYY-MM'`). When the last one finishes: `backfill_done`, then enqueue `recommendations` and `audit`. |
| `daily_sync` | cron, daily | Algorithm below |
| `audit` | Onboarding, weekly (paid), "Re-run" button (max 1/hour) | Crawl → issues → score → audit recommendations → enqueue `pagespeed` |
| `pagespeed` | After `audit` | PageSpeed (mobile) for the homepage and the top 5 pages by clicks |
| `inspect_urls` | Weekly | URL Inspection for the top pages by impressions, plus sitemap URLs Google has never shown (capped per plan) |
| `recommendations` | After backfill, weekly | Opportunity engine (§7) |
| `weekly_report` | Monday | Email (paid plans add a PDF), wins, drops, top 3 actions |

### 5.3 `daily_sync` algorithm
```
start = latest_data_date ? latest_data_date − 3 days : today_PT − 28 days
end   = today_PT
A  [date]        → upsert search_performance; provisional = date ≥ metadata.first_incomplete_date
                   (if that field is absent: date > today_PT − 3)
B  [date, query] → per date keep the top plan.queriesPerDay by impressions + every tracked query
                   → upsert keywords (is_branded = matches brand_terms, ignoring case and accents) → upsert keyword_performance
C  [date, page]  → upsert website_pages → upsert page_performance
D  delete rows older than plan.historyDays
E  update websites.latest_data_date, final_data_date, last_synced_at
```
Upsert in chunks of 1,000. A typical site needs 3–6 Google requests a day, so quotas are a non-issue. Function time is the real constraint, which is why work is split into jobs.

## 6. Metrics math (in the migration's `get_overview` and `get_keywords`)
- **CTR** = Σclicks / Σimpressions. Never average daily CTRs.
- **Position** = Σ(position × impressions) / Σimpressions.
- **Date ranges end at `latest_data_date`, not today.** Ending at today would show a fake drop on every dashboard.
- **Comparisons:** a previous period of the same length (default), or the same period last year for ranges of 28 days or more. Ranges are multiples of 7 days (7/28/91 days, then 6, 12 and 16 months) so weekday patterns cancel out.
- **For position, lower is better.** Show a move from 9 to 5 as **green ↑4**. `position_change > 0` means the keyword improved.

## 7. Opportunity engine (the core of the product)
Inputs: the last 28 days compared with the previous 28 days, plus one live `[query, page]` request for the last 28 days.

**Expected-CTR curve:** take the **site's own** median CTR by rounded position (1–20) over queries with ≥50 impressions. Until enough data exists, fall back to approximate defaults: pos1 28% · 2 16% · 3 11% · 4 8% · 5 6% · 6 5% · 7 4% · 8 3% · 9 2.5% · 10 2% · 11–20 1%.

| Rule | Triggers when | Estimated impact (clicks per 28 days) | What the user reads |
|---|---|---|---|
| Striking distance | Position 8–20 and ≥100 impressions | impr × (ctr(3) − ctr_now) | "'*{q}*' is on page 2. Reaching the top 3 ≈ **+{n} clicks/month**. Put the phrase in the title and H1 of {page}, expand that section, and link to it from related pages." |
| Low CTR | Position ≤10, CTR < 50% of expected, ≥200 impressions | impr × (expected − ctr) | "People see {page} but don't click. Rewrite its title and description." |
| Decline | A page or query lost ≥30% and ≥20 clicks | Lost clicks | "{page} lost {n} clicks. Check content changes, indexing and competing pages." |
| Lost query | ≥50 impressions before, 0 now | Previous clicks | "You no longer appear for '*{q}*'." |
| Cannibalization | ≥2 of your pages each get ≥20% of a query's impressions | 0.3 × the query's clicks | "Two pages compete for '*{q}*'. Merge them or make them clearly different." |
| Not indexed | A sitemap or important page isn't "Submitted and indexed" | That page's previous clicks, or at least 10 | "Google isn't showing {page}. Here's why: {coverageState}." |
| Audit issue | A critical or warning rule from §8 | Critical 20, warning 5 | Plain-English fix from `rules.ts` |

- **Ranking:** sort by impact, keep up to 20 open, and deduplicate by `fingerprint = kind:subject`.
- **Dismissed** items stay hidden for 90 days.
- **Auto-resolve:** when a rule no longer triggers, mark the item **"Fixed ✓"** and celebrate it in the weekly email. This is how the product proves its value.
- **Always label impact as an estimate** ("≈"), never as a promise.

## 8. Site audit crawler
- **Seeds:** GSC sitemaps → `Sitemap:` lines in `robots.txt` → links from the homepage. Breadth-first, staying on the site's registrable domain.
- **Limits:** `plan.auditPages`, 5 concurrent requests, 10 s timeout, 2 MB maximum body, respect `robots.txt`. User-Agent `SimpleRankBot/1.0 (+https://<domain>/bot)`.
- **SSRF guard (mandatory):**
  - Allow only `http` and `https`.
  - Resolve DNS and reject private, loopback, link-local and metadata IPs (`10/8`, `172.16/12`, `192.168/16`, `127/8`, `169.254/16`, `::1`, `fc00::/7`).
  - Re-check on every redirect, with at most 5 redirects.
- **Chunking:** each job crawls at most 40 pages, then re-enqueues itself with the frontier stored in `payload`.

| Check | Severity |
|---|---|
| Internal page returns 4xx/5xx · broken internal link · `noindex` on a page that gets impressions · missing `<title>` | critical |
| Title shorter than 15 or longer than 60 characters · duplicate title · missing meta description · missing H1 · canonical points to a non-200 URL or another page · HTTP page or mixed content · no viewport meta · robots.txt or sitemap missing · PageSpeed mobile score < 50 · LCP > 2.5 s · CLS > 0.1 · INP > 200 ms | warning |
| Duplicate description · multiple H1s · missing canonical · redirect chain > 1 hop · images without `alt` · HTML > 2 MB · TTFB > 1.5 s | notice |

- **Health score:** 100 minus a penalty for each rule (critical 10, warning 3, notice 1), weighted by the share of pages affected, with a floor of 0.
- **Every rule ships** a plain-English *Why it matters* and *How to fix* in `rules.ts`. The same text feeds the AI.

## 9. AI layer (Phase 1.5, off until `AI_API_KEY` is set)
- **One provider-agnostic module,** `lib/ai/explain.ts` (`AI_API_KEY`, `AI_MODEL`).
- **Three uses:**
  - A 3-sentence weekly summary.
  - An explanation for each recommendation.
  - Title and meta rewrites for low-CTR pages, using the current title and meta plus the page's top 5 queries as input.
- **Input** is the rules engine's JSON. **Output** must match a zod schema.
- **System prompt:** *"Use only the numbers provided. Plain English, 8th-grade reading level. No guarantees."*
- **Caching:** store results in `recommendations.ai_explanation` and regenerate only when the underlying numbers move by more than 20%. Cap usage per plan (`aiPerMonth`).
- **Without a key,** templated text from `rules.ts` is shown instead, so the MVP ships without paying for AI.

## 10. Pages and UX

**Principles:**
- One screen answers *"Am I doing better, and what should I do next?"*
- Every metric has a plain-English tooltip.
- Deltas are coloured by *good or bad*, not by direction.
- The freshness badge is always visible ("Google data through Dec 15 · synced 2 h ago").
- Empty and loading states explain what is happening.
- Usable on mobile. Inter, neutral greys plus one accent, light and dark modes.

**Sidebar:** Overview · Keywords · Opportunities · Website Audit · Reports · Competitors *(soon)* · AI Visibility *(soon)* · Settings. **Top bar:** site switcher · date range · freshness badge.

| Route | Must show |
|---|---|
| `/` landing | Hero: "See how Google sees your site, and exactly what to fix next." KNOW / COMPARE / IMPROVE · **live demo dashboard** (fixture data) · pricing · FAQ |
| `/signup`, `/login` | Email magic link and Google sign-in |
| `/onboarding` | **1** Connect Google → **2** Pick a property → **3** Brand terms and tracked keywords (top 10 pre-suggested) → dashboard. Target: under 2 minutes. No GSC property? Show a setup guide and offer audit-only mode. |
| `overview` | 4 KPI cards with deltas · trend chart (metric toggle, comparison overlay, provisional days dashed) · **Top 3 opportunities with ≈ impact** · biggest movers up and down · audit score chip |
| `keywords` | Tabs: Queries / Pages. Columns: query · clicks · impressions · CTR · position · Δ · sparkline · ★ track. Filters: tracked, branded / non-branded, position bucket (1–3, 4–10, 11–20, 21+), search. CSV export. Row drawer: daily chart and which pages rank for the query. |
| `opportunities` | Ranked cards: what, why (the numbers), how to fix, ≈ impact, **Mark done / Dismiss**. "Fixed ✓" history. |
| `audit` | Score gauge · issues grouped by rule with counts · affected pages · how to fix · Core Web Vitals card · Re-run |
| `reports` | Weekly reports list · preview · PDF download · email on/off |
| `competitors`, `ai-visibility` | "Coming soon" plus a **waitlist** button (the count measures demand before you build) |
| `settings` | Websites · Google connections (reconnect / disconnect) · brand terms · timezone · email · delete account |
| `billing` | Plan · usage against limits · upgrade / manage |

## 11. Plans and limits (`lib/plans.ts` is the only source of truth)
```ts
export const PLANS = {
  free:    { price: 0,  sites: 1,  trackedKeywords: 10,  historyDays: 90,  queriesPerDay: 300,  auditPages: 25,   auditEvery: 'monthly', opportunities: 3,  reports: 'none',       aiPerMonth: 0 },
  starter: { price: 9,  sites: 1,  trackedKeywords: 50,  historyDays: 365, queriesPerDay: 1000, auditPages: 200,  auditEvery: 'weekly',  opportunities: 20, reports: 'email',      aiPerMonth: 0 },
  pro:     { price: 19, sites: 5,  trackedKeywords: 200, historyDays: 480, queriesPerDay: 1000, auditPages: 500,  auditEvery: 'weekly',  opportunities: 20, reports: 'pdf',        aiPerMonth: 200 },
  agency:  { price: 49, sites: 15, trackedKeywords: 500, historyDays: 480, queriesPerDay: 1000, auditPages: 1000, auditEvery: 'weekly',  opportunities: 20, reports: 'whitelabel', aiPerMonth: 600 },
} as const;
```
- **Limits are enforced on the server** (in actions and jobs), never trusted from the client.
- **Downgrades keep the data.** Sites over the new limit become read-only and stop syncing.

**Recommended changes to the business plan:**
- **Free history: 90 days, not 7.** Google's own Search Console is free and shows 16 months, so 7 days would make our Free plan worse than the free alternative. Gate *actions* (opportunities, alerts, reports, audit depth), not data.
- **Free shows 3 opportunities.** The rest appear blurred with their summed impact ("+1,240 clicks/month in 14 more"). That's the upgrade trigger.
- **Annual billing = 2 months free.** Agency plans get read-only client links.

## 12. Security checklist
- [ ] RLS on every table, with `supabase/tests` run in CI. The browser key is read-only except for whitelisted columns.
- [ ] Secret key, `TOKEN_ENCRYPTION_KEY` and the Google client secret are used only in files with `import 'server-only'`. Never `NEXT_PUBLIC_`.
- [ ] Refresh tokens are encrypted with AES-256-GCM and a versioned key. Disconnecting calls `https://oauth2.googleapis.com/revoke`, then deletes the token.
- [ ] OAuth `state` is checked, granted scopes are verified, and the chosen site must appear in the user's own GSC list.
- [ ] `/api/jobs/run` uses a Bearer secret with a timing-safe compare. The billing webhook verifies its signature, and only the webhook changes `plan`.
- [ ] The crawler's SSRF guard (§8) is in place.
- [ ] Audit re-runs, auth and the public endpoints are rate-limited.
- [ ] Security headers: CSP and `frame-ancestors 'none'`.
- [ ] Account deletion cascades everything.
- [ ] The privacy policy states compliance with Google's **API Services User Data Policy (Limited Use)**. Verification requires this.

## 13. Costs and free tiers

| Service | Free tier | Watch out | Upgrade when |
|---|---|---|---|
| Vercel Hobby | Generous | **Non-commercial use only** under Vercel's terms | First paying customer → Pro, $20/mo |
| Supabase Free | 500 MB DB, 1 GB storage, 50k MAU | Pauses after 7 days without activity; no backups | About 350 MB used, or paying users → Pro, $25/mo |
| Google APIs | GSC, URL Inspection, PageSpeed: free | Quotas in §4.3 | No paid tier needed |
| Resend | 3,000 emails/mo, 100/day | Daily cap | More than 100 reports a day |
| AI API | Pay per use | Capped per plan | |

**Building costs $0. Once commercial, infrastructure is about $45/mo, which 3 Pro customers cover.**

## 14. Setup and deploy runbook (about 1 hour)
1. **Supabase:** create a project → SQL editor → run the migration. Under Auth, enable Email and Google, then set the Site URL and redirect URLs.
2. **Google Cloud:** follow §4.1 and add the merjaanglobal.com owner as a test user.
3. **Vercel:** import the GitHub repo → add the env vars from `.env.example` → deploy → add the domain.
4. **Scheduler:** run `supabase/cron.sql` with your real app URL and `CRON_SECRET`.
5. **First customer:** connect merjaanglobal.com, watch `sync_jobs` drain, then compare the dashboard with the Search Console UI.
6. **Verification:** submit OAuth verification (privacy policy, terms and demo video ready).

## 15. Build plan. A milestone is done when its demo works.

| # | Milestone | Done when |
|---|---|---|
| M1 (week 1) | Scaffold, auth, layout, landing page, Google Cloud project created | Sign up → empty dashboard works on the production URL |
| M2 (week 2) | Google connect, queue, backfill, daily sync | merjaanglobal.com shows 16 months of data, and re-running a sync changes nothing |
| M3 (week 3) | Overview and Keywords | **The site-level KPIs match the Search Console UI for the same range (within 1%)** |
| M4 (weeks 3–4) | Audit, PageSpeed, URL Inspection | A 200-page audit finishes in chunks and shows a score and grouped issues |
| M5 (week 4) | Opportunity engine and weekly email | Top 3 opportunities shown with impact; the Monday email arrives |
| M6 (weeks 5–6) | Plans, limits, billing, settings, OAuth verification approved | A test purchase upgrades the plan through the webhook |
| M7 (weeks 6–8) | Beta with 5–10 sites, AI explanations, fixes | 5 or more sites active every week |

**Testing:**
- **Vitest:** metrics math, the CTR curve, each opportunity rule (with fixtures), audit rules (against HTML fixtures), crypto round-trips, plan limits and PT dates.
- **Playwright:** signup → onboarding → dashboard, with `GSC_FIXTURES=1`.
- **Database:** `supabase/tests`.
- **Fixture mode** also powers the public demo dashboard and lets you develop without touching Google.

## 16. Phase 2 (build only when customers ask or pay)
- **Competitors and exact rankings:** use DataForSEO's SERP API for **tracked keywords only**, fetched **weekly** (7× cheaper than daily). Store the top 20 results in `serp_snapshots(keyword_id, date, rank, url, domain)`. Derive competitors from overlapping domains and compute share of voice.
- **AI visibility:** the user defines up to N buyer-style prompts ("best X in Y"). Each week, run them through 2–3 LLM APIs with web search enabled and detect brand mentions (`brand_terms`) and citations of the domain. Score = % of prompts with a mention or citation, plus a trend and the competitors named. Tables `ai_prompts` and `ai_checks`. Always label the score "sample-based".
- **Bing Webmaster Tools:** the user supplies an API key, and the same daily tables gain an `engine` column.
- **Free public SEO audit** (no signup, 10 pages, rate-limited): a lead magnet that also brings SEO traffic to SimpleRank itself.
- **Agency features:** client workspaces, white-label PDFs (logo and colours), share links.
- **Alerts:** email when clicks fall below the 7-day baseline minus 2σ.

## 17. Metrics that matter
- **North star:** sites active each week with at least one opportunity marked done.
- **Activation:** signup → GSC connected (target 60% or more); connect → first dashboard in under 2 minutes.
- **Retention signal:** weekly email open rate above 40%.
