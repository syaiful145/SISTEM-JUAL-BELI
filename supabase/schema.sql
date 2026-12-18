-- Jalankan di Supabase: SQL Editor > New query > paste > Run

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role text not null check (role in ('buyer','seller')),
  shop text
);
create table products (
  id bigint generated always as identity primary key,
  seller_id uuid not null references profiles on delete cascade,
  name text not null,
  category text not null,
  price int not null check (price > 0),
  old_price int,
  stock int not null default 0 check (stock >= 0),
  emoji text not null default '📦',
  sold int not null default 0,
  created_at timestamptz not null default now()
);
create table orders (
  id bigint generated always as identity primary key,
  buyer_id uuid not null references profiles,
  total int not null,
  address text not null,
  shipping text,
  payment text,
  status text not null default 'dikemas' check (status in ('dikemas','dikirim','selesai','dibatalkan')),
  created_at timestamptz not null default now()
);
create table order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders on delete cascade,
  buyer_id uuid not null references profiles,
  seller_id uuid not null references profiles,
  product_id bigint references products on delete set null,
  name text not null, emoji text, price int not null, qty int not null
);
create table reviews (
  id bigint generated always as identity primary key,
  order_item_id bigint not null unique references order_items on delete cascade,
  product_id bigint not null references products on delete cascade,
  user_id uuid not null references profiles,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- Profil otomatis dibuat saat user mendaftar
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, name, role, shop) values (
    new.id, coalesce(nullif(new.raw_user_meta_data->>'name',''), 'Pengguna'),
    case when new.raw_user_meta_data->>'role' = 'seller' then 'seller' else 'buyer' end,
    nullif(new.raw_user_meta_data->>'shop',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Row Level Security
alter table profiles enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table reviews enable row level security;

create policy "profil terbaca semua" on profiles for select using (true);
create policy "produk terbaca semua" on products for select using (true);
create policy "penjual tambah produk" on products for insert to authenticated
  with check (seller_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and role = 'seller'));
create policy "penjual ubah produknya" on products for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy "penjual hapus produknya" on products for delete to authenticated using (seller_id = auth.uid());

create policy "pembeli/penjual lihat item" on order_items for select to authenticated using (buyer_id = auth.uid() or seller_id = auth.uid());
create policy "pembeli/penjual lihat pesanan" on orders for select to authenticated
  using (buyer_id = auth.uid() or exists (select 1 from order_items oi where oi.order_id = orders.id and oi.seller_id = auth.uid()));
-- orders & order_items sengaja tanpa policy insert/update: hanya lewat fungsi di bawah

create policy "ulasan terbaca semua" on reviews for select using (true);
create policy "pembeli menilai pesanan selesai" on reviews for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from order_items oi join orders o on o.id = oi.order_id
    where oi.id = reviews.order_item_id and oi.buyer_id = auth.uid()
      and o.status = 'selesai' and oi.product_id = reviews.product_id));

-- Fungsi transaksi (harga & stok dicek di server)
create function place_order(items jsonb, addr text, ship text, pay text) returns bigint
language plpgsql security definer set search_path = public as $$
declare new_id bigint; r record; p products; tot int := 0;
        fee int := case when ship = 'kilat' then 25000 else 12000 end;
begin
  if auth.uid() is null then raise exception 'Masuk dulu'; end if;
  if coalesce(trim(addr), '') = '' then raise exception 'Alamat wajib diisi'; end if;
  if jsonb_array_length(items) = 0 then raise exception 'Keranjang kosong'; end if;
  insert into orders(buyer_id, total, address, shipping, payment) values (auth.uid(), 0, addr, ship, pay) returning id into new_id;
  for r in select (x->>'id')::bigint as pid, (x->>'qty')::int as qty from jsonb_array_elements(items) x loop
    select * into p from products where id = r.pid for update;
    if not found or r.qty <= 0 or p.stock < r.qty then raise exception 'Stok tidak cukup'; end if;
    if p.seller_id = auth.uid() then raise exception 'Tidak bisa membeli produk sendiri'; end if;
    update products set stock = stock - r.qty where id = p.id;
    insert into order_items(order_id, buyer_id, seller_id, product_id, name, emoji, price, qty)
      values (new_id, auth.uid(), p.seller_id, p.id, p.name, p.emoji, p.price, r.qty);
    tot := tot + p.price * r.qty;
  end loop;
  update orders set total = tot + fee where id = new_id;
  return new_id;
end $$;

create function ship_order(p_order bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from order_items where order_id = p_order and seller_id = auth.uid()) then raise exception 'Bukan pesananmu'; end if;
  update orders set status = 'dikirim' where id = p_order and status = 'dikemas';
end $$;

create function receive_order(p_order bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'selesai' where id = p_order and buyer_id = auth.uid() and status = 'dikirim';
  if not found then raise exception 'Pesanan tidak bisa dikonfirmasi'; end if;
  update products p set sold = p.sold + oi.qty from order_items oi where oi.order_id = p_order and oi.product_id = p.id;
end $$;

create function cancel_order(p_order bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'dibatalkan' where id = p_order and buyer_id = auth.uid() and status = 'dikemas';
  if not found then raise exception 'Pesanan tidak bisa dibatalkan'; end if;
  update products p set stock = p.stock + oi.qty from order_items oi where oi.order_id = p_order and oi.product_id = p.id;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function place_order, ship_order, receive_order, cancel_order to authenticated;
