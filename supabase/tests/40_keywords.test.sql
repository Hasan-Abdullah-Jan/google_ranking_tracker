-- Assertion tests for the Keywords page functions: filters, sorting, paging, sparklines, pages, and tracking limits.
-- Run after 30_dashboard.test.sql (it reuses tests.ok and the users from file 10).

insert into websites (id, user_id, gsc_site_url, domain, name) values
  ('50000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'sc-domain:kw.example', 'kw.example', 'Kw'),
  ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'sc-domain:kw2.example', 'kw2.example', 'Kw2');
insert into keywords (website_id, query, is_branded, is_tracked) values
  ('50000000-0000-0000-0000-000000000000', 'kw shop',        true,  false),  -- pos 1.5, 10 clicks/day
  ('50000000-0000-0000-0000-000000000000', 'buy tea',        false, true),   -- pos 6, 4 clicks/day, previous pos 9
  ('50000000-0000-0000-0000-000000000000', 'tea 100% leaf',  false, false),  -- pos 15, 1 click/day
  ('50000000-0000-0000-0000-000000000000', 'tea_bags',       false, false),  -- pos 40, 0 clicks, only on Dec 10
  ('50000000-0000-0000-0000-000000000000', 'starred unseen', false, true),   -- tracked, no data
  ('50000000-0000-0000-0000-000000000000', 'old news',       false, false),  -- data only before the range
  ('50000000-0000-0000-0000-000000000001', 'other site',     false, false);
-- Current period: Dec 8-14. Previous: Dec 1-7.
insert into keyword_performance (keyword_id, website_id, date, clicks, impressions, position)
select k.id, k.website_id, d::date, v.c, v.i, case when d < '2026-12-08' then v.prev_pos else v.pos end
  from (values ('kw shop', 10, 20, 1.5, 1.5), ('buy tea', 4, 50, 6.0, 9.0), ('tea 100% leaf', 1, 40, 15.0, 15.0)) v(q, c, i, pos, prev_pos)
  join keywords k on k.query = v.q
  cross join generate_series('2026-12-01'::date, '2026-12-14', '1 day') d;
insert into keyword_performance (keyword_id, website_id, date, clicks, impressions, position)
select id, website_id, '2026-12-10'::date, 0, 3, 40 from keywords where query = 'tea_bags'
union all select id, website_id, '2026-12-02', 2, 9, 7 from keywords where query = 'old news';

insert into website_pages (website_id, url) values
  ('50000000-0000-0000-0000-000000000000', 'https://kw.example/'),
  ('50000000-0000-0000-0000-000000000000', 'https://kw.example/tea/buy'),
  ('50000000-0000-0000-0000-000000000000', 'https://kw.example/never');
insert into page_performance (page_id, website_id, date, clicks, impressions, position)
select p.id, p.website_id, d::date, v.c, v.i, v.pos
  from (values ('https://kw.example/', 12, 30, 2.0), ('https://kw.example/tea/buy', 3, 60, 12.0)) v(u, c, i, pos)
  join website_pages p on p.url = v.u
  cross join generate_series('2026-12-08'::date, '2026-12-14', '1 day') d;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;

-- Default: by clicks, tracked rows included without data, rows outside the range left out.
select tests.ok('keywords: default order by clicks, tracked rows kept, out-of-range rows dropped',
  (select array_agg(query order by ord) from (
     select query, row_number() over () ord
       from get_keywords('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')) t)
  = array['kw shop', 'buy tea', 'tea 100% leaf', 'tea_bags', 'starred unseen']);
select tests.ok('keywords: totals, CTR, weighted position, change vs the period passed in',
  (select clicks = 28 and impressions = 350 and ctr = 0.08 and avg_position = 6.0 and clicks_change = 0
          and position_change = 3.0 and total_count = 5
     from get_keywords('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')
    where query = 'buy tea'));

-- Filters.
select tests.ok('filter: tracked only',
  (select array_agg(query order by query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_tracked_only => true)) = array['buy tea', 'starred unseen']);
select tests.ok('filter: brand and non-brand',
  (select array_agg(query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_branded => true)) = array['kw shop']
  and (select count(*) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_branded => false)) = 4);
select tests.ok('filter: position buckets 1-3, 4-10, 11-20, 21+ (rows without a position drop out)',
  (select string_agg(b || '=' || coalesce((select string_agg(query, ',') from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_position => b)), ''), ' ' order by b)
     from unnest(array['beyond', 'page1', 'page2', 'top3']) b)
  = 'beyond=tea_bags page1=buy tea page2=tea 100% leaf top3=kw shop');
select tests.ok('filter: search is a literal substring, so % and _ match themselves',
  (select array_agg(query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_search => '100%')) = array['tea 100% leaf']
  and (select array_agg(query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_search => 'a_b')) = array['tea_bags']
  and (select array_agg(query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_search => 'TEA_')) = array['tea_bags']);

