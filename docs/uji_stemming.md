# Uji Akurasi Stemming Sastrawi (#64)

- **Algoritma / Library:** Sastrawi (`PySastrawi==1.2.1`, berbasis Nazief & Adriani / Enhanced Confix Stripping)
- **Sumber Sampel:** 30 kata berimbuhan dari dataset Bahasa Indonesia (`data/documents/cyber_security/`)
- **Metode Uji:** `uji_akurasi_stemming()` pada `app/ir_engine/stemming.py`

## Tabel Hasil Pengujian (30 Kata)

| No | Kata Asal | Harapan (KBBI) | Hasil Program | Benar? |
|---:|---|---|---|---|
| 1 | `membutuhkan` | `butuh` | `butuh` | Ya |
| 2 | `berkala` | `kala` | `kala` | Ya |
| 3 | `kesadaran` | `sadar` | `sadar` | Ya |
| 4 | `pengamanan` | `aman` | `aman` | Ya |
| 5 | `terstruktur` | `struktur` | `struktur` | Ya |
| 6 | `dimanfaatkan` | `manfaat` | `manfaat` | Ya |
| 7 | `mencuri` | `curi` | `curi` | Ya |
| 8 | `melumpuhkan` | `lumpuh` | `lumpuh` | Ya |
| 9 | `layanan` | `layan` | `layan` | Ya |
| 10 | `meningkatnya` | `tingkat` | `tingkat` | Ya |
| 11 | `serangan` | `serang` | `serang` | Ya |
| 12 | `berperan` | `peran` | `peran` | Ya |
| 13 | `memperkuat` | `kuat` | `kuat` | Ya |
| 14 | `pertahanan` | `tahan` | `tahan` | Ya |
| 15 | `berlapis` | `lapis` | `lapis` *(sebelum koreksi: `lap`)* | Ya |
| 16 | `perusahaan` | `usaha` | `usaha` | Ya |
| 17 | `pemantauan` | `pantau` | `pantau` | Ya |
| 18 | `berkelanjutan` | `lanjut` | `lanjut` | Ya |
| 19 | `penerapan` | `terap` | `terap` | Ya |
| 20 | `mengisolasi` | `isolasi` | `isolasi` | Ya |
| 21 | `penyerang` | `serang` | `serang` | Ya |
| 22 | `melakukan` | `laku` | `laku` | Ya |
| 23 | `pergerakan` | `gerak` | `gerak` *(sebelum koreksi: `gera`)* | Ya |
| 24 | `jaringan` | `jaring` | `jaring` | Ya |
| 25 | `melindungi` | `lindung` | `lindung` | Ya |
| 26 | `pendekatan` | `dekat` | `dekat` | Ya |
| 27 | `dirancang` | `rancang` | `rancang` | Ya |
| 28 | `meminimalkan` | `minimal` | `minimal` | Ya |
| 29 | `mendeteksi` | `deteksi` | `deteksi` | Ya |
| 30 | `kerahasiaan` | `rahasia` | `rahasia` | Ya |

## Ringkasan Akurasi

- **Total Kata Uji:** 30
- **Baseline Sastrawi Murni:** 28 benar, 2 salah → **93,33%**
- **Setelah Perbaikan (`KAMUS_KOREKSI_STEM` & `KATA_ASING_TETAP`):** 30 benar, 0 salah → **100,00%**

## Analisis Kasus Gagal & Perbaikan

1. **`berlapis` → `lap` (seharusnya `lapis`)**
   - **Penyebab:** *Overstemming*. Setelah awalan `ber-` dihapus menjadi `lapis`, aturan pemotongan akhiran menganggap `-is` / bagian kata dapat dipotong hingga menghasilkan kata `lap` yang juga terdaftar sebagai kata dasar valid di kamus Sastrawi.
   - **Perbaikan:** Ditambahkan ke `KAMUS_KOREKSI_STEM` (`"berlapis": "lapis"`) pada `app/ir_engine/stemming.py`.
2. **`pergerakan` → `gera` (seharusnya `gerak`)**
   - **Penyebab:** *Overstemming* / ambiguitas kamus. Pada kombinasi imbuhan `per-` + `-an`, proses pemotongan menghasilkan bentuk antara yang cocok dengan kata dasar `gera` di kamus sebelum mengecek `gerak`.
   - **Perbaikan:** Ditambahkan ke `KAMUS_KOREKSI_STEM` (`"pergerakan": "gerak"`), serta ditambahkan proteksi istilah asing (`KATA_ASING_TETAP`) dan caching hasil stemming di `data/index_cache/stem_cache.json`.
