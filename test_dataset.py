
from app.reader import baca_semua_dokumen
from app.ir_engine.searcher import RetrievalEngine

# Hanya membaca dokumen dari 5 folder kategori
kategori = [
    "cyber_security",
    "iot",
    "kecerdasan_buatan",
    "network",
    "uiux"
]

data = []

for folder in kategori:
    data.extend(
        baca_semua_dokumen(subfolder=folder)
    )

documents = {}
document_names = {}

for i, item in enumerate(data):
    doc_id = f"DOC{i+1:03d}"
    documents[doc_id] = item["content"]
    document_names[doc_id] = item["filename"]

engine = RetrievalEngine(documents)

query = "Artificial Intelligence dan Machine Learning"

print("\n=== INFORMASI INDEX ===")
print("Total dokumen:", engine.total_documents)
print("Total term unik:", len(engine.document_frequency))
print("Rata-rata panjang dokumen:", round(engine.average_doc_length, 2))

print("\n=== TF-IDF + COSINE SIMILARITY ===")
for i, hasil in enumerate(engine.search_tfidf(query, top_k=5), 1):
    doc_id = hasil["doc_id"]
    print(f"\n{i}. {doc_id}")
    print("Nama:", document_names[doc_id])
    print("Skor:", round(hasil["score"], 6))

print("\n=== BM25 ===")
for i, hasil in enumerate(engine.search_bm25(query, top_k=5), 1):
    doc_id = hasil["doc_id"]
    print(f"\n{i}. {doc_id}")
    print("Nama:", document_names[doc_id])
    print("Skor:", round(hasil["score"], 6))
print("\n=== RECIPROCAL RANK FUSION (RRF) ===")

for i, hasil in enumerate(engine.search_rrf(query, top_k=10), 1):
    doc_id = hasil["doc_id"]

    print(f"\n{i}. {doc_id}")
    print("Nama:", document_names[doc_id])
    print("Skor:", round(hasil["score"], 6))