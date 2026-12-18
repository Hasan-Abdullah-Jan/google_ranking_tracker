-- SimpleRank: initial schema (MVP)
-- Run in Supabase SQL editor or `supabase db push`. Cron/scheduling lives in supabase/cron.sql.
-- Conventions: every customer-data table carries website_id; RLS checks ownership through owns_website().
-- Writes to data tables happen ONLY from the server with the secret (service-role) key.

-- ───────────────────────── Types ─────────────────────────
create type plan_tier   as enum ('free', 'starter', 'pro', 'agency');
create type job_status  as enum ('queued', 'running', 'done', 'failed');
create type job_kind    as enum ('backfill', 'daily_sync', 'audit', 'pagespeed', 'inspect_urls', 'recommendations', 'weekly_report');
create type severity    as enum ('critical', 'warning', 'notice');
create type reco_status as enum ('open', 'done', 'dismissed');

-- ───────────────────────── Accounts ─────────────────────────
create table profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text,
  timezone   text not null default 'UTC',
  email_reports boolean not null default true,
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  insert into public.subscriptions (user_id) values (new.id);
  return new;
end $$;

create table subscriptions (
  user_id                  uuid primary key references auth.users (id) on delete cascade,
  plan                     plan_tier not null default 'free',
  status                   text not null default 'active',   -- active | trialing | past_due | canceled
  provider                 text,                             -- 'paddle' | 'lemonsqueezy' | ...
  provider_customer_id     text,
  provider_subscription_id text unique,
  current_period_end       timestamptz,
  updated_at               timestamptz not null default now()
);

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Effective plan: falls back to free when a paid subscription lapses.
create function public.user_plan(p_user uuid) returns plan_tier
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.plan from public.subscriptions s
      where s.user_id = p_user and s.status in ('active', 'trialing')),
    'free'::public.plan_tier);
$$;

-- ───────────────────────── Google connection ─────────────────────────
create table google_connections (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  google_email text not null,
  scopes       text[] not null,
  status       text not null default 'active' check (status in ('active', 'revoked', 'error')),
  created_at   timestamptz not null default now(),
  unique (user_id, google_email)
);

-- Secrets live in their own table with RLS on and NO policies: only the server key can read it.
create table google_tokens (
  connection_id     uuid primary key references google_connections (id) on delete cascade,
  refresh_token_enc text not null,          -- AES-256-GCM, format v1:<iv>:<tag>:<ciphertext> (base64)
  updated_at        timestamptz not null default now()
);

-- ───────────────────────── Websites ─────────────────────────
create table websites (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  connection_id    uuid references google_connections (id) on delete set null,
  gsc_site_url     text not null,           -- 'sc-domain:example.com' or 'https://example.com/'
  domain           text not null,           -- bare host, used to scope the crawler
  name             text not null,
  brand_terms      text[] not null default '{}',
  latest_data_date date,                    -- newest date with any GSC data
  final_data_date  date,                    -- newest date with finalized GSC data
  last_synced_at   timestamptz,
  backfill_done    boolean not null default false,
  created_at       timestamptz not null default now(),
  unique (user_id, gsc_site_url)
);
create index on websites (user_id);
create index on websites (connection_id);

create function public.owns_website(p_website uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.websites w
                 where w.id = p_website and w.user_id = (select auth.uid()));
$$;

-- ───────────────────────── Search data ─────────────────────────
-- Site totals per day (GSC dimensions: [date]). Source of truth for headline KPIs.
create table search_performance (
  website_id  uuid not null references websites (id) on delete cascade,
  date        date not null,                -- GSC dates are Pacific Time
  clicks      integer not null,
  impressions integer not null,
  position    real not null,                -- GSC average position for the day
  provisional boolean not null default false, -- fresh (not yet final) data; re-synced later
  primary key (website_id, date)
);

