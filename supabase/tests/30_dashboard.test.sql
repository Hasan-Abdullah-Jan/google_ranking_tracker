-- Assertion tests for the dashboard read functions: biggest movers, data start, and that only the owner can read them.
-- Run after 20_sync_engine.test.sql (it reuses tests.ok and the users from file 10):
--   ... -f supabase/migrations/20261220000000_dashboard.sql ... -f supabase/tests/30_dashboard.test.sql

insert into websites (id, user_id, gsc_site_url, domain, name) values
  ('40000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'sc-domain:movers.example', 'movers.example', 'Movers');
insert into search_performance (website_id, date, clicks, impressions, position, provisional) values
  ('40000000-0000-0000-0000-000000000000', '2026-11-20', 10, 100, 5, false),
  ('40000000-0000-0000-0000-000000000000', '2026-12-10', 20, 200, 4, false);
insert into keywords (website_id, query, is_branded, is_tracked) values
  ('40000000-0000-0000-0000-000000000000', 'rising', false, true),
  ('40000000-0000-0000-0000-000000000000', 'falling', false, false),
  ('40000000-0000-0000-0000-000000000000', 'new', true, false),
  ('40000000-0000-0000-0000-000000000000', 'gone', false, false),
  ('40000000-0000-0000-0000-000000000000', 'steady', false, false);
-- Previous period: Nov 1-30. Current period: Dec 1-30.
insert into keyword_performance (keyword_id, website_id, date, clicks, impressions, position)
select k.id, k.website_id, v.d::date, v.c, v.c * 10, 3
  from (values ('rising', '2026-11-05', 2), ('rising', '2026-12-05', 9), ('rising', '2026-12-06', 3),
               ('falling', '2026-11-05', 8), ('falling', '2026-12-05', 1),
               ('new', '2026-12-07', 4),
               ('gone', '2026-11-08', 6),
               ('steady', '2026-11-09', 5), ('steady', '2026-12-09', 5),
               ('rising', '2026-10-01', 99)) v(q, d, c)       -- outside both periods: ignored
  join keywords k on k.query = v.q and k.website_id = '40000000-0000-0000-0000-000000000000';

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;

select tests.ok('movers: gainers then losers, biggest change first, unchanged searches left out',
  (select array_agg(query || ':' || clicks_change order by clicks_change desc, query)
     from get_movers('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30'))
  = array['rising:10', 'new:4', 'gone:-6', 'falling:-7']);
select tests.ok('movers: current and previous clicks, flags from the dictionary',
  (select clicks = 12 and prev_clicks = 2 and is_tracked and not is_branded
     from get_movers('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30')
    where query = 'rising')
  and (select clicks = 4 and prev_clicks = 0 and is_branded
     from get_movers('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30')
    where query = 'new'));
select tests.ok('movers: the limit applies to each side',
  (select count(*) from get_movers('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30',
                                   '2026-11-01', '2026-11-30', 1)) = 2);
select tests.ok('data start: the first stored day',
  get_data_start('40000000-0000-0000-0000-000000000000') = '2026-11-20');

-- Someone else gets nothing back, not even an empty totals row.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select tests.ok('stranger: no movers',
  (select count(*) from get_movers('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30')) = 0);
select tests.ok('stranger: no data start', get_data_start('40000000-0000-0000-0000-000000000000') is null);
select tests.ok('stranger: no keywords',
  (select count(*) from get_keywords('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30')) = 0);
select tests.ok('stranger: no overview',
  (select count(*) from get_overview('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30')) = 0);
reset role;

-- Signed-out visitors can't call them at all.
set role anon;
do $$ begin
  begin perform get_movers('40000000-0000-0000-0000-000000000000', '2026-12-01', '2026-12-30', '2026-11-01', '2026-11-30');
    raise exception 'FAIL: anon ran get_movers';
  exception when insufficient_privilege then raise notice 'ok - movers need a signed-in user'; end;
  begin perform get_data_start('40000000-0000-0000-0000-000000000000');
    raise exception 'FAIL: anon ran get_data_start';
  exception when insufficient_privilege then raise notice 'ok - data start needs a signed-in user'; end;
end $$;
reset role;

\echo 'ALL DASHBOARD TESTS PASSED'
