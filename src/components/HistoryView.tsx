import { useMemo, useState } from 'react';
import { Copy, Download, Search, Trash2 } from 'lucide-react';
import { InterviewStyle, QAItem } from '../utils/interviewLogic';
import { StructuredAnswerCard } from './StructuredAnswerCard';

interface HistoryViewProps {
  items: QAItem[];
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

const STYLE_FILTERS: { id: 'all' | InterviewStyle; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'concise', label: 'Concise' },
  { id: 'star', label: 'STAR' },
  { id: 'technical', label: 'Technical' },
  { id: 'executive', label: 'Executive' },
];

export function HistoryView({
  items,
  onDeleteItem,
  onClearAll,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [styleFilter, setStyleFilter] = useState<'all' | InterviewStyle>('all');
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (styleFilter !== 'all' && item.style !== styleFilter) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.raw.toLowerCase().includes(q)
      );
    });
  }, [items, search, styleFilter]);

  const activeItem =
    filtered.find((item) => item.id === selectedId) ?? filtered[0] ?? null;

  const handleExportMarkdown = () => {
    if (items.length === 0) return;
    const md = items
      .map(
        (item) =>
          `## ${item.question}\n*Style: ${item.style} · ${new Date(item.timestamp).toLocaleString()}*\n\n${item.answer.raw}\n`
      )
      .join('\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quietcue-session-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-7 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-50">
            Session History
          </h1>
          <p className="text-sm text-slate-400">
            Review past interview questions and generated talking points.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Markdown</span>
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/30 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-10 text-center space-y-2">
          <p className="text-base font-medium text-slate-200">
            No interview cues recorded yet
          </p>
          <p className="text-sm text-slate-400">
            Answered questions from your Live Console will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-4 space-y-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search interview history"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions or answers..."
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#0B0F17] p-1 border border-slate-800/80 overflow-x-auto">
              {STYLE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStyleFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    styleFilter === f.id
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No matching entries found.
                </p>
              ) : (
                filtered.map((item) => {
                  const isSelected = activeItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg border p-3 transition-colors ${
                        isSelected
                          ? 'border-emerald-500/50 bg-[#0B0F17]'
                          : 'border-slate-800/80 bg-[#0B0F17]/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className="text-left text-sm font-medium text-slate-100 leading-snug hover:text-emerald-300 cursor-pointer flex-1"
                        >
                          {item.question}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`Delete question "${item.question.slice(0, 30)}"`}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                        <span className="capitalize">{item.style}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(item.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-6">
            {activeItem ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="capitalize">{activeItem.style} format</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(activeItem.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard.writeText(activeItem.answer.raw).catch(() => {})
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Answer</span>
                  </button>
                </div>

                <StructuredAnswerCard
                  question={activeItem.question}
                  answer={activeItem.answer}
                  isStreaming={false}
                  fontSizePx={16}
                />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
