-- Jalankan sekali di Supabase SQL Editor untuk mengaktifkan foto produk.
-- Bucket publik agar foto dapat dilihat pembeli tanpa login; hanya pemilik folder yang boleh mengunggah/mengubah/menghapus.

alter table public.products add column if not exists image_url text;
alter table public.order_items add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Foto produk dapat dilihat publik" on storage.objects;
create policy "Foto produk dapat dilihat publik" on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "Penjual unggah foto sendiri" on storage.objects;
create policy "Penjual unggah foto sendiri" on storage.objects for insert to authenticated
with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Penjual ubah foto sendiri" on storage.objects;
create policy "Penjual ubah foto sendiri" on storage.objects for update to authenticated
using (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Penjual hapus foto sendiri" on storage.objects;
create policy "Penjual hapus foto sendiri" on storage.objects for delete to authenticated
using (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.place_order(items jsonb, addr text, ship text, pay text) returns bigint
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
    insert into order_items(order_id, buyer_id, seller_id, product_id, name, emoji, image_url, price, qty)
      values (new_id, auth.uid(), p.seller_id, p.id, p.name, p.emoji, p.image_url, p.price, r.qty);
    tot := tot + p.price * r.qty;
  end loop;
  update orders set total = tot + fee where id = new_id;
  return new_id;
end $$;

grant execute on function public.place_order(jsonb, text, text, text) to authenticated;
