-- Assertion tests for the sync engine migration: window replacement, idempotency, tracked flags, retention, dates,
-- and that browsers can't call any of it. Run after 10_security_and_metrics.test.sql (it reuses tests.ok and users):
--   psql "$TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stub.sql \
--        -f supabase/migrations/20261218000000_init.sql -f supabase/migrations/20261219000000_sync_engine.sql \
--        -f supabase/tests/10_security_and_metrics.test.sql -f supabase/tests/20_sync_engine.test.sql

insert into websites (id, user_id, gsc_site_url, domain, name) values
  ('30000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'sc-domain:sync.example', 'sync.example', 'Sync');
insert into keywords (website_id, query, is_tracked) values ('30000000-0000-0000-0000-000000000000', 'tracked one', true);

-- A: site totals.
select sync_site_totals('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-03',
  '[{"date":"2026-12-01","clicks":5,"impressions":50,"position":7.5,"provisional":false},
    {"date":"2026-12-02","clicks":6,"impressions":60,"position":7.1,"provisional":false},
    {"date":"2026-12-03","clicks":1,"impressions":9,"position":9.0,"provisional":true}]');
select sync_site_totals('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-03',
  '[{"date":"2026-12-01","clicks":5,"impressions":50,"position":7.5,"provisional":false},
    {"date":"2026-12-02","clicks":6,"impressions":60,"position":7.1,"provisional":false},
    {"date":"2026-12-03","clicks":1,"impressions":9,"position":9.0,"provisional":true}]');
select tests.ok('site totals: running twice keeps one row per day',
  (select count(*) from search_performance where website_id = '30000000-0000-0000-0000-000000000000') = 3);
-- Day 3 is final now and day 2 disappeared from Google's answer: the window is replaced, not merged.
select sync_site_totals('30000000-0000-0000-0000-000000000000', '2026-12-02', '2026-12-03',
  '[{"date":"2026-12-03","clicks":4,"impressions":30,"position":8.0,"provisional":false}]');
select tests.ok('site totals: the window is replaced',
  (select array_agg(date order by date) from search_performance where website_id = '30000000-0000-0000-0000-000000000000')
    = array['2026-12-01', '2026-12-03']::date[]
  and (select clicks from search_performance where website_id = '30000000-0000-0000-0000-000000000000' and date = '2026-12-03') = 4);
select tests.ok('site totals: rows outside the window are ignored',
  sync_site_totals('30000000-0000-0000-0000-000000000000', '2026-12-05', '2026-12-05',
    '[{"date":"2026-12-04","clicks":1,"impressions":1,"position":1,"provisional":false}]') = 0);

-- B: queries.
select sync_query_performance('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-02',
  '[{"date":"2026-12-01","query":"tracked one","clicks":2,"impressions":20,"position":4,"branded":false},
    {"date":"2026-12-01","query":"sync example shop","clicks":3,"impressions":10,"position":1.2,"branded":true},
    {"date":"2026-12-02","query":"sync example shop","clicks":1,"impressions":8,"position":1.4,"branded":true}]');
select tests.ok('queries: new ones join the dictionary, tracked flags are kept',
  (select count(*) from keywords where website_id = '30000000-0000-0000-0000-000000000000') = 2
  and (select is_tracked from keywords where query = 'tracked one')
  and (select is_branded and not is_tracked from keywords where query = 'sync example shop'));
select sync_query_performance('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-02',
  '[{"date":"2026-12-01","query":"tracked one","clicks":2,"impressions":20,"position":4,"branded":false},
    {"date":"2026-12-01","query":"sync example shop","clicks":3,"impressions":10,"position":1.2,"branded":true},
    {"date":"2026-12-02","query":"sync example shop","clicks":1,"impressions":8,"position":1.4,"branded":true}]');
select tests.ok('queries: running twice changes nothing',
  (select count(*) || '/' || sum(clicks) from keyword_performance where website_id = '30000000-0000-0000-0000-000000000000') = '3/6');
select sync_query_performance('30000000-0000-0000-0000-000000000000', '2026-12-02', '2026-12-02', '[]');
select tests.ok('queries: an empty answer clears just that window',
  (select count(*) from keyword_performance where website_id = '30000000-0000-0000-0000-000000000000') = 2);

-- C: pages.
select sync_page_performance('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-01',
  '[{"date":"2026-12-01","page":"https://sync.example/","clicks":4,"impressions":30,"position":2}]');
select sync_page_performance('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-01',
  '[{"date":"2026-12-01","page":"https://sync.example/","clicks":4,"impressions":30,"position":2}]');
select tests.ok('pages: one page, one row, after two runs',
  (select count(*) from website_pages where website_id = '30000000-0000-0000-0000-000000000000') = 1
  and (select count(*) from page_performance where website_id = '30000000-0000-0000-0000-000000000000') = 1);

-- E: dates.
select refresh_website_dates('30000000-0000-0000-0000-000000000000');
select tests.ok('dates: newest day, newest final day, sync time',
  (select latest_data_date = '2026-12-03' and final_data_date = '2026-12-03' and last_synced_at is not null
     from websites where id = '30000000-0000-0000-0000-000000000000'));

-- D: retention.
select purge_history('30000000-0000-0000-0000-000000000000', '2026-12-02');
select tests.ok('retention: old rows go, untracked queries without history go, tracked ones stay',
  (select count(*) from search_performance where website_id = '30000000-0000-0000-0000-000000000000') = 1
  and (select count(*) from keyword_performance where website_id = '30000000-0000-0000-0000-000000000000') = 0
  and (select array_agg(query) from keywords where website_id = '30000000-0000-0000-0000-000000000000') = array['tracked one']
  and (select count(*) from website_pages where website_id = '30000000-0000-0000-0000-000000000000') = 1);

-- Browsers can't call any of it.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
do $$ begin
  begin perform sync_site_totals('30000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-01', '[]');
    raise exception 'FAIL: browser role ran sync_site_totals';
  exception when insufficient_privilege then raise notice 'ok - sync writes are server-only'; end;
  begin perform purge_history('30000000-0000-0000-0000-000000000000', '2030-01-01');
    raise exception 'FAIL: browser role ran purge_history';
  exception when insufficient_privilege then raise notice 'ok - retention is server-only'; end;
  begin perform refresh_website_dates('30000000-0000-0000-0000-000000000000');
    raise exception 'FAIL: browser role ran refresh_website_dates';
  exception when insufficient_privilege then raise notice 'ok - date refresh is server-only'; end;
end $$;
reset role;

\echo 'ALL SYNC ENGINE TESTS PASSED'
