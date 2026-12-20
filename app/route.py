import os
from flask import Blueprint, jsonify, request
from .reader import baca_dokumen, baca_semua_dokumen, baca_file
from .ir_engine.preprocessor import (
    case_folding,
    tokenizing,
    filtering_stopword,
    preprocess_teks,
    muat_konfigurasi_stopwords,
    muat_stopwords,
    tambah_stopword,
    hapus_stopword,
)
from .ir_engine.stemming import (
    CACHE_PATH,
    KAMUS_KOREKSI_STEM,
    KATA_ASING_TETAP,
    simpan_stem_cache,
    stem_kata,
    stem_daftar,
    tabel_stemming,
    ringkasan_kata_dasar,
    proses_stemming_teks,
    hitung_kata_dasar_per_dokumen,
    uji_akurasi_stemming,
)
from .ir_engine.searcher import RetrievalEngine

appw = Blueprint("main", __name__)
DOC_FOLDER = "data/documents"

_engine_cache: dict[tuple[str | None, int | None], dict] = {}

DEFAULT_STEMMING_SAMPLES = [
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


def _resolve_doc_path(filename: str):
    """Memastikan path dokumen aman dan tetap berada di dalam DOC_FOLDER."""
    base_abs = os.path.abspath(DOC_FOLDER)
    target_abs = os.path.abspath(os.path.join(base_abs, filename))
    if os.path.commonpath([base_abs, target_abs]) != base_abs:
        return None
    return target_abs


@appw.route("/api/files", methods=["GET"])
def get_format_file():
    daftar_file = baca_file(DOC_FOLDER)
    return jsonify({
        "total": len(daftar_file),
        "files": daftar_file,
    })


@appw.route("/api/documents", methods=["GET"])
def get_all_documents():
    folder = request.args.get("folder") or None
    limit_param = request.args.get("limit", type=int)
    limit = limit_param if (limit_param is not None and limit_param > 0) else None

    dokumen = baca_semua_dokumen(DOC_FOLDER, limit=limit, subfolder=folder)
    return jsonify({
        "total": len(dokumen),
        "documents": dokumen,
    })


@appw.route("/api/documents/<path:filename>", methods=["GET"])
def get_single_document(filename):
    filepath = _resolve_doc_path(filename)
    if filepath is None or not os.path.isfile(filepath):
        return jsonify({"error": f"File '{filename}' tidak ditemukan"}), 404

    dibaca = baca_dokumen(filepath)
    if dibaca is None:
        return jsonify({"error": f"Format file '{filename}' tidak didukung"}), 400

    tipe_file, isi_teks = dibaca
    return jsonify({
        "filename": filename,
        "format": tipe_file,
        "content": isi_teks,
    })


@appw.route("/api/preprocess", methods=["GET", "POST"])
def preprocess_input_text():
    """
    (#58) Menjalankan preprocessing non-stemming pada teks input
    dan menampilkan hasil setiap tahapnya.
    """
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        teks = data.get("text") or data.get("teks") or ""
        bahasa = data.get("bahasa") or "all"
        extra_stopwords = data.get("extra_stopwords")
    else:
        teks = request.args.get("text") or request.args.get("teks") or ""
        bahasa = request.args.get("bahasa") or "all"
        raw_extra = request.args.get("extra_stopwords")
        extra_stopwords = [w.strip() for w in raw_extra.split(",") if w.strip()] if raw_extra else None

    if not isinstance(teks, str) or not teks.strip():
        return jsonify({
            "error": "Parameter 'text' wajib diisi (via query ?text=... atau JSON {'text': '...'})"
        }), 400

    if extra_stopwords is not None and (
        not isinstance(extra_stopwords, list) or not all(isinstance(w, str) for w in extra_stopwords)
    ):
        return jsonify({"error": "Parameter 'extra_stopwords' harus berupa list string"}), 400

    try:
        hasil = preprocess_teks(teks, bahasa=bahasa, extra_stopwords=extra_stopwords)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    return jsonify(hasil)


@appw.route("/api/preprocess/documents", methods=["GET"])
def preprocess_all_documents():
    """
    (#58) Menampilkan hasil tiap tahap preprocessing untuk dokumen di folder.
    Default dibatasi 5 dokumen agar cepat saat demo (ubah dengan ?limit=0 untuk semua).
    """
    folder = request.args.get("folder") or None
    limit_param = request.args.get("limit", default=5, type=int)
    limit = limit_param if limit_param > 0 else None

    dokumen_list = baca_semua_dokumen(DOC_FOLDER, limit=limit, subfolder=folder)
    hasil = []
    for doc in dokumen_list:
        tahap = preprocess_teks(doc["content"])
        hasil.append({
            "filename": doc["filename"],
            "format": doc["format"],
            "preprocessing": tahap,
        })

    return jsonify({
        "total": len(hasil),
        "folder": folder or "all",
        "limit": limit,
        "documents": hasil,
    })


@appw.route("/api/preprocess/documents/<path:filename>", methods=["GET"])
def preprocess_single_document(filename):
    """
    (#58) Menampilkan hasil tiap tahap preprocessing untuk satu dokumen tertentu.
    """
    filepath = _resolve_doc_path(filename)
    if filepath is None or not os.path.isfile(filepath):
        return jsonify({"error": f"File '{filename}' tidak ditemukan"}), 404

    dibaca = baca_dokumen(filepath)
    if dibaca is None:
        return jsonify({"error": f"Format file '{filename}' tidak didukung"}), 400

    tipe_file, isi_teks = dibaca
    return jsonify({
        "filename": filename,
        "format": tipe_file,
        "preprocessing": preprocess_teks(isi_teks),
    })


@appw.route("/api/stemming", methods=["GET", "POST"])
def stem_input_text():
    """
    (#49, #60, #61) Menjalankan stemming Sastrawi pada teks input
    dan mengembalikan tabel kata asal -> kata dasar serta frekuensi kata dasar.
    """
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        teks = data.get("text") or data.get("teks") or ""
        top_n = int(data.get("top", 10))
    else:
        teks = request.args.get("text") or request.args.get("teks") or ""
        top_n = request.args.get("top", default=10, type=int)

    if not teks.strip():
        return jsonify({
            "error": "Parameter 'text' wajib diisi (via query ?text=... atau JSON {'text': '...'})"
        }), 400

    return jsonify(proses_stemming_teks(teks, top_n=top_n))


@appw.route("/api/stemming/documents", methods=["GET"])
def stem_all_documents():
    """
    (#60, #61) Menampilkan tabel stemming dan jumlah kata dasar per dokumen.
    Default dibatasi 5 dokumen agar cepat saat demo (ubah dengan ?limit=0 untuk semua).
    """
    folder = request.args.get("folder") or None
    limit_param = request.args.get("limit", default=5, type=int)
    limit = limit_param if limit_param > 0 else None
    top_n = request.args.get("top", default=10, type=int)

    dokumen_list = baca_semua_dokumen(DOC_FOLDER, limit=limit, subfolder=folder)
    hasil = []
    for doc in dokumen_list:
        stem_info = proses_stemming_teks(doc["content"], top_n=top_n)
        hasil.append({
            "filename": doc["filename"],
            "format": doc["format"],
            "stemming": stem_info,
        })

    return jsonify({
        "total": len(hasil),
        "folder": folder or "all",
        "limit": limit,
        "documents": hasil,
    })


@appw.route("/api/stemming/documents/<path:filename>", methods=["GET"])
def stem_single_document(filename):
    """
    (#60, #61) Menampilkan tabel stemming dan jumlah kata dasar untuk satu dokumen.
    """
    filepath = _resolve_doc_path(filename)
    if filepath is None or not os.path.isfile(filepath):
        return jsonify({"error": f"File '{filename}' tidak ditemukan"}), 404

    dibaca = baca_dokumen(filepath)
    if dibaca is None:
        return jsonify({"error": f"Format file '{filename}' tidak didukung"}), 400

    top_n = request.args.get("top", default=10, type=int)
    tipe_file, isi_teks = dibaca
    return jsonify({
        "filename": filename,
        "format": tipe_file,
        "stemming": proses_stemming_teks(isi_teks, top_n=top_n),
    })


# ==============================================================================
# Helper untuk parameter request & cache RetrievalEngine
# ==============================================================================

def _parse_bool(value) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "ya"}
    return bool(value)


