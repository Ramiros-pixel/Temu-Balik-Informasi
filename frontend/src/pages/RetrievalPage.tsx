import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../api/client';
import type {
  AllSearchResponse,
  CosineSimilarityResponse,
  IndexSummaryResponse,
  PreprocessQueryResponse,
  SearchMethod,
  SearchResultItem,
  SingleSearchResponse,
} from '../types/api';
import {
  ErrorBanner,
  FormatBadge,
  LoadingState,
  MetricStrip,
  PageHeader,
  Section,
  SectionHeader,
  TokenChips,
  UnderlineTabs,
} from '../components/ui';

const DEFAULT_CUSTOM_DOCS: Record<string, string> = {
  DOC001:
    'Artificial Intelligence merupakan teknologi kecerdasan buatan yang digunakan dalam machine learning.',
  DOC002:
    'Machine Learning merupakan bagian dari artificial intelligence yang mempelajari pola dari data.',
  DOC003:
    'Cyber Security merupakan teknologi untuk melindungi sistem komputer dari serangan keamanan siber.',
  DOC004:
    'Deep Learning menggunakan neural network untuk mempelajari data dalam jumlah besar.',
};

interface Props {
  files: string[];
  folders: string[];
  onInspectDocument: (filename: string, inlineContent?: string) => void;
}

type SubTab = 'search' | 'index' | 'cosine';

const PAGE_SIZE = 50;

function mergeRemainingFiles(
  results: SearchResultItem[],
  allFiles: string[]
): SearchResultItem[] {
  const seen = new Set(results.map((r) => r.filename));
  const merged = [...results];
  for (const file of allFiles) {
    if (!seen.has(file)) {
      const ext = file.split('.').pop()?.toLowerCase() || null;
      merged.push({
        rank: merged.length + 1,
        doc_id: file,
        filename: file,
        format: ext,
        score: 0,
      });
    }
  }
  return merged;
}

