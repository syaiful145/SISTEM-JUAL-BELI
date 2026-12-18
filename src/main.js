import "./style.css";
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const sb = url && key ? createClient(url, key) : null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rp = n => "Rp" + Math.round(n).toLocaleString("id-ID");
const CATS = ["Semua", "Elektronik", "Fashion", "Rumah", "Kecantikan", "Makanan"];
const EMO = ["📦", "🎧", "👕", "🧴", "👟", "🔋", "🧪", "💡", "🎒", "🖱️", "💄", "☕", "🍯", "🍪"];
const ST = { dikemas: "Dikemas", dikirim: "Dikirim", selesai: "Selesai", dibatalkan: "Dibatalkan" };
const SHIP = { reguler: ["Reguler (3–5 hari)", 12000], kilat: ["Kilat (1–2 hari)", 25000] };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } } };
let U = null, PR = null, P = [], O = [], RV = new Set(), cart = store.get("tk_cart", {});
const V = { tab: "shop", cat: "Semua", q: "", sort: "pop", auth: "login", msg: "", msg2: "", ship: "reguler", pay: "COD", rs: 5, rt: "", sheet: "" };
const bg = e => `hsl(${[...e].reduce((a, c) => a + c.codePointAt(0), 0) % 360} 75% 88%)`;
const avg = p => p.reviews?.length ? p.reviews.reduce((a, r) => a + r.rating, 0) / p.reviews.length : 0;
const stars = p => p.reviews?.length ? `★ ${avg(p).toFixed(1)} (${p.reviews.length})` : "Belum ada nilai";
const discountPct = p => p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("show"), 2400) }
const openS = h => { $("#sheet").innerHTML = h; $("#bg").classList.add("open") };
const closeS = () => { $("#bg").classList.remove("open"); V.sheet = "" };
const need = t => `<div class="empty">${t}<br><button class="cta" style="max-width:220px" data-a="tab" data-id="acc">Masuk atau daftar</button></div>`;
const saveCart = () => store.set("tk_cart", cart);

async function loadP() { const { data, error } = await sb.from("products").select("*, profiles(shop), reviews(rating)").order("created_at", { ascending: false }); if (error) toast(error.message); P = data || [] }
async function loadO() {
  if (!U) { O = []; RV = new Set(); return }
  const { data } = await sb.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }); O = data || [];
  const r = await sb.from("reviews").select("order_item_id").eq("user_id", U.id); RV = new Set((r.data || []).map(x => x.order_item_id));
}
async function setSession(s) {
  U = s?.user || null; PR = null;
  if (U) { const { data } = await sb.from("profiles").select("*").eq("id", U.id).maybeSingle(); PR = data }
  await Promise.all([loadP(), loadO()]); render();
}
const visual = p => p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : `<span>${p.emoji || "📦"}</span>`;
const card = p => `<div class="card"><div class="pic" data-a="det" data-id="${p.id}">${visual(p)}</div><div class="info"><div class="name" data-a="det" data-id="${p.id}">${esc(p.name)}</div><div class="price">${rp(p.price)}${p.old_price > p.price ? `<span class="old">${rp(p.old_price)}</span><span class="discount-tag">-${discountPct(p)}%</span>` : ""}</div><div class="meta">${stars(p)} · ${p.sold} terjual</div><div class="meta">🏬 ${esc(p.profiles?.shop)} · stok ${p.stock}</div><button class="add" data-a="add" data-id="${p.id}" ${p.stock ? "" : "disabled"}>${p.stock ? "+ Keranjang" : "Stok habis"}</button></div></div>`;
const steps = st => { const i = ["dikemas", "dikirim", "selesai"].indexOf(st); return `<div class="steps">${["Dikemas", "Dikirim", "Selesai"].map((s, k) => `<div class="step ${k <= i ? "on" : ""}"><i></i>${s}</div>`).join("")}</div>` };

