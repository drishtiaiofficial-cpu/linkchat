-- Click counting is always on. Run this once in the Supabase SQL Editor BEFORE the code is deployed.
alter table public.link_clicks add column if not exists comment_id text;
create index if not exists link_clicks_acc_comment_idx on public.link_clicks (account_id, comment_id);

-- Every campaign gets a short code automatically, now and in future.
create or replace function public.lc_new_short_code() returns text language plpgsql as $$
declare c text;
begin
  loop
    c := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    exit when not exists (select 1 from public.campaigns where short_code = c);
  end loop;
  return c;
end $$;

create or replace function public.lc_campaign_short_code() returns trigger language plpgsql as $$
begin
  if new.short_code is null or new.short_code = '' then new.short_code := public.lc_new_short_code(); end if;
  new.track_clicks := true;
  return new;
end $$;

drop trigger if exists lc_campaign_short_code on public.campaigns;
create trigger lc_campaign_short_code before insert or update on public.campaigns
for each row execute function public.lc_campaign_short_code();

-- Old campaigns: fill the missing codes (the trigger does it) and switch counting on.
update public.campaigns set track_clicks = true where short_code is null or short_code = '' or track_clicks is distinct from true;
