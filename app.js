// ============================================================================
// UI, ANIMASI, DAN BENCHMARK
//
// File ini mengatur tampilan dan interaksi. Logika algoritma berada di
// algoritma.js, sedangkan render peta kartun berada di peta.js.
// ============================================================================

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// STATE
// ---------------------------------------------------------------------------
let peta;
let daftarResto;
let penandaResto;
let daftarKonsumen;
let hasilAwal;
let hasilOptimasi;
let waktuAwal = null;
let waktuOptimasi = null;
let animasi = null; // { raf, mulai, durasi, jenis, prefix, hasil, waktu, jumlahTampil }

// Hambatan dinamis. Sisi memakai kunci "u-v", node memakai nomor simpul.
let hambatanSisi = new Set();
let hambatanNode = new Set();
let modeHambatan = false;

// ---------------------------------------------------------------------------
// INPUT & ANGKA
// ---------------------------------------------------------------------------
function clampBulat(nilai, min, max, cadangan) {
  const angka = Math.round(Number(nilai));
  if (!Number.isFinite(angka)) return cadangan;
  return Math.min(max, Math.max(min, angka));
}

// Baca input langsung dari user, lalu rapikan supaya selalu valid
function bacaInput() {
  const n = clampBulat($("n").value, 5, 20, 20);
  const V = n * n;
  const r = clampBulat($("r").value, 1, Math.min(50, V - 1), 4);
  const k = clampBulat($("k").value, 1, V - r, 20);

  $("n").value = n;
  $("r").value = r;
  $("k").value = k;
  $("r").max = Math.min(50, V - 1);
  $("k").max = V - r;

  return { n, r, k };
}

function isiRingkasan() {
  $("ringkasResto").textContent = daftarResto.length;
  $("ringkasKonsumen").textContent = daftarKonsumen.length;
  $("ringkasHambatan").textContent = hambatanSisi.size + hambatanNode.size;
}

function formatMs(nilai) {
  if (nilai == null || !Number.isFinite(nilai)) return "–";
  if (nilai < 0.01) return "<0.01";
  if (nilai < 10) return nilai.toFixed(2);
  return nilai.toFixed(1);
}

function isiPanel(prefix, hasil, waktu) {
  $("waktu" + prefix).textContent = formatMs(waktu);
  $("node" + prefix).textContent = hasil.nodeDiproses.toLocaleString("id-ID");
  $("cek" + prefix).textContent = hasil.cekTetangga.toLocaleString("id-ID");
  $("run" + prefix).textContent = hasil.jumlahDijkstra + "×";
}

function tampilkanProgresPanel(prefix, hasil, t) {
  $("node" + prefix).textContent = Math.round(
    hasil.nodeDiproses * t,
  ).toLocaleString("id-ID");
  $("cek" + prefix).textContent = Math.round(
    hasil.cekTetangga * t,
  ).toLocaleString("id-ID");
}

function perbaruiBanding() {
  if (!hasilAwal || !hasilOptimasi) return;

  const sama = hasilSama(hasilAwal, hasilOptimasi);

  let teks = `<b>Hasil ${sama ? "identik" : "berbeda"}</b> pada kedua algoritma. `;

  if (waktuAwal > 0 && waktuOptimasi > 0) {
    const rasio = waktuAwal / waktuOptimasi;
    if (rasio >= 1.05) {
      teks += `Binary heap ±${rasio.toFixed(1)}× lebih cepat.`;
    } else {
      teks += `Waktu proses: ${formatMs(waktuAwal)} ms vs ${formatMs(
        waktuOptimasi,
      )} ms.`;
    }
  }

  const takTerjangkau = hasilOptimasi.hasil.filter((h) => h.resto < 0).length;
  if (takTerjangkau > 0) {
    teks += ` <b>${takTerjangkau} konsumen tidak punya rute</b> karena hambatan.`;
  }

  $("banding").innerHTML = teks;
}

