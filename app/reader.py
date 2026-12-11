import os, subprocess, tempfile
from pypdf import PdfReader

from docx import Document

EKSTENSI = (".txt", ".pdf", ".doc", ".docx")

def baca_txt(path: str) -> str:
    with open(path, "r", encoding="utf-8-sig") as f:
        return f.read()

def baca_pdf(path):
    try:
        reader = PdfReader(path)
        halaman = []
        for b in reader.pages:
            teks = b.extract_text() or ""
            halaman.append(teks)
        return "\n".join(halaman)
    except Exception as e:
        print("Gagal Membaca PDF:", e)
        return ""

def baca_docx(path):
    doc = Document(path)
    return "\n".join(p.text for p in doc.paragraphs)

def baca_doc(path):
    try:
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(
                ["soffice", "--headless", "--convert-to", "docx", "--outdir", tmp, path],
                check=True,
            )
            nama_docx = os.path.splitext(os.path.basename(path))[0] + ".docx"
            hasil_docx = os.path.join(tmp, nama_docx)
            if os.path.exists(hasil_docx):
                return baca_docx(hasil_docx)
    except Exception as e:
        print("Gagal Membaca DOC:", e)
    return ""


def baca_dokumen(path: str):
    """Membaca satu dokumen sesuai ekstensinya dan mengembalikan (format, isi)."""
    nama_lower = path.lower()
    if nama_lower.endswith(".txt"):
        return "txt", baca_txt(path)
    if nama_lower.endswith(".pdf"):
        return "pdf", baca_pdf(path)
    if nama_lower.endswith(".docx"):
        return "docx", baca_docx(path)
    if nama_lower.endswith(".doc"):
        return "doc", baca_doc(path)
    return None


def baca_semua_dokumen(
    folder_path: str = "data/documents",
    limit: int | None = None,
    subfolder: str | None = None,
) -> list:
    hasil = []
    target_folder = os.path.join(folder_path, subfolder) if subfolder else folder_path
    if not os.path.isdir(target_folder):
        return hasil

    for root, dirs, files in os.walk(target_folder):
        dirs.sort()
        for nama_file in sorted(files):
            full_path = os.path.join(root, nama_file)
            dibaca = baca_dokumen(full_path)
            if dibaca is None:
                continue
            tipe_file, isi = dibaca
            rel_path = os.path.relpath(full_path, folder_path).replace("\\", "/")
            hasil.append({
                "filename": rel_path,
                "format": tipe_file,
                "content": isi,
            })
            if limit is not None and len(hasil) >= limit:
                return hasil
    return hasil


def baca_file(folder):
    if not os.path.isdir(folder):
        return []
    hasil = []
    for root, dirs, files in os.walk(folder):
        dirs.sort()
        for nama_file in sorted(files):
            if nama_file.lower().endswith(EKSTENSI):
                full_path = os.path.join(root, nama_file)
                rel_path = os.path.relpath(full_path, folder).replace("\\", "/")
                hasil.append(rel_path)
    return hasil



if __name__ == "__main__":
    # 1. Jika ingin persis seperti Code 1 (menampilkan daftar nama file di folder "dataset")
    for i, nama in enumerate(baca_file("dataset"), 1):
        print(i, nama)