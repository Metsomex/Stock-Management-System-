-- =====================================================================
-- SMS — UPDATE: switch to ONE SHARED STORE for all accounts
-- Run this ONCE in Supabase → SQL Editor if you already ran the old
-- supabase_setup.sql. (New projects: just run supabase_setup.sql.)
-- =====================================================================

-- 1) Remove the old "own data only" rules
drop policy if exists "products: select own" on public.products;
drop policy if exists "products: insert own" on public.products;
drop policy if exists "products: update own" on public.products;
drop policy if exists "products: delete own" on public.products;
drop policy if exists "sales: select own"    on public.sales;
drop policy if exists "sales: insert own"    on public.sales;
drop policy if exists "sales: delete own"    on public.sales;

-- 2) New rules: any logged-in account can use the shared store
create policy "products: logged-in read"   on public.products for select to authenticated using (true);
create policy "products: logged-in insert" on public.products for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "products: logged-in update" on public.products for update to authenticated using (true) with check (true);
create policy "products: logged-in delete" on public.products for delete to authenticated using (true);

create policy "sales: logged-in read"   on public.sales for select to authenticated using (true);
create policy "sales: logged-in insert" on public.sales for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sales: logged-in delete" on public.sales for delete to authenticated using (true);

-- 3) record_sale: allow selling any product in the shared store
create or replace function public.record_sale(p_product_id bigint, p_qty integer, p_customer text)
returns public.sales
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_product public.products;
  v_sale    public.sales;
begin
  if p_qty is null or p_qty < 1 then
    raise exception 'Enter a valid quantity.';
  end if;

  update public.products
     set qty = qty - p_qty, sold = sold + p_qty
   where id = p_product_id and qty >= p_qty
  returning * into v_product;

  if not found then
    raise exception 'Not enough stock available.';
  end if;

  insert into public.sales (tx_code, user_id, product_id, product_name, qty, customer, total)
  values (
    'TX-' || to_char(now(), 'YYMMDDHH24MISS') || lpad(floor(random() * 100)::text, 2, '0'),
    auth.uid(), v_product.id, v_product.name, p_qty,
    coalesce(nullif(trim(p_customer), ''), 'Walk-in'),
    v_product.price * p_qty
  )
  returning * into v_sale;

  return v_sale;
end;
$$;

-- 4) Let every logged-in account see the user list (profiles), if you created it
do $$
begin
  if to_regclass('public.profiles') is not null then
    drop policy if exists "profiles: read own" on public.profiles;
    drop policy if exists "profiles: logged-in read" on public.profiles;
    create policy "profiles: logged-in read" on public.profiles for select to authenticated using (true);
  end if;
end $$;

-- 5) OPTIONAL CLEANUP: the 2nd account got its own copy of the 5 sample
--    products. This deletes products that have never been sold and are a
--    duplicate name of an older product. Check the Table Editor first!
-- delete from public.products p
-- where p.sold = 0
--   and exists (select 1 from public.products o
--               where lower(o.name) = lower(p.name) and o.id < p.id);