function isiDaftarHasil() {
  $("daftar").textContent = hasilOptimasi.hasil
    .map((h, i) => {
      const awal = `Konsumen #${i + 1} (node ${daftarKonsumen[i]})`;
      if (h.resto < 0) return `${awal} → tidak ada rute (terhalang)`;
      return `${awal} → resto node ${h.resto}, jarak ${h.jarak.toFixed(1)}`;
    })
    .join("\n");
}

// ---------------------------------------------------------------------------
// HITUNG & TAMPILKAN
// ---------------------------------------------------------------------------
function hitungDanTampilkan() {
  // jalankan kedua versi pada peta yang sama, ukur waktunya
  const t0 = performance.now();
  const sebelum = dijkstraPerKonsumen(
    peta,
    penandaResto,
    daftarKonsumen,
    hambatanSisi,
    hambatanNode,
  );
  const t1 = performance.now();
  const sesudah = dijkstraOptimisasi(
    peta,
    penandaResto,
    daftarKonsumen,
    hambatanSisi,
    hambatanNode,
  );
  const t2 = performance.now();

  hasilAwal = sebelum;
  hasilOptimasi = sesudah;
  waktuAwal = t1 - t0;
  waktuOptimasi = t2 - t1;

  isiPanel("Awal", hasilAwal, waktuAwal);
  isiPanel("Opt", hasilOptimasi, waktuOptimasi);
  isiRingkasan();
  perbaruiBanding();
  isiDaftarHasil();

  // Kalau animasi sedang berjalan, jangan tampilkan semua rute sekaligus.
  // Cukup perbarui data animasinya supaya frame berikutnya memakai hasil baru.
  if (animasi) {
    animasi.hasil = animasi.jenis === "awal" ? hasilAwal : hasilOptimasi;
    animasi.waktu = animasi.jenis === "awal" ? waktuAwal : waktuOptimasi;
  }

  const hasilTampil = animasi ? animasi.hasil : hasilOptimasi;
  const jumlahTampil = animasi
    ? animasi.jumlahTampil
    : daftarKonsumen.length;

  gambarPeta(hasilTampil, jumlahTampil);
  perbaruiHambatan();
}

function kosongkanHambatan() {
  hambatanSisi.clear();
  hambatanNode.clear();
}

function terapkanData(buatPetaBaru = false) {
  hentikanAnimasi();

  const { n, r, k } = bacaInput();

  if (buatPetaBaru || !peta || peta.n !== n) {
    peta = buatPeta(n);
    // Topologi baru: kunci jalan dan nomor simpul lama tidak berlaku lagi.
    kosongkanHambatan();
  }

  // Jangan menaruh resto/konsumen baru di simpul yang sedang ditutup.
  const tertutup = new Uint8Array(peta.V);
  for (const node of hambatanNode) tertutup[node] = 1;

  daftarResto = pilihAcak(peta.V, r, tertutup);
  penandaResto = buatPenanda(peta.V, daftarResto);

  const dipakai = new Uint8Array(peta.V);
  for (const resto of daftarResto) dipakai[resto] = 1;
  for (const node of hambatanNode) dipakai[node] = 1;
  daftarKonsumen = pilihAcak(peta.V, k, dipakai);

  hitungDanTampilkan();

  $("progressWrap").hidden = true;
  setProgress(0);
  const jumlahHambatan = hambatanSisi.size + hambatanNode.size;
  $("statusText").textContent =
    jumlahHambatan > 0
      ? `Peta siap. ${jumlahHambatan} hambatan tetap aktif. Tekan ▶ untuk memutar simulasi.`
      : "Peta siap. Tekan ▶ untuk memutar simulasi.";
}

function resetData(pesanReset) {
  $("n").value = 20;
  $("r").value = 4;
  $("k").value = 20;
  peta = null;
  kosongkanHambatan();
  setModeHambatan(false);
  terapkanData(true);
  $("statusText").textContent =
    pesanReset || "Peta direset. Tekan ▶ untuk memutar simulasi.";
}

// ---------------------------------------------------------------------------
// ANIMASI TOMBOL PLAY
// ---------------------------------------------------------------------------
function setProgress(persen) {
  $("progressBar").style.width = `${Math.max(0, Math.min(100, persen))}%`;
}

