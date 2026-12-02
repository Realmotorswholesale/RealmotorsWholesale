-- HISTORICAL STARTER SCHEMA from the earlier REAL MOTORS build.
-- The connected Supabase project has already been configured with the full app schema.
-- Do NOT run this file again on the connected project. See ../NEW_SUPABASE_SETUP.md.
-- This file is retained for reference only.

-- REAL MOTORS starter schema for Supabase.
-- Run in Supabase SQL Editor using an account authorized to create tables/policies.
-- Test with non-production data before using this for real sales.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'staff' check (role in ('owner','staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text not null unique,
  category text,
  motorcycle_brand text,
  motorcycle_model text,
  part_type text not null default 'genuine' check (part_type in ('genuine','local','unspecified')),
  purchase_price numeric(12,2) not null default 0 check (purchase_price >= 0),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  quantity_change integer not null check (quantity_change <> 0),
  reason text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  customer_id uuid references public.customers(id),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  payment_method text not null default 'cash' check (payment_method in ('cash','card','bank_transfer','other')),
  status text not null default 'completed' check (status in ('completed','cancelled')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name_snapshot text not null,
  sku_snapshot text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  price_type text not null check (price_type in ('purchase','selling')),
  old_price numeric(12,2) not null,
  new_price numeric(12,2) not null,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'owner', false)
$$;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.customers enable row level security;
alter table public.suppliers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.price_history enable row level security;

-- Users can read their own profile; owners can manage profiles.
create policy "profile read own or owner" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_owner());
create policy "owner manages profiles" on public.profiles
for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Authenticated users can read stock; owner/staff can create and update products.
create policy "authenticated read products" on public.products
for select to authenticated using (true);
create policy "owner manages products" on public.products
for all to authenticated using (public.is_owner()) with check (public.is_owner());

create policy "authenticated read stock movements" on public.stock_movements
for select to authenticated using (true);
create policy "owner reads price history" on public.price_history
for select to authenticated using (public.is_owner());
create policy "owner reads customers" on public.customers
for select to authenticated using (public.is_owner());
create policy "owner manages customers" on public.customers
for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner reads suppliers" on public.suppliers
for select to authenticated using (public.is_owner());
create policy "owner manages suppliers" on public.suppliers
for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner reads sales" on public.sales
for select to authenticated using (public.is_owner());
create policy "owner reads sale items" on public.sale_items
for select to authenticated using (public.is_owner());

-- Atomic stock adjustment. Only owner can adjust stock through this function.
create or replace function public.adjust_stock(
  p_product_id uuid,
  p_delta integer,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
begin
  if auth.uid() is null or not public.is_owner() then
    raise exception 'Only an authorized owner can adjust stock';
  end if;
  if p_delta = 0 then raise exception 'Quantity change cannot be zero'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'Reason is required'; end if;

  select * into v_product from public.products where id = p_product_id for update;
  if not found then raise exception 'Product not found'; end if;
  if v_product.stock_quantity + p_delta < 0 then raise exception 'Insufficient stock'; end if;

  update public.products
  set stock_quantity = stock_quantity + p_delta, updated_at = now()
  where id = p_product_id;

  insert into public.stock_movements(product_id, quantity_change, reason, created_by)
  values (p_product_id, p_delta, trim(p_reason), auth.uid());

  return jsonb_build_object('product_id', p_product_id, 'new_quantity', v_product.stock_quantity + p_delta);
end;
$$;

revoke all on function public.adjust_stock(uuid, integer, text) from public, anon;
grant execute on function public.adjust_stock(uuid, integer, text) to authenticated;

-- Important first-owner setup:
-- 1. Create the owner user through Supabase Authentication (do not enable public signups for production).
-- 2. Copy that user's UUID from Authentication > Users.
-- 3. Run this statement after replacing UUID_HERE with that UUID:
-- insert into public.profiles(id, display_name, role)
-- values ('UUID_HERE', 'REAL MOTORS Owner', 'owner');
--
-- This schema is a starter. Before production, add audited product-price update logic,
-- transaction-safe checkout RPC, owner-approved staff provisioning, and verify every RLS
-- policy against both owner and staff test accounts. Do not use until those tests pass.
