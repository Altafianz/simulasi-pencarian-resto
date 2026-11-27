// Tes ekuivalensi Dijkstra array vs Dijkstra binary heap.
// Jalankan: node tes-ekuivalensi.js
//
// File ini memuat algoritma.js dan script.js lewat new Function, lalu
// membandingkan hasil 100 graf acak, termasuk kasus dengan hambatan.
// -s ses_e372d04b1ffe7F8UC1GUb4SPuj

const fs = require("fs");
const path = require("path");

function muatModul() {
  const kodeAlgoritma = fs.readFileSync(
    path.join(__dirname, "algoritma.js"),
    "utf8",
  );
  const kodePeta = fs.readFileSync(path.join(__dirname, "script.js"), "utf8");

  // new Function membuat kedua file berbagi scope, jadi kunciSisi dari
  // algoritma.js bisa dipakai script.js.
  return new Function(
    `${kodeAlgoritma}\n${kodePeta}\n` +
      `return {
        buatPeta,
        pilihAcak,
        buatPenanda,
        buatAcakBerSeed,
        kunciSisi,
        dijkstraPerKonsumen,
        dijkstraOptimisasi,
        hasilSama
      };`,
  )();
}

function validasiRute(
  peta,
  konsumen,
  hasil,
  hambatanSisi,
  hambatanNode,
  kunciSisi,
) {
  for (let i = 0; i < konsumen.length; i++) {
    const h = hasil.hasil[i];

    if (h.resto < 0) {
      if (h.rute.length !== 0) {
        return `konsumen ${i}: rute tak terjangkau harus kosong`;
      }
      continue;
    }

    if (h.rute.length === 0 || h.rute[0] !== h.resto) {
      return `konsumen ${i}: rute tidak dimulai dari resto`;
    }
    if (h.rute[h.rute.length - 1] !== konsumen[i]) {
      return `konsumen ${i}: rute tidak berakhir di konsumen`;
    }

    let total = 0;
    for (let j = 0; j < h.rute.length - 1; j++) {
      const u = h.rute[j];
      const v = h.rute[j + 1];
      const sisi = peta.adj[u].find(([tetangga]) => tetangga === v);

      if (!sisi) {
        return `konsumen ${i}: rute memakai jalan yang tidak ada`;
      }
      if (
        hambatanNode.has(u) ||
        hambatanNode.has(v) ||
        hambatanSisi.has(kunciSisi(u, v))
      ) {
        return `konsumen ${i}: rute melewati hambatan`;
      }

      total += sisi[1];
    }

    if (Math.abs(total - h.jarak) > 1e-6) {
      return `konsumen ${i}: jarak rute tidak cocok dengan hasil`;
    }
  }

  return null;
}

function main() {
  const {
    buatPeta,
    pilihAcak,
    buatPenanda,
    buatAcakBerSeed,
    kunciSisi,
    dijkstraPerKonsumen,
    dijkstraOptimisasi,
    hasilSama,
  } = muatModul();

  const acak = buatAcakBerSeed(24681357);
  const jumlahKasus = 100;
  let jumlahDenganHambatan = 0;
  let jumlahKonsumenTerblokir = 0;

  for (let kasus = 1; kasus <= jumlahKasus; kasus++) {
    const n = 5 + Math.floor(acak() * 26); // 5..30
    const peta = buatPeta(n, acak);
    const V = peta.V;

    const r = 1 + Math.floor(acak() * 10); // 1..10
    const k = 1 + Math.floor(acak() * 40); // 1..40

    const resto = pilihAcak(V, r, null, acak);
    const penanda = buatPenanda(V, resto);
    const konsumen = pilihAcak(V, k, penanda, acak);

    const hambatanSisi = new Set();
    const hambatanNode = new Set();
    const adaHambatan = acak() < 0.45;

    if (adaHambatan) {
      jumlahDenganHambatan++;

      const semuaSisi = [];
      for (let u = 0; u < V; u++) {
        for (const [v] of peta.adj[u]) {
          if (u < v) semuaSisi.push(kunciSisi(u, v));
        }
      }

      const jumlahSisi = Math.floor(
        acak() * Math.min(10, semuaSisi.length + 1),
      );
      for (let i = 0; i < jumlahSisi; i++) {
        const pilih = Math.floor(acak() * semuaSisi.length);
        hambatanSisi.add(semuaSisi[pilih]);
      }

      const jumlahNode = Math.floor(acak() * 4);
      for (let i = 0; i < jumlahNode; i++) {
        hambatanNode.add(Math.floor(acak() * V));
      }

      // Kadang blokir tepat salah satu konsumen untuk menguji jalur
      // "tidak ada rute" tanpa pencarian.
      if (konsumen.length > 0 && acak() < 0.5) {
        const pilih = Math.floor(acak() * konsumen.length);
        hambatanNode.add(konsumen[pilih]);
        jumlahKonsumenTerblokir++;
      }
    }

    const awal = dijkstraPerKonsumen(
      peta,
      penanda,
      konsumen,
      hambatanSisi,
      hambatanNode,
    );
    const opt = dijkstraOptimisasi(
      peta,
      penanda,
      konsumen,
      hambatanSisi,
      hambatanNode,
    );

    const sama = hasilSama(awal, opt);
    const takAwal = awal.hasil.filter((h) => h.resto < 0).length;
    const takOpt = opt.hasil.filter((h) => h.resto < 0).length;
    const galatRuteAwal = validasiRute(
      peta,
      konsumen,
      awal,
      hambatanSisi,
      hambatanNode,
      kunciSisi,
    );
    const galatRuteOpt = validasiRute(
      peta,
      konsumen,
      opt,
      hambatanSisi,
      hambatanNode,
      kunciSisi,
    );

    if (galatRuteAwal || galatRuteOpt) {
      console.error(`Kasus ${kasus} GAGAL: ${galatRuteAwal || galatRuteOpt}`);
      process.exitCode = 1;
      return;
    }

    if (!sama || takAwal !== takOpt) {
      console.error(`Kasus ${kasus} GAGAL`);
      console.error({
        n,
        V,
        r,
        k,
        jumlahKonsumen: konsumen.length,
        adaHambatan,
        sama,
        takAwal,
        takOpt,
      });
      console.error("awal:", awal.hasil);
      console.error("opt :", opt.hasil);
      process.exitCode = 1;
      return;
    }

    if (awal.jumlahDijkstra !== konsumen.length) {
      console.error(`Kasus ${kasus} GAGAL: jumlahDijkstra awal salah`);
      process.exitCode = 1;
      return;
    }
    if (opt.jumlahDijkstra !== konsumen.length) {
      console.error(`Kasus ${kasus} GAGAL: jumlahDijkstra opt salah`);
      process.exitCode = 1;
      return;
    }
  }

  console.log(`Lulus ${jumlahKasus}/${jumlahKasus} kasus.`);
  console.log(`Kasus dengan hambatan: ${jumlahDenganHambatan}.`);
  console.log(`Kasus konsumen diblokir eksplisit: ${jumlahKonsumenTerblokir}.`);
  console.log("Semua hasil jarak dan jumlah konsumen tak terjangkau sama.");
  console.log("Semua rute valid: resto -> konsumen, tanpa melewati hambatan.");
}

main();
