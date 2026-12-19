-- SimpleRank: sync engine write functions (blueprint §5.3).
-- Each function replaces one date window of one site in a single transaction, so a sync is idempotent (run it
-- twice: same rows) and readers never see a half-written window. Only the server calls these, with the secret key.

-- A: site totals per day ([date]). Days Google no longer reports in the window are removed.
create function public.sync_site_totals(p_website uuid, p_start date, p_end date, p_rows jsonb)
returns integer
language plpgsql set search_path = '' as $$
declare
  n integer;
begin
  delete from public.search_performance s
   where s.website_id = p_website and s.date between p_start and p_end;
  insert into public.search_performance (website_id, date, clicks, impressions, position, provisional)
  select p_website, r.date, r.clicks, r.impressions, r.position, r.provisional
    from jsonb_to_recordset(p_rows) as r(date date, clicks integer, impressions integer, position real, provisional boolean)
   where r.date between p_start and p_end;
  get diagnostics n = row_count;
  return n;
end $$;

-- B: query x day ([date, query]), already cut to the plan's top N per day plus tracked queries.
-- Adds new queries to the dictionary and keeps is_branded current; never touches is_tracked.
create function public.sync_query_performance(p_website uuid, p_start date, p_end date, p_rows jsonb)
returns integer
language plpgsql set search_path = '' as $$
declare
  n integer;
begin
  insert into public.keywords (website_id, query, is_branded)
  -- Sorted, so concurrent jobs for one site lock dictionary rows in the same order (no deadlocks).
  select distinct on (r.query) p_website, r.query, r.branded
    from jsonb_to_recordset(p_rows) as r(query text, branded boolean)
   order by r.query
  on conflict (website_id, query) do update set is_branded = excluded.is_branded
   where public.keywords.is_branded is distinct from excluded.is_branded;

  delete from public.keyword_performance kp
   where kp.website_id = p_website and kp.date between p_start and p_end;
  insert into public.keyword_performance (keyword_id, website_id, date, clicks, impressions, position)
  select k.id, p_website, r.date, r.clicks, r.impressions, r.position
    from jsonb_to_recordset(p_rows) as r(date date, query text, clicks integer, impressions integer, position real)
    join public.keywords k on k.website_id = p_website and k.query = r.query
   where r.date between p_start and p_end;
  get diagnostics n = row_count;
  return n;
end $$;

-- C: page x day ([date, page]).
create function public.sync_page_performance(p_website uuid, p_start date, p_end date, p_rows jsonb)
returns integer
language plpgsql set search_path = '' as $$
declare
  n integer;
begin
  insert into public.website_pages (website_id, url)
  select distinct p_website, r.page
    from jsonb_to_recordset(p_rows) as r(page text)
   order by r.page
  on conflict (website_id, url) do nothing;

  delete from public.page_performance pp
   where pp.website_id = p_website and pp.date between p_start and p_end;
  insert into public.page_performance (page_id, website_id, date, clicks, impressions, position)
  select p.id, p_website, r.date, r.clicks, r.impressions, r.position
    from jsonb_to_recordset(p_rows) as r(date date, page text, clicks integer, impressions integer, position real)
    join public.website_pages p on p.website_id = p_website and p.url = r.page
   where r.date between p_start and p_end;
  get diagnostics n = row_count;
  return n;
end $$;

-- D: retention. Drops performance rows older than the plan allows, then queries nobody tracks that have no
-- history left. Pages stay: they also hold crawl and index data.
create function public.purge_history(p_website uuid, p_before date)
returns void
language sql set search_path = '' as $$
  delete from public.search_performance  where website_id = p_website and date < p_before;
  delete from public.keyword_performance where website_id = p_website and date < p_before;
  delete from public.page_performance    where website_id = p_website and date < p_before;
  delete from public.keywords k
   where k.website_id = p_website and not k.is_tracked
     and not exists (select 1 from public.keyword_performance kp where kp.keyword_id = k.id);
$$;

-- E: the dates the dashboard is built around ("Google data through Dec 15").
create function public.refresh_website_dates(p_website uuid)
returns void
language sql set search_path = '' as $$
  update public.websites w
     set latest_data_date = (select max(s.date) from public.search_performance s where s.website_id = p_website),
         final_data_date  = (select max(s.date) from public.search_performance s
                              where s.website_id = p_website and not s.provisional),
         last_synced_at   = now()
   where w.id = p_website;
$$;

revoke execute on function public.sync_site_totals(uuid, date, date, jsonb)       from public, anon, authenticated;
revoke execute on function public.sync_query_performance(uuid, date, date, jsonb) from public, anon, authenticated;
revoke execute on function public.sync_page_performance(uuid, date, date, jsonb)  from public, anon, authenticated;
revoke execute on function public.purge_history(uuid, date)                       from public, anon, authenticated;
revoke execute on function public.refresh_website_dates(uuid)                     from public, anon, authenticated;
