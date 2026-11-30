create extension if not exists pgcrypto;

create type public.debt_direction as enum ('lent', 'borrowed');
create type public.budget_period as enum ('daily', 'weekly', 'monthly');
create type public.recurring_frequency as enum ('daily', 'weekly', 'monthly', 'yearly');
create type public.notification_kind as enum ('budget_alert', 'debt_overdue', 'spending_increase', 'recurring_due', 'savings_milestone');

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text not null default '',
  avatar_url text,
  preferred_currency text not null default 'INR' check (preferred_currency = 'INR'),
  timezone text not null default 'Asia/Kolkata',
  expense_view text not null default 'placards' check (expense_view in ('placards','list')),
  monthly_reduction_target_paise bigint check (monthly_reduction_target_paise is null or monthly_reduction_target_paise >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  color text not null default '#72e6c1' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text not null default 'circle',
  is_default boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);
create unique index categories_user_name_unique on public.categories(user_id, lower(name));
create index categories_user_idx on public.categories(user_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  title text not null check (length(trim(title)) between 1 and 120),
  amount_paise bigint not null check (amount_paise > 0 and amount_paise <= 9000000000000000),
  transaction_date date not null,
  transaction_time time not null default '12:00',
  payment_method text not null default 'Other' check (length(payment_method) <= 40),
  description text not null default '' check (length(description) <= 2000),
  receipt_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id,user_id) references public.categories(id,user_id) on delete restrict
);
create index expenses_user_date_idx on public.expenses(user_id, transaction_date desc);
create index expenses_user_category_date_idx on public.expenses(user_id, category_id, transaction_date desc);

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  direction public.debt_direction not null,
  person_name text not null check (length(trim(person_name)) between 1 and 120),
  principal_paise bigint not null check (principal_paise > 0 and principal_paise <= 9000000000000000),
  transaction_date date not null,
  expected_repayment_date date,
  notes text not null default '' check (length(notes) <= 2000),
  status text not null default 'open' check (status in ('open','settled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expected_repayment_date is null or expected_repayment_date >= transaction_date),
  unique (id,user_id)
);
create index debts_user_direction_date_idx on public.debts(user_id, direction, transaction_date desc);

create or replace function public.prevent_principal_below_repayments()
returns trigger language plpgsql security definer set search_path = '' as $$
declare repaid bigint;
begin
  select coalesce(sum(amount_paise),0) into repaid from public.debt_repayments where debt_id=old.id and user_id=old.user_id;
  if new.principal_paise < repaid then raise exception 'Principal cannot be lower than the total repayment history'; end if;
  return new;
end;
$$;
create trigger debt_principal_balance_guard before update of principal_paise on public.debts for each row execute function public.prevent_principal_below_repayments();

create table public.debt_repayments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid not null,
  amount_paise bigint not null check (amount_paise > 0 and amount_paise <= 9000000000000000),
  repayment_date date not null,
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (debt_id,user_id) references public.debts(id,user_id) on delete cascade
);
create index debt_repayments_user_debt_date_idx on public.debt_repayments(user_id, debt_id, repayment_date desc);

create or replace function public.prevent_repayment_overpayment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare principal bigint; existing bigint;
begin
  select principal_paise into principal from public.debts where id=new.debt_id and user_id=new.user_id for update;
  if principal is null then raise exception 'Debt record not found for this user'; end if;
  select coalesce(sum(amount_paise),0) into existing from public.debt_repayments
    where debt_id=new.debt_id and user_id=new.user_id and (tg_op='INSERT' or id<>new.id);
  if existing + new.amount_paise > principal then raise exception 'Repayment cannot exceed the outstanding balance'; end if;
  return new;
end;
$$;
create trigger debt_repayment_balance_guard before insert or update on public.debt_repayments for each row execute function public.prevent_repayment_overpayment();

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid,
  label text not null default 'Overall budget' check (length(trim(label)) between 1 and 80),
  period public.budget_period not null default 'monthly',
  start_date date not null,
  end_date date not null,
  target_paise bigint not null check (target_paise > 0 and target_paise <= 9000000000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  foreign key (category_id,user_id) references public.categories(id,user_id) on delete restrict
);
create index budgets_user_dates_idx on public.budgets(user_id, start_date, end_date);
create unique index budgets_user_scope_dates_unique on public.budgets(user_id, coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid), period, start_date, end_date);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  target_paise bigint not null check (target_paise > 0 and target_paise <= 9000000000000000),
  current_paise bigint not null default 0 check (current_paise >= 0 and current_paise <= target_paise),
  target_date date,
  description text not null default '' check (length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);
create index savings_goals_user_idx on public.savings_goals(user_id, target_date);

