-- LinkChat part 1: plans, payments, notifications. Safe to run twice.

-- 1. Plans: lines shown to customers, short tagline, public toggle
alter table public.plans add column if not exists perks text[] not null default '{}';
alter table public.plans add column if not exists tagline text not null default '';
alter table public.plans add column if not exists public_visible boolean not null default false;

-- 2. Notifications (bell). Column type of workspace_id follows workspaces.id.
do $$
declare t text;
begin
  select format_type(atttypid, atttypmod) into t from pg_attribute
   where attrelid = 'public.workspaces'::regclass and attname = 'id';
  execute format($f$create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    workspace_id %s not null references public.workspaces(id) on delete cascade,
    kind text not null default 'info',
    level text not null default 'info' check (level in ('info','good','warn','bad')),
    title text not null,
    body text not null default '',
    link text,
    created_at timestamptz not null default now(),
    read_at timestamptz)$f$, t);
end $$;
create index if not exists notifications_ws_idx on public.notifications (workspace_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;

-- 3. Customer read policies (a customer is the workspace whose owner_email is their login)
drop policy if exists lc_ws_read_own on public.workspaces;
create policy lc_ws_read_own on public.workspaces for select to authenticated
  using (lower(owner_email) = lower(auth.jwt() ->> 'email'));

drop policy if exists lc_notif_read_own on public.notifications;
create policy lc_notif_read_own on public.notifications for select to authenticated
  using (workspace_id in (select w.id from public.workspaces w where lower(w.owner_email) = lower(auth.jwt() ->> 'email')));
drop policy if exists lc_notif_mark_own on public.notifications;
create policy lc_notif_mark_own on public.notifications for update to authenticated
  using (workspace_id in (select w.id from public.workspaces w where lower(w.owner_email) = lower(auth.jwt() ->> 'email')))
  with check (workspace_id in (select w.id from public.workspaces w where lower(w.owner_email) = lower(auth.jwt() ->> 'email')));

drop policy if exists lc_plans_read_active on public.plans;
create policy lc_plans_read_active on public.plans for select to authenticated using (active);

drop policy if exists lc_pay_read_own on public.payments;
create policy lc_pay_read_own on public.payments for select to authenticated
  using (workspace_id in (select w.id from public.workspaces w where lower(w.owner_email) = lower(auth.jwt() ->> 'email')));

drop policy if exists lc_set_read_pay on public.app_settings;
create policy lc_set_read_pay on public.app_settings for select to authenticated using (key in ('upi','plan_faq'));

-- 4. Default help lines under the plans (you can edit them in the Owner Console)
insert into public.app_settings (key, value, updated_at)
values ('plan_faq', jsonb_build_object('lines', jsonb_build_array(
  'After you pay, enter the 12-digit UTR from your UPI app. We check it and turn your plan on, usually within a few hours.',
  'Your plan runs for 30 days from the day it is approved. If you renew early, the days are added.',
  'It does not renew by itself. We remind you 3 days before it ends.',
  'Paid by mistake or something went wrong? Use Contact us in Settings.')), now())
on conflict (key) do nothing;

-- 5. Customer sends a payment (checked on the server, not in the browser)
create or replace function public.submit_payment(p_plan text, p_utr text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_ws public.workspaces%rowtype;
  v_plan public.plans%rowtype;
  v_utr text := regexp_replace(coalesce(p_utr, ''), '\s', '', 'g');
  v_id public.payments.id%type;
begin
  select * into v_ws from public.workspaces
   where lower(owner_email) = lower(auth.jwt() ->> 'email') order by created_at limit 1;
  if not found then raise exception 'We could not find your workspace. Please sign in again.'; end if;
  select * into v_plan from public.plans where key = p_plan and active;
  if not found then raise exception 'This plan is not available right now.'; end if;
  if v_plan.price_inr_month <= 0 then raise exception 'This plan is free.'; end if;
  if v_utr !~ '^[0-9]{12}$' then raise exception 'The UTR must be exactly 12 digits.'; end if;
  if (select count(*) from public.payments where workspace_id = v_ws.id and status = 'pending') >= 3 then
    raise exception 'You already have payments waiting for approval. Please wait.';
  end if;
  insert into public.payments (workspace_id, plan, amount_inr, utr, status)
  values (v_ws.id, v_plan.key, v_plan.price_inr_month, v_utr, 'pending') returning id into v_id;
  insert into public.notifications (workspace_id, kind, level, title, body)
  values (v_ws.id, 'payment_wait', 'info', 'Payment received',
          'We got your UTR for ' || v_plan.name || '. We will turn your plan on after checking it.');
  return jsonb_build_object('id', v_id);
exception when unique_violation then
  raise exception 'This UTR was already sent.';
end $$;

-- 6. Owner: approve / reject / give plan. Old versions are replaced.
do $$
declare r regprocedure;
begin
  for r in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and p.proname in ('approve_payment', 'reject_payment', 'grant_plan') loop
    execute 'drop function ' || r::text;
  end loop;
end $$;

create function public.approve_payment(p_id public.payments.id%type)
returns void language plpgsql security definer set search_path = public as $$
declare v public.payments%rowtype; v_plan public.plans%rowtype; v_until timestamptz;
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  select * into v from public.payments where id = p_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if v.status <> 'pending' then raise exception 'This payment was already decided.'; end if;
  select * into v_plan from public.plans where key = v.plan;
  if not found then raise exception 'Plan not found'; end if;
  if v.amount_inr < v_plan.price_inr_month then raise exception 'Amount is less than the plan price.'; end if;
  update public.workspaces
     set plan = v.plan,
         plan_expires_at = greatest(coalesce(plan_expires_at, now()), now()) + interval '30 days'
   where id = v.workspace_id returning plan_expires_at into v_until;
  begin
    update public.payments set status = 'approved', decided_at = now(), decided_by = auth.uid() where id = v.id;
  exception when others then
    update public.payments set status = 'approved', decided_at = now() where id = v.id;
  end;
  insert into public.notifications (workspace_id, kind, level, title, body)
  values (v.workspace_id, 'payment_ok', 'good', 'Your plan is on',
          v_plan.name || ' is active until ' || to_char(v_until at time zone 'Asia/Kolkata', 'DD Mon YYYY') || '.');
end $$;

create function public.reject_payment(p_id public.payments.id%type, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v public.payments%rowtype;
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  select * into v from public.payments where id = p_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if v.status <> 'pending' then raise exception 'This payment was already decided.'; end if;
  begin
    update public.payments set status = 'rejected', decided_at = now(), decided_by = auth.uid() where id = v.id;
  exception when others then
    update public.payments set status = 'rejected', decided_at = now() where id = v.id;
  end;
  insert into public.notifications (workspace_id, kind, level, title, body)
  values (v.workspace_id, 'payment_no', 'bad', 'Payment not accepted',
          coalesce(nullif(trim(p_reason), ''), 'We could not match this payment.') || ' Please contact us if you paid.');
end $$;

create function public.grant_plan(p_ws public.workspaces.id%type, p_plan text, p_days int default 30)
returns void language plpgsql security definer set search_path = public as $$
declare v_plan public.plans%rowtype; v_until timestamptz;
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  if p_days < 1 or p_days > 366 then raise exception 'Days must be 1 to 366.'; end if;
  select * into v_plan from public.plans where key = p_plan;
  if not found then raise exception 'Plan not found'; end if;
  update public.workspaces
     set plan = p_plan,
         plan_expires_at = case when p_plan = 'free' then null
                                else greatest(coalesce(plan_expires_at, now()), now()) + make_interval(days => p_days) end
   where id = p_ws returning plan_expires_at into v_until;
  if not found then raise exception 'Customer not found'; end if;
  insert into public.notifications (workspace_id, kind, level, title, body)
  values (p_ws, 'plan_given', 'good', 'Your plan changed',
          v_plan.name || case when v_until is null then ' is now your plan.'
               else ' is active until ' || to_char(v_until at time zone 'Asia/Kolkata', 'DD Mon YYYY') || '.' end);
end $$;

-- 7. Plan dates: end plans that are over, warn 3 days before. Pauses real sending when a plan ends.
create or replace function public.lc_plan_tick()
returns jsonb language plpgsql security definer set search_path = public as $$
declare w record; n_exp int := 0; n_warn int := 0;
begin
  for w in select id from public.workspaces
            where plan is not null and plan <> 'free' and plan_expires_at is not null and plan_expires_at < now() loop
    update public.workspaces set plan = 'free' where id = w.id;
    update public.accounts set mode = 'dry_run' where workspace_id = w.id and mode = 'live';
    insert into public.notifications (workspace_id, kind, level, title, body)
    values (w.id, 'plan_ended', 'warn', 'Your plan has ended',
            'You are on the Free plan now. Send DMs for real was switched off. Choose a plan to continue.');
    n_exp := n_exp + 1;
  end loop;
  for w in select id, plan_expires_at from public.workspaces wk
            where plan is not null and plan <> 'free' and plan_expires_at is not null
              and plan_expires_at between now() and now() + interval '3 days'
              and not exists (select 1 from public.notifications n
                               where n.workspace_id = wk.id and n.kind = 'plan_expiring'
                                 and n.created_at > now() - interval '4 days') loop
    insert into public.notifications (workspace_id, kind, level, title, body)
    values (w.id, 'plan_expiring', 'warn', 'Your plan ends soon',
            'It ends on ' || to_char(w.plan_expires_at at time zone 'Asia/Kolkata', 'DD Mon YYYY') || '. Renew to keep sending.');
    n_warn := n_warn + 1;
  end loop;
  return jsonb_build_object('ended', n_exp, 'warned', n_warn);
end $$;
revoke execute on function public.lc_plan_tick() from public, anon, authenticated;

create or replace function public.lc_plan_tick_now()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  return public.lc_plan_tick();
end $$;

-- 8. Problems raised by the system (alerts) also reach the customer's bell
create or replace function public.lc_alert_to_notice()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.workspace_id is null or new.resolved_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.resolved_at is null then return new; end if;
  insert into public.notifications (workspace_id, kind, level, title, body)
  values (new.workspace_id, 'alert:' || coalesce(new.kind, 'alert'),
          case when new.severity = 'critical' then 'bad' else 'warn' end,
          case when new.severity = 'critical' then 'Needs your attention' else 'Heads up' end,
          coalesce(new.message, ''));
  return new;
end $$;
drop trigger if exists lc_alert_notice on public.alerts;
create trigger lc_alert_notice after insert or update on public.alerts
  for each row execute function public.lc_alert_to_notice();
