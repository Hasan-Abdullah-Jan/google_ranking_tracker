-- SimpleRank: dashboard read functions (blueprint §6, §10).
--
-- Speed: as `security invoker`, every row these functions read is checked by the RLS policy owns_website(),
-- one call per row: ~120 ms instead of ~5 ms on a 30k-row site, and worse at 16 months. So the read functions
-- check ownership ONCE up front (owns_website uses the caller's JWT, auth.uid()) and then read as definer.
-- A caller who doesn't own the site gets zero rows, exactly as RLS would give them.

-- Headline KPIs for a range plus the equal-length previous range (same math as before, now guarded once).
create or replace function public.get_overview(p_website uuid, p_start date, p_end date)
returns table (clicks bigint, impressions bigint, ctr numeric, avg_position numeric,
               prev_clicks bigint, prev_impressions bigint, prev_ctr numeric, prev_avg_position numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owns_website(p_website) then return; end if;
  return query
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
end $$;

-- Keyword table with change vs previous period (same contract as before, now guarded once).
create or replace function public.get_keywords(
  p_website uuid, p_start date, p_end date,
  p_tracked_only boolean default false, p_search text default null,
  p_limit int default 100, p_offset int default 0)
returns table (keyword_id bigint, query text, is_tracked boolean, is_branded boolean,
               clicks bigint, impressions bigint, ctr numeric, avg_position numeric,
               clicks_change bigint, position_change numeric)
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
     where kp.website_id = p_website
       and kp.date between p_start - (p_end - p_start + 1) and p_start - 1
     group by kp.keyword_id)
  select k.id, k.query, k.is_tracked, k.is_branded,
         coalesce(cur.c, 0)::bigint, coalesce(cur.i, 0)::bigint,
         round(cur.c::numeric / nullif(cur.i, 0), 4), round(cur.pos::numeric, 1),
         (coalesce(cur.c, 0) - coalesce(prev.c, 0))::bigint,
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
end $$;

-- Biggest movers: the searches whose clicks changed most between two periods, p_limit gainers and p_limit losers.
-- A full join, so searches that lost every click count as losers and brand-new ones as gainers. The comparison
-- period is passed in, so it can be the previous period or the same period last year.
create function public.get_movers(
  p_website uuid, p_start date, p_end date, p_prev_start date, p_prev_end date, p_limit int default 5)
returns table (keyword_id bigint, query text, is_branded boolean, is_tracked boolean,
               clicks bigint, prev_clicks bigint, clicks_change bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owns_website(p_website) then return; end if;
  return query
  with cur as (
    select kp.keyword_id, sum(kp.clicks) c from public.keyword_performance kp
     where kp.website_id = p_website and kp.date between p_start and p_end
     group by kp.keyword_id),
  prev as (
    select kp.keyword_id, sum(kp.clicks) c from public.keyword_performance kp
     where kp.website_id = p_website and kp.date between p_prev_start and p_prev_end
     group by kp.keyword_id),
  changes as (
    select coalesce(cur.keyword_id, prev.keyword_id) id, coalesce(cur.c, 0) c, coalesce(prev.c, 0) pc,
           coalesce(cur.c, 0) - coalesce(prev.c, 0) d
      from cur full join prev on prev.keyword_id = cur.keyword_id),
  up as (select * from changes where changes.d > 0 order by changes.d desc, changes.id limit least(p_limit, 50)),
  down as (select * from changes where changes.d < 0 order by changes.d asc, changes.id limit least(p_limit, 50))
  select k.id, k.query, k.is_branded, k.is_tracked, m.c::bigint, m.pc::bigint, m.d::bigint
    from (select * from up union all select * from down) m
    join public.keywords k on k.id = m.id
   order by m.d desc, k.query;
end $$;

-- First day of stored data: comparisons are only shown when the comparison period is fully covered.
create function public.get_data_start(p_website uuid)
returns date
language sql stable security definer set search_path = '' as $$
  select min(s.date) from public.search_performance s
   where s.website_id = p_website and public.owns_website(p_website);
$$;

revoke execute on function public.get_overview(uuid, date, date)                              from public, anon;
revoke execute on function public.get_keywords(uuid, date, date, boolean, text, int, int)     from public, anon;
revoke execute on function public.get_movers(uuid, date, date, date, date, int)              from public, anon;
revoke execute on function public.get_data_start(uuid)                                       from public, anon;
grant  execute on function public.get_movers(uuid, date, date, date, date, int)              to authenticated;
grant  execute on function public.get_data_start(uuid)                                       to authenticated;