create table public.savings_goal_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null,
  current_paise bigint not null check (current_paise >= 0 and current_paise <= 9000000000000000),
  recorded_at timestamptz not null default now(),
  foreign key (goal_id,user_id) references public.savings_goals(id,user_id) on delete cascade
);
create index savings_goal_updates_history_idx on public.savings_goal_updates(user_id, goal_id, recorded_at);

create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  title text not null check (length(trim(title)) between 1 and 120),
  amount_paise bigint not null check (amount_paise > 0 and amount_paise <= 9000000000000000),
  frequency public.recurring_frequency not null,
  next_due_on date not null,
  end_date date,
  payment_method text not null default 'Other' check (length(payment_method) <= 40),
  notes text not null default '' check (length(notes) <= 1000),
  auto_record boolean not null default false,
  last_recorded_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= next_due_on),
  foreign key (category_id,user_id) references public.categories(id,user_id) on delete restrict
);
create index recurring_expenses_user_due_idx on public.recurring_expenses(user_id, next_due_on) where is_active;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind public.notification_kind not null,
  title text not null check (length(title) between 1 and 160),
  body text not null default '' check (length(body) <= 1000),
  related_id uuid,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe_unique on public.notifications(user_id, dedupe_key) where dedupe_key is not null;
create index notifications_user_unread_idx on public.notifications(user_id, created_at desc) where read_at is null;

do $$
declare tbl text;
begin
  foreach tbl in array array['profiles','categories','expenses','debts','debt_repayments','budgets','savings_goals','savings_goal_updates','recurring_expenses','notifications'] loop
    execute format('alter table public.%I enable row level security', tbl);
  end loop;
end $$;

create policy "profile select own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profile insert own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profile update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profile delete own" on public.profiles for delete to authenticated using (id = (select auth.uid()));

do $$
declare tbl text;
begin
  foreach tbl in array array['categories','expenses','debts','debt_repayments','budgets','savings_goals','recurring_expenses','notifications'] loop
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', tbl || ' select own', tbl);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', tbl || ' insert own', tbl);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', tbl || ' update own', tbl);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', tbl || ' delete own', tbl);
  end loop;
end $$;
create policy "savings goal history select own" on public.savings_goal_updates for select to authenticated using (user_id = (select auth.uid()));
create policy "savings goal history insert blocked" on public.savings_goal_updates for insert to authenticated with check (false);
create policy "savings goal history update blocked" on public.savings_goal_updates for update to authenticated using (false) with check (false);
create policy "savings goal history delete blocked" on public.savings_goal_updates for delete to authenticated using (false);
grant select,insert,update,delete on all tables in schema public to authenticated;
revoke insert,update,delete on public.savings_goal_updates from authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), coalesce(new.email,''), new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do update set email = excluded.email, display_name = case when public.profiles.display_name = '' then excluded.display_name else public.profiles.display_name end;

  insert into public.categories (user_id,name,color,icon,is_default) values
    (new.id,'Food & Drinks','#F1A67A','utensils',true),
    (new.id,'Transportation','#77B9E8','train-front',true),
    (new.id,'Shopping','#C8A4FF','shopping-bag',true),
    (new.id,'Education','#80D6B4','book-open',true),
    (new.id,'Entertainment','#F19AC5','clapperboard',true),
    (new.id,'Health','#80C7A4','heart-pulse',true),
    (new.id,'Bills & Utilities','#E8C879','receipt',true),
    (new.id,'Rent','#78B2A4','house',true),
    (new.id,'Travel','#73D3D9','plane',true),
    (new.id,'Subscriptions','#A59AED','repeat',true),
    (new.id,'Personal Care','#E6A8A0','sparkles',true),
    (new.id,'Other','#AAB4C1','circle',true)
  on conflict do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.update_debt_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare principal bigint; repaid bigint;
begin
  if tg_op = 'UPDATE' and old.debt_id is distinct from new.debt_id then
    select d.principal_paise, coalesce(sum(r.amount_paise),0) into principal,repaid
    from public.debts d left join public.debt_repayments r on r.debt_id=d.id and r.user_id=d.user_id
    where d.id=old.debt_id and d.user_id=old.user_id group by d.id;
    update public.debts set status=case when repaid >= principal then 'settled' else 'open' end,updated_at=now()
    where id=old.debt_id and user_id=old.user_id;
  end if;
  select d.principal_paise, coalesce(sum(r.amount_paise),0) into principal,repaid
  from public.debts d left join public.debt_repayments r on r.debt_id=d.id and r.user_id=d.user_id
  where d.id=coalesce(new.debt_id,old.debt_id) and d.user_id=coalesce(new.user_id,old.user_id)
  group by d.id;
  update public.debts set status=case when repaid >= principal then 'settled' else 'open' end, updated_at=now()
  where id=coalesce(new.debt_id,old.debt_id) and user_id=coalesce(new.user_id,old.user_id);
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
create trigger debt_repayment_status after insert or update or delete on public.debt_repayments for each row execute function public.update_debt_status();

