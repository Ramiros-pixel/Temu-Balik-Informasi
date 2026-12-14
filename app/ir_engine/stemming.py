"""
Modul Stemming Bahasa Indonesia (Sastrawi) — Bagian A3
Mengubah kata berimbuhan menjadi kata dasar setelah tahap preprocessing A2:
- #49 Implementasi algoritma stemming terpilih (Sastrawi)
- #60 Tabel pasangan kata asal -> kata dasar tanpa duplikat
- #61 Hitung kata dasar dan jumlahnya per dokumen
- #64 Uji akurasi stemming pada sampel kata berimbuhan
"""

from collections import Counter
from Sastrawi.Stemmer.StemmerFactory import StemmerFactory

try:
    from .preprocessor import preprocess_teks
except ImportError:
    from preprocessor import preprocess_teks

_stemmer = StemmerFactory().create_stemmer()


def stem_kata(kata: str) -> str:
    """(#49) Mengubah satu kata berimbuhan menjadi kata dasar menggunakan Sastrawi."""
    if not kata:
        return ""
    return _stemmer.stem(kata)


def stem_daftar(token: list[str]) -> list[str]:
    """(#49) Mengubah daftar token menjadi daftar kata dasar."""
    if not token:
        return []
    return [stem_kata(t) for t in token]


def tabel_stemming(token: list[str]) -> list[tuple[str, str]]:
    """
    (#60) Mengembalikan daftar pasangan (kata_asal, kata_dasar) tanpa duplikat
    kata asal, dengan urutan kemunculan pertama tetap terjaga.
    """
    hasil: list[tuple[str, str]] = []
    sudah: set[str] = set()
    for t in token:
        if t not in sudah:
            sudah.add(t)
            hasil.append((t, stem_kata(t)))
    return hasil


def hitung_kata_dasar(kata_dasar: list[str]) -> Counter:
    """(#61) Menghitung frekuensi kemunculan tiap kata dasar menggunakan Counter."""
    return Counter(kata_dasar)


def ringkasan_kata_dasar(kata_dasar: list[str], top_n: int = 10) -> dict:
    """
    (#61) Menyusun ringkasan jumlah kata dasar unik, total kata dasar,
    dan daftar kata dasar teratas beserta frekuensinya.
    """
    frekuensi = hitung_kata_dasar(kata_dasar)
    return {
        "jumlah_kata_dasar_unik": len(frekuensi),
        "total_kata_dasar": sum(frekuensi.values()),
        "top_kata_dasar": [
            {"kata_dasar": kata, "jumlah": jumlah}
            for kata, jumlah in frekuensi.most_common(top_n)
        ],
        "frekuensi": dict(frekuensi),
    }


def proses_stemming_teks(teks: str, top_n: int = 10) -> dict:
    """
    Menjalankan preprocessing A2 lalu stemming A3 pada satu teks dokumen
    dan mengembalikan tabel stemming serta ringkasan kata dasar.
    """
    hasil_a2 = preprocess_teks(teks)
    token_bersih = hasil_a2["filtering"]

    kata_dasar = stem_daftar(token_bersih)
    tabel = tabel_stemming(token_bersih)
    ringkasan = ringkasan_kata_dasar(kata_dasar, top_n=top_n)

    return {
        "token_setelah_filtering": token_bersih,
        "kata_dasar": kata_dasar,
        "tabel_stemming": [
            {"kata_asal": asal, "kata_dasar": dasar} for asal, dasar in tabel
        ],
        "jumlah_kata_dasar_unik": ringkasan["jumlah_kata_dasar_unik"],
        "total_kata_dasar": ringkasan["total_kata_dasar"],
        "top_kata_dasar": ringkasan["top_kata_dasar"],
        "frekuensi_kata_dasar": ringkasan["frekuensi"],
    }


def hitung_kata_dasar_per_dokumen(dokumen_list: list[dict]) -> dict[str, Counter]:
    """
    (#61) Menghitung frekuensi kata dasar untuk setiap dokumen dan
    mengembalikan dictionary {nama_file: Counter}.
    """
    hasil: dict[str, Counter] = {}
    for doc in dokumen_list:
        token_bersih = preprocess_teks(doc.get("content", ""))["filtering"]
        kata_dasar = stem_daftar(token_bersih)
        hasil[doc["filename"]] = hitung_kata_dasar(kata_dasar)
    return hasil


