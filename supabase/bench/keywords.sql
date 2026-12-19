-- Keywords page speed check (Prompt 6 "Done when": 10k+ queries, < 300 ms per page of server time).
-- Seeds a Pro-sized site (12,000 distinct queries, 1,000 a day for 480 days = 480k rows, 2,000 pages), then times
-- the calls the Keywords page makes. Run on a THROWAWAY database after the stub and every migration:
--   psql "$TEST_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stub.sql \
--        $(for f in supabase/migrations/*.sql; do echo -f $f; done) -f supabase/bench/keywords.sql
-- Each "Time:" line is one page of the table. Measured locally (Postgres 17): 15–110 ms.

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000aa');
insert into websites (id, user_id, gsc_site_url, domain, name) values
  ('60000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000aa', 'sc-domain:perf.example', 'perf.example', 'Perf');
insert into keywords (website_id, query, is_branded, is_tracked)
select '60000000-0000-0000-0000-000000000000', 'query number ' || g, g % 50 = 0, g <= 200 from generate_series(1, 12000) g;
-- 480 days x 1000 queries/day (the Pro cap), rotating through 12,000 distinct queries.
insert into keyword_performance (keyword_id, website_id, date, clicks, impressions, position)
select k.id, k.website_id, d::date, (k.id % 7)::int, 10 + (k.id % 90)::int, 1 + (k.id % 60)
  from generate_series('2025-08-26'::date, '2026-12-18', '1 day') d
  join keywords k on k.website_id = '60000000-0000-0000-0000-000000000000'
   and (k.id + (d::date - '2025-01-01'::date)) % 12 = 0;
insert into website_pages (website_id, url)
select '60000000-0000-0000-0000-000000000000', 'https://perf.example/p/' || g from generate_series(1, 2000) g;
insert into page_performance (page_id, website_id, date, clicks, impressions, position)
select p.id, p.website_id, d::date, (p.id % 9)::int, 20 + (p.id % 50)::int, 1 + (p.id % 40)
  from generate_series('2025-08-26'::date, '2026-12-18', '1 day') d
  join website_pages p on p.website_id = '60000000-0000-0000-0000-000000000000' and (p.id + (d::date - '2025-01-01'::date)) % 4 = 0;
analyze;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000aa', false);
set role authenticated;
\timing on
\o /dev/null
-- warm up
select * from get_keywords('60000000-0000-0000-0000-000000000000', '2026-11-21', '2026-12-18', '2026-10-24', '2026-11-20', p_spark_start => '2026-11-21');
\o
\echo '28 days, by clicks, page 1'
\o /dev/null
select * from get_keywords('60000000-0000-0000-0000-000000000000', '2026-11-21', '2026-12-18', '2026-10-24', '2026-11-20', p_spark_start => '2026-11-21');
\o
\echo '28 days, by position, page 40, search'
\o /dev/null
select * from get_keywords('60000000-0000-0000-0000-000000000000', '2026-11-21', '2026-12-18', '2026-10-24', '2026-11-20', p_search => 'number 1', p_sort => 'position', p_desc => false, p_offset => 1950, p_spark_start => '2026-11-21');
\o
\echo '3 months'
\o /dev/null
select * from get_keywords('60000000-0000-0000-0000-000000000000', '2026-09-19', '2026-12-18', '2026-06-20', '2026-09-18', p_spark_start => '2026-11-21');
\o
\echo '16 months, by clicks change, branded off'
\o /dev/null
select * from get_keywords('60000000-0000-0000-0000-000000000000', '2025-08-31', '2026-12-18', '2024-05-17', '2025-08-30', p_branded => false, p_sort => 'clicks_change', p_spark_start => '2026-11-21');
\o
\echo '16 months, tracked only'
\o /dev/null
select * from get_keywords('60000000-0000-0000-0000-000000000000', '2025-08-31', '2026-12-18', '2024-05-17', '2025-08-30', p_tracked_only => true, p_spark_start => '2026-11-21');
\o
\echo 'pages 28 days'
\o /dev/null
select * from get_pages('60000000-0000-0000-0000-000000000000', '2026-11-21', '2026-12-18', '2026-10-24', '2026-11-20', p_spark_start => '2026-11-21');
\o
\echo 'pages 16 months'
\o /dev/null
select * from get_pages('60000000-0000-0000-0000-000000000000', '2025-08-31', '2026-12-18', '2024-05-17', '2025-08-30', p_spark_start => '2026-11-21');
\o
