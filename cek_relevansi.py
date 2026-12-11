
from app.reader import baca_semua_dokumen
from app.ir_engine.searcher import RetrievalEngine

data = baca_semua_dokumen()

documents = {
    f"DOC{i+1:03d}": item["content"]
    for i, item in enumerate(data)
}

engine = RetrievalEngine(documents)

query = "Artificial Intelligence dan Machine Learning"

hasil_tfidf = engine.search_tfidf(query, top_k=5)
hasil_bm25 = engine.search_bm25(query, top_k=5)

print("\n========== CEK RELEVANSI DOKUMEN ==========")

daftar_id = []
for hasil in hasil_tfidf + hasil_bm25:
    if hasil["doc_id"] not in daftar_id:
        daftar_id.append(hasil["doc_id"])

for doc_id in daftar_id:
    index = int(doc_id[3:]) - 1
    item = data[index]

    print("\n" + "=" * 60)
    print("ID       :", doc_id)
    print("FILE     :", item["filename"])
    print("FORMAT   :", item["format"])
    print("ISI      :")
    print(item["content"][:700].replace("\n", " "))
