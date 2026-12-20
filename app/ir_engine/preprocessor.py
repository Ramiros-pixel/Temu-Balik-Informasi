"""
Modul Preprocessing Teks (Non-Stemming) — Bagian A2
Fokus membersihkan dan memecah teks mentah sebelum tahap stemming:
- #47 Case folding (ubah ke huruf kecil, pertahankan angka & tanda hubung kata ulang)
- #51 Tokenizing (pecah teks menjadi daftar token/kata)
- #56 Filtering / stopword removal (dinamis: Bahasa Indonesia, Inggris, dan custom)
- #58 Menampilkan hasil tiap tahap preprocessing
"""

import json
import os
import re
from typing import Iterable

STOPWORDS_PATH = os.path.join("data", "stopwords.json")
KATEGORI_STOPWORDS = ("id", "en", "custom")

# Daftar bawaan kata umum (stopword) Bahasa Indonesia sebagai fallback
# jika file konfigurasi dinamis data/stopwords.json belum tersedia.
STOPWORDS_ID = {
    # Kata hubung (konjungsi)
    "dan", "atau", "serta", "tetapi", "tapi", "namun", "melainkan",
    "sedangkan", "padahal", "karena", "sebab", "sehingga", "agar", "supaya",
    "untuk", "guna", "bila", "jika", "kalau", "apabila", "meskipun",
    "walaupun", "walau", "seandainya", "ketika", "saat", "sewaktu",
    "sebelum", "sesudah", "setelah", "semenjak", "sejak", "selama",
    "hingga", "sampai", "sementara", "sambil", "seraya", "bahwa", "lalu",
    "kemudian", "selanjutnya", "maka", "oleh",
    # Kata depan (preposisi)
    "di", "ke", "dari", "pada", "dalam", "kepada", "terhadap", "atas",
    "bawah", "antara", "tentang", "mengenai", "seperti", "bagai",
    "bagaikan", "selain", "kecuali", "tanpa", "dengan", "bersama",
    "melalui", "lewat", "menuju", "demi", "bagi", "sekitar", "sepanjang",
    "sebagai", "selaku",
    # Kata ganti (pronomina) & penunjuk
    "saya", "aku", "kami", "kita", "kamu", "anda", "kalian", "dia", "ia",
    "beliau", "mereka", "ini", "itu", "tersebut", "begitu", "begini",
    "sini", "situ", "sana", "nya",
    # Kata bantu & kopula
    "yang", "adalah", "ialah", "merupakan", "yaitu", "yakni", "menjadi",
    "jadi", "ada", "berada", "dapat", "bisa", "mampu", "boleh", "harus",
    "wajib", "perlu", "ingin", "mau", "hendak", "akan", "bakal", "telah",
    "sudah", "sedang", "tengah", "masih", "belum", "pernah", "jangan",
    "tidak", "tak", "tiada", "bukan",
    # Kata keterangan, derajat, jumlah & penegas
    "sangat", "amat", "terlalu", "cukup", "kurang", "lebih", "paling",
    "agak", "hampir", "hanya", "cuma", "saja", "juga", "pula", "pun",
    "lagi", "kembali", "selalu", "sering", "kadang", "jarang", "semua",
    "segala", "seluruh", "setiap", "tiap", "masing", "masing-masing",
    "beberapa", "banyak", "sedikit", "para", "satu", "dua", "tiga",
    "pertama", "kedua", "ketiga", "sebuah", "suatu", "seorang", "secara",
    "umumnya", "biasanya", "khususnya", "terutama", "misalnya", "contohnya",
    "lain", "lainnya", "sendiri", "sebagian", "dll", "dsb", "dst",
    # Kata tanya
    "apa", "apakah", "siapa", "siapakah", "mana", "dimana", "kemana",
    "darimana", "kapan", "mengapa", "kenapa", "bagaimana", "berapa",
    # Partikel umum
    "lah", "kah", "tah", "ya", "yah", "nah",
}

# Daftar bawaan kata umum (stopword) Bahasa Inggris yang sering muncul
# pada dokumen teknis/akademik berbahasa Indonesia (tanpa "it" agar istilah IT tetap terjaga).
STOPWORDS_EN = {
    "a", "about", "above", "after", "all", "also", "an", "and", "any",
    "are", "as", "at", "be", "because", "been", "before", "being", "below",
    "between", "both", "but", "by", "can", "could", "did", "do", "does",
    "doing", "down", "during", "each", "etc", "few", "for", "from",
    "further", "had", "has", "have", "having", "he", "her", "here", "hers",
    "him", "his", "how", "i", "if", "in", "into", "is", "its", "just",
    "may", "me", "might", "more", "most", "must", "my", "no", "nor", "not",
    "now", "of", "off", "on", "once", "only", "or", "other", "our", "out",
    "over", "own", "per", "same", "shall", "she", "should", "so", "some",
    "such", "than", "that", "the", "their", "them", "then", "there",
    "these", "they", "this", "those", "through", "to", "too", "under",
    "until", "up", "very", "via", "was", "we", "were", "what", "when",
    "where", "which", "while", "who", "whom", "whose", "why", "will",
    "with", "would", "you", "your",
}


