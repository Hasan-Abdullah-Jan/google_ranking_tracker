-- Assertion tests for the init migration: tenant isolation, secret protection, column grants, KPI math, job queue.
-- Run on a throwaway Postgres 15+ database (never on production):
--   psql "$TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stub.sql \
--        -f supabase/migrations/20261218000000_init.sql -f supabase/tests/10_security_and_metrics.test.sql
-- Any failure raises an exception and stops the run. Add -o /dev/null to see only the 'ok' notices.

create schema tests;
grant usage on schema tests to authenticated;
create function tests.ok(label text, cond boolean) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', label; end if;
  raise notice 'ok - %', label;
end $$;
grant execute on function tests.ok(text, boolean) to authenticated;

-- Fixtures: user A owns a.com (with data), user B owns b.com.
insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-00000000000b', '{}');
insert into google_connections (id, user_id, google_email, scopes)
  values ('10000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'a@example.com', '{webmasters.readonly}');
insert into google_tokens values ('10000000-0000-0000-0000-000000000000', 'v1:not-a-real-token');
insert into websites (id, user_id, connection_id, gsc_site_url, domain, name) values
  ('20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000000', 'sc-domain:a.com', 'a.com', 'A'),
  ('20000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', null, 'sc-domain:b.com', 'b.com', 'B');
-- Dec 1-7 (previous period): 10 clicks/day, pos 10. Dec 8-14 (current): 20 clicks/day, pos 5. 100 impressions/day.
insert into search_performance
select '20000000-0000-0000-0000-00000000000a', d::date,
       case when d < '2026-12-08' then 10 else 20 end, 100,
       case when d < '2026-12-08' then 10 else 5 end, false
  from generate_series('2026-12-01'::date, '2026-12-14', '1 day') d;
insert into keywords (website_id, query, is_tracked) values
  ('20000000-0000-0000-0000-00000000000a', 'seo tool', false),
  ('20000000-0000-0000-0000-00000000000a', 'tracked but unseen', true);
-- 'seo tool': previous 10 impr/day at pos 12, current 30 impr/day at pos 4.
insert into keyword_performance
select k.id, k.website_id, d::date, 5,
       case when d < '2026-12-08' then 10 else 30 end,
       case when d < '2026-12-08' then 12 else 4 end
  from keywords k, generate_series('2026-12-01'::date, '2026-12-14', '1 day') d
 where k.query = 'seo tool';

select tests.ok('signup trigger creates profile + free subscription',
  (select count(*) from profiles) = 2 and (select count(*) from subscriptions where plan = 'free') = 2);
select tests.ok('user_plan falls back to free', user_plan('00000000-0000-0000-0000-00000000000a') = 'free');

-- ── As user A ──
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);

select tests.ok('A sees only own website', (select count(*) from websites) = 1);
select tests.ok('overview: clicks, CTR, weighted position, previous period',
  (select clicks = 140 and impressions = 700 and ctr = 0.2 and avg_position = 5.0
          and prev_clicks = 70 and prev_ctr = 0.1 and prev_avg_position = 10.0
     from get_overview('20000000-0000-0000-0000-00000000000a', '2026-12-08', '2026-12-14')));
select tests.ok('keywords: weighted position and upward position_change',
  (select avg_position = 4.0 and position_change = 8.0 and clicks = 35
     from get_keywords('20000000-0000-0000-0000-00000000000a', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')
    where query = 'seo tool'));
select tests.ok('keywords: tracked keyword listed even without data',
  exists (select 1 from get_keywords('20000000-0000-0000-0000-00000000000a', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')
           where query = 'tracked but unseen' and impressions = 0));

do $$ begin
  -- Tracking goes through the server (set_keyword_tracked) so plan limits hold.
  begin update keywords set is_tracked = true; raise exception 'FAIL: browser role changed tracking directly';
  exception when insufficient_privilege then raise notice 'ok - tracking changes go through the server'; end;
  begin perform * from google_tokens; raise exception 'FAIL: browser role read google_tokens';
  exception when insufficient_privilege then raise notice 'ok - google_tokens unreadable from browser role'; end;
  begin update keywords set query = 'x'; raise exception 'FAIL: browser role edited a non-whitelisted column';
  exception when insufficient_privilege then raise notice 'ok - non-whitelisted columns are read-only'; end;
  begin insert into search_performance values ('20000000-0000-0000-0000-00000000000a', '2026-01-01', 1, 1, 1, false);
        raise exception 'FAIL: browser role inserted search data';
  exception when insufficient_privilege then raise notice 'ok - browser role cannot write search data'; end;
  begin perform * from claim_jobs(1); raise exception 'FAIL: browser role claimed jobs';
  exception when insufficient_privilege then raise notice 'ok - job queue is server-only'; end;
  begin perform user_plan('00000000-0000-0000-0000-00000000000b'); raise exception 'FAIL: browser role read another plan';
  exception when insufficient_privilege then raise notice 'ok - user_plan is server-only'; end;
end $$;

-- ── As user B ──
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select tests.ok('B cannot see A search data', (select count(*) from search_performance) = 0);
select tests.ok('B gets nothing from A overview',
  (select count(*) from get_overview('20000000-0000-0000-0000-00000000000a', '2026-12-08', '2026-12-14') where clicks is not null) = 0);
reset role;
select tests.ok('A keywords unchanged', (select count(*) from keywords where is_tracked) = 1);

-- ── Job queue (server) ──
insert into sync_jobs (website_id, kind, dedupe_key) values ('20000000-0000-0000-0000-00000000000a', 'daily_sync', '2026-12-18');
insert into sync_jobs (website_id, kind, dedupe_key) values ('20000000-0000-0000-0000-00000000000a', 'daily_sync', '2026-12-18')
  on conflict do nothing;
select tests.ok('duplicate active job is ignored', (select count(*) from sync_jobs) = 1);
select tests.ok('claim marks job running', (select count(*) from claim_jobs(5) where status = 'running' and attempts = 1) = 1);
select tests.ok('running job is not claimed twice', (select count(*) from claim_jobs(5)) = 0);
update sync_jobs set locked_at = now() - interval '20 minutes';
select tests.ok('stale running job is reclaimed', (select count(*) from claim_jobs(5) where attempts = 2) = 1);

delete from websites where id = '20000000-0000-0000-0000-00000000000a';
select tests.ok('deleting a website cascades all its data',
  (select count(*) from search_performance) = 0 and (select count(*) from keyword_performance) = 0
  and (select count(*) from sync_jobs) = 0);

\echo 'ALL TESTS PASSED'