-- Sorting and paging.
select tests.ok('sort: position ascending puts the best first and rows without a position last',
  (select array_agg(query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_sort => 'position', p_desc => false))
  = array['kw shop', 'buy tea', 'tea 100% leaf', 'tea_bags', 'starred unseen']);
select tests.ok('sort: by query, A to Z',
  (select array_agg(query) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_sort => 'query', p_desc => false))
  = array['buy tea', 'kw shop', 'starred unseen', 'tea 100% leaf', 'tea_bags']);
select tests.ok('paging: limit and offset, with the total before paging',
  (select array_agg(query || ':' || total_count) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07', p_limit => 2, p_offset => 2))
  = array['tea 100% leaf:5', 'tea_bags:5']);
select tests.ok('spark: one value per day for the rows on the page, zeros where there is no data',
  (select spark from get_keywords('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07',
     p_spark_start => '2026-12-08') where query = 'buy tea') = array[4, 4, 4, 4, 4, 4, 4]
  and (select spark from get_keywords('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07',
     p_spark_start => '2026-12-08') where query = 'starred unseen') = array[0, 0, 0, 0, 0, 0, 0]
  and (select bool_and(spark is null) from get_keywords('50000000-0000-0000-0000-000000000000',
     '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')));

-- Pages.
select tests.ok('pages: only pages with data, by clicks, with totals and change',
  (select array_agg(url || ':' || clicks || ':' || clicks_change || ':' || avg_position || ':' || total_count)
     from get_pages('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07'))
  = array['https://kw.example/:84:84:2.0:2', 'https://kw.example/tea/buy:21:21:12.0:2']);
select tests.ok('pages: search, position bucket, URL sort, sparkline',
  (select array_agg(url) from get_pages('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14',
     '2026-12-01', '2026-12-07', p_search => '/tea/')) = array['https://kw.example/tea/buy']
  and (select array_agg(url) from get_pages('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14',
     '2026-12-01', '2026-12-07', p_position => 'page2')) = array['https://kw.example/tea/buy']
  and (select array_agg(url) from get_pages('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14',
     '2026-12-01', '2026-12-07', p_sort => 'url', p_desc => true)) = array['https://kw.example/tea/buy', 'https://kw.example/']
  and (select spark from get_pages('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14',
     '2026-12-01', '2026-12-07', p_spark_start => '2026-12-12') where url = 'https://kw.example/') = array[12, 12, 12]);

-- Browsers can't change tracking themselves, or call the server's tracking function.
do $$ begin
  begin perform set_keyword_tracked('50000000-0000-0000-0000-000000000000', 1, true, 1000);
    raise exception 'FAIL: browser role ran set_keyword_tracked';
  exception when insufficient_privilege then raise notice 'ok - tracking limits are applied by the server'; end;
end $$;

-- Someone else's site: nothing.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select tests.ok('stranger: no keywords, no pages',
  (select count(*) from get_keywords('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')) = 0
  and (select count(*) from get_pages('50000000-0000-0000-0000-000000000000', '2026-12-08', '2026-12-14', '2026-12-01', '2026-12-07')) = 0);
reset role;

-- Tracking (as the server). Each change is its own statement, so the check after it sees the result.
create function pg_temp.track(q text, on_off boolean, lim int) returns text language sql as $$
  select set_keyword_tracked('50000000-0000-0000-0000-000000000000', (select id from keywords where query = q), on_off, lim) $$;
select tests.ok('track: within the limit (2 of 3 used)', pg_temp.track('kw shop', true, 3) = 'ok');
select tests.ok('track: saved', (select is_tracked from keywords where query = 'kw shop'));
select tests.ok('track: the limit holds', pg_temp.track('tea_bags', true, 3) = 'limit');
select tests.ok('track: nothing saved over the limit', not (select is_tracked from keywords where query = 'tea_bags'));
select tests.ok('track: re-starring a tracked keyword at the limit is fine', pg_temp.track('kw shop', true, 3) = 'ok');
select tests.ok('track: untracking frees a slot', pg_temp.track('kw shop', false, 3) = 'ok');
select tests.ok('track: the freed slot can be used', pg_temp.track('tea_bags', true, 3) = 'ok');
select tests.ok('track: 3 tracked', (select count(*) from keywords
  where website_id = '50000000-0000-0000-0000-000000000000' and is_tracked) = 3);
select tests.ok('track: a keyword from another site is not found',
  set_keyword_tracked('50000000-0000-0000-0000-000000000000', (select id from keywords where query = 'other site'), true, 100) = 'not_found');
select tests.ok('track: and it stays untracked', not (select is_tracked from keywords where query = 'other site'));

\echo 'ALL KEYWORDS TESTS PASSED'
