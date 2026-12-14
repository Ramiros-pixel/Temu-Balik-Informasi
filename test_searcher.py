
from app.ir_engine.searcher import RetrievalEngine

# Dataset sementara untuk pengujian
documents = {
    "DOC001": """
        Artificial Intelligence merupakan teknologi
        kecerdasan buatan yang digunakan dalam machine learning.
    """,

    "DOC002": """
        Machine Learning merupakan bagian dari artificial intelligence
        yang mempelajari pola dari data.
    """,

    "DOC003": """
        Cyber Security merupakan teknologi untuk melindungi
        sistem komputer dari serangan keamanan siber.
    """,

    "DOC004": """
        Deep Learning menggunakan neural network
        untuk mempelajari data dalam jumlah besar.
    """
}

# Membuat mesin retrieval
engine = RetrievalEngine(documents)

query = "Artificial Intelligence dan Machine Learning"

print("\n=== HASIL TF-IDF + COSINE SIMILARITY ===")

hasil_tfidf = engine.search_tfidf(query)

for i, hasil in enumerate(hasil_tfidf, start=1):
    print(
        f"{i}. {hasil['doc_id']} "
        f"| Skor: {hasil['score']:.6f}"
    )

print("\n=== HASIL BM25 ===")

hasil_bm25 = engine.search_bm25(query)

for i, hasil in enumerate(hasil_bm25, start=1):
    print(
        f"{i}. {hasil['doc_id']} "
        f"| Skor: {hasil['score']:.6f}"
    )


print("\n=== HASIL RECIPROCAL RANK FUSION (RRF) ===")

hasil_rrf = engine.search_rrf(query)

for i, hasil in enumerate(hasil_rrf, start=1):
    print(
        f"{i}. {hasil['doc_id']} "
        f"| Skor: {hasil['score']:.6f}"
    )
