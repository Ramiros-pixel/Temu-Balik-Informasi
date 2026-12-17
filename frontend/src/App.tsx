import { useCallback, useEffect, useMemo, useState } from 'react';
import { Settings2, RefreshCw } from 'lucide-react';
import { api, getApiBaseUrl, setApiBaseUrl } from './api/client';
import { DocumentInspectorModal } from './components/DocumentInspectorModal';
import { ErrorBanner, extractFolders } from './components/ui';
import { DocumentsPage } from './pages/DocumentsPage';
import { PreprocessingPage } from './pages/PreprocessingPage';
import { RetrievalPage } from './pages/RetrievalPage';
import { StemmingPage } from './pages/StemmingPage';

type MainTab = 'retrieval' | 'documents' | 'preprocessing' | 'stemming';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('retrieval');
  const [files, setFiles] = useState<string[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [baseUrlInput, setBaseUrlInput] = useState(getApiBaseUrl());

  const [inspectedDoc, setInspectedDoc] = useState<{
    filename: string;
    inlineContent?: string;
  } | null>(null);

  const loadFiles = useCallback(async () => {
    setFilesLoading(true);
    setGlobalError(null);
    try {
      const res = await api.getFiles();
      setFiles(res.files);
      setApiConnected(true);
    } catch (err) {
      setApiConnected(false);
      setGlobalError(
        `Tidak dapat terhubung ke Backend (${(err as Error).message}). Jalankan "python main.py" di port 5000.`
      );
    } finally {
      setFilesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const folders = useMemo(() => extractFolders(files), [files]);

  function handleSaveBaseUrl(e: React.FormEvent) {
    e.preventDefault();
    setApiBaseUrl(baseUrlInput);
    setShowSettings(false);
    loadFiles();
  }

  const navItems: Array<{ id: MainTab; label: string }> = [
    { id: 'retrieval', label: 'Pencarian' },
    { id: 'documents', label: 'Dokumen' },
    { id: 'preprocessing', label: 'Preprocessing' },
    { id: 'stemming', label: 'Stemming' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      {/* Clean flat top bar */}
      <header className="border-b border-zinc-200 bg-zinc-50/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 overflow-x-auto">
            <span className="text-sm font-semibold tracking-tight text-zinc-900 whitespace-nowrap">
              Temu Balik Dokumen
            </span>

            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3 py-1.5 text-xs sm:text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-zinc-900 text-white font-medium'
                        : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-zinc-500 font-mono"
              title="Status koneksi API"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  apiConnected === true
                    ? 'bg-emerald-600'
                    : apiConnected === false
                    ? 'bg-red-600'
                    : 'bg-zinc-400'
                }`}
              />
              {apiConnected === true ? `${files.length} berkas` : 'Offline'}
            </span>

            <button
              type="button"
              onClick={loadFiles}
              title="Refresh koneksi"
              className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded hover:bg-zinc-200/60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${filesLoading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              title="Pengaturan Base URL"
              className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded hover:bg-zinc-200/60 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>

            {showSettings && (
              <form
                onSubmit={handleSaveBaseUrl}
                className="absolute right-0 top-10 w-72 bg-white border border-zinc-200 rounded-md shadow-lg p-3.5 space-y-2.5 z-40"
              >
                <label className="block text-xs font-medium text-zinc-700">
                  Base URL API (kosong = proxy /api)
                </label>
                <input
                  type="text"
                  value={baseUrlInput}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  placeholder="http://127.0.0.1:5000"
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded bg-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 text-xs font-medium bg-zinc-900 text-white rounded cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        <ErrorBanner message={globalError} onDismiss={() => setGlobalError(null)} />

        {activeTab === 'retrieval' && (
          <RetrievalPage
            files={files}
            folders={folders}
            onInspectDocument={(filename, inlineContent) =>
              setInspectedDoc({ filename, inlineContent })
            }
          />
        )}

        {activeTab === 'documents' && (
          <DocumentsPage
            files={files}
            folders={folders}
            filesLoading={filesLoading}
            onRefreshFiles={loadFiles}
            onInspectDocument={(filename) => setInspectedDoc({ filename })}
          />
        )}

        {activeTab === 'preprocessing' && (
          <PreprocessingPage files={files} folders={folders} />
        )}

        {activeTab === 'stemming' && (
          <StemmingPage files={files} folders={folders} />
        )}
      </main>

      <DocumentInspectorModal
        filename={inspectedDoc?.filename ?? null}
        inlineContent={inspectedDoc?.inlineContent}
        onClose={() => setInspectedDoc(null)}
      />
    </div>
  );
}
