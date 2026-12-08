-- Runs the plan-date check every hour. If "create extension" is refused, enable pg_cron in
-- Supabase > Database > Extensions, then run this again.
create extension if not exists pg_cron;
select cron.schedule('lc-plan-tick', '7 * * * *', 'select public.lc_plan_tick()');