-- Query dictionary: stores each query string once per site.
create table keywords (
  id         bigint generated always as identity primary key,
  website_id uuid not null references websites (id) on delete cascade,
  query      text not null,
  is_tracked boolean not null default false,
  is_branded boolean not null default false,
  created_at timestamptz not null default now(),
  unique (website_id, query)
);
create index on keywords (website_id) where is_tracked;

-- Query x day (GSC dimensions: [date, query]). Capped per plan (top N per day + all tracked).
create table keyword_performance (
  keyword_id  bigint not null references keywords (id) on delete cascade,
  website_id  uuid not null references websites (id) on delete cascade, -- denormalized for RLS + range scans
  date        date not null,
  clicks      integer not null,
  impressions integer not null,
  position    real not null,
  primary key (keyword_id, date)
);
create index on keyword_performance (website_id, date, keyword_id);

create table website_pages (
  id                bigint generated always as identity primary key,
  website_id        uuid not null references websites (id) on delete cascade,
  url               text not null,
  title             text,
  meta_description  text,
  http_status       smallint,
  index_status      text,                   -- URL Inspection API coverageState
  last_crawled_at   timestamptz,
  last_inspected_at timestamptz,
  unique (website_id, url)
);

-- Page x day (GSC dimensions: [date, page]).
create table page_performance (
  page_id     bigint not null references website_pages (id) on delete cascade,
  website_id  uuid not null references websites (id) on delete cascade,
  date        date not null,
  clicks      integer not null,
  impressions integer not null,
  position    real not null,
  primary key (page_id, date)
);
create index on page_performance (website_id, date, page_id);

