-- =====================================================================
-- SMS (Stock Management System) — Supabase database setup
-- Run this once in: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

-- ---------- PRODUCTS ----------
create table if not exists public.products (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  category    text not null default 'Uncategorized',
  price       numeric(12,2) not null check (price >= 0),
  qty         integer not null check (qty >= 0),
  sold        integer not null default 0 check (sold >= 0),
  created_at  timestamptz not null default now()
);

-- ---------- SALES ----------
create table if not exists public.sales (
  id            bigint generated always as identity primary key,
  tx_code       text not null,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id    bigint references public.products(id) on delete set null,
  product_name  text not null,
  qty           integer not null check (qty > 0),
  customer      text not null default 'Walk-in',
  total         numeric(12,2) not null check (total >= 0),
  created_at    timestamptz not null default now()
);

create index if not exists products_user_idx on public.products(user_id);
create index if not exists sales_user_idx    on public.sales(user_id);

-- ---------- ROW LEVEL SECURITY ----------
-- ONE SHARED STORE: every logged-in account sees and manages the same
-- products and sales. People who are not logged in can see nothing.
-- user_id records which account added the product / recorded the sale.
alter table public.products enable row level security;
alter table public.sales    enable row level security;

create policy "products: logged-in read"   on public.products for select to authenticated using (true);
create policy "products: logged-in insert" on public.products for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "products: logged-in update" on public.products for update to authenticated using (true) with check (true);
create policy "products: logged-in delete" on public.products for delete to authenticated using (true);

create policy "sales: logged-in read"   on public.sales for select to authenticated using (true);
create policy "sales: logged-in insert" on public.sales for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sales: logged-in delete" on public.sales for delete to authenticated using (true);

grant select, insert, update, delete on public.products to authenticated;
grant select, insert, delete         on public.sales    to authenticated;

-- ---------- RECORD SALE (atomic) ----------
-- Deducts stock and saves the sale in ONE step, so two people selling
-- at the same time can never push stock below zero.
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

revoke execute on function public.record_sale(bigint, integer, text) from public, anon;
grant  execute on function public.record_sale(bigint, integer, text) to authenticated;

-- ---------- PROFILES (visible list of users) ----------
-- Accounts live in auth.users (Authentication → Users). This table copies
-- each account's name and email so it shows in the Table Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles: logged-in read" on public.profiles
  for select to authenticated using (true);
grant select on public.profiles to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, new.raw_user_meta_data->>'name', new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Copy any accounts that already existed
insert into public.profiles (id, name, email, created_at)
select id, raw_user_meta_data->>'name', email, created_at from auth.users
on conflict (id) do nothing;
