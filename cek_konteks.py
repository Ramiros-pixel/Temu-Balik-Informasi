
"""
Modul Retrieval Engine - Bagian A4

Fitur:
- #48 Pembuatan indeks term-document
- #53 TF-IDF + Cosine Similarity dan BM25
- #59 Preprocessing query
- #62 Ranking dokumen berdasarkan skor relevansi
"""

import math
from collections import Counter

from .preprocessor import preprocess_teks


class RetrievalEngine:
    def __init__(self, documents=None):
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
        return hasil["filtering"]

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

        for doc_id, text in self.documents.items():

            hasil = preprocess_teks(text)
            tokens = hasil["filtering"]

            self.doc_tokens[doc_id] = tokens
            self.term_frequency[doc_id] = Counter(tokens)

            total_length += len(tokens)

            for term in set(tokens):
                self.document_frequency[term] = (
                    self.document_frequency.get(term, 0) + 1
                )

        if self.total_documents == 0:
            self.average_doc_length = 0
            return

        self.average_doc_length = (
            total_length / self.total_documents
        )

        # Menghitung IDF TF-IDF
        for term, df in self.document_frequency.items():
            self.idf[term] = (
                math.log(
                    (self.total_documents + 1) / (df + 1)
                ) + 1
            )

        # Membentuk vektor TF-IDF setiap dokumen
        for doc_id, tf_counts in self.term_frequency.items():

            vector = {}
            doc_length = len(self.doc_tokens[doc_id])

            if doc_length == 0:
                self.tfidf_vectors[doc_id] = vector
                continue

            for term, frequency in tf_counts.items():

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

        if not query_vector:
            return []

        results = []

        for doc_id, doc_vector in self.tfidf_vectors.items():

            score = self.cosine_similarity(
                query_vector,
                doc_vector
            )

            if score > 0:
                results.append({
                    "doc_id": doc_id,
                    "score": score
                })

        return self.get_results(results, top_k)

    def search_bm25(self, query, top_k=None, k1=1.5, b=0.75):
        """
        (#53) Retrieval menggunakan algoritma BM25.
        """

        if k1 <= 0:
            raise ValueError("Parameter k1 harus lebih besar dari 0.")

        if not 0 <= b <= 1:
            raise ValueError("Parameter b harus berada antara 0 dan 1.")

        query_tokens = self.preprocess_query(query)

        if not query_tokens:
            return []

        query_counts = Counter(query_tokens)

        # Memeriksa apakah ada kata query di dalam indeks
        if not any(
            term in self.document_frequency
            for term in query_counts
        ):
            return []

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

                if self.average_doc_length > 0:
                    denominator = tf + k1 * (
                        1 - b + b * (
                            doc_length / self.average_doc_length
                        )
                    )
                else:
                    denominator = 0

                if denominator == 0:
                    continue

                term_score = idf * (
                    (tf * (k1 + 1)) / denominator
                )

                score += query_frequency * term_score

            if score > 0:
                results.append({
                    "doc_id": doc_id,
                    "score": score
                })

        return self.get_results(results, top_k)

    @staticmethod
    def get_results(results, top_k=None):
        """
        (#62) Mengurutkan dokumen berdasarkan skor tertinggi.
        """

        if top_k is not None:
            if not isinstance(top_k, int) or top_k < 0:
                raise ValueError(
                    "top_k harus berupa bilangan bulat non-negatif."
                )

        results.sort(
            key=lambda item: item["score"],
            reverse=True
        )

        if top_k is not None:
            results = results[:top_k]

        return results