-- ───────────────────────── Audit ─────────────────────────
create table seo_audits (
  id            uuid primary key default gen_random_uuid(),
  website_id    uuid not null references websites (id) on delete cascade,
  status        job_status not null default 'queued',
  pages_crawled integer not null default 0,
  score         smallint,                   -- 0-100 health score
  started_at    timestamptz,
  finished_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index on seo_audits (website_id, created_at desc);

create table audit_issues (
  id         bigint generated always as identity primary key,
  audit_id   uuid not null references seo_audits (id) on delete cascade,
  website_id uuid not null references websites (id) on delete cascade,
  page_url   text not null,
  rule       text not null,                 -- e.g. 'title_missing', 'broken_link'
  severity   severity not null,
  details    jsonb not null default '{}'
);
create index on audit_issues (audit_id, rule);
create index on audit_issues (website_id);

-- ───────────────────────── Recommendations & reports ─────────────────────────
create table recommendations (
  id             uuid primary key default gen_random_uuid(),
  website_id     uuid not null references websites (id) on delete cascade,
  kind           text not null,             -- striking_distance | low_ctr | decline | cannibalization | lost_query | not_indexed | audit
  fingerprint    text not null,             -- kind + subject; dedupes across runs
  title          text not null,
  detail         jsonb not null default '{}', -- the numbers behind it (query, page, ctr, position...)
  impact_clicks  integer not null default 0,  -- estimated extra clicks per 28 days
  ai_explanation text,
  status         reco_status not null default 'open',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (website_id, fingerprint)
);
create index on recommendations (website_id, status, impact_clicks desc);

create table reports (
  id           uuid primary key default gen_random_uuid(),
  website_id   uuid not null references websites (id) on delete cascade,
  period_start date not null,
  period_end   date not null,
  storage_path text,                        -- Supabase Storage path of the PDF
  emailed_at   timestamptz,
  created_at   timestamptz not null default now()
);
create index on reports (website_id, period_end desc);

-- ───────────────────────── Job queue ─────────────────────────
create table sync_jobs (
  id         bigint generated always as identity primary key,
  website_id uuid not null references websites (id) on delete cascade,
  kind       job_kind not null,
  dedupe_key text not null default '',      -- e.g. '2026-12-18' for daily_sync, '2026-05' for a backfill month
  payload    jsonb not null default '{}',
  status     job_status not null default 'queued',
  attempts   smallint not null default 0,
  run_after  timestamptz not null default now(),
  locked_at  timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create unique index sync_jobs_one_active on sync_jobs (website_id, kind, dedupe_key)
  where status in ('queued', 'running');
create index sync_jobs_ready on sync_jobs (run_after) where status = 'queued';
create index on sync_jobs (website_id, created_at desc);

-- Claim up to p_limit runnable jobs. Also reclaims jobs stuck in 'running' (crashed worker).
create function public.claim_jobs(p_limit int default 5) returns setof sync_jobs
language sql set search_path = '' as $$
  update public.sync_jobs j
     set status = 'running', locked_at = now(), attempts = j.attempts + 1
   where j.id in (
     select q.id from public.sync_jobs q
      where (q.status = 'queued' and q.run_after <= now())
         or (q.status = 'running' and q.locked_at < now() - interval '15 minutes')
      order by q.run_after
      limit p_limit
      for update skip locked)
  returning j.*;
$$;

-- ───────────────────────── Dashboard read functions (RLS applies: security invoker) ─────────────────────────
-- Headline KPIs for a range plus the equal-length previous range.
-- Position is impression-weighted; CTR is clicks / impressions (never an average of daily CTRs).
create function public.get_overview(p_website uuid, p_start date, p_end date)
returns table (clicks bigint, impressions bigint, ctr numeric, avg_position numeric,
               prev_clicks bigint, prev_impressions bigint, prev_ctr numeric, prev_avg_position numeric)
language sql stable security invoker set search_path = '' as $$
  with cur as (
    select sum(s.clicks) c, sum(s.impressions) i, sum(s.position::float8 * s.impressions) pw
      from public.search_performance s
     where s.website_id = p_website and s.date between p_start and p_end),
  prev as (
    select sum(s.clicks) c, sum(s.impressions) i, sum(s.position::float8 * s.impressions) pw
      from public.search_performance s
     where s.website_id = p_website
       and s.date between p_start - (p_end - p_start + 1) and p_start - 1)
  select cur.c, cur.i,
         round(cur.c::numeric / nullif(cur.i, 0), 4), round((cur.pw / nullif(cur.i, 0))::numeric, 1),
         prev.c, prev.i,
         round(prev.c::numeric / nullif(prev.i, 0), 4), round((prev.pw / nullif(prev.i, 0))::numeric, 1)
    from cur, prev;
$$;

-- Keyword table with change vs previous period. position_change > 0 means the keyword moved UP.
-- Tracked keywords are always returned, even with no impressions in the range.
create function public.get_keywords(
  p_website uuid, p_start date, p_end date,
  p_tracked_only boolean default false, p_search text default null,
  p_limit int default 100, p_offset int default 0)
returns table (keyword_id bigint, query text, is_tracked boolean, is_branded boolean,
               clicks bigint, impressions bigint, ctr numeric, avg_position numeric,
               clicks_change bigint, position_change numeric)
language sql stable security invoker set search_path = '' as $$
  with cur as (
    select kp.keyword_id, sum(kp.clicks) c, sum(kp.impressions) i,
           sum(kp.position::float8 * kp.impressions) / nullif(sum(kp.impressions), 0) pos
      from public.keyword_performance kp
     where kp.website_id = p_website and kp.date between p_start and p_end
     group by kp.keyword_id),
  prev as (
    select kp.keyword_id, sum(kp.clicks) c,
           sum(kp.position::float8 * kp.impressions) / nullif(sum(kp.impressions), 0) pos
      from public.keyword_performance kp
     where kp.website_id = p_website
       and kp.date between p_start - (p_end - p_start + 1) and p_start - 1
     group by kp.keyword_id)
  select k.id, k.query, k.is_tracked, k.is_branded,
         coalesce(cur.c, 0), coalesce(cur.i, 0),
         round(cur.c::numeric / nullif(cur.i, 0), 4), round(cur.pos::numeric, 1),
         coalesce(cur.c, 0) - coalesce(prev.c, 0),
         round((prev.pos - cur.pos)::numeric, 1)
    from public.keywords k
    left join cur  on cur.keyword_id  = k.id
    left join prev on prev.keyword_id = k.id
   where k.website_id = p_website
     and (cur.keyword_id is not null or k.is_tracked)
     and (not p_tracked_only or k.is_tracked)
     and (p_search is null or k.query ilike '%' || p_search || '%')
   order by coalesce(cur.c, 0) desc, coalesce(cur.i, 0) desc, k.id
   limit least(p_limit, 500) offset p_offset;
$$;

-- ───────────────────────── Row-level security ─────────────────────────
alter table profiles            enable row level security;
alter table subscriptions       enable row level security;
alter table google_connections  enable row level security;
alter table google_tokens       enable row level security;  -- intentionally no policies
alter table websites            enable row level security;
alter table search_performance  enable row level security;
alter table keywords            enable row level security;
alter table keyword_performance enable row level security;
alter table website_pages       enable row level security;
alter table page_performance    enable row level security;
alter table seo_audits          enable row level security;
alter table audit_issues        enable row level security;
alter table recommendations     enable row level security;
alter table reports             enable row level security;
alter table sync_jobs           enable row level security;

create policy own_profile_read   on profiles      for select to authenticated using (id = (select auth.uid()));
create policy own_profile_update on profiles      for update to authenticated using (id = (select auth.uid()));
create policy own_subscription   on subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy own_connections    on google_connections for select to authenticated using (user_id = (select auth.uid()));
create policy own_connections_rm on google_connections for delete to authenticated using (user_id = (select auth.uid()));
create policy own_websites       on websites      for select to authenticated using (user_id = (select auth.uid()));
create policy own_websites_edit  on websites      for update to authenticated using (user_id = (select auth.uid()));
create policy own_websites_rm    on websites      for delete to authenticated using (user_id = (select auth.uid()));

create policy read_own on search_performance  for select to authenticated using (public.owns_website(website_id));
create policy read_own on keywords            for select to authenticated using (public.owns_website(website_id));
create policy edit_own on keywords            for update to authenticated using (public.owns_website(website_id));
create policy read_own on keyword_performance for select to authenticated using (public.owns_website(website_id));
create policy read_own on website_pages       for select to authenticated using (public.owns_website(website_id));
create policy read_own on page_performance    for select to authenticated using (public.owns_website(website_id));
create policy read_own on seo_audits          for select to authenticated using (public.owns_website(website_id));
create policy read_own on audit_issues        for select to authenticated using (public.owns_website(website_id));
create policy read_own on recommendations     for select to authenticated using (public.owns_website(website_id));
create policy edit_own on recommendations     for update to authenticated using (public.owns_website(website_id));
create policy read_own on reports             for select to authenticated using (public.owns_website(website_id));
create policy read_own on sync_jobs           for select to authenticated using (public.owns_website(website_id));

-- Privileges: browsers get read-only, plus a few whitelisted columns. Everything else goes through the server.
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
revoke all on google_tokens from authenticated;
grant update (full_name, timezone, email_reports) on profiles        to authenticated;
grant update (name, brand_terms)                  on websites        to authenticated;
grant update (is_tracked)                         on keywords        to authenticated;
grant update (status)                             on recommendations to authenticated;
grant delete on websites, google_connections to authenticated;

revoke execute on function public.claim_jobs(int)        from public, anon, authenticated;
revoke execute on function public.handle_new_user()      from public, anon, authenticated;
revoke execute on function public.user_plan(uuid)        from public, anon, authenticated;
revoke execute on function public.get_overview(uuid, date, date) from public, anon;
revoke execute on function public.get_keywords(uuid, date, date, boolean, text, int, int) from public, anon;