def _normalisasi_daftar_kata(kata_input: str | Iterable[str]) -> list[str]:
    """Menormalisasi satu kata atau kumpulan kata menjadi huruf kecil tanpa spasi kosong."""
    if isinstance(kata_input, str):
        sumber = [kata_input]
    else:
        sumber = list(kata_input)

    hasil = []
    for item in sumber:
        if isinstance(item, str):
            bersih = item.strip().lower()
            if bersih:
                hasil.append(bersih)
    return hasil


def _konfigurasi_default() -> dict[str, list[str]]:
    return {
        "id": sorted(STOPWORDS_ID),
        "en": sorted(STOPWORDS_EN),
        "custom": [],
    }


def muat_konfigurasi_stopwords(path: str = STOPWORDS_PATH) -> dict[str, list[str]]:
    """
    Memuat konfigurasi stopword dinamis dari file JSON (id, en, custom).
    Jika file belum ada atau rusak, otomatis menggunakan daftar bawaan.
    """
    if not os.path.isfile(path):
        return _konfigurasi_default()

    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError):
        return _konfigurasi_default()

    if not isinstance(data, dict):
        return _konfigurasi_default()

    default_cfg = _konfigurasi_default()
    konfig: dict[str, list[str]] = {}
    for kategori in KATEGORI_STOPWORDS:
        if kategori in data and isinstance(data[kategori], list):
            konfig[kategori] = sorted(set(_normalisasi_daftar_kata(data[kategori])))
        else:
            konfig[kategori] = default_cfg[kategori]
    return konfig


def simpan_stopwords(konfigurasi: dict[str, list[str]], path: str = STOPWORDS_PATH) -> None:
    """Menyimpan daftar stopword dinamis ke file JSON."""
    folder = os.path.dirname(path)
    if folder:
        os.makedirs(folder, exist_ok=True)

    data_bersih = {
        kategori: sorted(set(_normalisasi_daftar_kata(konfigurasi.get(kategori, []))))
        for kategori in KATEGORI_STOPWORDS
    }
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data_bersih, f, ensure_ascii=False, indent=2)


def muat_stopwords(path: str = STOPWORDS_PATH, bahasa: str = "all") -> set[str]:
    """
    Mengambil himpunan stopword dinamis dari konfigurasi JSON.
    Nilai `bahasa`: 'all' (id + en + custom), 'id', 'en', atau 'custom'.
    """
    mode = (bahasa or "all").strip().lower()
    konfig = muat_konfigurasi_stopwords(path)

    if mode == "all":
        return set(konfig["id"]) | set(konfig["en"]) | set(konfig["custom"])
    if mode in KATEGORI_STOPWORDS:
        return set(konfig[mode])
    raise ValueError("Parameter 'bahasa' harus salah satu dari: 'all', 'id', 'en', 'custom'")


def tambah_stopword(
    kata: str | Iterable[str],
    kategori: str = "custom",
    path: str = STOPWORDS_PATH,
) -> dict[str, list[str]]:
    """Menambahkan satu atau beberapa stopword baru secara dinamis dan menyimpannya."""
    kat = (kategori or "custom").strip().lower()
    if kat not in KATEGORI_STOPWORDS:
        raise ValueError("Kategori stopword harus salah satu dari: 'id', 'en', 'custom'")

    kata_baru = _normalisasi_daftar_kata(kata)
    if not kata_baru:
        raise ValueError("Minimal satu kata stopword harus diisi")

    konfig = muat_konfigurasi_stopwords(path)
    gabungan = set(konfig[kat]) | set(kata_baru)
    konfig[kat] = sorted(gabungan)
    simpan_stopwords(konfig, path=path)
    return konfig


def hapus_stopword(
    kata: str | Iterable[str],
    kategori: str | None = None,
    path: str = STOPWORDS_PATH,
) -> dict[str, list[str]]:
    """Menghapus satu atau beberapa stopword secara dinamis dan menyimpannya."""
    target = set(_normalisasi_daftar_kata(kata))
    if not target:
        raise ValueError("Minimal satu kata stopword harus diisi")

    if kategori is not None:
        kat = kategori.strip().lower()
        if kat not in KATEGORI_STOPWORDS:
            raise ValueError("Kategori stopword harus salah satu dari: 'id', 'en', 'custom'")
        target_kategori = [kat]
    else:
        target_kategori = list(KATEGORI_STOPWORDS)

    konfig = muat_konfigurasi_stopwords(path)
    for kat in target_kategori:
        konfig[kat] = [w for w in konfig[kat] if w not in target]

    simpan_stopwords(konfig, path=path)
    return konfig


def ambil_stopwords(
    bahasa: str = "all",
    extra_stopwords: Iterable[str] | None = None,
    path: str = STOPWORDS_PATH,
) -> set[str]:
    """Menggabungkan stopword dinamis aktif dengan daftar stopword tambahan (jika ada)."""
    hasil = muat_stopwords(path=path, bahasa=bahasa)
    if extra_stopwords is not None:
        hasil |= set(_normalisasi_daftar_kata(extra_stopwords))
    return hasil