def _get_param(data: dict, *keys, default=None):
    for key in keys:
        if request.method == "POST" and key in data and data[key] is not None:
            return data[key]
        val = request.args.get(key)
        if val is not None:
            return val
    return default


def _parse_optional_limit(raw_limit):
    if raw_limit is None or raw_limit == "":
        return None, None
    try:
        val = int(raw_limit)
    except (TypeError, ValueError):
        return None, (jsonify({"error": "Parameter 'limit' harus berupa bilangan bulat"}), 400)
    if val < 0:
        return None, (jsonify({"error": "Parameter 'limit' tidak boleh negatif"}), 400)
    return (val if val > 0 else None), None


def _parse_top_k(raw_top_k, default=10):
    if raw_top_k is None or raw_top_k == "":
        return default, None
    try:
        val = int(raw_top_k)
    except (TypeError, ValueError):
        return None, (jsonify({"error": "Parameter 'top_k' harus berupa bilangan bulat"}), 400)
    if val < 0:
        return None, (jsonify({"error": "Parameter 'top_k' tidak boleh negatif"}), 400)
    return (val if val > 0 else None), None


def _get_retrieval_engine(
    folder: str | None = None,
    limit: int | None = None,
    rebuild: bool = False,
    custom_documents: dict | None = None,
):
    if custom_documents is not None:
        if (
            not isinstance(custom_documents, dict)
            or not all(isinstance(k, str) and isinstance(v, str) for k, v in custom_documents.items())
        ):
            return None, None, (
                jsonify({"error": "Parameter 'documents' harus berupa objek JSON {doc_id: teks}"}),
                400,
            )
        engine = RetrievalEngine(custom_documents)
        meta = {
            doc_id: {"filename": doc_id, "format": "inline"}
            for doc_id in custom_documents
        }
        return engine, meta, None

    cache_key = (folder, limit)
    if rebuild or cache_key not in _engine_cache:
        dokumen_list = baca_semua_dokumen(DOC_FOLDER, limit=limit, subfolder=folder)
        docs = {doc["filename"]: doc["content"] for doc in dokumen_list}
        meta = {
            doc["filename"]: {"filename": doc["filename"], "format": doc["format"]}
            for doc in dokumen_list
        }
        engine = RetrievalEngine(docs)
        _engine_cache[cache_key] = {"engine": engine, "meta": meta}

    cached = _engine_cache[cache_key]
    return cached["engine"], cached["meta"], None