function hentikanAnimasi() {
  if (animasi) {
    cancelAnimationFrame(animasi.raf);
    // pastikan angka panel kembali ke nilai penuh
    isiPanel(animasi.prefix, animasi.hasil, animasi.waktu);
    animasi = null;
  }

  $("playAwal").classList.remove("playing");
  $("playOpt").classList.remove("playing");
}

function durasiAnimasi(jenis, total) {
  // Sengaja lambat supaya aliran rute terlihat jelas dan user sempat
  // mengklik hambatan di tengah animasi.
  if (jenis === "awal") {
    return Math.min(30000, Math.max(12000, total * 300));
  }
  return Math.min(20000, Math.max(8000, total * 200));
}

function mulaiAnimasi(jenis, prefix, hasil, waktu) {
  const total = daftarKonsumen.length;
  const durasi = durasiAnimasi(jenis, total);
  const mulai = performance.now();
  const tombol = jenis === "awal" ? $("playAwal") : $("playOpt");

  tombol.classList.add("playing");
  $("progressWrap").hidden = false;
  setProgress(0);
  tampilkanProgresPanel(prefix, hasil, 0);

  const langkah = (sekarang) => {
    if (!animasi) return;

    const t = Math.min(1, (sekarang - animasi.mulai) / animasi.durasi);
    // Simpan sebagai pecahan supaya rute bisa tergambar sebagian.
    const jumlahTampil = t * total;
    const jumlahSelesai = Math.min(total, Math.floor(jumlahTampil));
    animasi.jumlahTampil = jumlahTampil;

    // Selalu baca dari animasi.hasil supaya hambatan yang diklik di tengah
    // animasi langsung memakai hasil perhitungan ulang.
    const hasilKini = animasi.hasil;
    const prefixKini = animasi.prefix;

    gambarPeta(hasilKini, jumlahTampil);
    setProgress(t * 100);
    tampilkanProgresPanel(prefixKini, hasilKini, t);

    if (animasi.jenis === "awal") {
      $("statusText").textContent =
        `Algoritma awal: ${jumlahSelesai}/${total} konsumen diproses ` +
        `(${total}× Dijkstra)...`;
    } else {
      $("statusText").textContent =
        `Optimisasi: ${jumlahSelesai}/${total} konsumen ` +
        `(${total}× Dijkstra)...`;
    }

    if (t < 1) {
      animasi.raf = requestAnimationFrame(langkah);
      return;
    }

    const hasilAkhir = animasi.hasil;
    const prefixAkhir = animasi.prefix;
    const waktuAkhir = animasi.waktu;
    const terlayani = hasilAkhir.hasil.filter((h) => h.resto >= 0).length;
    const takTerjangkau = total - terlayani;

    animasi = null;
    tombol.classList.remove("playing");
    isiPanel(prefixAkhir, hasilAkhir, waktuAkhir);

    const infoHambatan =
      takTerjangkau > 0
        ? ` ${takTerjangkau} konsumen tidak punya rute karena hambatan.`
        : "";

    if (jenis === "awal") {
      $("statusText").textContent =
        `Selesai — ${terlayani}/${total} konsumen dilayani dengan ${total}× ` +
        `Dijkstra (${formatMs(waktuAkhir)} ms).${infoHambatan}`;
    } else {
      $("statusText").textContent =
        `Selesai — ${terlayani}/${total} konsumen dilayani dengan ${total}× ` +
        `Dijkstra (${formatMs(waktuAkhir)} ms).${infoHambatan}`;
    }

    perbaruiBanding();
  };

  animasi = {
    raf: 0,
    mulai,
    durasi,
    jenis,
    prefix,
    hasil,
    waktu,
    jumlahTampil: 0,
  };
  animasi.raf = requestAnimationFrame(langkah);
}

