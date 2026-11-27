# Simulasi Resto Terdekat untuk Banyak Konsumen

Aplikasi berbasis web untuk membandingkan efisiensi pencarian restoran terdekat bagi banyak konsumen menggunakan algoritma Dijkstra.

## Algoritma

Aplikasi membandingkan dua versi Dijkstra pada graf berbobot dengan adjacency
list:

- **Awal — Dijkstra array:** Dijkstra dijalankan terpisah untuk setiap
  konsumen. Node berjarak minimum dipilih dengan scan linear seluruh array,
  sehingga satu pencarian membutuhkan `O(V²)` dan totalnya `O(K × V²)`.
- **Optimisasi — Dijkstra binary heap:** Dijkstra tetap dijalankan untuk setiap
  konsumen, tetapi pemilihan minimum memakai binary min-heap dengan lazy
  deletion. Satu pencarian membutuhkan `O((V + E) log V)` dan totalnya
  `O(K × (V + E) log V)`.

Keduanya memakai early exit saat resto terdekat ditemukan dan mendukung
hambatan dinamis tanpa mengubah graf asli.

## Fitur

- Simulasi pencarian restoran terdekat.
- Pengaturan jumlah konsumen, restoran, dan ukuran peta (default 20×20).
- Peta kota organik: jalan arteri panjang, jalan kecil bercabang, jalan buntu/cul-de-sac, dan blok bangunan yang mengikuti bentuk jalan.
- Visualisasi proses pencarian pada peta dengan animasi rute yang mengalir.
- Mode hambatan dinamis: klik jalan atau persimpangan untuk menutup/membukanya.
- Rute kedua algoritma langsung dihitung ulang setelah hambatan berubah, termasuk saat animasi sedang berjalan.
- Tombol Reset Hambatan untuk membuka semua hambatan tanpa mengubah data konsumen/restoran.
- Perbandingan waktu eksekusi kedua algoritma.
- Benchmark pengaruh jumlah node (`V`) dan jumlah konsumen (`K`) dengan median
  7 ulangan pada 5 graf ber-seed; pengukuran cepat dibatch agar presisi timer.

## Hambatan Dinamis

Hambatan diperlakukan sebagai pengurangan edge/node aktif pada graf:

- `hambatanSisi` berisi kunci jalan `u-v` yang ditutup.
- `hambatanNode` berisi nomor persimpangan yang ditutup.

Dijkstra tidak mengubah graf asli; kedua algoritma hanya melewati edge/node yang ada di himpunan hambatan. Karena itu hasilnya tetap Dijkstra biasa pada subgraf yang masih terbuka. Kompleksitas terburuk tidak berubah, hanya jumlah edge/node aktif yang mengecil.

Hambatan disimpan saat menekan Save (selama ukuran peta tidak berubah). Jika ukuran peta diganti atau Reset ditekan, hambatan dibersihkan.

## Struktur File

- `algoritma.js` — Min-Heap, Dijkstra array, Dijkstra binary heap, Dijkstra multi-source (ekstensi), dan pengecekan hasil.
- `script.js` — pembuat peta serta utilitas graf dan pemilihan resto/konsumen.
- `peta.js` — render SVG peta, jalan, blok kota, rute, pin, dan hambatan.
- `app.js` — UI, animasi, interaksi hambatan, dan benchmark.
- `tes-ekuivalensi.js` — tes Node untuk membandingkan hasil kedua algoritma
  pada 100 graf acak, termasuk kasus hambatan.

## Teknologi

- HTML
- CSS
- JavaScript

## Menjalankan Aplikasi

Tidak memerlukan instalasi atau dependency tambahan.

1. Clone repository:
   ```bash
   git clone <url-repository>
   ```
2. Buka folder proyek.
3. Jalankan `index.html` melalui browser.

## Deployment

Aplikasi dapat di-deploy menggunakan [Vercel](https://simulasi-pencarian-resto.vercel.app/) sebagai proyek static website.