import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type {
  StemAccuracyResponse,
  StemDictionariesResponse,
  StemDocumentFrequencyResponse,
  StemSingleWordResponse,
  StemmingDocumentsResponse,
  StemmingTextResult,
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

type SubTab = 'text' | 'documents' | 'dictionaries' | 'accuracy';

export function StemmingPage({ files, folders }: Props) {
  const [subTab, setSubTab] = useState<SubTab>('text');
  const [error, setError] = useState<string | null>(null);

  const [inputMode, setInputMode] = useState<'full' | 'word' | 'tokens'>('full');
  const [textInput, setTextInput] = useState(
    'Pembelajaran daring meningkatkan kebutuhan keamanan jaringan dan penelitian kecerdasan buatan.'
  );
  const [topN, setTopN] = useState(10);
  const [textResult, setTextResult] = useState<StemmingTextResult | null>(null);
  const [loadingText, setLoadingText] = useState(false);

  const [singleWord, setSingleWord] = useState('pembelajaran');
  const [singleWordRes, setSingleWordRes] = useState<StemSingleWordResponse | null>(null);

  const [tokensInput, setTokensInput] = useState(
    'pembelajaran, berlapis, pergerakan, ransomware, melindungi'
  );
  const [saveCacheFlag, setSaveCacheFlag] = useState(true);
  const [tokensRes, setTokensRes] = useState<StemmingTextResult | null>(null);

  const [docMode, setDocMode] = useState<'single' | 'batch'>('single');
  const [selectedFile, setSelectedFile] = useState(files[0] || '');
  const [docFolder, setDocFolder] = useState('');
  const [docLimit, setDocLimit] = useState(5);
  const [singleDocStem, setSingleDocStem] = useState<StemmingTextResult | null>(null);
  const [batchDocStem, setBatchDocStem] = useState<StemmingDocumentsResponse | null>(null);
  const [freqData, setFreqData] = useState<StemDocumentFrequencyResponse | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [dictData, setDictData] = useState<StemDictionariesResponse | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [loadingDict, setLoadingDict] = useState(false);

  const [accData, setAccData] = useState<StemAccuracyResponse | null>(null);
  const [showCustomSamples, setShowCustomSamples] = useState(false);
  const [customSamplesJson, setCustomSamplesJson] = useState(
    JSON.stringify(
      [
        ['membutuhkan', 'butuh'],
        ['melindungi', 'lindung'],
        { kata: 'keamanan', harapan: 'aman' },
      ],
      null,
      2
    )
  );
  const [loadingAcc, setLoadingAcc] = useState(false);

  useEffect(() => {
    if (!selectedFile && files.length > 0) setSelectedFile(files[0]);
  }, [files, selectedFile]);

  useEffect(() => {
    if (subTab === 'dictionaries' && !dictData && !loadingDict) {
      setLoadingDict(true);
      api
        .getStemDictionaries()
        .then(setDictData)
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoadingDict(false));
    }
    if (subTab === 'accuracy' && !accData && !loadingAcc) {
      setLoadingAcc(true);
      api
        .getStemAccuracy()
        .then(setAccData)
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoadingAcc(false));
    }
  }, [subTab, dictData, loadingDict, accData, loadingAcc]);

  async function handleStemText(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoadingText(true);
    try {
      setTextResult(await api.stemText(textInput, topN));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingText(false);
    }
  }

  async function handleStemWord(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      setSingleWordRes(await api.stemWord(singleWord));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleStemTokens(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoadingText(true);
    try {
      const tokens = tokensInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      setTokensRes(await api.stemTokens(tokens, topN, saveCacheFlag));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingText(false);
    }
  }

  async function handleSingleDocStem() {
    if (!selectedFile) return;
    setError(null);
    setLoadingDocs(true);
    try {
      const res = await api.stemSingleDocument(selectedFile, topN);
      setSingleDocStem(res.stemming);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingDocs(false);
    }
  }

  async function handleBatchDocStem() {
    setError(null);
    setLoadingDocs(true);
    try {
      const [stemRes, freqRes] = await Promise.all([
        api.stemDocuments({
          folder: docFolder || undefined,
          limit: docLimit,
          top: topN,
        }),
        api.getStemDocumentFrequency({
          folder: docFolder || undefined,
          limit: docLimit,
        }),
      ]);
      setBatchDocStem(stemRes);
      setFreqData(freqRes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingDocs(false);
    }
  }

  async function handleSaveCache() {
    setError(null);
    setCacheNotice(null);
    try {
      const res = await api.saveStemCache();
      setCacheNotice(`Cache tersimpan di ${res.cache_path}`);
      setDictData(await api.getStemDictionaries());
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleTestDefaultAccuracy() {
    setError(null);
    setLoadingAcc(true);
    try {
      setAccData(await api.getStemAccuracy());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingAcc(false);
    }
  }

  async function handleTestCustomAccuracy() {
    setError(null);
    setLoadingAcc(true);
    try {
      const parsed = JSON.parse(customSamplesJson);
      setAccData(await api.testCustomStemAccuracy(parsed));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingAcc(false);
    }
  }

  function renderStemmingResult(res: StemmingTextResult, title = 'Kata Dasar') {
    return (
      <div className="space-y-4">
        <MetricStrip
          items={[
            { label: 'Total Kata Dasar', value: res.total_kata_dasar },
            { label: 'Kata Dasar Unik', value: res.jumlah_kata_dasar_unik },
            { label: 'Pasangan Tabel', value: res.tabel_stemming.length },
          ]}
        />

        <Section>
          <SectionHeader title={title} />
          <div className="p-4">
            <TokenChips tokens={res.kata_dasar} initialLimit={40} />
          </div>
        </Section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Section className="overflow-hidden">
            <SectionHeader title="Tabel Stemming" subtitle="Asal → Dasar" />
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 text-zinc-500 sticky top-0 border-b border-zinc-200">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium">Kata Asal</th>
                    <th className="text-left px-4 py-2 font-medium">Kata Dasar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {res.tabel_stemming.map((pair) => (
                    <tr key={pair.kata_asal} className="hover:bg-zinc-50">
                      <td className="px-4 py-2 font-mono text-zinc-500">{pair.kata_asal}</td>
                      <td className="px-4 py-2 font-mono font-medium text-zinc-900">
                        {pair.kata_dasar}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section className="overflow-hidden">
            <SectionHeader title={`Top ${res.top_kata_dasar.length} Kata Dasar`} />
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 text-zinc-500 sticky top-0 border-b border-zinc-200">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium">Kata Dasar</th>
                    <th className="text-right px-4 py-2 font-medium">Frekuensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {res.top_kata_dasar.map((item) => (
                    <tr key={item.kata_dasar} className="hover:bg-zinc-50">
                      <td className="px-4 py-2 font-mono text-zinc-900">{item.kata_dasar}</td>
                      <td className="px-4 py-2 font-mono text-right font-medium text-zinc-700">
                        {item.jumlah}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stemming & Kata Dasar"
        right={
          <UnderlineTabs
            value={subTab}
            onChange={setSubTab}
            tabs={[
              { id: 'text', label: 'Teks & Kata' },
              { id: 'documents', label: 'Per Dokumen' },
              { id: 'dictionaries', label: 'Kamus & Cache' },
              { id: 'accuracy', label: 'Uji Akurasi' },
            ]}
          />
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {subTab === 'text' && (
        <div className="space-y-5">
          <Section className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <UnderlineTabs
                value={inputMode}
                onChange={setInputMode}
                tabs={[
                  { id: 'full', label: 'Teks Lengkap' },
                  { id: 'word', label: 'Satu Kata' },
                  { id: 'tokens', label: 'Daftar Token' },
                ]}
              />
              {inputMode !== 'word' && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-zinc-500">Top:</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={topN}
                    onChange={(e) => setTopN(Number(e.target.value) || 10)}
                    className="w-16 px-2 py-1 font-mono border border-zinc-300 rounded"
                  />
                </div>
              )}
            </div>

            {inputMode === 'full' && (
              <form onSubmit={handleStemText} className="space-y-3">
                <textarea
                  rows={3}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  className="w-full p-3 text-sm border border-zinc-300 rounded-md focus:outline-none focus:border-zinc-900"
                />
                <button
                  type="submit"
                  disabled={loadingText}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer"
                >
                  {loadingText ? 'Memproses...' : 'Jalankan Stemming'}
                </button>
              </form>
            )}

            {inputMode === 'word' && (
              <form onSubmit={handleStemWord} className="space-y-3">
                <div className="flex gap-2 max-w-md">
                  <input
                    type="text"
                    value={singleWord}
                    onChange={(e) => setSingleWord(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-sm font-mono border border-zinc-300 rounded-md"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-md cursor-pointer"
                  >
                    Stem
                  </button>
                </div>
                {singleWordRes && (
                  <div className="text-sm font-mono text-zinc-800">
                    {singleWordRes.kata_asal} → <strong>{singleWordRes.kata_dasar}</strong>
                  </div>
                )}
              </form>
            )}

            {inputMode === 'tokens' && (
              <form onSubmit={handleStemTokens} className="space-y-3">
                <input
                  type="text"
                  value={tokensInput}
                  onChange={(e) => setTokensInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-zinc-300 rounded-md"
                />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveCacheFlag}
                      onChange={(e) => setSaveCacheFlag(e.target.checked)}
                    />
                    Simpan cache
                  </label>
                  <button
                    type="submit"
                    disabled={loadingText}
                    className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-md cursor-pointer"
                  >
                    Stem Tokens
                  </button>
                </div>
              </form>
            )}
          </Section>

          {loadingText && <LoadingState label="Menjalankan stemming..." />}
          {!loadingText && inputMode === 'full' && textResult && renderStemmingResult(textResult)}
          {!loadingText && inputMode === 'tokens' && tokensRes && renderStemmingResult(tokensRes, 'Kata Dasar Token')}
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
                { id: 'batch', label: 'Frekuensi Batch Folder' },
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
                  onClick={handleSingleDocStem}
                  disabled={loadingDocs || !selectedFile}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer shrink-0"
                >
                  Analisis Dokumen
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
                  onClick={handleBatchDocStem}
                  disabled={loadingDocs}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer shrink-0"
                >
                  Hitung Kata Dasar
                </button>
              </div>
            )}
          </Section>

          {loadingDocs && <LoadingState label="Menghitung kata dasar..." />}
          {!loadingDocs && docMode === 'single' && singleDocStem && renderStemmingResult(singleDocStem, selectedFile)}

          {!loadingDocs && docMode === 'batch' && freqData && (
            <Section>
              <SectionHeader
                title={`Frekuensi Kata Dasar (${freqData.total} dokumen)`}
                subtitle={`Folder: ${freqData.folder}`}
              />
              <div className="divide-y divide-zinc-100">
                {Object.entries(freqData.frequencies).map(([filename, counts]) => {
                  const entries = Object.entries(counts);
                  const totalCount = entries.reduce((acc, [, v]) => acc + v, 0);
                  const docStem = batchDocStem?.documents.find((d) => d.filename === filename);
                  return (
                    <div key={filename} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-medium text-zinc-900">
                            {filename}
                          </span>
                          {docStem && <FormatBadge format={docStem.format} />}
                        </div>
                        <span className="text-xs font-mono text-zinc-500">
                          {entries.length} unik · {totalCount} total
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {entries.slice(0, 20).map(([word, cnt]) => (
                          <span
                            key={word}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-mono rounded bg-zinc-100 text-zinc-800"
                          >
                            <span>{word}</span>
                            <span className="text-zinc-500">({cnt})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}
        </div>
      )}

      {subTab === 'dictionaries' && (
        <div className="space-y-4">
          {loadingDict && <LoadingState label="Memuat kamus..." />}
          {!loadingDict && dictData && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 border border-zinc-200 rounded-md bg-zinc-50">
                <div className="text-xs font-mono text-zinc-600">
                  {dictData.cache_path} ·{' '}
                  <span className="text-zinc-900 font-medium">
                    {dictData.cache_exists ? 'Tersedia' : 'Belum disimpan'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveCache}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer"
                >
                  Simpan Cache
                </button>
              </div>

              {cacheNotice && (
                <div className="px-3.5 py-2 text-xs bg-zinc-100 border border-zinc-300 text-zinc-800 rounded-md">
                  {cacheNotice}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Section>
                  <SectionHeader title={`Kamus Koreksi (${dictData.total_kamus_koreksi})`} />
                  <table className="w-full text-xs">
                    <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200">
                      <tr>
                        <th className="text-left px-4 py-2 font-medium">Kata Asal</th>
                        <th className="text-left px-4 py-2 font-medium">Koreksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {Object.entries(dictData.kamus_koreksi).map(([k, v]) => (
                        <tr key={k}>
                          <td className="px-4 py-2 font-mono text-zinc-600">{k}</td>
                          <td className="px-4 py-2 font-mono font-medium text-zinc-900">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Section>

                <Section>
                  <SectionHeader title={`Istilah Asing Tetap (${dictData.total_kata_asing_tetap})`} />
                  <div className="p-4">
                    <TokenChips tokens={dictData.kata_asing_tetap} />
                  </div>
                </Section>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'accuracy' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestDefaultAccuracy}
              disabled={loadingAcc}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md cursor-pointer"
            >
              Uji 30 Sampel Default
            </button>
            <button
              type="button"
              onClick={() => setShowCustomSamples((s) => !s)}
              className="px-3.5 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-300 hover:bg-zinc-50 rounded-md cursor-pointer"
            >
              {showCustomSamples ? 'Tutup Sampel Kustom' : 'Sampel Kustom'}
            </button>
          </div>

          {showCustomSamples && (
            <Section className="p-4 space-y-3">
              <textarea
                rows={4}
                value={customSamplesJson}
                onChange={(e) => setCustomSamplesJson(e.target.value)}
                className="w-full p-2.5 text-xs font-mono border border-zinc-300 rounded-md bg-zinc-50"
              />
              <button
                type="button"
                onClick={handleTestCustomAccuracy}
                disabled={loadingAcc}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-md cursor-pointer"
              >
                Jalankan Uji Kustom
              </button>
            </Section>
          )}

          {loadingAcc && <LoadingState label="Menguji akurasi..." />}
          {!loadingAcc && accData && (
            <>
              <MetricStrip
                items={[
                  { label: 'Akurasi', value: `${accData.akurasi_persen}%` },
                  { label: 'Total', value: accData.total },
                  { label: 'Benar', value: accData.benar },
                  { label: 'Salah', value: accData.salah },
                ]}
              />

              <Section className="overflow-hidden">
                <SectionHeader title={`Detail Evaluasi (${accData.source})`} />
                <div className="max-h-80 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-zinc-50 text-zinc-500 sticky top-0 border-b border-zinc-200">
                      <tr>
                        <th className="text-left px-4 py-2 font-medium">Kata Uji</th>
                        <th className="text-left px-4 py-2 font-medium">Harapan</th>
                        <th className="text-left px-4 py-2 font-medium">Hasil Program</th>
                        <th className="text-right px-4 py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {accData.detail.map((row, idx) => (
                        <tr key={`${row.kata}-${idx}`} className="hover:bg-zinc-50">
                          <td className="px-4 py-2 font-mono text-zinc-800">{row.kata}</td>
                          <td className="px-4 py-2 font-mono text-zinc-500">{row.harapan}</td>
                          <td className="px-4 py-2 font-mono font-medium text-zinc-900">
                            {row.hasil_program}
                          </td>
                          <td className="px-4 py-2 text-right font-mono">
                            {row.benar ? (
                              <span className="text-emerald-700">OK</span>
                            ) : (
                              <span className="text-red-600">SALAH</span>
                            )}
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
    </div>
  );
}
