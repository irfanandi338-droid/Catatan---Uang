// Catatan: { id, jenis: 'masuk'|'keluar'|'pinjam'|'bayar', jumlah, ket, tanggal }
// Untuk 'pinjam' dan 'bayar', ket = nama pemberi pinjaman.
const kunci = (nama) => nama.trim().toLowerCase();

function parseJumlah(teks) {
  const t = teks.trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(t)) return 0;
  return Number(t.replace(/\./g, ''));
}

const rupiah = (n) =>
  (n < 0 ? '-' : '') + 'Rp' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const saldo = (data) =>
  data.reduce((s, c) => s + (c.jenis === 'masuk' || c.jenis === 'pinjam' ? c.jumlah : -c.jumlah), 0);

function utangPerOrang(data) {
  const orang = {};
  for (const c of data) {
    if (c.jenis !== 'pinjam' && c.jenis !== 'bayar') continue;
    const o = (orang[kunci(c.ket)] ||= { nama: c.ket.trim(), sisa: 0 });
    o.sisa += c.jenis === 'pinjam' ? c.jumlah : -c.jumlah;
  }
  return Object.values(orang);
}

// Tidak boleh ada pembayaran yang melebihi utang.
const sah = (data) => utangPerOrang(data).every((o) => o.sisa >= 0);

const PORSI = [['Kebutuhan utama', 50], ['Jajan', 10], ['Kuota', 5],
  ['Nabung/investasi', 15], ['Bayar utang', 20]];

// Jatah satu periode (gaji bulanan dibagi 3). Sisa pembulatan masuk kebutuhan utama.
function jatah(gaji) {
  const total = Math.floor(gaji / 3);
  const hasil = PORSI.map(([nama, persen]) => ({ nama, persen, jumlah: Math.floor(total * persen / 100) }));
  hasil[0].jumlah += total - hasil.reduce((s, h) => s + h.jumlah, 0);
  return hasil;
}

// Periode 1: tgl 1-10, periode 2: 11-20, periode 3: 21 sampai akhir bulan.
const periode = (tgl) => Math.min(3, Math.ceil(tgl / 10));

// Sisa jatah periode berjalan. id catatan = waktu dibuat (milidetik).
function sisaJatah(data, gaji, kini) {
  const kode = (d) => `${d.getFullYear()}-${d.getMonth()}-${periode(d.getDate())}`;
  return jatah(gaji).map((j) => {
    const terpakai = data
      .filter((c) => kode(new Date(Number(c.id))) === kode(kini))
      .filter((c) => (c.jenis === 'bayar' ? 'Bayar utang' : c.jenis === 'keluar' && c.pos) === j.nama)
      .reduce((s, c) => s + c.jumlah, 0);
    const sisa = j.jumlah - terpakai;
    const status = sisa < 0 ? 'lewat' : sisa === 0 ? 'habis' : sisa <= j.jumlah * 0.2 ? 'menipis' : 'aman';
    return { ...j, sisa, status };
  });
}

// Gaya belanja periode ini, dari pos belanja saja (nabung dan bayar utang tidak dihitung).
function gayaBelanja(data, gaji, kini) {
  const belanja = sisaJatah(data, gaji, kini)
    .filter((j) => ['Kebutuhan utama', 'Jajan', 'Kuota'].includes(j.nama));
  const total = belanja.reduce((s, j) => s + j.jumlah, 0);
  const terpakai = belanja.reduce((s, j) => s + j.jumlah - j.sisa, 0);
  if (belanja.some((j) => j.status === 'lewat') || terpakai > total * 0.8) return 'boros';
  return terpakai < total * 0.5 ? 'hemat' : 'balance';
}

module.exports = { gayaBelanja, parseJumlah, rupiah, saldo, utangPerOrang, sah, jatah, periode, sisaJatah, PORSI };
