const test = require('node:test');
const assert = require('node:assert');
const { parseJumlah, rupiah, saldo, utangPerOrang, sah, jatah, periode, sisaJatah, gayaBelanja } = require('./logic');

const c = (jenis, jumlah, ket = '') => ({ jenis, jumlah, ket });

test('jumlah', () => {
  assert.equal(parseJumlah('50.000'), 50000);
  assert.equal(parseJumlah('50000'), 50000);
  for (const salah of ['', 'abc', '-5', '10,5', '1.5']) assert.equal(parseJumlah(salah), 0);
  assert.equal(rupiah(-1500000), '-Rp1.500.000');
});

test('saldo dan sisa utang per orang', () => {
  const data = [c('masuk', 1000), c('keluar', 200), c('pinjam', 500, 'Budi'),
    c('bayar', 100, ' budi '), c('pinjam', 300, 'Sari')];
  assert.equal(saldo(data), 1500);
  assert.deepEqual(utangPerOrang(data), [{ nama: 'Budi', sisa: 400 }, { nama: 'Sari', sisa: 300 }]);
  assert.ok(sah(data));
});

test('bayar berlebih ditolak', () => {
  assert.ok(!sah([c('pinjam', 100, 'Budi'), c('bayar', 101, 'Budi')]));
  assert.ok(!sah([c('bayar', 1, 'Budi')]));
});

test('jatah per periode', () => {
  assert.deepEqual(jatah(3000000).map((j) => j.jumlah), [500000, 100000, 50000, 150000, 200000]);
  assert.equal(jatah(1000000).reduce((s, j) => s + j.jumlah, 0), 333333);
});

test('periode dari tanggal', () => {
  assert.deepEqual([1, 10, 11, 20, 21, 31].map(periode), [1, 1, 2, 2, 3, 3]);
});

test('sisa jatah dan peringatan', () => {
  const kini = new Date(2026, 11, 25);
  const catat = (tgl, jenis, jumlah, pos) => ({ id: String(tgl.getTime()), jenis, jumlah, pos });
  const hasil = sisaJatah([
    catat(kini, 'keluar', 80000, 'Jajan'),
    catat(kini, 'keluar', 60000, 'Kuota'),
    catat(kini, 'bayar', 200000),
    catat(new Date(2026, 11, 15), 'keluar', 500000, 'Kebutuhan utama'), // periode lalu
  ], 3000000, kini);
  assert.deepEqual(hasil.map((h) => [h.sisa, h.status]),
    [[500000, 'aman'], [20000, 'menipis'], [-10000, 'lewat'], [150000, 'aman'], [0, 'habis']]);
});

test('gaya belanja', () => {
  const kini = new Date(2026, 11, 25);
  const g = (jumlah, pos) => gayaBelanja(
    [{ id: String(kini.getTime()), jenis: 'keluar', jumlah, pos }], 3000000, kini);
  assert.equal(g(100000, 'Kebutuhan utama'), 'hemat');
  assert.equal(g(400000, 'Kebutuhan utama'), 'balance');
  assert.equal(g(550000, 'Kebutuhan utama'), 'boros');
  assert.equal(g(110000, 'Jajan'), 'boros'); // satu pos lewat
  assert.equal(g(150000, 'Nabung/investasi'), 'hemat');
});