def _format_search_results(results: list[dict], meta: dict) -> list[dict]:
    formatted = []
    for rank, item in enumerate(results, start=1):
        doc_id = item["doc_id"]
        doc_info = meta.get(doc_id, {"filename": doc_id, "format": None})
        formatted.append({
            "rank": rank,
            "doc_id": doc_id,
            "filename": doc_info["filename"],
            "format": doc_info["format"],
            "score": item["score"],
        })
    return formatted


def _extract_search_context():
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}
    query = _get_param(data, "query", "q", default="")
    if not isinstance(query, str) or not query.strip():
        return None, (
            jsonify({"error": "Parameter 'query' wajib diisi (via ?query=... atau JSON {'query': '...'})"}),
            400,
        )

    raw_top_k = _get_param(data, "top_k", "top")
    top_k, err = _parse_top_k(raw_top_k, default=10)
    if err:
        return None, err

    folder = _get_param(data, "folder") or None
    raw_limit = _get_param(data, "limit")
    limit, err = _parse_optional_limit(raw_limit)
    if err:
        return None, err

    rebuild = _parse_bool(_get_param(data, "rebuild", default=False))
    custom_documents = data.get("documents") if request.method == "POST" else None

    engine, meta, err = _get_retrieval_engine(
        folder=folder,
        limit=limit,
        rebuild=rebuild,
        custom_documents=custom_documents,
    )
    if err:
        return None, err

    return {
        "data": data,
        "query": query,
        "top_k": top_k,
        "folder": folder,
        "limit": limit,
        "engine": engine,
        "meta": meta,
        "custom": custom_documents is not None,
    }, None


# ==============================================================================
# Route Tambahan Preprocessing Per-Tahap (preprocessor.py)
# ==============================================================================

