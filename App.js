import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, FlatList, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet,
  Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseJumlah, rupiah, saldo, utangPerOrang, sah, periode, sisaJatah, gayaBelanja, PORSI } from './logic';

const KUNCI = 'catatan';
const JENIS = { masuk: 'Pemasukan', keluar: 'Pengeluaran', pinjam: 'Pinjam', bayar: 'Bayar utang' };

const GAYA = {
  hemat: { muka: '(^o^)/', kata: 'HEMAT! Mantap!', warna: '#D4F7D4' },
  balance: { muka: '(^_^)b', kata: 'BALANCE! Aman terkendali.', warna: '#FFF3B0' },
  boros: { muka: '(>_<;)', kata: 'BOROS!! Rem dulu!', warna: '#FFD6D6' },
};

// Karakter komik: melompat saat hemat/balance, bergetar saat boros.
function Maskot({ gaya }) {
  const gerak = useRef(new Animated.Value(0)).current;
  const boros = gaya === 'boros';
  useEffect(() => {
    const ke = (toValue) => Animated.timing(gerak,
      { toValue, duration: boros ? 80 : 600, useNativeDriver: true });
    const putar = Animated.loop(Animated.sequence([ke(1), ke(-1), ke(0)]));
    putar.start();
    return () => putar.stop();
  }, [boros]);
  const jarak = gerak.interpolate({ inputRange: [-1, 1], outputRange: [-8, 8] });
  const g = GAYA[gaya];
  return (
    <View style={[s.panel, s.komik, { backgroundColor: g.warna }]}>
      {[-30, -10, 10, 30].map((d) => (
        <View key={d} style={[s.garis, { transform: [{ rotate: `${d}deg` }] }]} />
      ))}
      <Animated.Text style={[s.muka,
        { transform: [boros ? { translateX: jarak } : { translateY: jarak }] }]}>
        {g.muka}
      </Animated.Text>
      <View style={s.balon}><Text style={s.seru}>{g.kata}</Text></View>
    </View>
  );
}

