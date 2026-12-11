"""
Modul Preprocessing Teks (Non-Stemming) — Bagian A2
Fokus membersihkan dan memecah teks mentah sebelum tahap stemming:
- #47 Case folding (ubah ke huruf kecil & bersihkan tanda baca/angka)
- #51 Tokenizing (pecah teks menjadi daftar token/kata)
- #56 Filtering / stopword removal (hapus kata umum yang tidak penting)
- #58 Menampilkan hasil tiap tahap preprocessing
"""

import re

# Daftar kata umum (stopword) Bahasa Indonesia.
# Kata-kata ini sering muncul di hampir semua dokumen sehingga kurang
# membedakan topik dokumen dalam sistem Temu Balik Informasi.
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
    "segala", "seluruh", "setiap", "tiap", "masing", "beberapa", "banyak",
    "sedikit", "para", "satu", "dua", "tiga", "pertama", "kedua",
    "ketiga", "sebuah", "suatu", "seorang", "secara", "umumnya",
    "biasanya", "khususnya", "terutama", "misalnya", "contohnya",
    "lain", "lainnya", "sendiri", "sebagian", "dll", "dsb", "dst",
    # Kata tanya
    "apa", "apakah", "siapa", "siapakah", "mana", "dimana", "kemana",
    "darimana", "kapan", "mengapa", "kenapa", "bagaimana", "berapa",
    # Partikel umum
    "lah", "kah", "tah", "ya", "yah", "nah",
}


def case_folding(teks: str) -> str:
    """
    (#47) Mengubah semua huruf menjadi huruf kecil dan membersihkan teks
    dari angka, tanda baca, serta spasi berlebih.
    """
    if not teks:
        return ""

    # 1. Ubah seluruh karakter huruf menjadi huruf kecil (lowercase)
    hasil = teks.lower()

    # 2. Ganti semua karakter selain huruf a-z dan spasi (angka, tanda baca, simbol)
    #    dengan spasi agar kata di kiri/kanannya tidak menempel (mis. "ui/ux" -> "ui ux")
    hasil = re.sub(r"[^a-z\s]", " ", hasil)

    # 3. Satukan spasi berlebih, tab, atau baris baru menjadi satu spasi
    hasil = re.sub(r"\s+", " ", hasil).strip()

    return hasil


def tokenizing(teks: str) -> list[str]:
    """
    (#51) Memecah teks menjadi daftar kata/token berdasarkan spasi.
    """
    if not teks:
        return []

    return teks.split()


def filtering_stopword(tokens: list[str], stopwords: set[str] | None = None) -> list[str]:
    """
    (#56) Membuang kata umum (stopword) dari daftar token agar hanya kata
    yang bermakna penting yang tersisa.
    """
    if not tokens:
        return []

    daftar_stopword = stopwords if stopwords is not None else STOPWORDS_ID
    return [kata for kata in tokens if kata not in daftar_stopword]


def preprocess_teks(teks: str, stopwords: set[str] | None = None) -> dict:
    """
    (#58) Menjalankan seluruh tahap preprocessing non-stemming secara berurutan
    dan mengembalikan hasil dari setiap tahap untuk ditampilkan.
    """
    daftar_stopword = stopwords if stopwords is not None else STOPWORDS_ID

    hasil_case_folding = case_folding(teks)
    hasil_tokenizing = tokenizing(hasil_case_folding)
    hasil_filtering = filtering_stopword(hasil_tokenizing, daftar_stopword)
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
        "Pada tahun 2026, Sistem Keamanan Siber (Cyber Security) dan AI "
        "sangat dibutuhkan untuk melindungi data pengguna dari serangan siber!"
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
