-- Opsional: contoh produk. Daftar dulu satu akun PENJUAL di aplikasi, lalu jalankan ini.
insert into products (seller_id, name, category, price, old_price, stock, emoji)
select (select id from profiles where role = 'seller' order by name limit 1), v.*
from (values
  ('Earphone Bluetooth TWS Anti Bocor','Elektronik',149000,249000,50,'🎧'),
  ('Kaos Oversize Katun Combed 30s','Fashion',65000,99000,50,'👕'),
  ('Botol Minum Stainless 750 ml','Rumah',54000,80000,50,'🧴'),
  ('Power Bank 10.000 mAh Fast Charge','Elektronik',129000,189000,50,'🔋'),
  ('Serum Wajah Niacinamide 10%','Kecantikan',48000,75000,50,'🧪'),
  ('Kopi Arabika Gayo 250 g','Makanan',85000,110000,30,'☕')
) as v(name, category, price, old_price, stock, emoji);
