-- Run once in Supabase SQL Editor before using Sales Returns.
create table if not exists public.sales_returns (id uuid primary key default gen_random_uuid(), return_number text not null unique, sale_id uuid not null references public.sales(id), return_date date not null default current_date, reason text not null, total numeric(12,2) not null default 0 check(total>=0), created_by uuid references auth.users(id), created_at timestamptz not null default now());
create table if not exists public.sales_return_items (id uuid primary key default gen_random_uuid(), sales_return_id uuid not null references public.sales_returns(id) on delete cascade, sale_item_id uuid not null references public.sale_items(id), product_id uuid not null references public.products(id), quantity integer not null check(quantity>0), unit_price numeric(12,2) not null check(unit_price>=0), line_total numeric(12,2) not null check(line_total>=0), unique(sales_return_id,sale_item_id));
alter table public.sales_returns enable row level security; alter table public.sales_return_items enable row level security;
drop policy if exists "authenticated read sales returns" on public.sales_returns; create policy "authenticated read sales returns" on public.sales_returns for select to authenticated using(true);
drop policy if exists "authenticated read sales return items" on public.sales_return_items; create policy "authenticated read sales return items" on public.sales_return_items for select to authenticated using(true);
create or replace function public.create_sales_return(p_sale_id uuid,p_return_date date,p_reason text,p_items jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_sale public.sales%rowtype; v_ret uuid; v_no text; v_item jsonb; v_line public.sale_items%rowtype; v_already integer; v_qty integer; v_total numeric(12,2):=0; v_count integer:=0;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if coalesce(public.current_user_role(),'') not in ('owner','admin') then raise exception 'Only authorized staff can record sales returns'; end if;
 if nullif(trim(p_reason),'') is null then raise exception 'Return reason is required'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 then raise exception 'Add at least one return item'; end if;
 select * into v_sale from public.sales where id=p_sale_id for update; if not found then raise exception 'Original sales invoice not found'; end if;
 if v_sale.status<>'completed' then raise exception 'Only completed sales invoices can be returned'; end if;
 v_no:='RET-'||to_char(clock_timestamp(),'YYYYMMDD-HH24MISS')||'-'||upper(substr(gen_random_uuid()::text,1,4));
 insert into public.sales_returns(return_number,sale_id,return_date,reason,total,created_by) values(v_no,p_sale_id,coalesce(p_return_date,current_date),trim(p_reason),0,auth.uid()) returning id into v_ret;
 for v_item in select value from jsonb_array_elements(p_items) loop
  select * into v_line from public.sale_items where id=(v_item->>'sale_item_id')::uuid and sale_id=p_sale_id for update; if not found then raise exception 'Return item does not belong to selected invoice'; end if;
  v_qty:=(v_item->>'quantity')::integer; if v_qty<=0 then raise exception 'Return quantity must be greater than zero'; end if;
  select coalesce(sum(ri.quantity),0)::integer into v_already from public.sales_return_items ri join public.sales_returns r on r.id=ri.sales_return_id where ri.sale_item_id=v_line.id;
  if v_already+v_qty>v_line.quantity then raise exception 'Return quantity exceeds sold quantity for %',v_line.sku_snapshot; end if;
  update public.products set stock_quantity=stock_quantity+v_qty,updated_at=now() where id=v_line.product_id; if not found then raise exception 'Product no longer exists'; end if;
  insert into public.sales_return_items(sales_return_id,sale_item_id,product_id,quantity,unit_price,line_total) values(v_ret,v_line.id,v_line.product_id,v_qty,v_line.unit_price,v_qty*v_line.unit_price);
  insert into public.stock_movements(product_id,quantity_change,reason,created_by) values(v_line.product_id,v_qty,'Sales return '||v_no||' · '||trim(p_reason),auth.uid());
  v_total:=v_total+v_qty*v_line.unit_price;v_count:=v_count+v_qty;
 end loop;
 update public.sales_returns set total=v_total where id=v_ret; return jsonb_build_object('id',v_ret,'return_number',v_no,'total',v_total,'quantity',v_count);
end $$;
revoke all on function public.create_sales_return(uuid,date,text,jsonb) from public; grant execute on function public.create_sales_return(uuid,date,text,jsonb) to authenticated;