@appw.route("/api/preprocess/stopwords", methods=["GET", "POST", "DELETE"])
def manage_stopwords():
    """
    (#56) Mengelola daftar stopword dinamis (Bahasa Indonesia, Bahasa Inggris, dan custom).
    - GET: menampilkan daftar stopword aktif (opsional ?bahasa=all|id|en|custom)
    - POST: menambah stopword baru ke konfigurasi dinamis
    - DELETE: menghapus stopword dari konfigurasi dinamis
    """
    if request.method == "GET":
        bahasa = request.args.get("bahasa", default="all")
        try:
            daftar = sorted(muat_stopwords(bahasa=bahasa))
        except ValueError as e:
            return jsonify({"error": str(e)}), 400

        konfig = muat_konfigurasi_stopwords()
        return jsonify({
            "total": len(daftar),
            "bahasa": bahasa.lower(),
            "stopwords": daftar,
            "rincian": {
                "id": len(konfig["id"]),
                "en": len(konfig["en"]),
                "custom": len(konfig["custom"]),
            },
        })

    data = request.get_json(silent=True) or {}
    kata_input = data.get("words") if "words" in data else data.get("word")
    if kata_input is None:
        return jsonify({
            "error": "Parameter 'word' (string) atau 'words' (list string) wajib diisi"
        }), 400
    if not isinstance(kata_input, (str, list)) or (
        isinstance(kata_input, list) and not all(isinstance(w, str) for w in kata_input)
    ):
        return jsonify({"error": "Parameter 'word'/'words' harus berupa string atau list string"}), 400

    try:
        if request.method == "POST":
            kategori = data.get("kategori") or "custom"
            konfig = tambah_stopword(kata_input, kategori=kategori)
        else:
            kategori = data.get("kategori")
            konfig = hapus_stopword(kata_input, kategori=kategori)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    daftar = sorted(muat_stopwords(bahasa="all"))
    return jsonify({
        "total": len(daftar),
        "stopwords": daftar,
        "rincian": {
            "id": len(konfig["id"]),
            "en": len(konfig["en"]),
            "custom": len(konfig["custom"]),
        },
    })


@appw.route("/api/preprocess/case-folding", methods=["GET", "POST"])
def run_case_folding():
    """(#47) Menjalankan tahap case folding secara terpisah pada teks input."""
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}
    teks = _get_param(data, "text", "teks", default="")

    if not isinstance(teks, str) or not teks.strip():
        return jsonify({
            "error": "Parameter 'text' wajib diisi (via query ?text=... atau JSON {'text': '...'})"
        }), 400

    return jsonify({
        "teks_asli": teks,
        "case_folding": case_folding(teks),
    })


@appw.route("/api/preprocess/tokenizing", methods=["GET", "POST"])
def run_tokenizing():
    """(#51) Menjalankan tahap tokenizing secara terpisah pada teks input."""
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}
    teks = _get_param(data, "text", "teks", default="")

    if not isinstance(teks, str) or not teks.strip():
        return jsonify({
            "error": "Parameter 'text' wajib diisi (via query ?text=... atau JSON {'text': '...'})"
        }), 400

    tokens = tokenizing(teks)
    return jsonify({
        "teks_asli": teks,
        "tokens": tokens,
        "jumlah_token": len(tokens),
    })


@appw.route("/api/preprocess/filtering", methods=["GET", "POST"])
def run_filtering_stopword():
    """
    (#56) Menjalankan tahap filtering stopword pada daftar token.
    Menerima JSON {'tokens': [...], 'stopwords': [...]} atau query ?tokens=kata1,kata2
    (atau fallback 'text' yang akan di-case-folding dan di-tokenize terlebih dahulu).
    """
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}

    tokens = None
    custom_stopwords = None
    bahasa = "all"
    extra_stopwords = None

    if request.method == "POST":
        bahasa = data.get("bahasa") or "all"
        if "tokens" in data:
            if not isinstance(data["tokens"], list) or not all(isinstance(t, str) for t in data["tokens"]):
                return jsonify({"error": "Parameter 'tokens' harus berupa list string"}), 400
            tokens = data["tokens"]
        elif data.get("text") or data.get("teks"):
            teks = data.get("text") or data.get("teks")
            tokens = tokenizing(case_folding(teks))

        if "stopwords" in data and data["stopwords"] is not None:
            if not isinstance(data["stopwords"], list) or not all(isinstance(s, str) for s in data["stopwords"]):
                return jsonify({"error": "Parameter 'stopwords' harus berupa list string"}), 400
            custom_stopwords = set(data["stopwords"])

        if "extra_stopwords" in data and data["extra_stopwords"] is not None:
            if not isinstance(data["extra_stopwords"], list) or not all(isinstance(s, str) for s in data["extra_stopwords"]):
                return jsonify({"error": "Parameter 'extra_stopwords' harus berupa list string"}), 400
            extra_stopwords = data["extra_stopwords"]
    else:
        bahasa = request.args.get("bahasa") or "all"
        raw_tokens = request.args.get("tokens")
        teks = request.args.get("text") or request.args.get("teks")
        if raw_tokens:
            tokens = [t.strip() for t in raw_tokens.split(",") if t.strip()]
        elif teks:
            tokens = tokenizing(case_folding(teks))

    if not tokens:
        return jsonify({
            "error": "Parameter 'tokens' atau 'text' wajib diisi (via ?tokens=a,b atau JSON {'tokens': [...]})"
        }), 400

    try:
        hasil = filtering_stopword(
            tokens,
            stopwords=custom_stopwords,
            bahasa=bahasa,
            extra_stopwords=extra_stopwords,
        )
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    return jsonify({
        "tokens_awal": tokens,
        "tokens_hasil": hasil,
        "jumlah_token_awal": len(tokens),
        "jumlah_token_akhir": len(hasil),
        "jumlah_stopword_terhapus": len(tokens) - len(hasil),
    })


