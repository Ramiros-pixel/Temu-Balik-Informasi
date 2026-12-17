import React, { useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

export function PageHeader({
  title,
  right,
}: {
  title: string;
  description?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-200">
      <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
        {title}
      </h2>
      {right && <div>{right}</div>}
    </div>
  );
}

export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-5 border-b border-zinc-200">
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`pb-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              active
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function Section({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-zinc-200 rounded-md bg-white ${className}`}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-baseline gap-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-700">
          {title}
        </h3>
        {subtitle && (
          <span className="text-xs text-zinc-400">{subtitle}</span>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function MetricStrip({
  items,
}: {
  items: Array<{ label: string; value: string | number }>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-2.5 px-4 bg-zinc-50 border border-zinc-200 rounded-md text-xs">
      {items.map((item, idx) => (
        <div key={item.label} className="flex items-center gap-2">
          {idx > 0 && <span className="text-zinc-300 hidden sm:inline">|</span>}
          <span className="text-zinc-500">{item.label}:</span>
          <span className="font-mono font-semibold text-zinc-900">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

export function FormatBadge({ format }: { format?: string | null }) {
  const fmt = (format || 'txt').toLowerCase();
  return (
    <span className="text-[11px] font-mono text-zinc-400 uppercase shrink-0">
      .{fmt}
    </span>
  );
}

export function TokenChips({
  tokens,
  variant = 'default',
  emptyText = 'Kosong',
  initialLimit = 40,
}: {
  tokens: string[];
  variant?: 'default' | 'primary' | 'removed' | 'stem';
  emptyText?: string;
  initialLimit?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!tokens || tokens.length === 0) {
    return <span className="text-xs text-zinc-400 italic">{emptyText}</span>;
  }

  const cls: Record<string, string> = {
    default: 'bg-zinc-100 text-zinc-800',
    primary: 'bg-zinc-900 text-white',
    removed: 'text-zinc-400 line-through bg-transparent px-0.5',
    stem: 'bg-zinc-100 text-zinc-900 border border-zinc-200',
  };

  const hasMore = tokens.length > initialLimit;
  const visibleTokens = expanded || !hasMore ? tokens : tokens.slice(0, initialLimit);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {visibleTokens.map((token, idx) => (
          <span
            key={`${token}-${idx}`}
            className={`inline-block px-2 py-0.5 text-xs font-mono rounded ${cls[variant]}`}
          >
            {token}
          </span>
        ))}
      </div>
      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-medium text-zinc-600 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
        >
          {expanded ? 'Ringkas' : `Tampilkan semua (${tokens.length})`}
        </button>
      )}
    </div>
  );
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm">
      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
      <div className="flex-1">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
        >
          Tutup
        </button>
      )}
    </div>
  );
}

export function LoadingState({ label = 'Memuat...' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-xs text-zinc-500">
      <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-600" />
      <span>{label}</span>
    </div>
  );
}

export function extractFolders(files: string[]): string[] {
  const folders = new Set<string>();
  for (const f of files) {
    const idx = f.indexOf('/');
    if (idx > 0) {
      folders.add(f.slice(0, idx));
    }
  }
  return Array.from(folders).sort();
}