function putarSimulasi(jenis) {
  if (!peta || !daftarKonsumen || daftarKonsumen.length === 0) return;

  hentikanAnimasi();

  if (jenis === "awal") {
    const t0 = performance.now();
    const hasil = dijkstraPerKonsumen(
      peta,
      penandaResto,
      daftarKonsumen,
      hambatanSisi,
      hambatanNode,
    );
    const waktu = performance.now() - t0;

    hasilAwal = hasil;
    waktuAwal = waktu;
    isiPanel("Awal", hasil, waktu);
    perbaruiBanding();
    mulaiAnimasi("awal", "Awal", hasil, waktu);
  } else {
    const t0 = performance.now();
    const hasil = dijkstraOptimisasi(
      peta,
      penandaResto,
      daftarKonsumen,
      hambatanSisi,
      hambatanNode,
    );
    const waktu = performance.now() - t0;

    hasilOptimasi = hasil;
    waktuOptimasi = waktu;
    isiPanel("Opt", hasil, waktu);
    perbaruiBanding();
    mulaiAnimasi("optimasi", "Opt", hasil, waktu);
  }
}

// ---------------------------------------------------------------------------
// BENCHMARK GRAF BESAR
// ---------------------------------------------------------------------------

function median(nilai) {
  if (nilai.length === 0) return 0;

  const urut = [...nilai].sort((a, b) => a - b);
  const tengah = Math.floor(urut.length / 2);

  return urut.length % 2 === 0
    ? (urut[tengah - 1] + urut[tengah]) / 2
    : urut[tengah];
}

