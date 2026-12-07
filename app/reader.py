import os

def baca_txt(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()

def baca_semua_dokumen(folder_path: str = "data/documents") -> list:
    hasil = []
    if not os.path.exists(folder_path):
        return hasil

    for nama_file in os.listdir(folder_path):
        if nama_file.endswith(".txt"):
            full_path = os.path.join(folder_path, nama_file)
            isi = baca_txt(full_path)
            hasil.append({
                "filename": nama_file,
                "content": isi
            })
    return hasil