```text
folder_utama/
├── app/
│   ├── __init__.py          # Inisialisasi aplikasi Flask (Application Factory)
│   ├── routes.py            # Endpoint API (/search, /index, dll.)
│   └── ir_engine/           # Inti algoritma Temu Balik Informasi
│       ├── __init__.py
│       ├── preprocessor.py  # Case folding, tokenizing, stopword, stemming
│       └── searcher.py      # Pembobotan TF-IDF & Cosine Similarity
├── data/
│   ├── documents/           # Folder penyimpanan dokumen mentah (.txt / .pdf)
│   └── index_cache/         # Menyimpan hasil vektor/model (.pkl) agar tidak hitung ulang
├── venv/                    # Virtual environment Python
├── requirements.txt         # Daftar library yang dibutuhkan
└── run.py                   # Titik masuk utama untuk menjalankan server
```

Progres terdapat function reader.py yang memuat pembacaan format file dan isi file
untuk pembuatan function isi file ada di branch a1/funcbaca