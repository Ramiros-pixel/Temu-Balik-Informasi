import os
from flask import Blueprint, jsonify, request
from .reader import baca_dokumen, baca_semua_dokumen, baca_file
from .ir_engine.preprocessor import preprocess_teks
from .ir_engine.stemming import proses_stemming_teks

appw = Blueprint("main", __name__)
DOC_FOLDER = "data/documents"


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
    else:
        teks = request.args.get("text") or request.args.get("teks") or ""

    if not teks.strip():
        return jsonify({
            "error": "Parameter 'text' wajib diisi (via query ?text=... atau JSON {'text': '...'})"
        }), 400

    return jsonify(preprocess_teks(teks))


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