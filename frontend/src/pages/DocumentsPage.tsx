import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { api } from '../api/client';
import type { DocumentItem } from '../types/api';
import {
  ErrorBanner,
  FormatBadge,
  LoadingState,
  PageHeader,
  Section,
  SectionHeader,
  UnderlineTabs,
} from '../components/ui';

interface Props {
  files: string[];
  folders: string[];
  filesLoading: boolean;
  onRefreshFiles: () => void;
  onInspectDocument: (filename: string) => void;
}

type ViewMode = 'reader' | 'batch';

export function DocumentsPage({
  files,
  folders,
  filesLoading,
  onRefreshFiles,
  onInspectDocument,
}: Props) {
  const [viewMode, setViewMode] = useState<ViewMode>('reader');
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [fileQuery, setFileQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [docContent, setDocContent] = useState<DocumentItem | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const [batchDocs, setBatchDocs] = useState<DocumentItem[] | null>(null);
  const [batchLimit, setBatchLimit] = useState(5);
  const [batchLoading, setBatchLoading] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    return files.filter((f) => {
      const inFolder =
        selectedFolder === 'ALL'
          ? true
          : selectedFolder === 'ROOT'
          ? !f.includes('/')
          : f.startsWith(`${selectedFolder}/`);
      const matchesQuery = !q || f.toLowerCase().includes(q);
      return inFolder && matchesQuery;
    });
  }, [files, selectedFolder, fileQuery]);

  useEffect(() => {
    if (!selectedFile && filteredFiles.length > 0) {
      handleSelectFile(filteredFiles[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredFiles.length]);

  async function handleSelectFile(filename: string) {
    setSelectedFile(filename);
    setDocError(null);
    setDocLoading(true);
    try {
      setDocContent(await api.getSingleDocument(filename));
    } catch (err) {
      setDocError((err as Error).message);
      setDocContent(null);
    } finally {
      setDocLoading(false);
    }
  }

  async function handleLoadBatchPreview() {
    setBatchLoading(true);
    setDocError(null);
    try {
      const folderParam =
        selectedFolder !== 'ALL' && selectedFolder !== 'ROOT'
          ? selectedFolder
          : undefined;
      const res = await api.getDocuments({
        folder: folderParam,
        limit: batchLimit,
      });
      setBatchDocs(res.documents);
    } catch (err) {
      setDocError((err as Error).message);
    } finally {
      setBatchLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dokumen & Direktori"
        right={
          <UnderlineTabs
            value={viewMode}
            onChange={setViewMode}
            tabs={[
              { id: 'reader', label: 'Pembaca Dokumen' },
              { id: 'batch', label: 'Pratinjau Batch' },
            ]}
          />
        }
      />

      {viewMode === 'reader' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Section className="lg:col-span-5 flex flex-col overflow-hidden h-[580px]">
            <div className="p-3 border-b border-zinc-200 bg-zinc-50/70 space-y-2">
              <div className="flex gap-2">
                <select
                  value={selectedFolder}
                  onChange={(e) => setSelectedFolder(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs border border-zinc-300 rounded-md bg-white text-zinc-700"
                >
                  <option value="ALL">Semua Folder ({files.length})</option>
                  <option value="ROOT">Root Folder</option>
                  {folders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onRefreshFiles}
                  title="Refresh"
                  className="p-1.5 border border-zinc-300 rounded-md bg-white text-zinc-600 hover:text-zinc-900 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${filesLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fileQuery}
                  onChange={(e) => setFileQuery(e.target.value)}
                  placeholder={`Cari di ${filteredFiles.length} berkas...`}
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-md bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-zinc-100">
              {filesLoading && <LoadingState label="Memuat daftar berkas..." />}
              {!filesLoading && filteredFiles.length === 0 && (
                <div className="p-6 text-center text-xs text-zinc-400">
                  Tidak ada berkas ditemukan.
                </div>
              )}
              {!filesLoading &&
                filteredFiles.map((file) => {
                  const ext = file.split('.').pop() || 'txt';
                  const active = selectedFile === file;
                  return (
                    <button
                      key={file}
                      type="button"
                      onClick={() => handleSelectFile(file)}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-50 text-zinc-700'
                      }`}
                    >
                      <span className="text-xs font-mono truncate">{file}</span>
                      <span
                        className={`text-[10px] font-mono uppercase shrink-0 ${
                          active ? 'text-zinc-300' : 'text-zinc-400'
                        }`}
                      >
                        .{ext}
                      </span>
                    </button>
                  );
                })}
            </div>
          </Section>

          <Section className="lg:col-span-7 flex flex-col overflow-hidden h-[580px]">
            <SectionHeader
              title={selectedFile || 'Pilih Dokumen'}
              subtitle={
                docContent
                  ? `${docContent.content.length} karakter`
                  : undefined
              }
              action={
                selectedFile && (
                  <button
                    type="button"
                    onClick={() => onInspectDocument(selectedFile)}
                    className="text-xs font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
                  >
                    Preprocess & Stem
                  </button>
                )
              }
            />
            <div className="p-5 overflow-y-auto flex-1">
              <ErrorBanner message={docError} onDismiss={() => setDocError(null)} />
              {docLoading && <LoadingState label="Membaca berkas..." />}
              {!docLoading && docContent && (
                <div className="text-sm leading-7 text-zinc-800 whitespace-pre-wrap">
                  {docContent.content || (
                    <span className="italic text-zinc-400">(Dokumen kosong)</span>
                  )}
                </div>
              )}
            </div>
          </Section>
        </div>
      )}

      {viewMode === 'batch' && (
        <Section>
          <SectionHeader
            title="Pratinjau Batch Dokumen"
            action={
              <div className="flex items-center gap-2">
                <select
                  value={selectedFolder}
                  onChange={(e) => setSelectedFolder(e.target.value)}
                  className="px-2.5 py-1 text-xs border border-zinc-300 rounded bg-white"
                >
                  <option value="ALL">Semua Folder</option>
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
                  value={batchLimit}
                  onChange={(e) => setBatchLimit(Number(e.target.value) || 5)}
                  className="w-16 px-2 py-1 text-xs font-mono border border-zinc-300 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={handleLoadBatchPreview}
                  disabled={batchLoading}
                  className="px-3 py-1 text-xs font-medium bg-zinc-900 text-white rounded cursor-pointer"
                >
                  {batchLoading ? 'Memuat...' : 'Muat'}
                </button>
              </div>
            }
          />
          {!batchDocs && !batchLoading && (
            <div className="p-8 text-center text-xs text-zinc-400">
              Pilih folder dan klik &ldquo;Muat&rdquo; untuk melihat daftar isi dokumen.
            </div>
          )}
          {batchLoading && <LoadingState label="Memuat batch..." />}
          {batchDocs && (
            <div className="divide-y divide-zinc-100">
              {batchDocs.map((d) => (
                <button
                  key={d.filename}
                  type="button"
                  onClick={() => onInspectDocument(d.filename)}
                  className="w-full text-left px-4 py-3.5 hover:bg-zinc-50 cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-medium text-zinc-900">
                      {d.filename}
                    </span>
                    <FormatBadge format={d.format} />
                  </div>
                  <p className="text-xs text-zinc-500 line-clamp-2">{d.content}</p>
                </button>
              ))}
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