create or replace function public.record_savings_goal_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.current_paise is distinct from old.current_paise then
    insert into public.savings_goal_updates(user_id,goal_id,current_paise) values (new.user_id,new.id,new.current_paise);
    insert into public.notifications(user_id,kind,title,body,related_id,dedupe_key)
      select new.user_id,'savings_milestone','Savings goal reached',new.name || ' is fully funded.',new.id,'goal:' || new.id::text || ':100'
      where new.current_paise >= new.target_paise
      on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
    if tg_op = 'UPDATE' then
      insert into public.notifications(user_id,kind,title,body,related_id,dedupe_key)
        select new.user_id,'savings_milestone',new.name || ' reached ' || threshold || '%',
          'Your savings goal progress reached ' || threshold || '%.',new.id,'goal:' || new.id::text || ':' || threshold::text
        from unnest(array[25,50,75]) as threshold
        where old.current_paise < new.target_paise * threshold / 100 and new.current_paise >= new.target_paise * threshold / 100
        on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
    end if;
  end if;
  return new;
end;
$$;
create trigger savings_goal_progress_history after insert or update of current_paise on public.savings_goals for each row execute function public.record_savings_goal_update();

create or replace function public.notify_budget_thresholds()
returns trigger language plpgsql security definer set search_path = '' as $$
declare b record; spent bigint; pct numeric; threshold integer; label text; owner_id uuid; expense_day date;
begin
  if tg_op = 'DELETE' then owner_id := old.user_id; expense_day := old.transaction_date;
  else owner_id := new.user_id; expense_day := new.transaction_date; end if;
  for b in select * from public.budgets where user_id=owner_id and expense_day between start_date and end_date loop
    select coalesce(sum(amount_paise),0) into spent from public.expenses
      where user_id=b.user_id and transaction_date between b.start_date and b.end_date
      and (b.category_id is null or category_id=b.category_id);
    pct := (spent::numeric / b.target_paise::numeric) * 100;
    foreach threshold in array array[75,90,100] loop
      if pct >= threshold then
        label := case when threshold=100 then 'reached' else 'used' end;
        insert into public.notifications(user_id,kind,title,body,related_id,dedupe_key)
        values (b.user_id,'budget_alert',b.label || ' ' || label || ' ' || threshold || '%',
          'You have used ' || least(round(pct),999)::text || '% of this budget.', b.id,
          'budget:' || b.id::text || ':' || threshold::text || ':' || b.start_date::text)
        on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
      end if;
    end loop;
  end loop;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
create trigger expense_budget_notifications after insert or update or delete on public.expenses for each row execute function public.notify_budget_thresholds();

create or replace function public.refresh_budget_notifications()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); b record; spent bigint; pct numeric; threshold integer; label text;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  for b in select * from public.budgets where user_id=uid loop
    select coalesce(sum(amount_paise),0) into spent from public.expenses
      where user_id=b.user_id and transaction_date between b.start_date and b.end_date
      and (b.category_id is null or category_id=b.category_id);
    pct := (spent::numeric / b.target_paise::numeric) * 100;
    foreach threshold in array array[75,90,100] loop
      if pct >= threshold then
        label := case when threshold=100 then 'reached' else 'used' end;
        insert into public.notifications(user_id,kind,title,body,related_id,dedupe_key)
        values (b.user_id,'budget_alert',b.label || ' ' || label || ' ' || threshold || '%',
          'You have used ' || least(round(pct),999)::text || '% of this budget.',b.id,
          'budget:' || b.id::text || ':' || threshold::text || ':' || b.start_date::text)
        on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
      end if;
    end loop;
  end loop;
end;
$$;
revoke all on function public.refresh_budget_notifications() from public;
grant execute on function public.refresh_budget_notifications() to authenticated;

