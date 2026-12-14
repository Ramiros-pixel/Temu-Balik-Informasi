
import math
from collections import Counter
from app.reader import baca_semua_dokumen
from app.ir_engine.searcher import RetrievalEngine

# Dataset hanya dari 5 kategori
kategori = [
    "cyber_security",
    "iot",
    "kecerdasan_buatan",
    "network",
    "uiux"
]

data = []

for folder in kategori:
    data.extend(baca_semua_dokumen(subfolder=folder))

documents = {
    f"DOC{i+1:03d}": item["content"]
    for i, item in enumerate(data)
}

document_names = {
    f"DOC{i+1:03d}": item["filename"]
    for i, item in enumerate(data)
}

engine = RetrievalEngine(documents)

query = "Artificial Intelligence dan Machine Learning"
query_tokens = engine.preprocess_query(query)
query_counts = Counter(query_tokens)

hasil = engine.search_bm25(query, top_k=5)

print("TOTAL DOKUMEN:", engine.total_documents)
print("QUERY TOKENS:", query_tokens)

print("\n========== DEBUG BM25 ==========")

for rank, result in enumerate(hasil, 1):
    doc_id = result["doc_id"]
    doc_tf = engine.term_frequency[doc_id]
    doc_length = len(engine.doc_tokens[doc_id])

    print("\n" + "=" * 60)
    print("RANKING:", rank)
    print("ID:", doc_id)
    print("FILE:", document_names[doc_id])
    print("SKOR TOTAL:", round(result["score"], 6))
    print("PANJANG DOKUMEN:", doc_length)

    print("\nKONTRIBUSI SETIAP TERM:")

    for term, query_frequency in query_counts.items():
        tf = doc_tf.get(term, 0)

        if tf == 0:
            continue

        df = engine.document_frequency[term]

        idf = math.log(
            1 + (
                engine.total_documents - df + 0.5
            ) / (df + 0.5)
        )

        k1 = 1.5
        b = 0.75

        denominator = tf + k1 * (
            1 - b + b * (
                doc_length / engine.average_doc_length
            )
        )

        contribution = query_frequency * idf * (
            tf * (k1 + 1) / denominator
        )

        print(
            f"Term: {term} | TF: {tf} | DF: {df} "
            f"| IDF: {idf:.4f} "
            f"| Kontribusi: {contribution:.6f}"
        )