function tungguLukis() {
  // Beri kesempatan browser mengecat progres sebelum proses sinkron berikutnya.
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function ringkasGraf(hasilGraf) {
  return {
    waktuAwal: median(hasilGraf.map((h) => h.waktuAwal)),
    waktuOpt: median(hasilGraf.map((h) => h.waktuOpt)),
    scanMin: median(hasilGraf.map((h) => h.scanMin)),
    popHeap: median(hasilGraf.map((h) => h.popHeap)),
    cekAwal: median(hasilGraf.map((h) => h.cekAwal)),
    cekOpt: median(hasilGraf.map((h) => h.cekOpt)),
    sama: hasilGraf.every((h) => h.sama),
  };
}

async function ukurSatuGraf(n, r, k, indeksGraf, label, out) {
  // Graf dan pemilihan resto/konsumen memakai PRNG ber-seed supaya kedua
  // algoritma selalu menerima kasus yang persis sama.
  const acak = buatAcakBerSeed(1000 + indeksGraf);
  const petaUji = buatPeta(n, acak);
  const resto = pilihAcak(petaUji.V, r, null, acak);
  const penanda = buatPenanda(petaUji.V, resto);
  const konsumen = pilihAcak(petaUji.V, k, penanda, acak);

  const waktuAwalGraf = [];
  const waktuOptGraf = [];
  const waktuAwalPemanasan = [];
  const waktuOptPemanasan = [];
  let hasilAwalGraf = null;
  let hasilOptGraf = null;

  const jumlahWarmup = 2;
  const jumlahUlang = 7;
  const totalRonde = jumlahWarmup + jumlahUlang;

  // Satu "ronde" menjalankan algoritma beberapa kali bila waktunya terlalu
  // kecil untuk resolusi performance.now(). Hasilnya tetap waktu per eksekusi.
  async function jalankanRonde(ronde, jumlahEksekusi, kumpulkan) {
    out.textContent =
      `${label} — graf ${indeksGraf + 1}/5, ronde ${ronde + 1}/` +
      `${totalRonde}...`;
    await tungguLukis();

    // Urutan dibalik tiap ronde agar bias pemanasan/JIT tidak selalu
    // menguntungkan algoritma yang dijalankan lebih dulu.
    const awalDulu = ronde % 2 === 0;
    let waktuAwalRonde = 0;
    let waktuOptRonde = 0;

    if (awalDulu) {
      const t0 = performance.now();
      for (let i = 0; i < jumlahEksekusi; i++) {
        hasilAwalGraf = dijkstraPerKonsumen(petaUji, penanda, konsumen);
      }
      waktuAwalRonde = (performance.now() - t0) / jumlahEksekusi;

      const t1 = performance.now();
      for (let i = 0; i < jumlahEksekusi; i++) {
        hasilOptGraf = dijkstraOptimisasi(petaUji, penanda, konsumen);
      }
      waktuOptRonde = (performance.now() - t1) / jumlahEksekusi;
    } else {
      const t0 = performance.now();
      for (let i = 0; i < jumlahEksekusi; i++) {
        hasilOptGraf = dijkstraOptimisasi(petaUji, penanda, konsumen);
      }
      waktuOptRonde = (performance.now() - t0) / jumlahEksekusi;

      const t1 = performance.now();
      for (let i = 0; i < jumlahEksekusi; i++) {
        hasilAwalGraf = dijkstraPerKonsumen(petaUji, penanda, konsumen);
      }
      waktuAwalRonde = (performance.now() - t1) / jumlahEksekusi;
    }

    if (kumpulkan) {
      waktuAwalGraf.push(waktuAwalRonde);
      waktuOptGraf.push(waktuOptRonde);
    } else {
      waktuAwalPemanasan.push(waktuAwalRonde);
      waktuOptPemanasan.push(waktuOptRonde);
    }
  }

  // Dua ronde pertama hanya pemanasan dan dibuang.
  for (let ronde = 0; ronde < jumlahWarmup; ronde++) {
    await jalankanRonde(ronde, 1, false);
  }

  // Perkirakan biaya satu eksekusi dari pemanasan, lalu pilih ukuran batch
  // supaya tiap ronde cukup lama diukur tanpa membuat graf besar lambat.
  const perkiraanWaktu = Math.max(
    0.02,
    median([...waktuAwalPemanasan, ...waktuOptPemanasan]),
  );
  const jumlahEksekusi = Math.min(
    100,
    Math.max(1, Math.ceil(2 / perkiraanWaktu)),
  );

  for (let ronde = jumlahWarmup; ronde < totalRonde; ronde++) {
    await jalankanRonde(ronde, jumlahEksekusi, true);
  }

  return {
    waktuAwal: median(waktuAwalGraf),
    waktuOpt: median(waktuOptGraf),
    scanMin: hasilAwalGraf.scanMin,
    popHeap: hasilOptGraf.popHeap,
    cekAwal: hasilAwalGraf.cekTetangga,
    cekOpt: hasilOptGraf.cekTetangga,
    sama: hasilSama(hasilAwalGraf, hasilOptGraf),
  };
}

async function jalankanBenchmark() {
  const tombol = $("bench");
  const out = $("out");

  tombol.disabled = true;
  out.textContent = "Menyiapkan benchmark...";
  await tungguLukis();

  try {
    // ---------------------------- TABEL A ----------------------------
    const tabelA = [];
    const rincianA = [];
    const daftarN = [10, 20, 30, 40, 50, 70];

    for (let i = 0; i < daftarN.length; i++) {
      const n = daftarN[i];
      const label = `Tabel A (${i + 1}/${daftarN.length}) n=${n}`;
      const hasilGraf = [];

      for (let g = 0; g < 5; g++) {
        const hasil = await ukurSatuGraf(n, 5, 10, g, label, out);
        hasilGraf.push(hasil);
        rincianA.push({
          Tabel: "A",
          V: n * n,
          Graf: g + 1,
          "awal (ms)": Number(hasil.waktuAwal.toFixed(3)),
          "opt (ms)": Number(hasil.waktuOpt.toFixed(3)),
          scanMin: hasil.scanMin,
          popHeap: hasil.popHeap,
          Sama: hasil.sama ? "ya" : "tidak",
        });
      }

      const ringkas = ringkasGraf(hasilGraf);
      tabelA.push({
        V: n * n,
        awal: ringkas.waktuAwal,
        optimisasi: ringkas.waktuOpt,
        rasio:
          ringkas.waktuOpt > 0 ? ringkas.waktuAwal / ringkas.waktuOpt : Infinity,
        scanMin: ringkas.scanMin,
        popHeap: ringkas.popHeap,
      });
    }

    // ---------------------------- TABEL B ----------------------------
    const tabelB = [];
    const rincianB = [];
    const daftarK = [1, 5, 10, 20, 50, 100];

    for (let i = 0; i < daftarK.length; i++) {
      const k = daftarK[i];
      const label = `Tabel B (${i + 1}/${daftarK.length}) K=${k}`;
      const hasilGraf = [];

      for (let g = 0; g < 5; g++) {
        const hasil = await ukurSatuGraf(50, 50, k, g, label, out);
        hasilGraf.push(hasil);
        rincianB.push({
          Tabel: "B",
          K: k,
          Graf: g + 1,
          "awal (ms)": Number(hasil.waktuAwal.toFixed(3)),
          "opt (ms)": Number(hasil.waktuOpt.toFixed(3)),
          "cek awal": hasil.cekAwal,
          "cek opt": hasil.cekOpt,
          Sama: hasil.sama ? "ya" : "tidak",
        });
      }

      const ringkas = ringkasGraf(hasilGraf);
      tabelB.push({
        K: k,
        awal: ringkas.waktuAwal,
        optimisasi: ringkas.waktuOpt,
        rasio:
          ringkas.waktuOpt > 0 ? ringkas.waktuAwal / ringkas.waktuOpt : Infinity,
        cekAwal: ringkas.cekAwal,
        cekOpt: ringkas.cekOpt,
        sama: ringkas.sama,
      });
    }

    // ---------------------------- TAMPILAN ----------------------------
    const barisA = tabelA
      .map(
        (r) => `
          <tr>
            <td>${r.V.toLocaleString("id-ID")}</td>
            <td>${formatMs(r.awal)}</td>
            <td>${formatMs(r.optimisasi)}</td>
            <td>${
              Number.isFinite(r.rasio) ? `${r.rasio.toFixed(2)}×` : "–"
            }</td>
            <td>${r.scanMin.toLocaleString("id-ID")}</td>
            <td>${r.popHeap.toLocaleString("id-ID")}</td>
          </tr>`,
      )
      .join("");

    const barisB = tabelB
      .map(
        (r) => `
          <tr>
            <td>${r.K.toLocaleString("id-ID")}</td>
            <td>${formatMs(r.awal)}</td>
            <td>${formatMs(r.optimisasi)}</td>
            <td>${
              Number.isFinite(r.rasio) ? `${r.rasio.toFixed(2)}×` : "–"
            }</td>
            <td>${r.cekAwal.toLocaleString("id-ID")}</td>
            <td>${r.cekOpt.toLocaleString("id-ID")}</td>
            <td>${r.sama ? "ya" : "tidak"}</td>
          </tr>`,
      )
      .join("");

    out.innerHTML = `
      <p><b>Tabel A — pengaruh V (R=5, K=10)</b></p>
      <table>
        <tr>
          <th>V</th>
          <th>Awal (ms)</th>
          <th>Optimisasi (ms)</th>
          <th>Rasio awal/opt</th>
          <th>scanMin</th>
          <th>popHeap</th>
        </tr>
        ${barisA}
      </table>

      <p><b>Tabel B — pengaruh K (n=50, V=2.500, R=50)</b></p>
      <table>
        <tr>
          <th>K</th>
          <th>Awal (ms)</th>
          <th>Optimisasi (ms)</th>
          <th>Rasio</th>
          <th>Cek tetangga awal</th>
          <th>Cek tetangga opt</th>
          <th>Sama</th>
        </tr>
        ${barisB}
      </table>

      <p>
        Waktu = median 7 ulangan pada 5 graf ber-seed. Pada graf kecil, tiap
        ulangan dibatch agar presisi timer. Animasi tidak dihitung.
      </p>
    `;

    console.table(
      tabelA.map((r) => ({
        V: r.V,
        "awal (ms)": Number(r.awal.toFixed(3)),
        "optimisasi (ms)": Number(r.optimisasi.toFixed(3)),
        "rasio awal/opt": Number.isFinite(r.rasio)
          ? Number(r.rasio.toFixed(2))
          : null,
        scanMin: r.scanMin,
        popHeap: r.popHeap,
      })),
    );

    console.table(
      tabelB.map((r) => ({
        K: r.K,
        "awal (ms)": Number(r.awal.toFixed(3)),
        "optimisasi (ms)": Number(r.optimisasi.toFixed(3)),
        "rasio awal/opt": Number.isFinite(r.rasio)
          ? Number(r.rasio.toFixed(2))
          : null,
        "cek awal": r.cekAwal,
        "cek opt": r.cekOpt,
        Sama: r.sama ? "ya" : "tidak",
      })),
    );

    // Rincian per graf, bukan hanya nilai agregat.
    console.table(rincianA);
    console.table(rincianB);
  } catch (err) {
    out.textContent = `Benchmark gagal: ${err.message}`;
    console.error(err);
  } finally {
    tombol.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// MODE HAMBATAN
// ---------------------------------------------------------------------------
function setModeHambatan(aktif) {
  modeHambatan = aktif;

  $("modeHambatan").classList.toggle("aktif", aktif);
  $("modeHambatan").setAttribute("aria-pressed", String(aktif));
  $("peta").classList.toggle("mode-hambatan", aktif);

  if (!animasi) {
    $("statusText").textContent = aktif
      ? "Mode hambatan aktif: klik jalan atau persimpangan untuk menutup/membuka."
      : "Mode hambatan nonaktif. Tekan ▶ untuk memutar simulasi.";
  }
}

function tanganiKlikPeta(event) {
  if (!modeHambatan || !peta) return;

  const target = event.target.closest("[data-jenis]");
  if (!target) return;

  const jenis = target.dataset.jenis;
  let ditutup = false;
  let label = "";

  if (jenis === "sisi") {
    const kunci = target.dataset.kunci;
    if (!kunci) return;
    ditutup = !hambatanSisi.has(kunci);
    if (ditutup) hambatanSisi.add(kunci);
    else hambatanSisi.delete(kunci);
    label = "Jalan";
  } else if (jenis === "node") {
    const node = Number(target.dataset.node);
    if (!Number.isInteger(node)) return;
    ditutup = !hambatanNode.has(node);
    if (ditutup) hambatanNode.add(node);
    else hambatanNode.delete(node);
    label = "Persimpangan";
  } else {
    return;
  }

  hitungDanTampilkan();

  const totalHambatan = hambatanSisi.size + hambatanNode.size;
  const takTerjangkau = hasilOptimasi.hasil.filter(
    (h) => h.resto < 0,
  ).length;

  let teks = `${label} ${ditutup ? "ditutup" : "dibuka"}.`;
  if (totalHambatan > 0) teks += ` Hambatan aktif: ${totalHambatan}.`;
  if (takTerjangkau > 0) {
    teks += ` ${takTerjangkau} konsumen tidak punya rute.`;
  }
  if (animasi) teks += " Rute dihitung ulang saat animasi berjalan.";

  $("statusText").textContent = teks;
}

function resetHambatan() {
  if (hambatanSisi.size === 0 && hambatanNode.size === 0) {
    $("statusText").textContent = "Tidak ada hambatan yang aktif.";
    return;
  }

  hambatanSisi.clear();
  hambatanNode.clear();
  hitungDanTampilkan();

  $("statusText").textContent = animasi
    ? "Semua hambatan dibuka. Rute dihitung ulang saat animasi berjalan."
    : "Semua hambatan dibuka. Rute sudah dihitung ulang.";
}

// ---------------------------------------------------------------------------
// EVENT LISTENER & TAMPILAN AWAL
// ---------------------------------------------------------------------------
$("save").addEventListener("click", () => terapkanData(false));
$("reset").addEventListener("click", () => resetData());

$("modeHambatan").addEventListener("click", () => {
  setModeHambatan(!modeHambatan);
});
$("resetHambatan").addEventListener("click", resetHambatan);
$("peta").addEventListener("click", tanganiKlikPeta);

$("playAwal").addEventListener("click", () => putarSimulasi("awal"));
$("playOpt").addEventListener("click", () => putarSimulasi("optimasi"));

// Enter di dalam input = sama dengan menekan Save
["n", "r", "k"].forEach((id) => {
  $(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter") terapkanData(false);
  });
});

$("bench").addEventListener("click", jalankanBenchmark);

// tampilan awal
resetData("Peta siap. Tekan ▶ untuk memutar simulasi.");
