from app.ir_engine.searcher import RetrievalEngine

documents = {
    "DOC001": "Artificial Intelligence",
    "DOC002": "",
    "DOC003": "Machine Learning"
}

engine = RetrievalEngine(documents)

print("=== TEST QUERY KOSONG ===")
print(engine.search_tfidf(""))
print(engine.search_bm25(""))

print("\n=== TEST QUERY STOPWORD ===")
print(engine.search_tfidf("dan yang di"))
print(engine.search_bm25("dan yang di"))

print("\n=== TEST QUERY NORMAL ===")
print(engine.search_tfidf("Machine Learning"))
print(engine.search_bm25("Machine Learning"))