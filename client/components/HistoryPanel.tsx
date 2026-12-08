import { History, Loader2, Trash2 } from 'lucide-react';
import type { HistoryItem } from '../types';

interface HistoryPanelProps {
  items: HistoryItem[];
  isLoading: boolean;
  onSelectEntry: (item: HistoryItem) => void;
  onClearHistory: () => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function HistoryPanel({
  items,
  isLoading,
  onSelectEntry,
  onClearHistory,
}: HistoryPanelProps) {
  return (
    <aside
      aria-label="Calculation history"
      className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden h-full max-h-[560px] lg:max-h-[640px]"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <History className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            History
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            · {items.length}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            if (e.detail > 0) e.currentTarget.blur();
            onClearHistory();
          }}
          disabled={items.length === 0 || isLoading}
          aria-label="Clear calculation history"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-cyan-400"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Clear history</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Loading history</span>
          </div>
        ) : items.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No saved calculations yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Evaluate an expression to record it here. Click any entry to reuse it.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={(e) => {
                if (e.detail > 0) e.currentTarget.blur();
                onSelectEntry(item);
              }}
              aria-label={`Reuse expression ${item.expression} equals ${item.result}`}
              className="w-full text-right px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 dark:focus-visible:ring-cyan-400 cursor-pointer block"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400 dark:text-slate-500 mb-1">
                <span>
                  {item.angleMode} · {formatTime(item.timestamp)}
                </span>
              </div>
              <div className="font-mono text-xs text-slate-600 dark:text-slate-400 break-all">
                {item.expression} =
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums break-all">
                {item.result}
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
