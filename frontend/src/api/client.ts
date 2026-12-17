import type {
  AllSearchResponse,
  CaseFoldingResponse,
  CosineSimilarityResponse,
  DocumentItem,
  DocumentsListResponse,
  FilesListResponse,
  FilteringResponse,
  IndexSummaryResponse,
  PreprocessDocumentsResponse,
  PreprocessQueryResponse,
  PreprocessResult,
  PreprocessSingleDocumentResponse,
  SingleSearchResponse,
  StemAccuracyResponse,
  StemDictionariesResponse,
  StemDocumentFrequencyResponse,
  StemSaveCacheResponse,
  StemSingleWordResponse,
  StemmingDocumentsResponse,
  StemmingSingleDocumentResponse,
  StemmingTextResult,
  StopwordsResponse,
  TokenizingResponse,
} from '../types/api';

const STORAGE_KEY = 'tbi_api_base_url';

export function getApiBaseUrl(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setApiBaseUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  try {
    if (!cleaned) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, cleaned);
    }
  } catch {
    // ignore storage errors
  }
}

function encodeDocPath(filename: string): string {
  return filename
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const errMsg =
      (data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : null) || `HTTP ${res.status} ${res.statusText}`;
    throw new ApiError(errMsg, res.status);
  }

  return data as T;
}

