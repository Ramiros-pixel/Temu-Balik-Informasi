import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api/client';
import type {
  DocumentItem,
  PreprocessSingleDocumentResponse,
  StemmingSingleDocumentResponse,
} from '../types/api';
import {
  ErrorBanner,
  FormatBadge,
  LoadingState,
  MetricStrip,
  TokenChips,
  UnderlineTabs,
} from './ui';

interface Props {
  filename: string | null;
  inlineContent?: string;
  onClose: () => void;
}

type ModalTab = 'content' | 'preprocess' | 'stemming';

export function DocumentInspectorModal({ filename, inlineContent, onClose }: Props) {
  const [tab, setTab] = useState<ModalTab>('content');
  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [prep, setPrep] = useState<PreprocessSingleDocumentResponse | null>(null);
  const [stem, setStem] = useState<StemmingSingleDocumentResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!filename) return;
    setTab('content');
    setPrep(null);
    setStem(null);
    setError(null);

    if (inlineContent !== undefined) {
      setDoc({ filename, format: 'inline', content: inlineContent });
      return;
    }

    setLoading(true);
    api
      .getSingleDocument(filename)
      .then((res) => setDoc(res))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [filename, inlineContent]);

  useEffect(() => {
    if (!filename || !doc) return;
    if (tab === 'preprocess' && !prep) {
      setLoading(true);
      setError(null);
      const req =
        doc.format === 'inline'
          ? api.preprocessTextPost(doc.content).then((preprocessing) => ({
              filename,
              format: 'inline',
              preprocessing,
            }))
          : api.preprocessSingleDocument(filename);
      req
        .then((res) => setPrep(res))
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoading(false));
    }
    if (tab === 'stemming' && !stem) {
      setLoading(true);
      setError(null);
      const req =
        doc.format === 'inline'
          ? api.stemText(doc.content, 15).then((stemming) => ({
              filename,
              format: 'inline',
              stemming,
            }))
          : api.stemSingleDocument(filename, 15);
      req
        .then((res) => setStem(res))
        .catch((err: Error) => setError(err.message))
        .finally(() => setLoading(false));
    }
  }, [tab, filename, doc, prep, stem]);

  if (!filename) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-md shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-4 bg-zinc-50">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-mono font-semibold text-zinc-900 truncate">
              {filename}
            </h2>
            {doc && <FormatBadge format={doc.format} />}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-500 hover:text-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 bg-white">
          <UnderlineTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'content', label: 'Isi Dokumen' },
              { id: 'preprocess', label: 'Preprocessing' },
              { id: 'stemming', label: 'Stemming & Kata Dasar' },
            ]}
          />
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <ErrorBanner message={error} />
          {loading && <LoadingState label="Memproses dokumen..." />}

          {!loading && tab === 'content' && doc && (
            <div className="space-y-3">
              <MetricStrip
                items={[
                  { label: 'Format', value: doc.format.toUpperCase() },
                  { label: 'Karakter', value: doc.content.length },
                  {
                    label: 'Kata',
                    value: doc.content.trim() ? doc.content.trim().split(/\s+/).length : 0,
                  },
                ]}
              />
              <div className="border border-zinc-200 rounded-md p-4 text-sm leading-relaxed text-zinc-800 whitespace-pre-wrap bg-zinc-50/40">
                {doc.content || <span className="text-zinc-400 italic">(Kosong)</span>}
              </div>
            </div>
          )}

          {!loading && tab === 'preprocess' && prep && (
            <div className="space-y-4">
              <MetricStrip
                items={[
                  { label: 'Token Awal', value: prep.preprocessing.jumlah_token_awal },
                  { label: 'Token Bersih', value: prep.preprocessing.jumlah_token_akhir },
                  { label: 'Stopword Dibuang', value: prep.preprocessing.jumlah_stopword_terhapus },
                ]}
              />
              <div className="space-y-1">
                <div className="text-xs font-medium text-zinc-500">Case Folding</div>
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded text-xs font-mono text-zinc-700">
                  {prep.preprocessing.case_folding}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-zinc-500">
                  Hasil Filtering ({prep.preprocessing.filtering.length})
                </div>
                <TokenChips tokens={prep.preprocessing.filtering} />
              </div>
              {prep.preprocessing.stopword_terhapus.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-zinc-500">
                    Stopword Dibuang ({prep.preprocessing.stopword_terhapus.length})
                  </div>
                  <TokenChips tokens={prep.preprocessing.stopword_terhapus} variant="removed" />
                </div>
              )}
            </div>
          )}

          {!loading && tab === 'stemming' && stem && (
            <div className="space-y-4">
              <MetricStrip
                items={[
                  { label: 'Total Kata Dasar', value: stem.stemming.total_kata_dasar },
                  { label: 'Kata Dasar Unik', value: stem.stemming.jumlah_kata_dasar_unik },
                ]}
              />
              <div className="border border-zinc-200 rounded-md overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200 sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Kata Asal</th>
                      <th className="text-left px-3 py-2 font-medium">Kata Dasar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {stem.stemming.tabel_stemming.map((row) => (
                      <tr key={row.kata_asal}>
                        <td className="px-3 py-1.5 font-mono text-zinc-600">{row.kata_asal}</td>
                        <td className="px-3 py-1.5 font-mono font-medium text-zinc-900">
                          {row.kata_dasar}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
