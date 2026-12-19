-- SimpleRank: Keywords page (blueprint §10): server-side paging, filters, sorting and sparklines for queries and
-- pages, and keyword tracking with the plan limit enforced in the database transaction.
--
-- Same pattern as the dashboard functions: `security definer` with one ownership check up front, because RLS would
-- call owns_website() for every row read (see 20261220000000_dashboard.sql).

-- ───────────────────────── Shared helpers ─────────────────────────

-- Position buckets as Search Console users think of them, on the position shown (one decimal):
-- top3 = 1–3, page1 = 4–10, page2 = 11–20, beyond = 21+.
create function public.position_bucket_matches(p_position numeric, p_bucket text) returns boolean
language sql immutable set search_path = '' as $$
  select case p_bucket
    when 'top3'   then p_position <= 3
    when 'page1'  then p_position > 3  and p_position <= 10
    when 'page2'  then p_position > 10 and p_position <= 20
    when 'beyond' then p_position > 20
    else true end;
$$;

-- ILIKE pattern for a literal substring: % and _ typed by the user match themselves.
create function public.contains_pattern(p_text text) returns text
language sql immutable set search_path = '' as $$
  select '%' || replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

-- ───────────────────────── Queries ─────────────────────────

-- Replaces the Prompt 0 signature: the comparison period is passed in (previous period or last year), and the
-- table is filtered, sorted and paged in SQL (up to 10,000 rows a call, for the CSV export). total_count is the number of
-- rows before paging.
-- spark: daily clicks from p_spark_start to p_end for the rows on this page only (0 on days without data).
drop function public.get_keywords(uuid, date, date, boolean, text, int, int);
create function public.get_keywords(
  p_website uuid, p_start date, p_end date, p_prev_start date, p_prev_end date,
  p_tracked_only boolean default false,
  p_branded boolean default null,          -- null: all · true: brand searches · false: everything else
  p_position text default null,            -- top3 | page1 | page2 | beyond | null
  p_search text default null,
  p_sort text default 'clicks',            -- query | clicks | impressions | ctr | position | clicks_change | position_change
  p_desc boolean default true,
  p_limit int default 50, p_offset int default 0,
  p_spark_start date default null)