# ==============================================================================
# Route Tambahan Stemming (stemming.py)
# ==============================================================================

@appw.route("/api/stemming/word", methods=["GET", "POST"])
def stem_single_word():
    """(#49) Mengubah satu kata berimbuhan menjadi kata dasar menggunakan stem_kata()."""
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}
    kata = _get_param(data, "word", "kata", default="")

    if not isinstance(kata, str) or not kata.strip():
        return jsonify({
            "error": "Parameter 'word' atau 'kata' wajib diisi (via ?word=... atau JSON {'word': '...'})"
        }), 400

    kata_bersih = kata.strip()
    return jsonify({
        "kata_asal": kata_bersih,
        "kata_dasar": stem_kata(kata_bersih),
    })


@appw.route("/api/stemming/tokens", methods=["POST"])
def stem_token_list():
    """
    (#49, #60, #61) Menjalankan stem_daftar(), tabel_stemming(), dan ringkasan_kata_dasar()
    langsung pada daftar token tanpa menjalankan ulang tahap preprocessing A2.
    """
    data = request.get_json(silent=True) or {}
    tokens = data.get("tokens")
    if not isinstance(tokens, list) or not tokens or not all(isinstance(t, str) for t in tokens):
        return jsonify({
            "error": "Parameter 'tokens' wajib berupa list string yang tidak kosong"
        }), 400

    try:
        top_n = int(data.get("top", 10))
        if top_n <= 0:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "Parameter 'top' harus berupa bilangan bulat positif"}), 400

    save_cache = _parse_bool(data.get("save_cache", True))
    kata_dasar = stem_daftar(tokens, save_cache=save_cache)
    tabel = tabel_stemming(tokens)
    ringkasan = ringkasan_kata_dasar(kata_dasar, top_n=top_n)

    return jsonify({
        "tokens": tokens,
        "kata_dasar": kata_dasar,
        "tabel_stemming": [
            {"kata_asal": asal, "kata_dasar": dasar} for asal, dasar in tabel
        ],
        "jumlah_kata_dasar_unik": ringkasan["jumlah_kata_dasar_unik"],
        "total_kata_dasar": ringkasan["total_kata_dasar"],
        "top_kata_dasar": ringkasan["top_kata_dasar"],
        "frekuensi_kata_dasar": ringkasan["frekuensi"],
        "save_cache": save_cache,
    })


@appw.route("/api/stemming/dictionaries", methods=["GET"])
def get_stemming_dictionaries():
    """
    (#49) Menampilkan kamus koreksi overstemming (KAMUS_KOREKSI_STEM),
    daftar istilah asing yang dipertahankan (KATA_ASING_TETAP), serta info cache stemming.
    """
    kata_asing = sorted(KATA_ASING_TETAP)
    return jsonify({
        "total_kamus_koreksi": len(KAMUS_KOREKSI_STEM),
        "kamus_koreksi": KAMUS_KOREKSI_STEM,
        "total_kata_asing_tetap": len(kata_asing),
        "kata_asing_tetap": kata_asing,
        "cache_path": CACHE_PATH.replace("\\", "/"),
        "cache_exists": os.path.isfile(CACHE_PATH),
    })


@appw.route("/api/stemming/cache/save", methods=["POST"])
def save_stemming_cache():
    """(#49) Menyimpan cache hasil stemming ke disk menggunakan simpan_stem_cache()."""
    simpan_stem_cache()
    return jsonify({
        "status": "saved",
        "cache_path": CACHE_PATH.replace("\\", "/"),
        "cache_exists": os.path.isfile(CACHE_PATH),
    })


