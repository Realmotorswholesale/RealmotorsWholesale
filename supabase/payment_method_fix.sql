-- REAL MOTORS: enable Cash, Credit and Partial Payment for sales invoices.
-- Safe for existing sales rows; does not delete invoices or stock.
-- Run this in Supabase SQL Editor if you see "Invalid payment method".
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.sales'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%payment_method%'
  loop
    execute format('alter table public.sales drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.sales add constraint sales_payment_method_check
  check (payment_method in ('cash','credit','partial','card','bank_transfer','other'));