def case_folding(teks: str) -> str:
    """
    (#47) Mengubah semua huruf menjadi huruf kecil, mempertahankan angka serta
    tanda hubung pada kata ulang/gabung (mis. 'kata-kata', '1980-an'), dan
    membersihkan tanda baca lainnya serta spasi berlebih.
    """
    if not teks:
        return ""

    # 1. Ubah seluruh karakter huruf menjadi huruf kecil (lowercase)
    hasil = teks.lower()

    # 2. Hapus karakter selain huruf (a-z), angka (0-9), spasi, dan tanda hubung (-)
    hasil = re.sub(r"[^a-z0-9\s-]", " ", hasil)

    # 3. Pertahankan tanda hubung (-) hanya jika diapit huruf atau angka
    #    (mis. "kata-kata", "1980-an"), sedangkan tanda pisah berdiri sendiri
    #    atau di tepi kata (" - ", "--", "-awal", "akhir-") diganti spasi.
    hasil = re.sub(r"(?<![a-z0-9])-|-(?![a-z0-9])", " ", hasil)

    # 4. Satukan spasi berlebih, tab, atau baris baru menjadi satu spasi
    hasil = re.sub(r"\s+", " ", hasil).strip()

    return hasil


def tokenizing(teks: str) -> list[str]:
    """
    (#51) Memecah teks menjadi daftar kata/token berdasarkan spasi.
    """
    if not teks:
        return []

    return teks.split()


def filtering_stopword(
    tokens: list[str],
    stopwords: Iterable[str] | None = None,
    bahasa: str = "all",
    extra_stopwords: Iterable[str] | None = None,
    path: str = STOPWORDS_PATH,
) -> list[str]:
    """
    (#56) Membuang kata umum (stopword) secara dinamis dari daftar token
    (mendukung Bahasa Indonesia, Bahasa Inggris, dan stopword tambahan).
    """
    if not tokens:
        return []

    if stopwords is not None:
        daftar_stopword = set(_normalisasi_daftar_kata(stopwords))
        if extra_stopwords is not None:
            daftar_stopword |= set(_normalisasi_daftar_kata(extra_stopwords))
    else:
        daftar_stopword = ambil_stopwords(
            bahasa=bahasa,
            extra_stopwords=extra_stopwords,
            path=path,
        )

    return [kata for kata in tokens if kata not in daftar_stopword]


def preprocess_teks(
    teks: str,
    stopwords: Iterable[str] | None = None,
    bahasa: str = "all",
    extra_stopwords: Iterable[str] | None = None,
    path: str = STOPWORDS_PATH,
) -> dict:
    """
    (#58) Menjalankan seluruh tahap preprocessing non-stemming secara berurutan
    dan mengembalikan hasil dari setiap tahap untuk ditampilkan.
    """
    if stopwords is not None:
        daftar_stopword = set(_normalisasi_daftar_kata(stopwords))
        if extra_stopwords is not None:
            daftar_stopword |= set(_normalisasi_daftar_kata(extra_stopwords))
    else:
        daftar_stopword = ambil_stopwords(
            bahasa=bahasa,
            extra_stopwords=extra_stopwords,
            path=path,
        )

    hasil_case_folding = case_folding(teks)
    hasil_tokenizing = tokenizing(hasil_case_folding)
    hasil_filtering = filtering_stopword(hasil_tokenizing, stopwords=daftar_stopword)
    stopword_terhapus = [kata for kata in hasil_tokenizing if kata in daftar_stopword]

    return {
        "teks_asli": teks,
        "case_folding": hasil_case_folding,
        "tokenizing": hasil_tokenizing,
        "filtering": hasil_filtering,
        "stopword_terhapus": stopword_terhapus,
        "jumlah_token_awal": len(hasil_tokenizing),
        "jumlah_token_akhir": len(hasil_filtering),
        "jumlah_stopword_terhapus": len(stopword_terhapus),
    }


if __name__ == "__main__":
    contoh = (
        "Pada tahun 2026, kata-kata dalam dokumen Internet of Things and Access to Data "
        "(UI/UX) sangat penting untuk keamanan sistem!"
    )
    hasil = preprocess_teks(contoh)

    print("=== DEMO PREPROCESSING NON-STEMMING (A2) ===")
    print("1. Teks Asli       :", hasil["teks_asli"])
    print("2. Case Folding    :", hasil["case_folding"])
    print("3. Tokenizing      :", hasil["tokenizing"])
    print("4. Filtering       :", hasil["filtering"])
    print("5. Stopword Dihapus:", hasil["stopword_terhapus"])
    print(
        f"Ringkasan: {hasil['jumlah_token_awal']} token awal -> "
        f"{hasil['jumlah_token_akhir']} token penting "
        f"({hasil['jumlah_stopword_terhapus']} stopword dibuang)"
    )