function render() {
  if (!sb) { $("#m").innerHTML = `<div class="box bad">Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY (lihat README.md).</div>`; return }
  document.querySelectorAll("nav.tabs button").forEach(b => b.setAttribute("aria-current", b.dataset.id === V.tab ? "page" : "false"));
  $("#badge").textContent = Object.values(cart).reduce((a, b) => a + b, 0);
  $("#m").innerHTML = ({ shop: shopV, orders: ordV, acc: accV })[V.tab]();
}
function shopV() {
  const L = P.filter(p => (V.cat === "Semua" || p.category === V.cat) && p.name.toLowerCase().includes(V.q.toLowerCase()));
  L.sort(V.sort === "cheap" ? (a, b) => a.price - b.price : V.sort === "rate" ? (a, b) => avg(b) - avg(a) : (a, b) => b.sold - a.sold);
  const o = (v, t) => `<option value="${v}"${V.sort === v ? " selected" : ""}>${t}</option>`;
  return `<div class="chips">${CATS.map(c => `<button class="chip" aria-pressed="${c === V.cat}" data-a="cat" data-id="${c}">${c}</button>`).join("")}</div><div class="sortbar"><label for="sort">Urutkan</label><select id="sort">${o("pop", "Terlaris")}${o("rate", "Rating tertinggi")}${o("cheap", "Termurah")}</select></div><div class="grid">${L.length ? L.map(card).join("") : `<div class="empty" style="grid-column:1/-1">Belum ada produk. Daftar sebagai penjual untuk menambah produk.</div>`}</div>`;
}
function oact(o) {
  if (o.status === "dikemas") return `<button class="btn ghost" data-a="cancel" data-id="${o.id}">Batalkan pesanan</button>`;
  if (o.status === "dikirim") return `<button class="cta" data-a="recv" data-id="${o.id}">Pesanan diterima</button>`;
  if (o.status === "selesai") return o.order_items.map(i => RV.has(i.id) ? `<div class="meta ok">Sudah dinilai: ${esc(i.name)}</div>` : `<button class="cta" data-a="rate" data-id="${i.id}|${i.product_id}|${esc(i.name)}">Beri nilai ${i.emoji || ""} ${esc(i.name)}</button>`).join("");
  return "";
}
function ordV() {
  if (!U) return need("Masuk untuk melihat pesananmu.");
  const L = O.filter(o => o.buyer_id === U.id);
  return L.length ? L.map(o => `<div class="box"><div class="sum"><b>#${o.id}</b><span class="${o.status === "selesai" ? "ok" : o.status === "dibatalkan" ? "bad" : ""}">${ST[o.status]}</span></div>${o.order_items.map(i => `<div class="meta">${i.image_url ? `<img class="order-thumb" src="${esc(i.image_url)}" alt="${esc(i.name)}">` : ""} ${esc(i.name)} ×${i.qty} · ${rp(i.price * i.qty)}</div>`).join("")}<div class="meta">${esc(o.shipping)} · ${esc(o.payment)} → ${esc(o.address)}</div>${o.status !== "dibatalkan" ? steps(o.status) : ""}<div class="sum"><span>Total</span><b>${rp(o.total)}</b></div>${oact(o)}</div>`).join("") : `<div class="empty">Belum ada pesanan.</div>`;
}
function authV() {
  const reg = V.auth === "reg";
  return `${V.msg ? `<div class="box bad">${esc(V.msg)}</div>` : ""}<div class="box"><b>${reg ? "Daftar akun" : "Masuk"}</b>${reg ? `<label for="rn">Nama</label><input id="rn"><label for="rr">Daftar sebagai</label><select id="rr"><option value="buyer">Pembeli</option><option value="seller">Penjual</option></select><div id="shopField" hidden><label for="rsh">Nama toko</label><input id="rsh" placeholder="Nama toko kamu"></div>` : ""}<label for="ae">Email</label><input id="ae" type="email" autocomplete="username"><label for="ap">Kata sandi (min. 6 karakter)</label><input id="ap" type="password" autocomplete="${reg ? "new-password" : "current-password"}"><button class="cta" data-a="${reg ? "signup" : "login"}">${reg ? "Daftar" : "Masuk"}</button><button class="btn ghost" data-a="auth" data-id="${reg ? "login" : "reg"}">${reg ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}</button></div>`;
}
function accV() {
  if (!U) return authV();
  if (!PR) return `<div class="empty">Memuat profil…</div>`;
  const sl = PR.role === "seller";
  return `<div class="box"><b>${esc(PR.name)}</b> <span class="meta">${sl ? "Penjual · " + esc(PR.shop) : "Pembeli"}</span><div class="meta">${esc(U.email)}</div><button class="btn ghost" data-a="logout">Keluar</button></div>${sl ? sellV() : ""}`;
}
function sellV() {
  const mine = P.filter(p => p.seller_id === U.id), so = O.filter(o => o.order_items.some(i => i.seller_id === U.id));
  const rev = so.filter(o => o.status === "selesai").reduce((a, o) => a + o.order_items.filter(i => i.seller_id === U.id).reduce((b, i) => b + i.price * i.qty, 0), 0);
  return `<h3>Dashboard toko</h3><div class="box"><div class="meta">${mine.length} produk · ${so.length} pesanan · ${mine.reduce((a, p) => a + p.sold, 0)} terjual</div><div class="sum"><span>Penghasilan (pesanan selesai)</span><b>${rp(rev)}</b></div></div>
  <div class="box"><b>Tambah produk</b><label for="fn">Nama produk</label><input id="fn"><label for="fc">Kategori</label><select id="fc">${CATS.slice(1).map(c => `<option>${c}</option>`).join("")}</select><label for="fp">Harga jual (Rp)</label><input id="fp" type="number" min="1" inputmode="numeric"><label for="fd">Diskon (%) (opsional, kosongkan jika tidak diskon)</label><input id="fd" type="number" min="1" max="90" placeholder="Contoh: 20" inputmode="numeric"><label for="fs">Stok</label><input id="fs" type="number" min="0" value="10" inputmode="numeric"><label for="fphoto">Foto produk (JPG, PNG, WebP · maks. 5 MB)</label><input id="fphoto" type="file" accept="image/jpeg,image/png,image/webp"><div id="photoPreview" class="photo-preview"><span>Pratinjau foto akan tampil di sini.</span></div><div class="msg ${V.msg2.startsWith("✓") ? "ok" : "bad"}">${esc(V.msg2)}</div><button type="button" class="cta" data-a="addp">Tambah produk</button></div>
  <h3>Produk saya</h3>${mine.length ? mine.map(p => `<div class="row"><div class="product-thumb">${visual(p)}</div><div class="grow"><div>${esc(p.name)}</div><div class="meta">${stars(p)} · ubah harga (Rp) dan stok</div><div style="display:flex;gap:6px;margin-top:4px"><input type="number" min="1" value="${p.price}" data-ed="price" data-id="${p.id}" aria-label="Harga" style="width:60%"><input type="number" min="0" value="${p.stock}" data-ed="stock" data-id="${p.id}" aria-label="Stok" style="width:35%"></div></div><button class="x" data-a="delp" data-id="${p.id}" aria-label="Hapus produk">🗑</button></div>`).join("") : `<div class="empty">Belum ada produk.</div>`}
  <h3>Pesanan masuk</h3>${so.length ? so.map(o => `<div class="box"><div class="sum"><b>#${o.id}</b><span class="${o.status === "selesai" ? "ok" : ""}">${ST[o.status]}</span></div>${o.order_items.filter(i => i.seller_id === U.id).map(i => `<div class="meta">${i.image_url ? `<img class="order-thumb" src="${esc(i.image_url)}" alt="${esc(i.name)}">` : ""} ${esc(i.name)} ×${i.qty} · ${rp(i.price * i.qty)}</div>`).join("")}<div class="meta">Kirim ke: ${esc(o.address)} (${esc(o.shipping)})</div>${o.status === "dikemas" ? `<button class="cta" data-a="sship" data-id="${o.id}">Kirim pesanan</button>` : ""}${o.status === "dikirim" ? `<div class="meta">Menunggu pembeli konfirmasi diterima.</div>` : ""}</div>`).join("") : `<div class="empty">Belum ada pesanan masuk.</div>`}`;
}
function cartS(msg) {
  const ca = $("#ca"); if (ca && V.sheet === "cart") store.set("tk_addr", ca.value);
  Object.keys(cart).forEach(id => { if (!P.find(p => p.id == id)) delete cart[id] }); saveCart();
  const e = Object.entries(cart);
  if (!e.length) { V.sheet = ""; openS(`<h2>Keranjang <button class="x" data-a="close" aria-label="Tutup">×</button></h2><div class="empty">Keranjang masih kosong.</div>`); return }
  V.sheet = "cart"; const sub = e.reduce((a, [id, q]) => a + P.find(p => p.id == id).price * q, 0), fee = SHIP[V.ship][1];
  openS(`<h2>Checkout <button class="x" data-a="close" aria-label="Tutup">×</button></h2>${e.map(([id, q]) => { const p = P.find(x => x.id == id); return `<div class="row"><div class="product-thumb">${visual(p)}</div><div class="grow"><div class="meta">${esc(p.profiles?.shop)}</div><div>${esc(p.name)}</div><div class="price">${rp(p.price)}</div></div><div class="qty"><button data-a="q" data-id="${id}|-1" aria-label="Kurangi">−</button><span>${q}</span><button data-a="q" data-id="${id}|1" aria-label="Tambah">+</button></div></div>` }).join("")}<div class="box"><label for="ca">Alamat pengiriman</label><input id="ca" value="${esc(store.get("tk_addr", ""))}" placeholder="Nama, jalan, kota"><label for="ship">Pengiriman</label><select id="ship">${Object.entries(SHIP).map(([k, v]) => `<option value="${k}"${k === V.ship ? " selected" : ""}>${v[0]} – ${rp(v[1])}</option>`).join("")}</select><label for="pay">Pembayaran</label><select id="pay">${["COD", "Transfer Bank"].map(p => `<option${p === V.pay ? " selected" : ""}>${p}</option>`).join("")}</select><div class="msg bad">${esc(msg || "")}</div></div><div class="box"><div class="sum"><span>Subtotal</span><span>${rp(sub)}</span></div><div class="sum"><span>Ongkir</span><span>${rp(fee)}</span></div><div class="sum tot"><span>Total</span><span>${rp(sub + fee)}</span></div></div><button class="cta" data-a="buy">Buat pesanan</button>`);
}
function rateS(iid, pid, name) {
  V.sheet = "rate";
  openS(`<h2>Beri nilai <button class="x" data-a="close" aria-label="Tutup">×</button></h2><div>${esc(name)}</div><div class="stars" role="group" aria-label="Bintang">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= V.rs ? "on" : ""}" data-a="star" data-id="${iid}|${pid}|${esc(name)}|${n}" aria-label="${n} bintang">⭐</button>`).join("")}</div><div class="box" style="margin-top:8px"><label for="rt">Ulasan kamu</label><textarea id="rt" rows="3" placeholder="Ceritakan kualitas barang dan pengirimannya">${esc(V.rt)}</textarea></div><button class="cta" data-a="sendrate" data-id="${iid}|${pid}">Kirim penilaian</button>`);
}
const run = async (q, ok) => { const { error } = await q; if (error) { toast(error.message); return false } if (ok) toast(ok); return true };
const reload = async () => { await Promise.all([loadP(), loadO()]); render() };

const A = {
  tab(id) { V.tab = id; V.msg = ""; V.msg2 = ""; render(); if (id !== "shop" && U) reload() },
  close: closeS,
  cat(id) { V.cat = id; render() },
  auth(id) { V.auth = id; V.msg = ""; render() },
  async login() {
    const email = $("#ae").value.trim(), password = $("#ap").value;
    if (!email || !password) { V.msg = "Masukkan email dan kata sandi."; render(); return }
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { V.msg = error.message; render(); return }
    V.msg = "";
    await setSession(data.session);
  },
  async signup() {
    const name = $("#rn").value.trim(), email = $("#ae").value.trim(), password = $("#ap").value, role = $("#rr").value, shop = $("#rsh").value.trim();
    if (!name || !email || password.length < 6 || (role === "seller" && !shop)) { V.msg = "Lengkapi nama, email, kata sandi (min. 6 karakter), dan nama toko untuk penjual."; render(); return }
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name, role, shop } } });
    if (error) { V.msg = error.message; render(); return }
    if (data.session) {
      V.msg = "";
      await setSession(data.session);
      toast("Pendaftaran berhasil. Akun siap digunakan.");
      return;
    }
    V.msg = "Pendaftaran diterima, tetapi Supabase belum memberikan sesi login. Pastikan Confirm email di Authentication → Sign In / Providers → Email sudah OFF. Akun yang dibuat sebelum pengaturan dimatikan mungkin tetap perlu dikonfirmasi atau didaftarkan ulang.";
    V.auth = "login";
    render();
  },
  async logout() { await sb.auth.signOut() },
  async det(id) {
    const p = P.find(x => x.id == id); V.sheet = "det";
    const { data } = await sb.from("reviews").select("rating,comment,profiles(name)").eq("product_id", id).order("created_at", { ascending: false }).limit(8);
    openS(`<h2>${esc(p.name)} <button class="x" data-a="close" aria-label="Tutup">×</button></h2><div class="pic detail-pic" style="border-radius:8px;aspect-ratio:2/1;cursor:default">${visual(p)}</div><div class="price" style="font-size:20px;margin-top:8px">${rp(p.price)}${p.old_price > p.price ? `<span class="old">${rp(p.old_price)}</span><span class="discount-tag">-${discountPct(p)}%</span>` : ""}</div><div class="meta">${stars(p)} · ${p.sold} terjual · stok ${p.stock}</div><div class="meta">🏬 ${esc(p.profiles?.shop)} · ${esc(p.category)}</div><button class="cta" data-a="add" data-id="${p.id}" ${p.stock ? "" : "disabled"}>+ Keranjang</button><button class="btn ghost" data-a="buynow" data-id="${p.id}" ${p.stock ? "" : "disabled"}>Beli sekarang</button><h3>Ulasan pembeli</h3>${data?.length ? data.map(r => `<div class="rev"><b>${esc(r.profiles?.name)}</b> <span class="bad">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span><div>${esc(r.comment)}</div></div>`).join("") : `<div class="meta">Belum ada ulasan.</div>`}`);
  },
  add(id) {
    if (!U) { closeS(); V.tab = "acc"; V.msg = "Masuk atau daftar dulu untuk berbelanja."; render(); return }
    const p = P.find(x => x.id == id); if ((cart[id] || 0) >= p.stock) { toast("Stok tidak cukup"); return }
    cart[id] = (cart[id] || 0) + 1; saveCart(); render(); toast("Masuk keranjang");
  },
  buynow(id) { A.add(id); if (U && cart[id]) { V.sheet = ""; cartS() } },
  cart() { if (!U) { V.tab = "acc"; V.msg = "Masuk dulu untuk membuka keranjang."; render(); return } V.sheet = ""; cartS() },
  q(id) { const [pid, d] = id.split("|"), p = P.find(x => x.id == pid); cart[pid] = Math.min(cart[pid] + +d, p.stock); if (cart[pid] <= 0) delete cart[pid]; saveCart(); render(); cartS() },
  async buy() {
    const addr = $("#ca").value.trim(); V.ship = $("#ship").value; V.pay = $("#pay").value; store.set("tk_addr", addr);
    const items = Object.entries(cart).map(([id, qty]) => ({ id: +id, qty }));
    const { error } = await sb.rpc("place_order", { items, addr, ship: V.ship, pay: V.pay });
    if (error) { cartS(error.message); return }
    cart = {}; saveCart(); closeS(); V.tab = "orders"; await reload(); toast("Pesanan dibuat");
  },
  async cancel(id) { if (await run(sb.rpc("cancel_order", { p_order: +id }), "Pesanan dibatalkan")) reload() },
  async recv(id) { if (await run(sb.rpc("receive_order", { p_order: +id }), "Pesanan selesai. Beri nilai, ya!")) reload() },
  async sship(id) { if (await run(sb.rpc("ship_order", { p_order: +id }), "Pesanan dikirim")) reload() },
  rate(id) { const [i, p, n] = id.split("|"); V.rs = 5; V.rt = ""; rateS(i, p, n) },
  star(id) { const [i, p, n, s] = id.split("|"); V.rt = $("#rt").value; V.rs = +s; rateS(i, p, n) },
  async sendrate(id) {
    const [iid, pid] = id.split("|");
    if (await run(sb.from("reviews").insert({ order_item_id: +iid, product_id: +pid, user_id: U.id, rating: V.rs, comment: $("#rt").value.trim() || "Tanpa komentar" }), "Terima kasih atas penilaianmu")) { closeS(); reload() }
  },
  async addp() {
    const name = $("#fn").value.trim(), price = +$("#fp").value, discount = +$("#fd").value || 0, stock = Math.max(0, Math.floor(+$("#fs").value || 0)), file = $("#fphoto").files[0];
    if (!name || price <= 0 || !file) { V.msg2 = "Isi nama, harga, dan pilih foto produk."; const m = document.querySelector(".box .msg"); if (m) m.textContent = V.msg2; return }
    if (discount < 0 || discount > 90) { V.msg2 = "Diskon harus antara 1 sampai 90 persen."; const m = document.querySelector(".box .msg"); if (m) m.textContent = V.msg2; return }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { V.msg2 = "Foto harus JPG, PNG, atau WebP dan maksimal 5 MB."; const m = document.querySelector(".box .msg"); if (m) m.textContent = V.msg2; return }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${U.id}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await sb.storage.from("product-images").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
    if (uploadError) { V.msg2 = `Gagal mengunggah foto: ${uploadError.message}`; const m = document.querySelector(".box .msg"); if (m) m.textContent = V.msg2; return }
    const { data: photoData } = sb.storage.from("product-images").getPublicUrl(path);
    const { error } = await sb.from("products").insert({ seller_id: U.id, name, category: $("#fc").value, price, old_price: discount > 0 ? Math.round(price / (1 - discount / 100)) : null, stock, image_url: photoData.publicUrl });
    if (error) { await sb.storage.from("product-images").remove([path]); V.msg2 = `Gagal menyimpan produk: ${error.message}`; const m = document.querySelector(".box .msg"); if (m) m.textContent = V.msg2; return }
    V.msg2 = "✓ Produk ditambahkan dan fotonya sudah tampil di Belanja."; await loadP(); render(); toast("Produk dan foto berhasil ditambahkan.");
  },
  async delp(id) { if (await run(sb.from("products").delete().eq("id", +id))) { await loadP(); render() } }
};
document.addEventListener("click", e => {
  const t = e.target instanceof Element ? e.target.closest("[data-a]") : null;
  if (!t) { if (e.target?.id === "bg") closeS(); return; }
  const action = A[t.dataset.a];
  if (typeof action !== "function") return;
  e.preventDefault();
  try {
    const result = action(t.dataset.id);
    if (result && typeof result.catch === "function") result.catch(err => {
      console.error("Aksi Tokoku gagal:", err);
      toast("Terjadi kesalahan: " + (err?.message || "silakan coba lagi"));
      const msg = document.querySelector(".box .msg");
      if (msg) msg.textContent = "Terjadi kesalahan: " + (err?.message || "silakan coba lagi");
    });
  } catch (err) {
    console.error("Aksi Tokoku gagal:", err);
    toast("Terjadi kesalahan: " + (err?.message || "silakan coba lagi"));
  }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.id === "fphoto") { const preview = $("#photoPreview"), file = t.files?.[0]; if (preview) { if (!file) preview.innerHTML = "<span>Pratinjau foto akan tampil di sini.</span>"; else if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) preview.innerHTML = "<span>Foto harus JPG, PNG, atau WebP dan maksimal 5 MB.</span>"; else preview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Pratinjau foto produk">`; } V.msg2 = ""; const m = document.querySelector(".box .msg"); if (m) m.textContent = ""; }
  else if (t.id === "rr") { const field = $("#shopField"); if (field) field.hidden = t.value !== "seller"; }
  else if (t.id === "sort") { V.sort = t.value; render() }
  else if (t.id === "ship") { V.ship = t.value; cartS() }
  else if (t.id === "pay") V.pay = t.value;
  else if (t.dataset.ed) { if (await run(sb.from("products").update({ [t.dataset.ed]: Math.max(t.dataset.ed === "price" ? 1 : 0, Math.floor(+t.value || 0)) }).eq("id", +t.dataset.id))) { await loadP(); render() } }
});
$("#q").addEventListener("input", e => { V.q = e.target.value; V.tab = "shop"; render() });
if (sb) {
  sb.auth.getSession().then(({ data }) => setSession(data.session));
  sb.auth.onAuthStateChange((_e, s) => { if ((s?.user?.id || null) !== (U?.id || null)) setTimeout(() => setSession(s), 0) });
} else render();
