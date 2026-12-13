-- À coller dans Supabase > SQL Editor > Run
create extension if not exists pgcrypto;
create table parts(
  id uuid primary key default gen_random_uuid(),
  name text not null, cat text, brand text, model text, year text, ref text,
  price numeric(10,2) not null check(price>=0), condition text,
  stock int not null default 1 check(stock>=0), descr text, image text,
  created timestamptz default now());
create table orders(
  id uuid primary key default gen_random_uuid(),
  ref text unique, status text, name text, phone text, email text, mode text, pay text, note text,
  items jsonb, total numeric(10,2), stripe_session text, created timestamptz default now());
alter table parts enable row level security;
alter table orders enable row level security;
create policy "catalogue public" on parts for select using(true);
create policy "gerant parts" on parts for all to authenticated using(true) with check(true);
create policy "gerant commandes" on orders for all to authenticated using(true) with check(true);
create function reserve_stock(items jsonb) returns void language plpgsql security definer as $$
declare i jsonb;
begin
  for i in select * from jsonb_array_elements(items) loop
    update parts set stock=stock-(i->>'qty')::int where id=(i->>'id')::uuid and stock>=(i->>'qty')::int;
    if not found then raise exception 'stock insuffisant'; end if;
  end loop;
end $$;
create function release_stock(items jsonb) returns void language plpgsql security definer as $$
declare i jsonb;
begin
  for i in select * from jsonb_array_elements(items) loop
    update parts set stock=stock+(i->>'qty')::int where id=(i->>'id')::uuid;
  end loop;
end $$;
revoke execute on function reserve_stock(jsonb) from public,anon,authenticated;
revoke execute on function release_stock(jsonb) from public,anon;
grant execute on function reserve_stock(jsonb) to service_role;
grant execute on function release_stock(jsonb) to authenticated,service_role;
