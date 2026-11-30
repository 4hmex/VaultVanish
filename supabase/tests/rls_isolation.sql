begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','vaultvanish-test-a@example.invalid','',now(),'{"provider":"google","providers":["google"]}','{"name":"Test A"}',now(),now()),
  ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','vaultvanish-test-b@example.invalid','',now(),'{"provider":"google","providers":["google"]}','{"name":"Test B"}',now(),now());
insert into public.categories(id,user_id,name,color,icon,is_default)
values ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000a1','Private test category','#70DDB6','circle',false);

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aud":"authenticated"}',true);

select lives_ok($$insert into public.expenses(id,user_id,category_id,title,amount_paise,transaction_date) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','A private expense',12500,'2026-11-01')$$,'User A can insert an expense in their own category');
select lives_ok($$insert into public.debts(id,user_id,direction,person_name,principal_paise,transaction_date) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000a1','lent','Person A',50000,'2026-11-01')$$,'User A can insert an owned debt');
select lives_ok($$insert into public.debt_repayments(user_id,debt_id,amount_paise,repayment_date) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000d1',1000,'2026-11-02')$$,'User A can insert a repayment for their debt');
select lives_ok($$insert into public.budgets(user_id,category_id,label,period,start_date,end_date,target_paise) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','A budget','monthly','2026-11-01','2026-11-30',80000)$$,'User A can insert an owned budget');
select lives_ok($$insert into public.savings_goals(id,user_id,name,target_paise,current_paise) values ('00000000-0000-0000-0000-0000000000g1','00000000-0000-0000-0000-0000000000a1','Goal A',100000,1000)$$,'User A can insert an owned savings goal');
select lives_ok($$insert into public.recurring_expenses(user_id,category_id,title,amount_paise,frequency,next_due_on) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','A schedule',10000,'monthly','2026-12-01')$$,'User A can insert an owned recurring expense');
select lives_ok($$insert into public.notifications(user_id,kind,title,body) values ('00000000-0000-0000-0000-0000000000a1','debt_overdue','A reminder','Private reminder')$$,'User A can insert an owned notification');
select is((select count(*) from public.expenses where id='00000000-0000-0000-0000-0000000000e1'),1::bigint,'User A can read their expense');

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","aud":"authenticated"}',true);

select is((select count(*) from public.profiles where id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A profile');
select is((select count(*) from public.categories where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A categories');
select is((select count(*) from public.expenses where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A expenses');
select is((select count(*) from public.debts where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A debts');
select is((select count(*) from public.debt_repayments where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A repayments');
select is((select count(*) from public.budgets where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A budgets');
select is((select count(*) from public.savings_goals where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A savings goals');
select is((select count(*) from public.savings_goal_updates where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A savings progress history');
select is((select count(*) from public.recurring_expenses where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A recurring expenses');
select is((select count(*) from public.notifications where user_id='00000000-0000-0000-0000-0000000000a1'),0::bigint,'User B cannot read User A notifications');
select is((with changed as (update public.expenses set title='tampered' where id='00000000-0000-0000-0000-0000000000e1' returning 1) select count(*) from changed),0::bigint,'User B cannot update User A expense');
select is((with removed as (delete from public.expenses where id='00000000-0000-0000-0000-0000000000e1' returning 1) select count(*) from removed),0::bigint,'User B cannot delete User A expense');
select throws_ok($$insert into public.expenses(user_id,category_id,title,amount_paise,transaction_date) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','cross-owner insert',100,'2026-11-02')$$,'42501',null,'User B cannot insert an expense owned by User A');
select throws_ok($$insert into public.expenses(user_id,category_id,title,amount_paise,transaction_date) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000c1','foreign category',100,'2026-11-02')$$,'23503',null,'A row cannot reference another user category');
select throws_ok($$insert into public.debt_repayments(user_id,debt_id,amount_paise,repayment_date) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000d1',100,'2026-11-02')$$,'23503',null,'A repayment cannot reference another user debt');
select throws_ok($$insert into public.savings_goal_updates(user_id,goal_id,current_paise) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000g1',5000)$$,'42501',null,'Users cannot write fabricated savings progress history');

select * from finish();
rollback;