def uji_akurasi_stemming(sampel: list[tuple[str, str]]) -> dict:
    """
    (#64) Menguji akurasi stemmer terhadap daftar pasangan (kata_uji, kata_harapan).
    """
    detail = []
    benar_count = 0
    for kata, harapan in sampel:
        hasil_program = stem_kata(kata)
        is_benar = hasil_program == harapan
        if is_benar:
            benar_count += 1
        detail.append({
            "kata": kata,
            "harapan": harapan,
            "hasil_program": hasil_program,
            "benar": is_benar,
        })

    total = len(sampel)
    akurasi = (benar_count / total * 100) if total > 0 else 0.0
    return {
        "total": total,
        "benar": benar_count,
        "salah": total - benar_count,
        "akurasi_persen": round(akurasi, 2),
        "detail": detail,
    }


if __name__ == "__main__":
    contoh_10_kata = [
        "pembelajaran",
        "meningkat",
        "membutuhkan",
        "berpendidikan",
        "perkembangan",
        "kesehatan",
        "menggunakan",
        "penelitian",
        "keamanan",
        "terhubung",
    ]
    print("=== DEMO STEMMING SASTRAAWI (A3) ===")
    for asal, dasar in tabel_stemming(contoh_10_kata):
        print(f"{asal:<15} -> {dasar}")

    import glob
    import os

    sampel_txt = sorted(glob.glob("data/documents/*/*.txt"))
    if sampel_txt:
        path_dok = sampel_txt[0]
        with open(path_dok, encoding="utf-8") as f:
            teks_uji = f.read()
        nama_dok = os.path.basename(path_dok)
    else:
        teks_uji = (
            "Pembelajaran daring meningkatkan kebutuhan keamanan jaringan dan "
            "penelitian kecerdasan buatan yang berkelanjutan."
        )
        nama_dok = "teks_contoh"

    hasil = proses_stemming_teks(teks_uji)
    print(f"\n=== RINGKASAN KATA DASAR ({nama_dok}) ===")
    print("Jumlah kata dasar unik :", hasil["jumlah_kata_dasar_unik"])
    print("Total kata dasar       :", hasil["total_kata_dasar"])
    for item in hasil["top_kata_dasar"]:
        print(f"  {item['kata_dasar']:<15} : {item['jumlah']}")

    sampel_30 = [
        ("membutuhkan", "butuh"), ("berkala", "kala"), ("kesadaran", "sadar"),
        ("pengamanan", "aman"), ("terstruktur", "struktur"), ("dimanfaatkan", "manfaat"),
        ("mencuri", "curi"), ("melumpuhkan", "lumpuh"), ("layanan", "layan"),
        ("meningkatnya", "tingkat"), ("serangan", "serang"), ("berperan", "peran"),
        ("memperkuat", "kuat"), ("pertahanan", "tahan"), ("berlapis", "lapis"),
        ("perusahaan", "usaha"), ("pemantauan", "pantau"), ("berkelanjutan", "lanjut"),
        ("penerapan", "terap"), ("mengisolasi", "isolasi"), ("penyerang", "serang"),
        ("melakukan", "laku"), ("pergerakan", "gerak"), ("jaringan", "jaring"),
        ("melindungi", "lindung"), ("pendekatan", "dekat"), ("dirancang", "rancang"),
        ("meminimalkan", "minimal"), ("mendeteksi", "deteksi"), ("kerahasiaan", "rahasia"),
    ]
    uji = uji_akurasi_stemming(sampel_30)
    print(f"\n=== UJI AKURASI 30 KATA (#64): {uji['benar']}/{uji['total']} = {uji['akurasi_persen']}% ===")
    for i, row in enumerate(uji["detail"], 1):
        status = "Benar" if row["benar"] else "Salah"
        print(f"{i:2d}. {row['kata']:<14} | harap: {row['harapan']:<10} | hasil: {row['hasil_program']:<10} | {status}")
