-- Owner Console v3: ban reasons, "Everyone" join mode. Run once in the Supabase SQL Editor BEFORE the code is deployed.
alter table public.admins add column if not exists reason text;
alter table public.access_requests add column if not exists reason text;

create or replace function public.set_reason(p_email text, p_reason text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  update public.admins set reason = nullif(trim(p_reason), '') where lower(email) = lower(trim(p_email)) and role <> 'owner';
  update public.access_requests set reason = nullif(trim(p_reason), '') where lower(email) = lower(trim(p_email));
end $$;

create or replace function public.my_block_info() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare e text := lower(auth.jwt()->>'email'); r text; c jsonb;
begin
  if e is null then return null; end if;
  select reason into r from public.admins where lower(email) = e and status <> 'active' limit 1;
  if r is null then select reason into r from public.access_requests where lower(email) = e and status = 'blocked' limit 1; end if;
  select value into c from public.app_settings where key = 'contact';
  return jsonb_build_object('reason', r, 'email', c->>'email', 'phone', c->>'phone', 'show_phone', coalesce((c->>'show_phone')::boolean, false));
end $$;

create or replace function public.join_now() returns text
language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(auth.jwt()->>'email'); m text; s text;
begin
  if e is null then return 'closed'; end if;
  s := public.my_access_state();
  if s <> 'open' then return s; end if;
  select coalesce(value->>'mode', '') into m from public.app_settings where key = 'access';
  if m is distinct from 'all' then return s; end if;
  insert into public.admins(email, role, status) select e, 'viewer', 'active' where not exists (select 1 from public.admins where lower(email) = e);
  insert into public.workspaces(name, owner_email, plan) select e, e, 'free' where not exists (select 1 from public.workspaces where lower(owner_email) = e);
  return 'member';
end $$;

revoke all on function public.set_reason(text, text) from public, anon;
revoke all on function public.my_block_info() from public, anon;
revoke all on function public.join_now() from public, anon;
grant execute on function public.set_reason(text, text) to authenticated;
grant execute on function public.my_block_info() to authenticated;
grant execute on function public.join_now() to authenticated;