returns table (keyword_id bigint, query text, is_tracked boolean, is_branded boolean,
               clicks bigint, impressions bigint, ctr numeric, avg_position numeric,
               clicks_change bigint, position_change numeric, total_count bigint, spark int[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owns_website(p_website) then return; end if;
  return query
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
     where kp.website_id = p_website and kp.date between p_prev_start and p_prev_end
     group by kp.keyword_id),
  rows as (
    -- Tracked keywords are listed even with no impressions in the range.
    select k.id, k.query q, k.is_tracked t, k.is_branded b,
           coalesce(cur.c, 0)::bigint c, coalesce(cur.i, 0)::bigint i,
           round(cur.c::numeric / nullif(cur.i, 0), 4) r,
           round(cur.pos::numeric, 1) p,
           (coalesce(cur.c, 0) - coalesce(prev.c, 0))::bigint dc,
           round((prev.pos - cur.pos)::numeric, 1) dp
      from public.keywords k
      left join cur  on cur.keyword_id  = k.id
      left join prev on prev.keyword_id = k.id
     where k.website_id = p_website
       and (cur.keyword_id is not null or k.is_tracked)
       and (not p_tracked_only or k.is_tracked)
       and (p_branded is null or k.is_branded = p_branded)
       and (p_search is null or k.query ilike public.contains_pattern(p_search))),
  filtered as (
    select rows.*, count(*) over () n,
           case p_sort when 'impressions' then rows.i::numeric when 'ctr' then rows.r when 'position' then rows.p
                       when 'clicks_change' then rows.dc::numeric when 'position_change' then rows.dp
                       when 'query' then null else rows.c::numeric end sk
      from rows
     where p_position is null or public.position_bucket_matches(rows.p, p_position)),
  page as (
    select * from filtered f
     order by case when p_sort = 'query' and not p_desc then f.q end asc,
              case when p_sort = 'query' and p_desc then f.q end desc,
              case when p_desc then -f.sk else f.sk end asc nulls last,
              f.c desc, f.i desc, f.id
     limit least(greatest(p_limit, 1), 10000) offset greatest(p_offset, 0))
  select page.id, page.q, page.t, page.b, page.c, page.i, page.r, page.p, page.dc, page.dp, page.n,
         case when p_spark_start is null then null else
           (select array_agg(coalesce(kp.clicks, 0) order by d.day)
              from generate_series(p_spark_start, p_end, interval '1 day') d(day)
              left join public.keyword_performance kp on kp.keyword_id = page.id and kp.date = d.day::date) end
    from page
   order by case when p_sort = 'query' and not p_desc then page.q end asc,
            case when p_sort = 'query' and p_desc then page.q end desc,
            case when p_desc then -page.sk else page.sk end asc nulls last,
            page.c desc, page.i desc, page.id;
end $$;

-- ───────────────────────── Pages ─────────────────────────

create function public.get_pages(
  p_website uuid, p_start date, p_end date, p_prev_start date, p_prev_end date,
  p_position text default null, p_search text default null,
  p_sort text default 'clicks', p_desc boolean default true,
  p_limit int default 50, p_offset int default 0,
  p_spark_start date default null)
returns table (page_id bigint, url text, clicks bigint, impressions bigint, ctr numeric, avg_position numeric,
               clicks_change bigint, position_change numeric, total_count bigint, spark int[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owns_website(p_website) then return; end if;
  return query
  with cur as (
    select pp.page_id, sum(pp.clicks) c, sum(pp.impressions) i,
           sum(pp.position::float8 * pp.impressions) / nullif(sum(pp.impressions), 0) pos
      from public.page_performance pp
     where pp.website_id = p_website and pp.date between p_start and p_end
     group by pp.page_id),
  prev as (
    select pp.page_id, sum(pp.clicks) c,
           sum(pp.position::float8 * pp.impressions) / nullif(sum(pp.impressions), 0) pos
      from public.page_performance pp
     where pp.website_id = p_website and pp.date between p_prev_start and p_prev_end
     group by pp.page_id),
  rows as (
    select wp.id, wp.url u, cur.c::bigint c, cur.i::bigint i,
           round(cur.c::numeric / nullif(cur.i, 0), 4) r, round(cur.pos::numeric, 1) p,
           (cur.c - coalesce(prev.c, 0))::bigint dc, round((prev.pos - cur.pos)::numeric, 1) dp
      from cur
      join public.website_pages wp on wp.id = cur.page_id
      left join prev on prev.page_id = cur.page_id
     where p_search is null or wp.url ilike public.contains_pattern(p_search)),
  filtered as (
    select rows.*, count(*) over () n,
           case p_sort when 'impressions' then rows.i::numeric when 'ctr' then rows.r when 'position' then rows.p
                       when 'clicks_change' then rows.dc::numeric when 'position_change' then rows.dp
                       when 'url' then null else rows.c::numeric end sk
      from rows
     where p_position is null or public.position_bucket_matches(rows.p, p_position)),
  page as (
    select * from filtered f
     order by case when p_sort = 'url' and not p_desc then f.u end asc,
              case when p_sort = 'url' and p_desc then f.u end desc,
              case when p_desc then -f.sk else f.sk end asc nulls last,
              f.c desc, f.i desc, f.id
     limit least(greatest(p_limit, 1), 10000) offset greatest(p_offset, 0))
  select page.id, page.u, page.c, page.i, page.r, page.p, page.dc, page.dp, page.n,
         case when p_spark_start is null then null else
           (select array_agg(coalesce(pp.clicks, 0) order by d.day)
              from generate_series(p_spark_start, p_end, interval '1 day') d(day)
              left join public.page_performance pp on pp.page_id = page.id and pp.date = d.day::date) end
    from page
   order by case when p_sort = 'url' and not p_desc then page.u end asc,
            case when p_sort = 'url' and p_desc then page.u end desc,
            case when p_desc then -page.sk else page.sk end asc nulls last,
            page.c desc, page.i desc, page.id;
end $$;

-- ───────────────────────── Tracking ─────────────────────────

-- Tracking changes go through the server so the plan limit can't be skipped by calling the API directly.
drop policy edit_own on keywords;
revoke update (is_tracked) on keywords from authenticated;

-- Star or unstar one keyword. The website row is locked so two requests at once can't both take the last slot.
-- p_limit comes from lib/plans.ts on the server (service role only), never from a browser.
-- Returns: 'ok' | 'limit' | 'not_found'.
create function public.set_keyword_tracked(p_website uuid, p_keyword bigint, p_tracked boolean, p_limit int)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_current boolean;
begin
  perform 1 from public.websites where id = p_website for update;
  if not found then return 'not_found'; end if;
  select is_tracked into v_current from public.keywords where id = p_keyword and website_id = p_website;
  if not found then return 'not_found'; end if;
  if p_tracked and not v_current
     and (select count(*) from public.keywords where website_id = p_website and is_tracked) >= p_limit then
    return 'limit';
  end if;
  update public.keywords set is_tracked = p_tracked where id = p_keyword and is_tracked is distinct from p_tracked;
  return 'ok';
end $$;

revoke execute on function public.get_keywords(uuid, date, date, date, date, boolean, boolean, text, text, text, boolean, int, int, date)
  from public, anon;
grant  execute on function public.get_keywords(uuid, date, date, date, date, boolean, boolean, text, text, text, boolean, int, int, date)
  to authenticated;
revoke execute on function public.get_pages(uuid, date, date, date, date, text, text, text, boolean, int, int, date) from public, anon;
grant  execute on function public.get_pages(uuid, date, date, date, date, text, text, text, boolean, int, int, date) to authenticated;
revoke execute on function public.set_keyword_tracked(uuid, bigint, boolean, int) from public, anon, authenticated;
