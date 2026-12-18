# Supabase

- `config.jsonc`: the local stack (`npx supabase start`). Auth site URL, redirect allow-list, email templates and the
  Google provider (off until you add a client ID). Production settings are made in the Supabase dashboard; see the
  root README → "Go live".
- `migrations/`: the schema. Applied locally by `supabase start` / `supabase db reset`, and to production by `supabase db push`.
- `templates/`: sign-in and confirmation emails (link to `/auth/confirm?token_hash=…` plus a 6-digit code).
  Paste them into Auth → Email Templates in production.
- `cron.sql`: pg_cron schedule for the job runner (Prompt 4).
- `tests/`: database tests for RLS, token secrecy and metric maths (see the root README).
