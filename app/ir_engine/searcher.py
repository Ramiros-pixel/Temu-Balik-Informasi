
"""
Modul Retrieval Engine — Bagian A4

Fitur:
- #48 Pembuatan indeks term-document
- #53 TF-IDF + Cosine Similarity dan BM25
- #59 Preprocessing query
- #62 Ranking dokumen berdasarkan skor relevansi
"""

import math
from collections import Counter

from .preprocessor import preprocess_teks
from .stemming import stem_daftar


class RetrievalEngine:
    def __init__(self, documents=None):
        """
        documents:
            Dictionary dengan format:
            {
                "doc1": "Isi dokumen pertama",
                "doc2": "Isi dokumen kedua"
            }
        """
        self.documents = documents or {}

        self.doc_tokens = {}
        self.term_frequency = {}
        self.document_frequency = {}
        self.idf = {}
        self.tfidf_vectors = {}

        self.total_documents = 0
        self.average_doc_length = 0

        if self.documents:
            self.build_index()

    def preprocess_query(self, query):
        """
        (#59) Preprocessing query menggunakan
        fungsi preprocessing yang sama dengan dokumen.
        """
        hasil = preprocess_teks(query)
        return stem_daftar(hasil["filtering"])

    def build_index(self):
        """
        (#48) Membangun indeks term-document.
        """

        self.total_documents = len(self.documents)

        self.doc_tokens = {}
        self.term_frequency = {}
        self.document_frequency = {}
        self.idf = {}
        self.tfidf_vectors = {}

        total_length = 0

        # Preprocessing seluruh dokumen
        for doc_id, text in self.documents.items():

            hasil = preprocess_teks(text)
            tokens = stem_daftar(hasil["filtering"])

            self.doc_tokens[doc_id] = tokens
            self.term_frequency[doc_id] = Counter(tokens)

            total_length += len(tokens)

            # Menghitung document frequency
            for term in set(tokens):
                self.document_frequency[term] = (
                    self.document_frequency.get(term, 0) + 1
                )

        if self.total_documents == 0:
            self.average_doc_length = 0
            return

        self.average_doc_length = total_length / self.total_documents

        # Menghitung IDF
        for term, df in self.document_frequency.items():
            self.idf[term] = (
                math.log(
                    (self.total_documents + 1) / (df + 1)
                ) + 1
            )

        # Membentuk vektor TF-IDF setiap dokumen
        for doc_id, tf_counts in self.term_frequency.items():

            vector = {}

            for term, frequency in tf_counts.items():

                doc_length = len(self.doc_tokens[doc_id])

                if doc_length == 0:
                    continue

                tf = frequency / doc_length

                vector[term] = tf * self.idf[term]

            self.tfidf_vectors[doc_id] = vector

    def cosine_similarity(self, vector_a, vector_b):
        """
        Menghitung Cosine Similarity antara dua vektor.
        """

        dot_product = sum(
            value * vector_b.get(term, 0)
            for term, value in vector_a.items()
        )

        magnitude_a = math.sqrt(
            sum(value ** 2 for value in vector_a.values())
        )

        magnitude_b = math.sqrt(
            sum(value ** 2 for value in vector_b.values())
        )

        if magnitude_a == 0 or magnitude_b == 0:
            return 0.0

        return dot_product / (magnitude_a * magnitude_b)

    def search_tfidf(self, query, top_k=None):
        """
        (#53) Retrieval menggunakan TF-IDF + Cosine Similarity.
        """

        query_tokens = self.preprocess_query(query)

        if not query_tokens:
            return []

        query_counts = Counter(query_tokens)

        query_vector = {}

        for term, frequency in query_counts.items():

            if term not in self.idf:
                continue

            tf = frequency / len(query_tokens)

            query_vector[term] = tf * self.idf[term]

        results = []

        for doc_id, doc_vector in self.tfidf_vectors.items():

            score = self.cosine_similarity(
                query_vector,
                doc_vector
            )

            results.append({
                "doc_id": doc_id,
                "score": score
            })

        return self.get_results(results, top_k)

    def search_bm25(self, query, top_k=None, k1=1.5, b=0.75):
        """
        (#53) Retrieval menggunakan algoritma BM25.
        """

        query_tokens = self.preprocess_query(query)

        if not query_tokens:
            return []

        query_counts = Counter(query_tokens)

        results = []

        for doc_id, doc_tf in self.term_frequency.items():

            doc_length = len(self.doc_tokens[doc_id])

            score = 0.0

            for term, query_frequency in query_counts.items():

                if term not in self.document_frequency:
                    continue

                tf = doc_tf.get(term, 0)
                df = self.document_frequency[term]

                idf = math.log(
                    1 + (
                        self.total_documents - df + 0.5
                    ) / (df + 0.5)
                )

                denominator = tf + k1 * (
                    1 - b + b * (
                        doc_length / self.average_doc_length
                    )
                ) if self.average_doc_length > 0 else 0

                if denominator == 0:
                    continue

                term_score = idf * (
                    (tf * (k1 + 1)) / denominator
                )

                score += query_frequency * term_score

            results.append({
                "doc_id": doc_id,
                "score": score
            })

        return self.get_results(results, top_k)


    def search_rrf(self, query, top_k=None, k=60):
        """
        Menggabungkan ranking TF-IDF + Cosine Similarity
        dan BM25 menggunakan Reciprocal Rank Fusion (RRF).
        """

        # Mengambil hasil ranking dari kedua algoritma
        tfidf_results = self.search_tfidf(query)
        bm25_results = self.search_bm25(query)

        # Menampung skor gabungan setiap dokumen
        rrf_scores = {}

        # Menghitung kontribusi ranking TF-IDF
        rank_tfidf = 1

        for result in tfidf_results:

            # Mengabaikan dokumen yang tidak relevan
            if result["score"] <= 0:
                continue

            doc_id = result["doc_id"]

            score = 1 / (k + rank_tfidf)

            rrf_scores[doc_id] = (
                rrf_scores.get(doc_id, 0) + score
            )

            rank_tfidf += 1

        # Menghitung kontribusi ranking BM25
        rank_bm25 = 1

        for result in bm25_results:

            # Mengabaikan dokumen yang tidak relevan
            if result["score"] <= 0:
                continue

            doc_id = result["doc_id"]

            score = 1 / (k + rank_bm25)

            rrf_scores[doc_id] = (
                rrf_scores.get(doc_id, 0) + score
            )

            rank_bm25 += 1

        # Membentuk hasil ranking gabungan
        results = [
            {
                "doc_id": doc_id,
                "score": score
            }
            for doc_id, score in rrf_scores.items()
        ]

        # Mengurutkan berdasarkan skor RRF tertinggi
        return self.get_results(results, top_k)


    @staticmethod
    def get_results(results, top_k=None):
        """
        (#62) Mengurutkan dokumen berdasarkan skor tertinggi.
        """

        results.sort(
            key=lambda item: item["score"],
            reverse=True
        )

        if top_k is not None:
            results = results[:top_k]

        return results