@appw.route("/api/stemming/documents/frequency", methods=["GET"])
def get_stemming_frequency_per_document():
    """
    (#61) Menjalankan hitung_kata_dasar_per_dokumen() untuk menghitung frekuensi
    kata dasar pada tiap dokumen di folder dataset.
    Default dibatasi 5 dokumen (ubah dengan ?limit=0 untuk semua).
    """
    folder = request.args.get("folder") or None
    limit_param = request.args.get("limit", default=5, type=int)
    limit = limit_param if limit_param > 0 else None

    dokumen_list = baca_semua_dokumen(DOC_FOLDER, limit=limit, subfolder=folder)
    frekuensi_map = hitung_kata_dasar_per_dokumen(dokumen_list)

    hasil = {
        filename: dict(counter.most_common())
        for filename, counter in frekuensi_map.items()
    }
    return jsonify({
        "total": len(hasil),
        "folder": folder or "all",
        "limit": limit,
        "frequencies": hasil,
    })


@appw.route("/api/stemming/accuracy", methods=["GET", "POST"])
def evaluate_stemming_accuracy():
    """
    (#64) Menjalankan uji_akurasi_stemming() pada sampel kata berimbuhan.
    Jika GET atau POST tanpa parameter 'samples', menggunakan 30 sampel default.
    """
    sampel = DEFAULT_STEMMING_SAMPLES
    sumber = "default"

    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        raw_samples = data.get("samples") if "samples" in data else data.get("sampel")
        if raw_samples is not None:
            if not isinstance(raw_samples, list) or not raw_samples:
                return jsonify({
                    "error": "Parameter 'samples' harus berupa list non-kosong berisi [kata, harapan] atau {'kata': ..., 'harapan': ...}"
                }), 400

            parsed_samples = []
            for item in raw_samples:
                if isinstance(item, (list, tuple)) and len(item) == 2 and all(isinstance(x, str) for x in item):
                    parsed_samples.append((item[0], item[1]))
                elif (
                    isinstance(item, dict)
                    and isinstance(item.get("kata"), str)
                    and isinstance(item.get("harapan"), str)
                ):
                    parsed_samples.append((item["kata"], item["harapan"]))
                else:
                    return jsonify({
                        "error": "Setiap item pada 'samples' harus berupa [kata, harapan] atau {'kata': ..., 'harapan': ...}"
                    }), 400
            sampel = parsed_samples
            sumber = "custom"

    hasil = uji_akurasi_stemming(sampel)
    hasil["source"] = sumber
    return jsonify(hasil)


# ==============================================================================
# Route Retrieval Engine (searcher.py)
# ==============================================================================

@appw.route("/api/index", methods=["GET", "POST"])
def build_or_get_index():
    """
    (#48) Membangun atau melihat ringkasan indeks term-document (RetrievalEngine.build_index).
    POST akan selalu membangun ulang indeks; GET menggunakan cache kecuali ?rebuild=true.
    """
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}
    folder = _get_param(data, "folder") or None
    raw_limit = _get_param(data, "limit")
    limit, err = _parse_optional_limit(raw_limit)
    if err:
        return err

    rebuild = True if request.method == "POST" else _parse_bool(_get_param(data, "rebuild", default=False))
    include_terms = _parse_bool(_get_param(data, "include_terms", default=False))
    custom_documents = data.get("documents") if request.method == "POST" else None

    engine, _, err = _get_retrieval_engine(
        folder=folder,
        limit=limit,
        rebuild=rebuild,
        custom_documents=custom_documents,
    )
    if err:
        return err

    response = {
        "folder": "custom" if custom_documents is not None else (folder or "all"),
        "limit": limit,
        "total_documents": engine.total_documents,
        "total_unique_terms": len(engine.document_frequency),
        "average_doc_length": round(engine.average_doc_length, 2),
        "documents": list(engine.documents.keys()),
    }
    if include_terms:
        response["document_frequency"] = engine.document_frequency
        response["idf"] = engine.idf

    return jsonify(response)


@appw.route("/api/search/preprocess-query", methods=["GET", "POST"])
def run_preprocess_query():
    """(#59) Menjalankan RetrievalEngine.preprocess_query() pada teks query."""
    data = request.get_json(silent=True) or {} if request.method == "POST" else {}
    query = _get_param(data, "query", "q", default="")

    if not isinstance(query, str) or not query.strip():
        return jsonify({
            "error": "Parameter 'query' wajib diisi (via ?query=... atau JSON {'query': '...'})"
        }), 400

    tokens = RetrievalEngine().preprocess_query(query)
    return jsonify({
        "query": query,
        "query_tokens": tokens,
        "total_tokens": len(tokens),
    })