create or replace function public.record_due_recurring_payment(p_schedule_id uuid, p_user_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.recurring_expenses%rowtype; today date; next_date date; expense_id uuid;
begin
  if auth.role() <> 'service_role' and (auth.uid() is null or p_user_id is distinct from auth.uid()) then raise exception 'Authorized owner or service role required'; end if;
  today := (now() at time zone 'Asia/Kolkata')::date;
  select * into r from public.recurring_expenses where id=p_schedule_id and (p_user_id is null or user_id=p_user_id) and is_active and next_due_on<=today and (auto_record or auth.role()<>'service_role') for update;
  if not found then return null; end if;
  insert into public.expenses(user_id,category_id,title,amount_paise,transaction_date,transaction_time,payment_method,description)
  values (r.user_id,r.category_id,r.title,r.amount_paise,today,(now() at time zone 'Asia/Kolkata')::time,r.payment_method,
    case when r.notes='' then 'Automatically recorded recurring payment.' else 'Automatically recorded recurring payment: ' || r.notes end)
  returning id into expense_id;
  next_date := r.next_due_on;
  loop
    if r.frequency='daily' then next_date := next_date + 1;
    elsif r.frequency='weekly' then next_date := next_date + 7;
    elsif r.frequency='monthly' then next_date := (next_date + interval '1 month')::date;
    else next_date := (next_date + interval '1 year')::date;
    end if;
    exit when next_date > today;
  end loop;
  update public.recurring_expenses
    set next_due_on=case when r.end_date is null or next_date<=r.end_date then next_date else r.next_due_on end,
        last_recorded_on=today,is_active=(r.end_date is null or next_date<=r.end_date),updated_at=now()
    where id=r.id;
  return expense_id;
end;
$$;
revoke all on function public.record_due_recurring_payment(uuid,uuid) from public,anon,authenticated;
grant execute on function public.record_due_recurring_payment(uuid,uuid) to service_role,authenticated;

create or replace function public.refresh_personal_notifications()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Authentication required'; end if;
  insert into public.notifications(user_id,kind,title,body,related_id,dedupe_key)
    select uid,'debt_overdue','Repayment is overdue',person_name || ' has an outstanding balance past the expected date.',d.id,'debt-overdue:' || d.id::text
    from public.debts d where d.user_id=uid and d.status='open' and d.expected_repayment_date < (now() at time zone 'Asia/Kolkata')::date
    on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
  insert into public.notifications(user_id,kind,title,body,related_id,dedupe_key)
    select uid,'recurring_due','Upcoming recurring payment',title || ' is due on ' || next_due_on::text || '.',r.id,'recurring-due:' || r.id::text || ':' || next_due_on::text
    from public.recurring_expenses r where r.user_id=uid and r.is_active and r.next_due_on between (now() at time zone 'Asia/Kolkata')::date and (now() at time zone 'Asia/Kolkata')::date + 3
    on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
  insert into public.notifications(user_id,kind,title,body,dedupe_key)
    select uid,'spending_increase','Spending is up this month',
      'Current spending is ' || round((current_total/previous_total - 1)*100)::text || '% higher than the same dates last month.',
      'spending-increase:' || current_month::text
    from (
      select date_trunc('month',(now() at time zone 'Asia/Kolkata')::date)::date as current_month,
        coalesce((select sum(amount_paise)::numeric from public.expenses where user_id=uid and transaction_date between date_trunc('month',(now() at time zone 'Asia/Kolkata')::date)::date and (now() at time zone 'Asia/Kolkata')::date),0) as current_total,
        coalesce((select sum(amount_paise)::numeric from public.expenses where user_id=uid and transaction_date between (date_trunc('month',(now() at time zone 'Asia/Kolkata')::date) - interval '1 month')::date and least((date_trunc('month',(now() at time zone 'Asia/Kolkata')::date) - interval '1 month')::date + extract(day from (now() at time zone 'Asia/Kolkata')::date)::integer - 1, (date_trunc('month',(now() at time zone 'Asia/Kolkata')::date) - interval '1 day')::date)),0) as previous_total
    ) totals where previous_total > 0 and current_total > previous_total * 1.1
    on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
end;
$$;
revoke all on function public.refresh_personal_notifications() from public;
grant execute on function public.refresh_personal_notifications() to authenticated;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger expenses_updated_at before update on public.expenses for each row execute function public.set_updated_at();
create trigger debts_updated_at before update on public.debts for each row execute function public.set_updated_at();
create trigger debt_repayments_updated_at before update on public.debt_repayments for each row execute function public.set_updated_at();
create trigger budgets_updated_at before update on public.budgets for each row execute function public.set_updated_at();
create trigger savings_goals_updated_at before update on public.savings_goals for each row execute function public.set_updated_at();
create trigger recurring_expenses_updated_at before update on public.recurring_expenses for each row execute function public.set_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts','receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
create policy "receipt read own" on storage.objects for select to authenticated using (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "receipt upload own" on storage.objects for insert to authenticated with check (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "receipt update own" on storage.objects for update to authenticated using (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "receipt delete own" on storage.objects for delete to authenticated using (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text);
