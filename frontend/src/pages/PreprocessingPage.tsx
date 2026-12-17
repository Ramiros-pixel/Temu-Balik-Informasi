import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type {
  CaseFoldingResponse,
  FilteringResponse,
  PreprocessDocumentsResponse,
  PreprocessResult,
  StopwordsResponse,
  TokenizingResponse,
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

interface Props {
  files: string[];
  folders: string[];
}

type SubTab = 'pipeline' | 'documents' | 'stages' | 'stopwords';

export function PreprocessingPage({ files, folders }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('pipeline');

  const [inputText, setInputText] = useState(
    'Pada tahun 2026, Sistem Keamanan Siber (Cyber Security) dan AI sangat dibutuhkan untuk melindungi data pengguna!'
  );
  const [fullResult, setFullResult] = useState<PreprocessResult | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [docMode, setDocMode] = useState<'single' | 'batch'>('single');
  const [selectedFile, setSelectedFile] = useState(files[0] || '');
  const [docFolder, setDocFolder] = useState('');
  const [docLimit, setDocLimit] = useState(5);
  const [singleDocResult, setSingleDocResult] = useState<PreprocessResult | null>(null);
  const [batchDocResult, setBatchDocResult] = useState<PreprocessDocumentsResponse | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [stageMode, setStageMode] = useState<'cf' | 'tok' | 'filt'>('cf');
  const [cfText, setCfText] = useState('UI/UX dan AI 2026!!!');
  const [cfRes, setCfRes] = useState<CaseFoldingResponse | null>(null);

  const [tokText, setTokText] = useState('sistem keamanan siber');
  const [tokRes, setTokRes] = useState<TokenizingResponse | null>(null);

  const [filtTokens, setFiltTokens] = useState('sistem, dan, keamanan, yang, siber');
  const [filtCustomStopwords, setFiltCustomStopwords] = useState('');
  const [filtRes, setFiltRes] = useState<FilteringResponse | null>(null);

  const [stopwordsData, setStopwordsData] = useState<StopwordsResponse | null>(null);
  const [stopwordFilter, setStopwordFilter] = useState('');
  const [loadingStopwords, setLoadingStopwords] = useState(false);

  useEffect(() => {
    if (!selectedFile && files.length > 0) {
      setSelectedFile(files[0]);
    }
  }, [files, selectedFile]);

  useEffect(() => {
    if (subTab === 'stopwords' && !stopwordsData && !loadingStopwords) {
      setLoadingStopwords(true);
      api
        .getStopwords()
        .then(setStopwordsData)
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoadingStopwords(false));
    }
  }, [subTab, stopwordsData, loadingStopwords]);

  async function handleRunFull(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setLoadingFull(true);
    try {
      setFullResult(await api.preprocessTextPost(inputText));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingFull(false);
    }
  }

  async function handleRunSingleDoc() {
    if (!selectedFile) return;
    setError(null);
    setLoadingDocs(true);
    try {
      const res = await api.preprocessSingleDocument(selectedFile);
      setSingleDocResult(res.preprocessing);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingDocs(false);
    }
  }

  async function handleRunBatchDocs() {
    setError(null);
    setLoadingDocs(true);
    try {
      setBatchDocResult(
        await api.preprocessDocuments({
          folder: docFolder || undefined,
          limit: docLimit,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingDocs(false);
    }
  }

  async function handleCaseFolding(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      setCfRes(await api.runCaseFolding(cfText));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleTokenizing(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      setTokRes(await api.runTokenizing(tokText));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleFiltering(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const tokens = filtTokens
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const custom = filtCustomStopwords
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      setFiltRes(await api.runFiltering(tokens, custom.length > 0 ? custom : undefined));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const filteredStopwords = useMemo(() => {
    if (!stopwordsData) return [];
    const q = stopwordFilter.trim().toLowerCase();
    return stopwordsData.stopwords.filter((w) => !q || w.includes(q));
  }, [stopwordsData, stopwordFilter]);

  function renderPipelineResult(res: PreprocessResult) {
    return (
      <div className="space-y-4">
        <MetricStrip
          items={[
            { label: 'Token Awal', value: res.jumlah_token_awal },
            { label: 'Token Bersih', value: res.jumlah_token_akhir },
            { label: 'Stopword Dibuang', value: res.jumlah_stopword_terhapus },
          ]}
        />

        <Section className="divide-y divide-zinc-200">
          <div className="p-4 space-y-1.5">
            <div className="text-xs font-semibold text-zinc-700">1. Case Folding</div>
            <p className="text-xs font-mono text-zinc-700 bg-zinc-50 border border-zinc-200 rounded p-3 leading-relaxed">
              {res.case_folding}
            </p>
          </div>

          <div className="p-4 space-y-2">
            <div className="text-xs font-semibold text-zinc-700">
              2. Tokenizing ({res.tokenizing.length})
            </div>
            <TokenChips tokens={res.tokenizing} />
          </div>

          <div className="p-4 space-y-3">
            <div className="text-xs font-semibold text-zinc-700">
              3. Filtering Stopword ({res.filtering.length} tersisa)
            </div>
            <TokenChips tokens={res.filtering} variant="primary" />

            {res.stopword_terhapus.length > 0 && (
              <div className="pt-2 border-t border-zinc-100 space-y-1.5">
                <div className="text-xs text-zinc-500">
                  Dihapus ({res.stopword_terhapus.length}):
                </div>
                <TokenChips tokens={res.stopword_terhapus} variant="removed" initialLimit={24} />
              </div>
            )}
          </div>
        </Section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Preprocessing Teks"
        right={
          <UnderlineTabs
            value={subTab}
            onChange={setSubTab}
            tabs={[
              { id: 'pipeline', label: 'Teks Bebas' },
              { id: 'documents', label: 'Dari Dokumen' },
              { id: 'stages', label: 'Uji Per-Tahap' },
              { id: 'stopwords', label: 'Stopwords' },
            ]}
          />
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {subTab === 'pipeline' && (
        <div className="space-y-5">
          <form onSubmit={handleRunFull} className="space-y-3">
            <textarea
              rows={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full p-3 text-sm border border-zinc-300 rounded-md focus:outline-none focus:border-zinc-900"
            />
            <button
              type="submit"
              disabled={loadingFull}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer"
            >
              {loadingFull ? 'Memproses...' : 'Jalankan Preprocessing'}
            </button>
          </form>

          {loadingFull && <LoadingState label="Memproses teks..." />}
          {!loadingFull && fullResult && renderPipelineResult(fullResult)}
        </div>
      )}

      {subTab === 'documents' && (
        <div className="space-y-5">
          <Section className="p-4 space-y-4">
            <UnderlineTabs
              value={docMode}
              onChange={setDocMode}
              tabs={[
                { id: 'single', label: 'Satu Dokumen' },
                { id: 'batch', label: 'Batch Folder' },
              ]}
            />

            {docMode === 'single' ? (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedFile}
                  onChange={(e) => setSelectedFile(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-md bg-white"
                >
                  {files.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleRunSingleDoc}
                  disabled={loadingDocs || !selectedFile}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer shrink-0"
                >
                  Preprocess
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={docFolder}
                  onChange={(e) => setDocFolder(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs border border-zinc-300 rounded-md bg-white"
                >
                  <option value="">Semua Folder</option>
                  {folders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={docLimit}
                  onChange={(e) => setDocLimit(Number(e.target.value) || 5)}
                  className="w-20 px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-md"
                />
                <button
                  type="button"
                  onClick={handleRunBatchDocs}
                  disabled={loadingDocs}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer shrink-0"
                >
                  Proses Batch
                </button>
              </div>
            )}
          </Section>

          {loadingDocs && <LoadingState label="Memproses dokumen..." />}
          {!loadingDocs && docMode === 'single' && singleDocResult && renderPipelineResult(singleDocResult)}

          {!loadingDocs && docMode === 'batch' && batchDocResult && (
            <Section>
              <SectionHeader
                title={`Hasil Batch (${batchDocResult.total} dokumen)`}
                subtitle={`Folder: ${batchDocResult.folder}`}
              />
              <div className="divide-y divide-zinc-100">
                {batchDocResult.documents.map((item) => (
                  <div key={item.filename} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-medium text-zinc-900">
                          {item.filename}
                        </span>
                        <FormatBadge format={item.format} />
                      </div>
                      <span className="text-xs font-mono text-zinc-500">
                        {item.preprocessing.jumlah_token_awal} → {item.preprocessing.jumlah_token_akhir} token
                      </span>
                    </div>
                    <TokenChips tokens={item.preprocessing.filtering} initialLimit={24} />
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      )}

      {subTab === 'stages' && (
        <Section className="p-4 space-y-4">
          <UnderlineTabs
            value={stageMode}
            onChange={setStageMode}
            tabs={[
              { id: 'cf', label: 'Case Folding' },
              { id: 'tok', label: 'Tokenizing' },
              { id: 'filt', label: 'Filtering' },
            ]}
          />

          {stageMode === 'cf' && (
            <form onSubmit={handleCaseFolding} className="space-y-3">
              <input
                type="text"
                value={cfText}
                onChange={(e) => setCfText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-md"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-md cursor-pointer"
              >
                Jalankan
              </button>
              {cfRes && (
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded text-xs font-mono text-zinc-800">
                  {cfRes.case_folding}
                </div>
              )}
            </form>
          )}

          {stageMode === 'tok' && (
            <form onSubmit={handleTokenizing} className="space-y-3">
              <input
                type="text"
                value={tokText}
                onChange={(e) => setTokText(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-md"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-md cursor-pointer"
              >
                Jalankan
              </button>
              {tokRes && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs text-zinc-500">Jumlah token: {tokRes.jumlah_token}</div>
                  <TokenChips tokens={tokRes.tokens} />
                </div>
              )}
            </form>
          )}

          {stageMode === 'filt' && (
            <form onSubmit={handleFiltering} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">Tokens (koma)</label>
                  <input
                    type="text"
                    value={filtTokens}
                    onChange={(e) => setFiltTokens(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-500 mb-1">
                    Custom Stopwords (opsional)
                  </label>
                  <input
                    type="text"
                    value={filtCustomStopwords}
                    onChange={(e) => setFiltCustomStopwords(e.target.value)}
                    placeholder="Kosongkan untuk default"
                    className="w-full px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-md"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-md cursor-pointer"
              >
                Jalankan
              </button>
              {filtRes && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs text-zinc-500">
                    {filtRes.jumlah_token_awal} → {filtRes.jumlah_token_akhir} token (
                    {filtRes.jumlah_stopword_terhapus} dihapus)
                  </div>
                  <TokenChips tokens={filtRes.tokens_hasil} />
                </div>
              )}
            </form>
          )}
        </Section>
      )}

      {subTab === 'stopwords' && (
        <Section>
          <SectionHeader
            title={`Stopwords (${stopwordsData?.total ?? 0})`}
            action={
              <input
                type="text"
                value={stopwordFilter}
                onChange={(e) => setStopwordFilter(e.target.value)}
                placeholder="Cari..."
                className="px-2.5 py-1 text-xs border border-zinc-300 rounded bg-white w-44"
              />
            }
          />
          <div className="p-4">
            {loadingStopwords && <LoadingState label="Memuat stopwords..." />}
            {!loadingStopwords && stopwordsData && (
              <TokenChips tokens={filteredStopwords} initialLimit={60} />
            )}
          </div>
        </Section>
      )}
    </div>
  );
}