@appw.route("/api/search/tfidf", methods=["GET", "POST"])
def search_with_tfidf():
    """(#53, #62) Pencarian dan ranking dokumen menggunakan TF-IDF + Cosine Similarity."""
    ctx, err = _extract_search_context()
    if err:
        return err

    engine = ctx["engine"]
    results = engine.search_tfidf(ctx["query"], top_k=ctx["top_k"])
    formatted = _format_search_results(results, ctx["meta"])

    return jsonify({
        "method": "tfidf",
        "query": ctx["query"],
        "query_tokens": engine.preprocess_query(ctx["query"]),
        "folder": "custom" if ctx["custom"] else (ctx["folder"] or "all"),
        "total_documents": engine.total_documents,
        "total_results": len(formatted),
        "results": formatted,
    })


@appw.route("/api/search/bm25", methods=["GET", "POST"])
def search_with_bm25():
    """(#53, #62) Pencarian dan ranking dokumen menggunakan algoritma BM25."""
    ctx, err = _extract_search_context()
    if err:
        return err

    data = ctx["data"]
    try:
        k1 = float(_get_param(data, "k1", default=1.5))
        b = float(_get_param(data, "b", default=0.75))
    except (TypeError, ValueError):
        return jsonify({"error": "Parameter 'k1' dan 'b' harus berupa angka"}), 400

    if k1 <= 0:
        return jsonify({"error": "Parameter 'k1' harus lebih besar dari 0"}), 400
    if not 0 <= b <= 1:
        return jsonify({"error": "Parameter 'b' harus berada di antara 0 dan 1"}), 400

    engine = ctx["engine"]
    results = engine.search_bm25(ctx["query"], top_k=ctx["top_k"], k1=k1, b=b)
    formatted = _format_search_results(results, ctx["meta"])

    return jsonify({
        "method": "bm25",
        "params": {"k1": k1, "b": b},
        "query": ctx["query"],
        "query_tokens": engine.preprocess_query(ctx["query"]),
        "folder": "custom" if ctx["custom"] else (ctx["folder"] or "all"),
        "total_documents": engine.total_documents,
        "total_results": len(formatted),
        "results": formatted,
    })


@appw.route("/api/search/rrf", methods=["GET", "POST"])
def search_with_rrf():
    """(#62) Pencarian gabungan TF-IDF dan BM25 menggunakan Reciprocal Rank Fusion (RRF)."""
    ctx, err = _extract_search_context()
    if err:
        return err

    data = ctx["data"]
    try:
        k = int(_get_param(data, "k", default=60))
    except (TypeError, ValueError):
        return jsonify({"error": "Parameter 'k' harus berupa bilangan bulat"}), 400

    if k <= 0:
        return jsonify({"error": "Parameter 'k' harus lebih besar dari 0"}), 400

    engine = ctx["engine"]
    results = engine.search_rrf(ctx["query"], top_k=ctx["top_k"], k=k)
    formatted = _format_search_results(results, ctx["meta"])

    return jsonify({
        "method": "rrf",
        "params": {"k": k},
        "query": ctx["query"],
        "query_tokens": engine.preprocess_query(ctx["query"]),
        "folder": "custom" if ctx["custom"] else (ctx["folder"] or "all"),
        "total_documents": engine.total_documents,
        "total_results": len(formatted),
        "results": formatted,
    })