export const api = {
  // 1. Documents & Files (A1)
  getFiles: () => request<FilesListResponse>('/api/files'),

  getDocuments: (params?: { folder?: string; limit?: number }) =>
    request<DocumentsListResponse>(
      `/api/documents${buildQuery({ folder: params?.folder, limit: params?.limit })}`
    ),

  getSingleDocument: (filename: string) =>
    request<DocumentItem>(`/api/documents/${encodeDocPath(filename)}`),

  // 2. Preprocessing Non-Stemming (A2)
  preprocessTextGet: (text: string) =>
    request<PreprocessResult>(`/api/preprocess${buildQuery({ text })}`),

  preprocessTextPost: (text: string) =>
    request<PreprocessResult>('/api/preprocess', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  preprocessDocuments: (params?: { folder?: string; limit?: number }) =>
    request<PreprocessDocumentsResponse>(
      `/api/preprocess/documents${buildQuery({
        folder: params?.folder,
        limit: params?.limit ?? 5,
      })}`
    ),

  preprocessSingleDocument: (filename: string) =>
    request<PreprocessSingleDocumentResponse>(
      `/api/preprocess/documents/${encodeDocPath(filename)}`
    ),

  getStopwords: () => request<StopwordsResponse>('/api/preprocess/stopwords'),

  runCaseFolding: (text: string) =>
    request<CaseFoldingResponse>('/api/preprocess/case-folding', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  runTokenizing: (text: string) =>
    request<TokenizingResponse>('/api/preprocess/tokenizing', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  runFiltering: (tokens: string[], stopwords?: string[]) =>
    request<FilteringResponse>('/api/preprocess/filtering', {
      method: 'POST',
      body: JSON.stringify(
        stopwords && stopwords.length > 0 ? { tokens, stopwords } : { tokens }
      ),
    }),

  // 3. Stemming Sastrawi (A3)
  stemText: (text: string, top = 10) =>
    request<StemmingTextResult>('/api/stemming', {
      method: 'POST',
      body: JSON.stringify({ text, top }),
    }),

  stemDocuments: (params?: { folder?: string; limit?: number; top?: number }) =>
    request<StemmingDocumentsResponse>(
      `/api/stemming/documents${buildQuery({
        folder: params?.folder,
        limit: params?.limit ?? 5,
        top: params?.top ?? 10,
      })}`
    ),

  stemSingleDocument: (filename: string, top = 10) =>
    request<StemmingSingleDocumentResponse>(
      `/api/stemming/documents/${encodeDocPath(filename)}${buildQuery({ top })}`
    ),

  stemWord: (word: string) =>
    request<StemSingleWordResponse>(`/api/stemming/word${buildQuery({ word })}`),

  stemTokens: (tokens: string[], top = 10, save_cache = true) =>
    request<StemmingTextResult>('/api/stemming/tokens', {
      method: 'POST',
      body: JSON.stringify({ tokens, top, save_cache }),
    }),

  getStemDictionaries: () =>
    request<StemDictionariesResponse>('/api/stemming/dictionaries'),

  saveStemCache: () =>
    request<StemSaveCacheResponse>('/api/stemming/cache/save', {
      method: 'POST',
    }),

  getStemDocumentFrequency: (params?: { folder?: string; limit?: number }) =>
    request<StemDocumentFrequencyResponse>(
      `/api/stemming/documents/frequency${buildQuery({
        folder: params?.folder,
        limit: params?.limit ?? 5,
      })}`
    ),

  getStemAccuracy: () =>
    request<StemAccuracyResponse>('/api/stemming/accuracy'),

  testCustomStemAccuracy: (
    samples: Array<[string, string] | { kata: string; harapan: string }>
  ) =>
    request<StemAccuracyResponse>('/api/stemming/accuracy', {
      method: 'POST',
      body: JSON.stringify({ samples }),
    }),

  // 4. Retrieval Engine (A4)
  getIndex: (params?: {
    rebuild?: boolean;
    include_terms?: boolean;
    folder?: string;
    limit?: number;
  }) =>
    request<IndexSummaryResponse>(
      `/api/index${buildQuery({
        rebuild: params?.rebuild,
        include_terms: params?.include_terms,
        folder: params?.folder,
        limit: params?.limit,
      })}`
    ),

  buildIndex: (payload: {
    include_terms?: boolean;
    folder?: string;
    limit?: number;
    documents?: Record<string, string>;
  }) =>
    request<IndexSummaryResponse>('/api/index', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  preprocessQuery: (query: string) =>
    request<PreprocessQueryResponse>(
      `/api/search/preprocess-query${buildQuery({ query })}`
    ),

  searchTfidfGet: (params: { query: string; top_k?: number; folder?: string; limit?: number }) =>
    request<SingleSearchResponse>(
      `/api/search/tfidf${buildQuery({
        query: params.query,
        top_k: params.top_k,
        folder: params.folder,
        limit: params.limit,
      })}`
    ),

  searchTfidfPost: (payload: {
    query: string;
    top_k?: number;
    folder?: string;
    limit?: number;
    documents?: Record<string, string>;
  }) =>
    request<SingleSearchResponse>('/api/search/tfidf', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  searchBm25Post: (payload: {
    query: string;
    top_k?: number;
    k1?: number;
    b?: number;
    folder?: string;
    limit?: number;
    documents?: Record<string, string>;
  }) =>
    request<SingleSearchResponse>('/api/search/bm25', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  searchRrfPost: (payload: {
    query: string;
    top_k?: number;
    k?: number;
    folder?: string;
    limit?: number;
    documents?: Record<string, string>;
  }) =>
    request<SingleSearchResponse>('/api/search/rrf', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  searchUnified: (payload: {
    query: string;
    method: 'tfidf' | 'bm25' | 'rrf' | 'all';
    top_k?: number;
    k1?: number;
    b?: number;
    k?: number;
    folder?: string;
    limit?: number;
    rebuild?: boolean;
    documents?: Record<string, string>;
  }) =>
    request<SingleSearchResponse | AllSearchResponse>('/api/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  computeCosineSimilarity: (
    payload:
      | { vector_a: Record<string, number>; vector_b: Record<string, number> }
      | {
          doc_a: string;
          doc_b: string;
          folder?: string;
          limit?: number;
          rebuild?: boolean;
          documents?: Record<string, string>;
        }
  ) =>
    request<CosineSimilarityResponse>('/api/search/cosine-similarity', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
