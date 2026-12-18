# SimpleRank

**Understand your website. Improve your rankings.**
Simple, AI-assisted SEO monitoring: connect Google Search Console and get a clear dashboard, keyword trends, a site audit, and a ranked list of what to fix next.

## Start here
1. **[docs/BLUEPRINT.md](docs/BLUEPRINT.md)**: the build plan (architecture, data model, Google integration, sync engine, opportunity engine, UX, security, costs, milestones).
2. **[docs/PROMPTS.md](docs/PROMPTS.md)**: 12 AI coding prompts to run in order.
3. **[supabase/migrations](supabase/migrations)**: the database schema, tested. **[supabase/cron.sql](supabase/cron.sql)**: the scheduler.
4. **[.env.example](.env.example)**: every setting and where it comes from.

## Test the database schema
```bash
psql "$TEST_DB_URL" -q -o /dev/null -v ON_ERROR_STOP=1 \
  -f supabase/tests/00_supabase_stub.sql \
  -f supabase/migrations/20261218000000_init.sql \
  -f supabase/tests/10_security_and_metrics.test.sql
```
Use a throwaway Postgres 15+ database, never production.