export function RetrievalPage({ files, folders, onInspectDocument }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('search');

  const [query, setQuery] = useState('Artificial Intelligence dan Machine Learning');
  const [method, setMethod] = useState<SearchMethod>('all');
  const [activeCompareMethod, setActiveCompareMethod] = useState<'rrf' | 'tfidf' | 'bm25'>('rrf');
  const [sourceMode, setSourceMode] = useState<'dataset' | 'custom'>('dataset');
  const [folder, setFolder] = useState('');
  const [limit, setLimit] = useState('');
  const [topK, setTopK] = useState(5);
  const [k1, setK1] = useState(1.5);
  const [b, setB] = useState(0.75);
  const [kRrf, setKRrf] = useState(60);
  const [customDocsJson, setCustomDocsJson] = useState(
    JSON.stringify(DEFAULT_CUSTOM_DOCS, null, 2)
  );
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [allFilesList, setAllFilesList] = useState<string[]>(files);
  const [resultFilter, setResultFilter] = useState('');
  const [page, setPage] = useState(1);

  const [queryPrep, setQueryPrep] = useState<PreprocessQueryResponse | null>(null);
  const [searchResult, setSearchResult] = useState<
    SingleSearchResponse | AllSearchResponse | null
  >(null);
  const [lastTopK, setLastTopK] = useState<number>(5);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Index explorer
  const [indexData, setIndexData] = useState<IndexSummaryResponse | null>(null);
  const [indexLoading, setIndexLoading] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [termSearch, setTermSearch] = useState('');

  // Cosine similarity
  const [cosMode, setCosMode] = useState<'documents' | 'vectors'>('documents');
  const [docA, setDocA] = useState('DOC001');
  const [docB, setDocB] = useState('DOC002');
  const [cosCustomDocs, setCosCustomDocs] = useState(true);
  const [vectorAJson, setVectorAJson] = useState(
    JSON.stringify({ artificial: 0.8, learning: 0.6 }, null, 2)
  );
  const [vectorBJson, setVectorBJson] = useState(
    JSON.stringify({ artificial: 0.8, learning: 0.6 }, null, 2)
  );
  const [cosResult, setCosResult] = useState<CosineSimilarityResponse | null>(null);
  const [cosLoading, setCosLoading] = useState(false);
  const [cosError, setCosError] = useState<string | null>(null);

  useEffect(() => {
    if (files.length > 0 && allFilesList.length === 0) {
      setAllFilesList(files);
    }
  }, [files, allFilesList.length]);

  const parsedCustomDocs = useMemo(() => {
    try {
      const parsed = JSON.parse(customDocsJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
      return null;
    } catch {
      return null;
    }
  }, [customDocsJson]);

  const scopedFiles = useMemo(() => {
    const source = allFilesList.length > 0 ? allFilesList : files;
    if (!folder) return source;
    return source.filter((f) => f.startsWith(`${folder}/`));
  }, [allFilesList, files, folder]);

  async function handlePreprocessQueryOnly() {
    if (!query.trim()) return;
    setSearchError(null);
    try {
      setQueryPrep(await api.preprocessQuery(query));
    } catch (err) {
      setSearchError((err as Error).message);
    }
  }

  async function executeSearch(overrides?: {
    topK?: number;
    method?: SearchMethod;
    folder?: string;
    sourceMode?: 'dataset' | 'custom';
  }) {
    const effectiveTopK = overrides?.topK !== undefined ? overrides.topK : topK;
    const effectiveMethod = overrides?.method !== undefined ? overrides.method : method;
    const effectiveFolder = overrides?.folder !== undefined ? overrides.folder : folder;
    const effectiveSourceMode =
      overrides?.sourceMode !== undefined ? overrides.sourceMode : sourceMode;

    setSearchError(null);
    if (!query.trim()) {
      setSearchError('Masukkan query pencarian terlebih dahulu.');
      return;
    }

    let docsPayload: Record<string, string> | undefined;
    if (effectiveSourceMode === 'custom') {
      if (!parsedCustomDocs) {
        setSearchError('Format JSON Custom Documents tidak valid.');
        return;
      }
      docsPayload = parsedCustomDocs;
    }

    setSearching(true);
    setResultFilter('');
    setPage(1);
    try {
      const shouldFetchFiles = effectiveSourceMode === 'dataset' && effectiveTopK === 0;
      const [prepRes, searchRes, filesRes] = await Promise.all([
        api.preprocessQuery(query),
        api.searchUnified({
          query,
          method: effectiveMethod,
          top_k: effectiveTopK,
          k1,
          b,
          k: kRrf,
          folder: effectiveSourceMode === 'dataset' && effectiveFolder ? effectiveFolder : undefined,
          limit: effectiveSourceMode === 'dataset' && limit ? Number(limit) : undefined,
          documents: docsPayload,
        }),
        shouldFetchFiles ? api.getFiles() : Promise.resolve(null),
      ]);

      let activeFiles = allFilesList.length > 0 ? allFilesList : files;
      if (filesRes) {
        activeFiles = filesRes.files;
        setAllFilesList(filesRes.files);
      }

      // Saat mode "Tampilkan Semua" (top_k = 0) tanpa limit, pastikan semua file dari /api/files (atau custom JSON) ikut tampil
      let finalSearchRes = searchRes;
      if (effectiveTopK === 0) {
        const targetPool =
          effectiveSourceMode === 'custom' && docsPayload
            ? Object.keys(docsPayload)
            : !limit
            ? effectiveFolder
              ? activeFiles.filter((f) => f.startsWith(`${effectiveFolder}/`))
              : activeFiles
            : null;

        if (targetPool) {
          if (finalSearchRes.method === 'all') {
            finalSearchRes = {
              ...finalSearchRes,
              results: {
                tfidf: mergeRemainingFiles(finalSearchRes.results.tfidf, targetPool),
                bm25: mergeRemainingFiles(finalSearchRes.results.bm25, targetPool),
                rrf: mergeRemainingFiles(finalSearchRes.results.rrf, targetPool),
              },
            };
          } else {
            const merged = mergeRemainingFiles(finalSearchRes.results, targetPool);
            finalSearchRes = {
              ...finalSearchRes,
              total_results: merged.length,
              results: merged,
            };
          }
        }
      }

      setQueryPrep(prepRes);
      setSearchResult(finalSearchRes);
      setLastTopK(effectiveTopK);
    } catch (err) {
      setSearchError((err as Error).message);
    } finally {
      setSearching(false);
    }
  }

  function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    executeSearch();
  }

  function handleToggleShowAll() {
    const nextTopK = lastTopK === 0 ? 5 : 0;
    setTopK(nextTopK);
    executeSearch({ topK: nextTopK });
  }

  async function loadIndex(rebuild = false) {
    setIndexError(null);
    setIndexLoading(true);
    try {
      if (sourceMode === 'custom') {
        if (!parsedCustomDocs) throw new Error('Format JSON Custom Documents tidak valid.');
        setIndexData(await api.buildIndex({ include_terms: true, documents: parsedCustomDocs }));
      } else {
        setIndexData(
          await api.getIndex({
            rebuild,
            include_terms: true,
            folder: folder || undefined,
            limit: limit ? Number(limit) : undefined,
          })
        );
      }
    } catch (err) {
      setIndexError((err as Error).message);
    } finally {
      setIndexLoading(false);
    }
  }

  useEffect(() => {
    if (subTab === 'index' && !indexData && !indexLoading) {
      loadIndex(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab]);

  async function handleComputeCosine(e: React.FormEvent) {
    e.preventDefault();
    setCosError(null);
    setCosLoading(true);
    try {
      if (cosMode === 'vectors') {
        const vecA = JSON.parse(vectorAJson);
        const vecB = JSON.parse(vectorBJson);
        setCosResult(await api.computeCosineSimilarity({ vector_a: vecA, vector_b: vecB }));
      } else if (cosCustomDocs) {
        if (!parsedCustomDocs) throw new Error('Format JSON Custom Documents tidak valid.');
        setCosResult(
          await api.computeCosineSimilarity({ doc_a: docA, doc_b: docB, documents: parsedCustomDocs })
        );
      } else {
        setCosResult(
          await api.computeCosineSimilarity({
            doc_a: docA,
            doc_b: docB,
            folder: folder || undefined,
            limit: limit ? Number(limit) : undefined,
          })
        );
      }
    } catch (err) {
      setCosError((err as Error).message);
    } finally {
      setCosLoading(false);
    }
  }

  const termEntries = useMemo(() => {
    if (!indexData?.document_frequency) return [];
    const q = termSearch.trim().toLowerCase();
    return Object.entries(indexData.document_frequency)
      .filter(([term]) => !q || term.toLowerCase().includes(q))
      .sort((a, b) => b[1] - a[1]);
  }, [indexData, termSearch]);

  function renderResultTable(items: SearchResultItem[]) {
    if (items.length === 0) {
      return (
        <div className="p-8 text-xs text-zinc-400 text-center">
          Tidak ada dokumen yang cocok dengan query.
        </div>
      );
    }

    const q = resultFilter.trim().toLowerCase();
    const filtered = q
      ? items.filter((item) => item.filename.toLowerCase().includes(q))
      : items;

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const paged =
      filtered.length > PAGE_SIZE
        ? filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
        : filtered;

    return (
      <div>
        {items.length > 15 && (
          <div className="px-4 py-2.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 bg-white">
            <input
              type="text"
              value={resultFilter}
              onChange={(e) => {
                setResultFilter(e.target.value);
                setPage(1);
              }}
              placeholder={`Filter dari ${items.length} dokumen...`}
              className="px-2.5 py-1 text-xs border border-zinc-300 rounded-md w-64 focus:outline-none focus:border-zinc-900"
            />
            {filtered.length > PAGE_SIZE && (
              <div className="flex items-center gap-2 text-xs text-zinc-600 font-mono">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2 py-1 border border-zinc-300 rounded disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span>
                  Hal {currentPage}/{totalPages} ({filtered.length} dok)
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2 py-1 border border-zinc-300 rounded disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200">
              <tr>
                <th className="text-left px-4 py-2.5 font-medium w-12">#</th>
                <th className="text-left px-4 py-2.5 font-medium">Dokumen</th>
                <th className="text-right px-4 py-2.5 font-medium w-32">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {paged.map((item) => {
                const inlineText =
                  sourceMode === 'custom' && parsedCustomDocs
                    ? parsedCustomDocs[item.doc_id]
                    : undefined;

                return (
                  <tr
                    key={item.doc_id}
                    onClick={() => onInspectDocument(item.filename, inlineText)}
                    className="hover:bg-zinc-50 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono text-zinc-400">{item.rank}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-zinc-900 hover:underline">
                          {item.filename}
                        </span>
                        <FormatBadge format={item.format} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-zinc-900">
                      {item.score.toFixed(6)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const allLabelCount =
    sourceMode === 'custom' && parsedCustomDocs
      ? Object.keys(parsedCustomDocs).length
      : scopedFiles.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pencarian & Kemiripan Dokumen"
        right={
          <UnderlineTabs
            value={subTab}
            onChange={setSubTab}
            tabs={[
              { id: 'search', label: 'Pencarian' },
              { id: 'index', label: 'Indeks & IDF' },
              { id: 'cosine', label: 'Cosine Similarity' },
            ]}
          />
        }
      />

      {subTab === 'search' && (
        <div className="space-y-5">
          <form onSubmit={handleSearch} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Masukkan query..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-zinc-300 rounded-md focus:outline-none focus:border-zinc-900"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="px-5 py-2 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 rounded-md cursor-pointer shrink-0"
              >
                {searching ? 'Mencari...' : 'Cari'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={method}
                  onChange={(e) => {
                    const nextMethod = e.target.value as SearchMethod;
                    setMethod(nextMethod);
                    if (searchResult && query.trim()) {
                      executeSearch({ method: nextMethod });
                    }
                  }}
                  className="px-2.5 py-1.5 border border-zinc-300 rounded-md bg-white text-zinc-700"
                >
                  <option value="all">Semua Metode (TF-IDF, BM25, RRF)</option>
                  <option value="rrf">RRF</option>
                  <option value="tfidf">TF-IDF</option>
                  <option value="bm25">BM25</option>
                </select>

                <select
                  value={sourceMode}
                  onChange={(e) => {
                    const nextSource = e.target.value as 'dataset' | 'custom';
                    setSourceMode(nextSource);
                    if (searchResult && query.trim()) {
                      executeSearch({ sourceMode: nextSource });
                    }
                  }}
                  className="px-2.5 py-1.5 border border-zinc-300 rounded-md bg-white text-zinc-700"
                >
                  <option value="dataset">Dataset Folder</option>
                  <option value="custom">Custom JSON</option>
                </select>

                {sourceMode === 'dataset' && (
                  <select
                    value={folder}
                    onChange={(e) => {
                      const nextFolder = e.target.value;
                      setFolder(nextFolder);
                      if (searchResult && query.trim()) {
                        executeSearch({ folder: nextFolder });
                      }
                    }}
                    className="px-2.5 py-1.5 border border-zinc-300 rounded-md bg-white text-zinc-700"
                  >
                    <option value="">Semua Folder</option>
                    {folders.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={[0, 5, 10, 25, 50].includes(topK) ? String(topK) : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      const nextTopK = Number(e.target.value);
                      setTopK(nextTopK);
                      if (searchResult && query.trim()) {
                        executeSearch({ topK: nextTopK });
                      }
                    }
                  }}
                  className="px-2.5 py-1.5 border border-zinc-300 rounded-md bg-white text-zinc-700"
                >
                  <option value="5">5 Teratas</option>
                  <option value="10">10 Teratas</option>
                  <option value="25">25 Teratas</option>
                  <option value="50">50 Teratas</option>
                  <option value="0">
                    Tampilkan Semua{allLabelCount > 0 ? ` (${allLabelCount})` : ''}
                  </option>
                  {![0, 5, 10, 25, 50].includes(topK) && (
                    <option value="custom">{topK} Teratas (kustom)</option>
                  )}
                </select>
              </div>

              <div className="flex items-center gap-4 text-zinc-600">
                <button
                  type="button"
                  onClick={handlePreprocessQueryOnly}
                  className="hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
                >
                  Preprocess query
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  className="inline-flex items-center gap-1 hover:text-zinc-900 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Parameter
                </button>
              </div>
            </div>

            {showAdvanced && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 bg-zinc-50 border border-zinc-200 rounded-md">
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">
                    top_k (0 = semua)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={topK}
                    onChange={(e) => setTopK(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1 text-xs font-mono border border-zinc-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">BM25 k1</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0.1}
                    value={k1}
                    onChange={(e) => setK1(Number(e.target.value))}
                    className="w-full px-2.5 py-1 text-xs font-mono border border-zinc-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">BM25 b</label>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    max={1}
                    value={b}
                    onChange={(e) => setB(Number(e.target.value))}
                    className="w-full px-2.5 py-1 text-xs font-mono border border-zinc-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">RRF k</label>
                  <input
                    type="number"
                    min={1}
                    value={kRrf}
                    onChange={(e) => setKRrf(Number(e.target.value))}
                    className="w-full px-2.5 py-1 text-xs font-mono border border-zinc-300 rounded bg-white"
                  />
                </div>
                {sourceMode === 'dataset' && (
                  <div>
                    <label className="block text-[11px] text-zinc-500 mb-1">Limit</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Semua"
                      value={limit}
                      onChange={(e) => setLimit(e.target.value)}
                      className="w-full px-2.5 py-1 text-xs font-mono border border-zinc-300 rounded bg-white"
                    />
                  </div>
                )}
              </div>
            )}

            {sourceMode === 'custom' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Custom Documents JSON</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomDocsJson(JSON.stringify(DEFAULT_CUSTOM_DOCS, null, 2))
                    }
                    className="text-zinc-600 hover:text-zinc-900 underline cursor-pointer"
                  >
                    Reset contoh
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={customDocsJson}
                  onChange={(e) => setCustomDocsJson(e.target.value)}
                  className="w-full p-3 text-xs font-mono border border-zinc-300 rounded-md bg-zinc-50"
                />
              </div>
            )}
          </form>

          <ErrorBanner message={searchError} onDismiss={() => setSearchError(null)} />

          {queryPrep && (
            <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-y border-zinc-100 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-zinc-500">Token query:</span>
                <TokenChips tokens={queryPrep.query_tokens} />
              </div>
              {searchResult && (
                <span className="font-mono text-zinc-400">
                  {searchResult.total_documents} dokumen diindeks
                </span>
              )}
            </div>
          )}

          {searching && <LoadingState label="Menghitung kemiripan..." />}

          {!searching && searchResult && searchResult.method === 'all' && (
            <Section>
              <div className="px-4 pt-3 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50/70">
                <UnderlineTabs
                  value={activeCompareMethod}
                  onChange={(tab) => {
                    setActiveCompareMethod(tab);
                    setPage(1);
                  }}
                  tabs={[
                    { id: 'rrf', label: `RRF (${searchResult.results.rrf.length})` },
                    { id: 'tfidf', label: `TF-IDF (${searchResult.results.tfidf.length})` },
                    { id: 'bm25', label: `BM25 (${searchResult.results.bm25.length})` },
                  ]}
                />
                <div className="flex items-center gap-3 pb-2 text-[11px]">
                  <span className="text-zinc-400 hidden sm:inline">
                    Klik baris untuk membaca dokumen
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleShowAll}
                    className="font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
                  >
                    {lastTopK === 0
                      ? 'Ringkas ke 5 teratas'
                      : `Tampilkan semua (${allLabelCount > 0 ? allLabelCount : searchResult.total_documents})`}
                  </button>
                </div>
              </div>
              {renderResultTable(searchResult.results[activeCompareMethod])}
            </Section>
          )}

          {!searching && searchResult && searchResult.method !== 'all' && (
            <Section>
              <SectionHeader
                title={`Hasil (${searchResult.method.toUpperCase()} · ${searchResult.results.length})`}
                subtitle="Klik baris untuk membaca dokumen"
                action={
                  <button
                    type="button"
                    onClick={handleToggleShowAll}
                    className="text-xs font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
                  >
                    {lastTopK === 0
                      ? 'Ringkas ke 5 teratas'
                      : `Tampilkan semua (${allLabelCount > 0 ? allLabelCount : searchResult.total_documents})`}
                  </button>
                }
              />
              {renderResultTable(searchResult.results)}
            </Section>
          )}
        </div>
      )}

      {subTab === 'index' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {sourceMode === 'dataset' && (
                <select
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-zinc-300 rounded-md bg-white"
                >
                  <option value="">Semua Folder</option>
                  {folders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => loadIndex(true)}
                disabled={indexLoading}
                className="px-3 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer"
              >
                Rebuild Indeks
              </button>
            </div>
            <input
              type="text"
              value={termSearch}
              onChange={(e) => setTermSearch(e.target.value)}
              placeholder="Filter term..."
              className="px-3 py-1.5 text-xs border border-zinc-300 rounded-md w-52"
            />
          </div>

          <ErrorBanner message={indexError} onDismiss={() => setIndexError(null)} />
          {indexLoading && <LoadingState label="Membangun indeks..." />}

          {!indexLoading && indexData && (
            <>
              <MetricStrip
                items={[
                  { label: 'Dokumen', value: indexData.total_documents },
                  { label: 'Term Unik', value: indexData.total_unique_terms },
                  { label: 'Rata-rata Panjang', value: indexData.average_doc_length },
                  { label: 'Korpus', value: indexData.folder },
                ]}
              />

              <Section className="overflow-hidden">
                <SectionHeader
                  title="Daftar Term (DF & IDF)"
                  subtitle={`${Math.min(termEntries.length, 150)} dari ${termEntries.length} term`}
                />
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-zinc-50 text-zinc-500 sticky top-0 border-b border-zinc-200">
                      <tr>
                        <th className="text-left px-4 py-2 font-medium">Term</th>
                        <th className="text-right px-4 py-2 font-medium">DF</th>
                        <th className="text-right px-4 py-2 font-medium">IDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {termEntries.slice(0, 150).map(([term, df]) => (
                        <tr key={term} className="hover:bg-zinc-50">
                          <td className="px-4 py-2 font-mono text-zinc-800">{term}</td>
                          <td className="px-4 py-2 font-mono text-right text-zinc-600">{df}</td>
                          <td className="px-4 py-2 font-mono text-right text-zinc-900 font-medium">
                            {indexData.idf?.[term]?.toFixed(4) ?? '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            </>
          )}
        </div>
      )}

      {subTab === 'cosine' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Section className="lg:col-span-7 p-5">
            <form onSubmit={handleComputeCosine} className="space-y-4">
              <UnderlineTabs
                value={cosMode}
                onChange={setCosMode}
                tabs={[
                  { id: 'documents', label: 'Antar Dokumen' },
                  { id: 'vectors', label: 'Antar Vektor' },
                ]}
              />

              {cosMode === 'documents' ? (
                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cosCustomDocs}
                      onChange={(e) => setCosCustomDocs(e.target.checked)}
                    />
                    Gunakan Custom Documents JSON
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">Dokumen A</label>
                      <input
                        type="text"
                        value={docA}
                        onChange={(e) => setDocA(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">Dokumen B</label>
                      <input
                        type="text"
                        value={docB}
                        onChange={(e) => setDocB(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-md"
                      />
                    </div>
                  </div>
                  {cosCustomDocs && (
                    <textarea
                      rows={5}
                      value={customDocsJson}
                      onChange={(e) => setCustomDocsJson(e.target.value)}
                      className="w-full p-2.5 text-xs font-mono border border-zinc-300 rounded-md bg-zinc-50"
                    />
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Vector A</label>
                    <textarea
                      rows={5}
                      value={vectorAJson}
                      onChange={(e) => setVectorAJson(e.target.value)}
                      className="w-full p-2.5 text-xs font-mono border border-zinc-300 rounded-md bg-zinc-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-500 mb-1">Vector B</label>
                    <textarea
                      rows={5}
                      value={vectorBJson}
                      onChange={(e) => setVectorBJson(e.target.value)}
                      className="w-full p-2.5 text-xs font-mono border border-zinc-300 rounded-md bg-zinc-50"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={cosLoading}
                className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer"
              >
                {cosLoading ? 'Menghitung...' : 'Hitung Similarity'}
              </button>
            </form>
          </Section>

          <Section className="lg:col-span-5 p-6 flex flex-col justify-center">
            <ErrorBanner message={cosError} onDismiss={() => setCosError(null)} />
            {!cosResult && !cosError && (
              <div className="text-center py-8 text-xs text-zinc-400">
                Hasil perhitungan akan tampil di sini.
              </div>
            )}
            {cosResult && (
              <div className="text-center space-y-2 py-4">
                <div className="text-xs text-zinc-500 uppercase tracking-wide">
                  Cosine Similarity ({cosResult.mode})
                </div>
                <div className="text-3xl font-semibold font-mono text-zinc-900">
                  {cosResult.cosine_similarity.toFixed(6)}
                </div>
                <div className="text-xs text-zinc-500">
                  {(cosResult.cosine_similarity * 100).toFixed(2)}%
                </div>
              </div>
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