export default function App() {
  const [data, setData] = useState(null); // null = belum termuat
  const [jenis, setJenis] = useState('keluar');
  const [jumlah, setJumlah] = useState('');
  const [ket, setKet] = useState('');
  const [pos, setPos] = useState('Jajan');
  const [gaji, setGaji] = useState(0);
  const [isiGaji, setIsiGaji] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(KUNCI)
      .then((s) => setData(s ? JSON.parse(s) : []))
      .catch(() => Alert.alert('Data gagal dibaca', 'Tutup lalu buka lagi aplikasinya.'));
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('gaji')
      .then((s) => setGaji(Number(s) || 0))
      .catch(() => Alert.alert('Gaji gagal dibaca', 'Tutup lalu buka lagi aplikasinya.'));
  }, []);

  if (!data) return null;

  const utang = utangPerOrang(data).filter((o) => o.sisa > 0);
  const total = utang.reduce((s, o) => s + o.sisa, 0);
  const perluNama = jenis === 'pinjam' || jenis === 'bayar';

  async function ubah(baru) {
    try {
      await AsyncStorage.setItem(KUNCI, JSON.stringify(baru));
      setData(baru);
      return true;
    } catch {
      Alert.alert('Gagal menyimpan', 'Coba lagi.');
      return false;
    }
  }

  async function simpan() {
    const n = parseJumlah(jumlah);
    if (!n) return Alert.alert('Jumlah belum benar', 'Isi angka, contoh 50000.');
    if (perluNama && !ket.trim()) return Alert.alert('Nama belum diisi', 'Pinjaman dari siapa?');
    const baru = [{ id: String(Date.now()), jenis, jumlah: n, ket: ket.trim(),
      ...(jenis === 'keluar' && { pos }),
      tanggal: new Date().toLocaleDateString('id-ID') }, ...data];
    if (!sah(baru)) return Alert.alert('Pembayaran ditolak', 'Melebihi sisa utang ke nama ini.');
    if (!(await ubah(baru))) return;
    setJumlah(''); setKet('');
    const nama = jenis === 'keluar' ? pos : jenis === 'bayar' ? 'Bayar utang' : null;
    const j = gaji > 0 && sisaJatah(baru, gaji, new Date()).find((x) => x.nama === nama);
    if (j && j.status !== 'aman') {
      Alert.alert(`Jatah ${nama} ${j.status}!`, `Sisa ${rupiah(j.sisa)} untuk periode ini.`);
    }
  }

  async function simpanGaji() {
    const n = parseJumlah(isiGaji);
    if (!n) return Alert.alert('Gaji belum benar', 'Isi angka, contoh 3000000.');
    try {
      await AsyncStorage.setItem('gaji', String(n));
      setGaji(n);
      setIsiGaji('');
    } catch {
      Alert.alert('Gagal menyimpan', 'Coba lagi.');
    }
  }

  function reset() {
    Alert.alert('Reset semua data?', 'Catatan, utang, dan gaji dihapus. Tidak bisa dikembalikan.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: async () => {
        try {
          await AsyncStorage.removeItem(KUNCI);
          await AsyncStorage.removeItem('gaji');
          setData([]); setGaji(0);
        } catch {
          Alert.alert('Gagal reset', 'Coba lagi.');
        }
      } },
    ]);
  }

  function hapus(id) {
    const baru = data.filter((c) => c.id !== id);
    if (!sah(baru)) return Alert.alert('Tidak bisa dihapus', 'Hapus dulu pembayarannya.');
    Alert.alert('Hapus catatan ini?', '', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => ubah(baru) },
    ]);
  }

  const atas = (
    <View>
      <Text style={s.judul}>Hai BhuanaKamaya!</Text>
      {gaji > 0
        ? <Maskot gaya={gayaBelanja(data, gaji, new Date())} />
        : <Text style={s.redup}>Isi gaji di bawah supaya si karakter muncul.</Text>}
      <View style={s.ringkasan}>
        <Text style={s.putih}>Saldo</Text>
        <Text style={s.angka}>{rupiah(saldo(data))}</Text>
        <Text style={s.putih}>Sisa utang {rupiah(total)}</Text>
      </View>

      <Text style={s.judul}>Jatah periode {periode(new Date().getDate())} dari 3</Text>
      {gaji > 0 && <Text style={s.redup}>Gaji bulanan {rupiah(gaji)}</Text>}
      {gaji > 0 && sisaJatah(data, gaji, new Date()).map((j) => (
        <View key={j.nama} style={[s.panel, j.status !== 'aman' && s.awas]}>
          <View style={s.kiri}>
            <Text style={s.tebal}>{j.nama}</Text>
            <Text style={s.teks}>Jatah {rupiah(j.jumlah)}</Text>
            {j.status !== 'aman' && <Text style={s.seru}>{j.status.toUpperCase()}!</Text>}
          </View>
          <Text style={s.tebal}>Sisa {rupiah(j.sisa)}</Text>
        </View>
      ))}
      <TextInput style={[s.input, { marginTop: 8 }]} placeholder="Gaji bulanan"
        placeholderTextColor="#777" keyboardType="number-pad"
        value={isiGaji} onChangeText={setIsiGaji} />
      <Pressable style={[s.chip, s.aktif, s.tombol]} onPress={simpanGaji}>
        <Text style={s.putih}>Simpan gaji</Text>
      </Pressable>

      <Text style={s.judul}>Utang ke siapa</Text>
      {utang.length === 0 && <Text style={s.redup}>Tidak ada utang.</Text>}
      {utang.map((o) => (
        <Pressable key={o.nama} style={s.baris}
          onPress={() => { setJenis('bayar'); setKet(o.nama); }}>
          <Text style={s.teks}>{o.nama}</Text>
          <Text style={s.merah}>{rupiah(o.sisa)}</Text>
        </Pressable>
      ))}

      <Text style={s.judul}>Catat baru</Text>
      <View style={s.pilihan}>
        {Object.entries(JENIS).map(([k, label]) => (
          <Pressable key={k} onPress={() => setJenis(k)} style={[s.chip, jenis === k && s.aktif]}>
            <Text style={jenis === k ? s.putih : s.teks}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {jenis === 'keluar' && (
        <View style={s.pilihan}>
          {PORSI.filter(([nama]) => nama !== 'Bayar utang').map(([nama]) => (
            <Pressable key={nama} onPress={() => setPos(nama)} style={[s.chip, pos === nama && s.aktif]}>
              <Text style={pos === nama ? s.putih : s.teks}>{nama}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <TextInput style={s.input} placeholder="Jumlah" placeholderTextColor="#777"
        keyboardType="number-pad" value={jumlah} onChangeText={setJumlah} />
      <TextInput style={s.input} placeholderTextColor="#777" value={ket} onChangeText={setKet}
        placeholder={perluNama ? 'Nama pemberi pinjaman' : 'Keterangan (boleh kosong)'} />
      <Pressable style={[s.chip, s.aktif, s.tombol]} onPress={simpan}>
        <Text style={s.putih}>Simpan</Text>
      </Pressable>

      <Text style={s.judul}>Riwayat</Text>
      <Text style={s.redup}>Tekan lama untuk menghapus.</Text>
    </View>
  );

  return (
    <SafeAreaView style={s.layar}>
      <FlatList
        data={data}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={atas}
        ListFooterComponent={
          <Pressable style={[s.chip, s.tombol, s.reset]} onPress={reset}>
            <Text style={s.seru}>RESET DATA</Text>
          </Pressable>
        }
        contentContainerStyle={s.isi}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable style={s.baris} onLongPress={() => hapus(item.id)}>
            <View style={s.kiri}>
              <Text style={s.teks}>{JENIS[item.jenis]}{item.pos ? ` (${item.pos})` : ''}{item.ket ? `: ${item.ket}` : ''}</Text>
              <Text style={s.redup}>{item.tanggal}</Text>
            </View>
            <Text style={s.teks}>{rupiah(item.jumlah)}</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const TINTA = '#111';
const kotak = { borderWidth: 3, borderColor: TINTA, borderRadius: 4, backgroundColor: '#fff' };
const bayang = { borderRightWidth: 7, borderBottomWidth: 7 };

const s = StyleSheet.create({
  layar: { flex: 1, backgroundColor: '#FFFDF5',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  isi: { padding: 16 },
  ringkasan: { ...kotak, ...bayang, backgroundColor: TINTA, padding: 20 },
  angka: { color: '#FFE234', fontSize: 36, fontWeight: '900', fontStyle: 'italic' },
  judul: { alignSelf: 'flex-start', backgroundColor: '#FFE234', borderWidth: 3, borderColor: TINTA,
    paddingHorizontal: 10, paddingVertical: 4, fontSize: 18, fontWeight: '900', color: TINTA,
    marginTop: 24, marginBottom: 10, transform: [{ rotate: '-2deg' }] },
  panel: { ...kotak, ...bayang, flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 8 },
  awas: { backgroundColor: '#FFD6D6' },
  seru: { color: '#C40000', fontSize: 18, fontWeight: '900', fontStyle: 'italic' },
  tebal: { color: TINTA, fontWeight: '900' },
  baris: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 2, borderColor: TINTA },
  kiri: { flex: 1, marginRight: 8 },
  teks: { color: TINTA, fontSize: 15 },
  redup: { color: '#555' },
  merah: { color: '#C40000', fontWeight: '900' },
  putih: { color: '#fff', fontWeight: '700' },
  pilihan: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { ...kotak, paddingVertical: 8, paddingHorizontal: 12 },
  aktif: { backgroundColor: TINTA },
  input: { ...kotak, color: TINTA, padding: 12, marginBottom: 8 },
  komik: { flexDirection: 'column', paddingVertical: 20, overflow: 'hidden' },
  garis: { position: 'absolute', top: 60, left: -20, right: -20, height: 2, backgroundColor: '#1113' },
  muka: { fontSize: 46, fontWeight: '900', color: TINTA },
  balon: { ...kotak, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, marginTop: 10 },
  reset: { marginTop: 32, borderColor: '#C40000' },
  tombol: { ...bayang, borderColor: '#FF4D4D', alignItems: 'center', paddingVertical: 14 },
});
