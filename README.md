# SimpleRank

**Understand your website. Improve your rankings.**
Simple, AI-assisted SEO monitoring: connect Google Search Console and get a clear dashboard, keyword trends, a site audit, and a ranked list of what to fix next.

## Plan
1. **[docs/BLUEPRINT.md](docs/BLUEPRINT.md)**: the build plan (architecture, data model, Google integration, sync engine, opportunity engine, UX, security, costs, milestones).
2. **[docs/PROMPTS.md](docs/PROMPTS.md)**: AI coding prompts to run in order (Prompt 1 is done).
3. **[supabase/](supabase)**: tested database schema, scheduler and DB tests.
4. **[.env.example](.env.example)**: every setting and where it comes from.

## Run it
Requires Node 22+.
```bash
npm install
npm run dev
```
Open http://localhost:3000/demo to see the dashboard on demo data.

## Check it
```bash
npm run lint && npm run typecheck && npm test && npm run build
```
End-to-end tests (Playwright, desktop 1440px and mobile 375px) run against the production build:
```bash
npx playwright install chromium   # first time only
npm run build && npm run test:e2e
```

## Test the database schema
```bash
psql "$TEST_DB_URL" -q -o /dev/null -v ON_ERROR_STOP=1 \
  -f supabase/tests/00_supabase_stub.sql \
  -f supabase/migrations/20261218000000_init.sql \
  -f supabase/tests/10_security_and_metrics.test.sql
```
Use a throwaway Postgres 15+ database, never production.

## Project notes
- **Next.js 16 with Cache Components.** Anything that reads `params`, `searchParams`, cookies or the clock must render inside `<Suspense>`. Read `AGENTS.md` and the docs bundled in `node_modules/next/dist/docs/` before changing routing or data fetching.
- **Design tokens** live in `app/globals.css` (light and dark chosen separately; text colours checked for WCAG AA). Components use semantic classes such as `bg-card`, `text-good` and `text-muted-foreground`, never raw colours.
