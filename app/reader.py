import os, subprocess, tempfile
from pypdf import PdfReader

from docx import Document

EKSTENSI = (".txt", ".pdf", ".doc", ".docx")

def baca_txt(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def baca_pdf(path):
    try:
        reader =PdfReader(path)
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
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["soffice", "--heasless", "--convert-to", "docx","--outdir", tmp,path], check=True)



def baca_semua_dokumen(folder_path: str = "data/documents") -> list:
    hasil = []
    if not os.path.exists(folder_path):
        return hasil
    for nama_file in os.listdir(folder_path):
        full_path = os.path.join(folder_path, nama_file)
        if nama_file.endswith(".txt"):
            isi = baca_txt(full_path)
            tipe_file = "txt"
        elif nama_file.endswith(".pdf"):
            isi = baca_pdf(full_path)
            tipe_file = "pdf"
        elif nama_file.endswith(".docx"):
            isi = baca_docx(full_path)
            tipe_file = "docx"
        elif nama_file.endswith(".doc"):
            isi = baca_doc(full_path)
            tipe_file = "doc"
        hasil.append({
            "filename": nama_file,
            "format": tipe_file,
            "content": isi,
        })
    return hasil


def baca_file(folder):
    if not os.path.isdir(folder):
        return []
    hasil = []
    for a in sorted(os.listdir(folder)):
        if a.lower().endswith(EKSTENSI):
            hasil.append(a)
    return hasil



if __name__ == "__main__":
    # 1. Jika ingin persis seperti Code 1 (menampilkan daftar nama file di folder "dataset")
    for i, nama in enumerate(baca_file("dataset"), 1):
        print(i, nama)