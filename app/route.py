import os
from flask import Blueprint, jsonify
from .reader import baca_txt, baca_semua_dokumen, baca_file

appw = Blueprint("main", __name__)
DOC_FOLDER = "data/documents"


@appw.route("/api/files", methods=["GET"])
def get_format_file():
    daftar_file  = baca_file(DOC_FOLDER)
    return jsonify({
        "total": len(daftar_file),
        "files": daftar_file})
    

@appw.route("/api/documents", methods=["GET"])
def get_all_documents():
    dokumen = baca_semua_dokumen(DOC_FOLDER)
    return jsonify({
        "total": len(dokumen),
        "documents": dokumen
    })

@appw.route("/api/documents/<filename>", methods=["GET"])
def get_single_document(filename):
    filepath = os.path.join(DOC_FOLDER, filename)
    
    if not os.path.exists(filepath):
        return jsonify({"error": f"File '{filename}' tidak ditemukan"}), 404

    isi_teks = baca_txt(filepath)
    return jsonify({
        "filename": filename,
        "content": isi_teks
    })