@appw.route("/api/search", methods=["GET", "POST"])
def search_documents():
    """
    (#53, #62) Endpoint pencarian terpadu yang mendukung method:
    'tfidf', 'bm25', 'rrf' (default), atau 'all' (perbandingan ketiga metode).
    """
    ctx, err = _extract_search_context()
    if err:
        return err

    data = ctx["data"]
    method = str(_get_param(data, "method", default="rrf")).strip().lower()
    if method not in {"tfidf", "bm25", "rrf", "all"}:
        return jsonify({
            "error": "Parameter 'method' harus salah satu dari: 'tfidf', 'bm25', 'rrf', atau 'all'"
        }), 400

    try:
        k1 = float(_get_param(data, "k1", default=1.5))
        b = float(_get_param(data, "b", default=0.75))
        k = int(_get_param(data, "k", default=60))
    except (TypeError, ValueError):
        return jsonify({"error": "Parameter 'k1', 'b', dan 'k' harus berupa angka yang valid"}), 400

    if k1 <= 0 or not (0 <= b <= 1) or k <= 0:
        return jsonify({"error": "Pastikan k1 > 0, 0 <= b <= 1, dan k > 0"}), 400

    engine = ctx["engine"]
    meta = ctx["meta"]
    query = ctx["query"]
    top_k = ctx["top_k"]

    base_response = {
        "method": method,
        "query": query,
        "query_tokens": engine.preprocess_query(query),
        "folder": "custom" if ctx["custom"] else (ctx["folder"] or "all"),
        "total_documents": engine.total_documents,
    }

    if method == "all":
        tfidf_res = _format_search_results(engine.search_tfidf(query, top_k=top_k), meta)
        bm25_res = _format_search_results(engine.search_bm25(query, top_k=top_k, k1=k1, b=b), meta)
        rrf_res = _format_search_results(engine.search_rrf(query, top_k=top_k, k=k), meta)
        base_response["params"] = {"k1": k1, "b": b, "k": k}
        base_response["results"] = {
            "tfidf": tfidf_res,
            "bm25": bm25_res,
            "rrf": rrf_res,
        }
        return jsonify(base_response)

    if method == "tfidf":
        raw_res = engine.search_tfidf(query, top_k=top_k)
    elif method == "bm25":
        base_response["params"] = {"k1": k1, "b": b}
        raw_res = engine.search_bm25(query, top_k=top_k, k1=k1, b=b)
    else:
        base_response["params"] = {"k": k}
        raw_res = engine.search_rrf(query, top_k=top_k, k=k)

    formatted = _format_search_results(raw_res, meta)
    base_response["total_results"] = len(formatted)
    base_response["results"] = formatted
    return jsonify(base_response)


@appw.route("/api/search/cosine-similarity", methods=["POST"])
def compute_cosine_similarity():
    """
    (#53) Menghitung Cosine Similarity menggunakan RetrievalEngine.cosine_similarity().
    Mendukung dua mode JSON:
    1. Vektor langsung: {'vector_a': {'term': bobot}, 'vector_b': {'term': bobot}}
    2. Dua dokumen terindeks: {'doc_a': 'doc_id_1', 'doc_b': 'doc_id_2', ...}
    """
    data = request.get_json(silent=True) or {}

    if "vector_a" in data and "vector_b" in data:
        vec_a = data["vector_a"]
        vec_b = data["vector_b"]
        is_valid_a = isinstance(vec_a, dict) and all(
            isinstance(k, str) and isinstance(v, (int, float)) and not isinstance(v, bool)
            for k, v in vec_a.items()
        )
        is_valid_b = isinstance(vec_b, dict) and all(
            isinstance(k, str) and isinstance(v, (int, float)) and not isinstance(v, bool)
            for k, v in vec_b.items()
        )
        if not (is_valid_a and is_valid_b):
            return jsonify({
                "error": "Parameter 'vector_a' dan 'vector_b' harus berupa objek JSON {term: angka}"
            }), 400

        score = RetrievalEngine().cosine_similarity(vec_a, vec_b)
        return jsonify({
            "mode": "vectors",
            "cosine_similarity": score,
        })

    if "doc_a" in data and "doc_b" in data:
        doc_a = data["doc_a"]
        doc_b = data["doc_b"]
        if not isinstance(doc_a, str) or not isinstance(doc_b, str):
            return jsonify({"error": "Parameter 'doc_a' dan 'doc_b' harus berupa string"}), 400

        folder = data.get("folder") or None
        limit, err = _parse_optional_limit(data.get("limit"))
        if err:
            return err

        engine, _, err = _get_retrieval_engine(
            folder=folder,
            limit=limit,
            rebuild=_parse_bool(data.get("rebuild", False)),
            custom_documents=data.get("documents"),
        )
        if err:
            return err

        if doc_a not in engine.tfidf_vectors:
            return jsonify({"error": f"Dokumen '{doc_a}' tidak ditemukan dalam indeks"}), 404
        if doc_b not in engine.tfidf_vectors:
            return jsonify({"error": f"Dokumen '{doc_b}' tidak ditemukan dalam indeks"}), 404

        score = engine.cosine_similarity(
            engine.tfidf_vectors[doc_a],
            engine.tfidf_vectors[doc_b],
        )
        return jsonify({
            "mode": "documents",
            "doc_a": doc_a,
            "doc_b": doc_b,
            "cosine_similarity": score,
        })

    return jsonify({
        "error": "Sertakan ('vector_a' dan 'vector_b') atau ('doc_a' dan 'doc_b') pada body JSON"
    }), 400