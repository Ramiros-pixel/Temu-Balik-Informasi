// Typed definitions matching docs/postman_collection.json & app/route.py

export interface ApiErrorResponse {
  error: string;
}

// 1. Documents & Files (A1)
export interface FilesListResponse {
  total: number;
  files: string[];
}

export interface DocumentItem {
  filename: string;
  format: string;
  content: string;
}

export interface DocumentsListResponse {
  total: number;
  documents: DocumentItem[];
}

// 2. Preprocessing Non-Stemming (A2)
export interface PreprocessResult {
  teks_asli: string;
  case_folding: string;
  tokenizing: string[];
  filtering: string[];
  stopword_terhapus: string[];
  jumlah_token_awal: number;
  jumlah_token_akhir: number;
  jumlah_stopword_terhapus: number;
}

export interface PreprocessDocumentEntry {
  filename: string;
  format: string;
  preprocessing: PreprocessResult;
}

export interface PreprocessDocumentsResponse {
  total: number;
  folder: string;
  limit: number | null;
  documents: PreprocessDocumentEntry[];
}

export interface PreprocessSingleDocumentResponse {
  filename: string;
  format: string;
  preprocessing: PreprocessResult;
}

export interface StopwordsResponse {
  total: number;
  stopwords: string[];
}

export interface CaseFoldingResponse {
  teks_asli: string;
  case_folding: string;
}

export interface TokenizingResponse {
  teks_asli: string;
  tokens: string[];
  jumlah_token: number;
}

export interface FilteringResponse {
  tokens_awal: string[];
  tokens_hasil: string[];
  jumlah_token_awal: number;
  jumlah_token_akhir: number;
  jumlah_stopword_terhapus: number;
}

// 3. Stemming Sastrawi (A3)
export interface StemmingPair {
  kata_asal: string;
  kata_dasar: string;
}

export interface TopKataDasarItem {
  kata_dasar: string;
  jumlah: number;
}

export interface StemmingTextResult {
  token_setelah_filtering?: string[];
  tokens?: string[];
  kata_dasar: string[];
  tabel_stemming: StemmingPair[];
  jumlah_kata_dasar_unik: number;
  total_kata_dasar: number;
  top_kata_dasar: TopKataDasarItem[];
  frekuensi_kata_dasar: Record<string, number>;
  save_cache?: boolean;
}

export interface StemmingDocumentEntry {
  filename: string;
  format: string;
  stemming: StemmingTextResult;
}

export interface StemmingDocumentsResponse {
  total: number;
  folder: string;
  limit: number | null;
  documents: StemmingDocumentEntry[];
}

export interface StemmingSingleDocumentResponse {
  filename: string;
  format: string;
  stemming: StemmingTextResult;
}

export interface StemSingleWordResponse {
  kata_asal: string;
  kata_dasar: string;
}

export interface StemDictionariesResponse {
  total_kamus_koreksi: number;
  kamus_koreksi: Record<string, string>;
  total_kata_asing_tetap: number;
  kata_asing_tetap: string[];
  cache_path: string;
  cache_exists: boolean;
}

export interface StemSaveCacheResponse {
  status: string;
  cache_path: string;
  cache_exists: boolean;
}

export interface StemDocumentFrequencyResponse {
  total: number;
  folder: string;
  limit: number | null;
  frequencies: Record<string, Record<string, number>>;
}

export interface StemAccuracyDetail {
  kata: string;
  harapan: string;
  hasil_program: string;
  benar: boolean;
}

export interface StemAccuracyResponse {
  total: number;
  benar: number;
  salah: number;
  akurasi_persen: number;
  detail: StemAccuracyDetail[];
  source: 'default' | 'custom';
}

// 4. Retrieval Engine (A4)
export interface IndexSummaryResponse {
  folder: string;
  limit: number | null;
  total_documents: number;
  total_unique_terms: number;
  average_doc_length: number;
  documents: string[];
  document_frequency?: Record<string, number>;
  idf?: Record<string, number>;
}

export interface PreprocessQueryResponse {
  query: string;
  query_tokens: string[];
  total_tokens: number;
}

export interface SearchResultItem {
  rank: number;
  doc_id: string;
  filename: string;
  format: string | null;
  score: number;
}

export type SearchMethod = 'tfidf' | 'bm25' | 'rrf' | 'all';

export interface SingleSearchResponse {
  method: 'tfidf' | 'bm25' | 'rrf';
  params?: { k1?: number; b?: number; k?: number };
  query: string;
  query_tokens: string[];
  folder: string;
  total_documents: number;
  total_results: number;
  results: SearchResultItem[];
}

export interface AllSearchResponse {
  method: 'all';
  params: { k1: number; b: number; k: number };
  query: string;
  query_tokens: string[];
  folder: string;
  total_documents: number;
  results: {
    tfidf: SearchResultItem[];
    bm25: SearchResultItem[];
    rrf: SearchResultItem[];
  };
}

export interface CosineSimilarityVectorsResponse {
  mode: 'vectors';
  cosine_similarity: number;
}

export interface CosineSimilarityDocumentsResponse {
  mode: 'documents';
  doc_a: string;
  doc_b: string;
  cosine_similarity: number;
}

export type CosineSimilarityResponse =
  | CosineSimilarityVectorsResponse
  | CosineSimilarityDocumentsResponse;
