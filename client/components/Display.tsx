import { AlertCircle, Check, Copy, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { AngleMode } from '../types';

interface DisplayProps {
  expression: string;
  result: string;
  livePreview: string | null;
  error: string | null;
  angleMode: AngleMode;
  onAngleModeChange: (mode: AngleMode) => void;
  memory: number;
  isSecondMode: boolean;
  ansValue: number;
  isCalculating: boolean;
  justEvaluated: boolean;
}

const ANGLE_MODES: AngleMode[] = ['DEG', 'RAD', 'GRAD'];

export function Display({
  expression,
  result,
  livePreview,
  error,
  angleMode,
  onAngleModeChange,
  memory,
  isSecondMode,
  ansValue,
  isCalculating,
  justEvaluated,
}: DisplayProps) {
  const [copied, setCopied] = useState(false);

  const displayedResult = error
    ? null
    : justEvaluated
      ? result
      : livePreview !== null
        ? livePreview
        : expression
          ? ''
          : result;

  const copyTarget = justEvaluated ? result : livePreview ?? result;

  const handleCopy = async () => {
    if (!copyTarget || error) return;
    try {
      await navigator.clipboard.writeText(copyTarget);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <section
      aria-label="Calculator display"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
    >
      {/* Top calibration bar: Angle Mode always visible + subtle active registers */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800/80">
        <div
          role="radiogroup"
          aria-label="Angle unit mode"
          className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
        >
          {ANGLE_MODES.map((mode) => {
            const active = angleMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={(e) => {
                  if (e.detail > 0) e.currentTarget.blur();
                  onAngleModeChange(mode);
                }}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-cyan-400 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-cyan-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>

        {/* Clean unboxed register metadata */}
        <div className="flex items-center gap-2.5 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          {isSecondMode && (
            <>
              <span className="font-semibold text-sky-700 dark:text-cyan-400">2nd</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          {memory !== 0 && (
            <>
              <span title={`Stored memory value: ${memory}`}>M = {memory}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span title={`Previous answer: ${ansValue}`}>Ans = {ansValue}</span>
        </div>
      </div>

      {/* Line 1: Expression */}
      <div className="min-h-[2rem] flex items-center justify-end overflow-x-auto">
        <div
          aria-label="Current expression"
          className={`w-full text-right font-mono text-base sm:text-lg tracking-tight break-all ${
            expression
              ? 'text-slate-600 dark:text-slate-300'
              : 'text-slate-400 dark:text-slate-600'
          }`}
        >
          {expression || '0'}
        </div>
      </div>

      {/* Line 2: Live preview / final result / friendly error */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="mt-2 min-h-[3.25rem] flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-1.5 shrink-0">
          {!error && copyTarget && (
            <button
              type="button"
              onClick={(e) => {
                if (e.detail > 0) e.currentTarget.blur();
                handleCopy();
              }}
              aria-label={copied ? 'Result copied' : 'Copy result to clipboard'}
              title={copied ? 'Copied' : 'Copy result'}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-cyan-400 cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}
          {isCalculating && (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-sky-700 dark:text-cyan-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Evaluating</span>
            </span>
          )}
        </div>

        <div className="flex-1 text-right overflow-x-auto">
          {error ? (
            <div
              role="alert"
              className="inline-flex items-center justify-end gap-2 text-sm sm:text-base font-medium text-rose-700 dark:text-rose-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : (
            <div
              aria-label={justEvaluated ? 'Final result' : 'Live result preview'}
              className={`font-mono font-semibold tabular-nums tracking-tight leading-tight break-all ${
                justEvaluated
                  ? 'text-3xl sm:text-4xl text-slate-900 dark:text-slate-50'
                  : livePreview !== null
                    ? 'text-2xl sm:text-3xl text-slate-500 dark:text-slate-400'
                    : 'text-3xl sm:text-4xl text-slate-900 dark:text-slate-50'
              }`}
            >
              {!justEvaluated && livePreview !== null ? `= ${displayedResult}` : displayedResult || '\u00A0'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
