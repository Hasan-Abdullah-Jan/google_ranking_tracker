-- SimpleRank: scheduling. Run ONCE in the Supabase SQL editor after the first Vercel deploy.
-- Why Supabase pg_cron instead of Vercel Cron: Vercel Hobby cron runs at most once a day;
-- pg_cron is free, runs every minute if needed, and only calls the app when there is work.
-- Replace the two placeholders below before running.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net  with schema extensions;

select vault.create_secret('<SAME VALUE AS CRON_SECRET ENV VAR>', 'cron_secret');
select vault.create_secret('https://<your-app-domain>',          'app_url');

-- 1) Daily sync for every connected website. GSC data lands at no fixed hour with a ~2-3 day lag;
--    each sync re-fetches the last few days, so the exact time doesn't matter.
select cron.schedule('enqueue-daily-sync', '15 9 * * *', $$
  insert into public.sync_jobs (website_id, kind, dedupe_key)
  select w.id, 'daily_sync', current_date::text
    from public.websites w
    join public.google_connections c on c.id = w.connection_id and c.status = 'active'
  on conflict do nothing;
$$);

-- 2) Weekly report + recommendations refresh, Monday 07:10 UTC.
select cron.schedule('enqueue-weekly', '10 7 * * 1', $$
  insert into public.sync_jobs (website_id, kind, dedupe_key)
  select w.id, k.kind::public.job_kind, to_char(current_date, 'IYYY-IW')
    from public.websites w cross join (values ('recommendations'), ('weekly_report')) k(kind)
  on conflict do nothing;
$$);

-- 3) Drain the queue every 2 minutes, but only call the app when runnable jobs exist (zero idle invocations).
select cron.schedule('run-jobs', '*/2 * * * *', $$
  select net.http_post(
           url     := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/jobs/run',
           headers := jsonb_build_object(
                        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
                        'Content-Type',  'application/json'),
           timeout_milliseconds := 5000)
   where exists (select 1 from public.sync_jobs
                  where (status = 'queued' and run_after <= now())
                     or (status = 'running' and locked_at < now() - interval '15 minutes'));
$$);

-- 4) Housekeeping.
select cron.schedule('prune-jobs', '40 3 * * *', $$
  delete from public.sync_jobs where status in ('done', 'failed') and created_at < now() - interval '14 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$);

-- Inspect:  select * from cron.job;  select * from cron.job_run_details order by start_time desc limit 20;
-- Remove:   select cron.unschedule('run-jobs');
