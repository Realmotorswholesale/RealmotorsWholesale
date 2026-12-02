-- REAL MOTORS: Customer/Supplier directory, unique IDs, account ledger, and payment records.
-- Run once in Supabase SQL Editor. This migration preserves existing rows and invoice numbers.

alter table public.customers
  add column if not exists customer_code text,
  add column if not exists city text,
  add column if not exists email text,
  add column if not exists notes text;
alter table public.suppliers
  add column if not exists supplier_code text,
  add column if not exists city text,
  add column if not exists email text;

-- Assign stable, searchable codes to existing contacts without changing their names.
create sequence if not exists public.customer_code_seq start 1;
create sequence if not exists public.supplier_code_seq start 1;
update public.customers set customer_code = 'CUS-' || lpad(nextval('public.customer_code_seq')::text, 5, '0') where customer_code is null;
update public.suppliers set supplier_code = 'SUP-' || lpad(nextval('public.supplier_code_seq')::text, 5, '0') where supplier_code is null;
alter table public.customers alter column customer_code set default ('CUS-' || lpad(nextval('public.customer_code_seq')::text, 5, '0'));
alter table public.suppliers alter column supplier_code set default ('SUP-' || lpad(nextval('public.supplier_code_seq')::text, 5, '0'));
create unique index if not exists customers_customer_code_uidx on public.customers(customer_code);
create unique index if not exists suppliers_supplier_code_uidx on public.suppliers(supplier_code);
create index if not exists customers_name_search_idx on public.customers using gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(city,'') || ' ' || coalesce(phone,'') || ' ' || coalesce(customer_code,'')));
create index if not exists suppliers_name_search_idx on public.suppliers using gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(city,'') || ' ' || coalesce(phone,'') || ' ' || coalesce(supplier_code,'')));

-- Explicit account ledger. Customer: debit = sale/amount customer owes; credit = money received.
-- Supplier: credit = purchase/amount owed to supplier; debit = money paid to supplier.
create table if not exists public.account_transactions (
  id uuid primary key default gen_random_uuid(),
  party_type text not null check (party_type in ('customer','supplier')),
  customer_id uuid references public.customers(id),
  supplier_id uuid references public.suppliers(id),
  transaction_date date not null default current_date,
  transaction_type text not null check (transaction_type in ('opening_balance','sale','purchase','payment_received','payment_made','adjustment')),
  reference text,
  description text,
  debit numeric(12,2) not null default 0 check (debit >= 0),
  credit numeric(12,2) not null default 0 check (credit >= 0),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint account_transaction_one_party check (
    (party_type='customer' and customer_id is not null and supplier_id is null) or
    (party_type='supplier' and supplier_id is not null and customer_id is null)
  ),
  constraint account_transaction_nonzero check (debit > 0 or credit > 0)
);
create index if not exists account_transactions_customer_date_idx on public.account_transactions(customer_id, transaction_date desc);
create index if not exists account_transactions_supplier_date_idx on public.account_transactions(supplier_id, transaction_date desc);

alter table public.account_transactions enable row level security;
drop policy if exists "owner manages account transactions" on public.account_transactions;
create policy "owner manages account transactions" on public.account_transactions
for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Balance summary: customer balance = debit - credit (customer owes the shop).
-- Supplier balance = credit - debit (shop owes supplier).
create or replace view public.customer_account_balances as
select c.id, c.customer_code, c.name, c.city, c.phone,
       coalesce(sum(t.debit),0)::numeric(12,2) as total_debit,
       coalesce(sum(t.credit),0)::numeric(12,2) as total_credit,
       (coalesce(sum(t.debit),0)-coalesce(sum(t.credit),0))::numeric(12,2) as balance_due
from public.customers c left join public.account_transactions t on t.customer_id=c.id
group by c.id;
create or replace view public.supplier_account_balances as
select s.id, s.supplier_code, s.name, s.city, s.phone,
       coalesce(sum(t.credit),0)::numeric(12,2) as total_purchases,
       coalesce(sum(t.debit),0)::numeric(12,2) as total_paid,
       (coalesce(sum(t.credit),0)-coalesce(sum(t.debit),0))::numeric(12,2) as balance_payable
from public.suppliers s left join public.account_transactions t on t.supplier_id=s.id
group by s.id;

-- NOTE: This migration intentionally does not guess opening balances from old invoices.
-- New invoice/payment flows must write matching account_transactions rows.


-- Sales payment options: cash paid in full, credit (unpaid), or partial payment.
-- Preserves existing sales rows; only expands the allowed payment_method values.
alter table public.sales drop constraint if exists sales_payment_method_check;
alter table public.sales add constraint sales_payment_method_check
  check (payment_method in ('cash','credit','partial','card','bank_transfer','other'));
