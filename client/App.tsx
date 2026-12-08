import { RefreshCw, WifiOff } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Display } from './components/Display';
import { HistoryPanel } from './components/HistoryPanel';
import { Keypad, type KeypadHandlers } from './components/Keypad';
import { ThemeToggle } from './components/ThemeToggle';
import type { AngleMode, HistoryItem, ThemeMode } from './types';
import {
  CalculationApiError,
  ServerUnreachableError,
  calculateRemote,
  checkHealth,
  clearRemoteHistory,
  fetchHistory,
  saveHistoryEntry,
} from './utils/api';
import {
  MathEvaluationError,
  backspaceExpression,
  clearCurrentEntry,
  computeLivePreview,
  evaluateExpression,
  formatResult,
  toggleSignInExpression,
} from './utils/expressionHelper';

const THEME_STORAGE_KEY = 'scicalc-theme';
const ANGLE_STORAGE_KEY = 'scicalc-angle-mode';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialAngleMode(): AngleMode {
  if (typeof window === 'undefined') return 'DEG';
  const stored = window.localStorage.getItem(ANGLE_STORAGE_KEY);
  if (stored === 'DEG' || stored === 'RAD' || stored === 'GRAD') return stored;
  return 'DEG';
}

function canAppendDecimal(expr: string): boolean {
  const trailingNum = expr.match(/(\d*\.?\d*)$/);
  if (!trailingNum) return true;
  return !trailingNum[1].includes('.');
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [angleMode, setAngleMode] = useState<AngleMode>(getInitialAngleMode);
  const [expression, setExpression] = useState<string>('');
  const [result, setResult] = useState<string>('0');
  const [ansValue, setAnsValue] = useState<number>(0);
  const [memory, setMemory] = useState<number>(0);
  const [isSecondMode, setIsSecondMode] = useState<boolean>(false);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(true);
  const [serverOffline, setServerOffline] = useState<boolean>(false);
  const [isRetryingConnection, setIsRetryingConnection] = useState<boolean>(false);

  // Sync Tailwind .dark class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(ANGLE_STORAGE_KEY, angleMode);
  }, [angleMode]);

  // Load persisted calculation history from Express backend on startup
  useEffect(() => {
    let active = true;
    (async () => {
      setIsHistoryLoading(true);
      try {
        const loaded = await fetchHistory();
        if (active) {
          setHistory(loaded);
          setServerOffline(false);
        }
      } catch {
        if (active) {
          setServerOffline(true);
        }
      } finally {
        if (active) {
          setIsHistoryLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Compute non-intrusive live preview while typing
  const { preview: livePreview, error: liveError } = useMemo(() => {
    if (justEvaluated || !expression.trim()) {
      return { preview: null, error: null };
    }
    return computeLivePreview(expression, angleMode, ansValue);
  }, [expression, angleMode, ansValue, justEvaluated]);

  const activeError = error ?? liveError;

  const handleInsert = useCallback(
    (token: string) => {
      setError(null);

      if (justEvaluated) {
        setJustEvaluated(false);
        if (token === '.') {
          setExpression('0.');
          return;
        }
        setExpression(token);
        return;
      }

      if (token === '.') {
        setExpression((prev) => {
          if (!canAppendDecimal(prev)) return prev;
          if (!prev || /[+\-×÷^( ]$/.test(prev)) {
            return `${prev}0.`;
          }
          return `${prev}.`;
        });
        return;
      }

      setExpression((prev) => `${prev}${token}`);
    },
    [justEvaluated]
  );

  const handleOperator = useCallback(
    (op: string) => {
      setError(null);
      if (justEvaluated) {
        setJustEvaluated(false);
        setExpression(`${result}${op}`);
        return;
      }

      setExpression((prev) => {
        if (!prev) {
          // Allow unary minus or continue from 0
          return op === '−' ? '−' : `0${op}`;
        }
        // Replace trailing binary operator if user changes mind (e.g. '+' then '×')
        const trimmed = prev.trimEnd();
        if (/[+−×÷^]$/.test(trimmed) && op.trim() !== '−') {
          return `${trimmed.slice(0, -1)}${op}`;
        }
        if (trimmed.endsWith(' mod')) {
          return `${trimmed.slice(0, -4)}${op}`;
        }
        return `${prev}${op}`;
      });
    },
    [justEvaluated, result]
  );

  const handleFunction = useCallback(
    (fnToken: string) => {
      setError(null);
      if (justEvaluated) {
        setJustEvaluated(false);
        // Wrapping functions like 1/(x) or sin(x) can cleanly start a fresh expression
        setExpression(fnToken);
        return;
      }
      setExpression((prev) => `${prev}${fnToken}`);
    },
    [justEvaluated]
  );

  const handlePostfix = useCallback(
    (op: string) => {
      setError(null);
      if (justEvaluated) {
        setJustEvaluated(false);
        setExpression(`${result}${op}`);
        return;
      }
      setExpression((prev) => (prev ? `${prev}${op}` : `0${op}`));
    },
    [justEvaluated, result]
  );

  const handleBackspace = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      setJustEvaluated(false);
    }
    setExpression((prev) => backspaceExpression(prev));
  }, [justEvaluated]);

  const handleClearEntry = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      setExpression('');
      setResult('0');
      setJustEvaluated(false);
      return;
    }
    setExpression((prev) => clearCurrentEntry(prev));
  }, [justEvaluated]);

  const handleAllClear = useCallback(() => {
    setExpression('');
    setResult('0');
    setError(null);
    setJustEvaluated(false);
  }, []);

  const handleToggleSign = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      setJustEvaluated(false);
      setExpression(toggleSignInExpression(result));
      return;
    }
    setExpression((prev) => toggleSignInExpression(prev));
  }, [justEvaluated, result]);

  const handleRandom = useCallback(() => {
    const randStr = String(Number(Math.random().toFixed(6)));
    handleInsert(randStr);
  }, [handleInsert]);

  const handleExpNotation = useCallback(() => {
    setError(null);
    if (justEvaluated) {
      setJustEvaluated(false);
      setExpression(`${result}E`);
      return;
    }
    setExpression((prev) => {
      if (!prev || !/\d$/.test(prev)) {
        return `${prev}1E`;
      }
      return `${prev}E`;
    });
  }, [justEvaluated, result]);

  /**
   * Resolves the current numeric value for memory operations (M+, M-).
   */
  const resolveCurrentNumericValue = useCallback((): number | null => {
    if (justEvaluated) {
      const parsed = Number(result);
      return Number.isFinite(parsed) ? parsed : null;
    }
    if (livePreview !== null) {
      const parsed = Number(livePreview);
      return Number.isFinite(parsed) ? parsed : null;
    }
    if (!expression.trim()) {
      const parsed = Number(result);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    try {
      return evaluateExpression(expression, angleMode, ansValue).result;
    } catch {
      return null;
    }
  }, [angleMode, ansValue, expression, justEvaluated, livePreview, result]);

  const handleMemoryClear = useCallback(() => setMemory(0), []);
  const handleMemoryRecall = useCallback(() => {
    handleInsert(formatResult(memory));
  }, [handleInsert, memory]);

  const handleMemoryAdd = useCallback(() => {
    const val = resolveCurrentNumericValue();
    if (val !== null) {
      setMemory((prev) => Number((prev + val).toPrecision(14)));
    }
  }, [resolveCurrentNumericValue]);

  const handleMemorySubtract = useCallback(() => {
    const val = resolveCurrentNumericValue();
    if (val !== null) {
      setMemory((prev) => Number((prev - val).toPrecision(14)));
    }
  }, [resolveCurrentNumericValue]);

  const handleEquals = useCallback(async () => {
    const exprToEval = expression.trim();
    if (!exprToEval || isCalculating) return;

    setError(null);
    setIsCalculating(true);

    const recordSuccess = async (numericResult: number, formattedResult: string) => {
      setResult(formattedResult);
      setAnsValue(numericResult);
      setJustEvaluated(true);

      const timestamp = new Date().toISOString();
      try {
        const saved = await saveHistoryEntry({
          expression: exprToEval,
          result: formattedResult,
          angleMode,
          timestamp,
        });
        setHistory((prev) => [saved, ...prev].slice(0, 50));
      } catch {
        // Keep local history entry even if persistence call fails while offline
        const localItem: HistoryItem = {
          id: `local-${Date.now()}`,
          expression: exprToEval,
          result: formattedResult,
          angleMode,
          timestamp,
        };
        setHistory((prev) => [localItem, ...prev].slice(0, 50));
      }
    };

    try {
      const remote = await calculateRemote(exprToEval, angleMode, ansValue);
      setServerOffline(false);
      await recordSuccess(remote.result, remote.formatted);
    } catch (err) {
      if (err instanceof CalculationApiError) {
        setError(err.message);
      } else if (err instanceof ServerUnreachableError) {
        // Fallback to local client-side engine when server is unreachable
        setServerOffline(true);
        try {
          const local = evaluateExpression(exprToEval, angleMode, ansValue);
          await recordSuccess(local.result, local.formatted);
        } catch (localErr) {
          if (localErr instanceof MathEvaluationError) {
            setError(localErr.message);
          } else {
            setError('Unable to evaluate expression.');
          }
        }
      } else {
        setError('Unable to evaluate expression.');
      }
    } finally {
      setIsCalculating(false);
    }
  }, [angleMode, ansValue, expression, isCalculating]);

  const handleRetryConnection = useCallback(async () => {
    setIsRetryingConnection(true);
    const healthy = await checkHealth();
    if (healthy) {
      setServerOffline(false);
      try {
        const loaded = await fetchHistory();
        setHistory(loaded);
      } catch {
        // Keep current history if refresh fails
      }
    }
    setIsRetryingConnection(false);
  }, []);

  const handleSelectHistory = useCallback((item: HistoryItem) => {
    setError(null);
    setExpression(item.expression);
    setResult(item.result);
    setAngleMode(item.angleMode);
    setJustEvaluated(false);
  }, []);

  const handleClearHistory = useCallback(async () => {
    setHistory([]);
    try {
      await clearRemoteHistory();
      setServerOffline(false);
    } catch {
      setServerOffline(true);
    }
  }, []);

  // Full keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isFocusedButton = target?.tagName === 'BUTTON';

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleInsert(e.key);
        return;
      }

      switch (e.key) {
        case '.':
          e.preventDefault();
          handleInsert('.');
          break;
        case '(':
        case ')':
          e.preventDefault();
          handleInsert(e.key);
          break;
        case '+':
          e.preventDefault();
          handleOperator('+');
          break;
        case '-':
          e.preventDefault();
          handleOperator('−');
          break;
        case '*':
          e.preventDefault();
          handleOperator('×');
          break;
        case '/':
          e.preventDefault();
          handleOperator('÷');
          break;
        case '^':
          e.preventDefault();
          handleOperator('^');
          break;
        case '!':
          e.preventDefault();
          handlePostfix('!');
          break;
        case '%':
          e.preventDefault();
          handlePostfix('%');
          break;
        case 'Enter':
          // Let focused non-keypad buttons (like ThemeToggle or History entries) trigger normally
          if (!isFocusedButton) {
            e.preventDefault();
            handleEquals();
          }
          break;
        case '=':
          e.preventDefault();
          handleEquals();
          break;
        case 'Backspace':
          e.preventDefault();
          handleBackspace();
          break;
        case 'Escape':
          e.preventDefault();
          handleAllClear();
          break;
        case 'Delete':
          e.preventDefault();
          handleClearEntry();
          break;
        case 'p':
        case 'P':
          e.preventDefault();
          handleInsert('π');
          break;
        case 'e':
          e.preventDefault();
          handleInsert('e');
          break;
        case 'E':
          e.preventDefault();
          handleExpNotation();
          break;
        case 's':
          e.preventDefault();
          handleFunction('sin(');
          break;
        case 'c':
          e.preventDefault();
          handleFunction('cos(');
          break;
        case 't':
          e.preventDefault();
          handleFunction('tan(');
          break;
        case 'l':
          e.preventDefault();
          handleFunction('log(');
          break;
        case 'n':
          e.preventDefault();
          handleFunction('ln(');
          break;
        case 'r':
          e.preventDefault();
          handleFunction('√(');
          break;
        case 'a':
          e.preventDefault();
          handleInsert('Ans');
          break;
        case 'm':
          e.preventDefault();
          handleOperator(' mod ');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleAllClear,
    handleBackspace,
    handleClearEntry,
    handleEquals,
    handleExpNotation,
    handleFunction,
    handleInsert,
    handleOperator,
    handlePostfix,
  ]);

  const keypadHandlers: KeypadHandlers = useMemo(
    () => ({
      onInsert: handleInsert,
      onOperator: handleOperator,
      onFunction: handleFunction,
      onPostfix: handlePostfix,
      onEquals: handleEquals,
      onBackspace: handleBackspace,
      onClearEntry: handleClearEntry,
      onAllClear: handleAllClear,
      onToggleSign: handleToggleSign,
      onToggleSecond: () => setIsSecondMode((prev) => !prev),
      onRandom: handleRandom,
      onExpNotation: handleExpNotation,
      onMemoryClear: handleMemoryClear,
      onMemoryRecall: handleMemoryRecall,
      onMemoryAdd: handleMemoryAdd,
      onMemorySubtract: handleMemorySubtract,
    }),
    [
      handleAllClear,
      handleBackspace,
      handleClearEntry,
      handleEquals,
      handleExpNotation,
      handleFunction,
      handleInsert,
      handleMemoryAdd,
      handleMemoryClear,
      handleMemoryRecall,
      handleMemorySubtract,
      handleOperator,
      handlePostfix,
      handleRandom,
      handleToggleSign,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#07090e] text-slate-900 dark:text-slate-100 transition-colors">
        {/* Clean 1-row top header */}
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
            <span className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
              SciCalc Studio
            </span>

            <ThemeToggle
              theme={theme}
              onToggle={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            />
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {serverOffline && (
            <div
              role="status"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-2.5">
                <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Calculation server is unreachable. Running in local fallback mode; history changes
                  will stay in this session until reconnected.
                </span>
              </div>
              <button
                type="button"
                onClick={handleRetryConnection}
                disabled={isRetryingConnection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-amber-100/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRetryingConnection ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isRetryingConnection ? 'Checking...' : 'Retry connection'}</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_370px] gap-6 items-start">
            {/* Primary Calculator Console */}
            <div className="space-y-4">
              <Display
                expression={expression}
                result={result}
                livePreview={livePreview}
                error={activeError}
                angleMode={angleMode}
                onAngleModeChange={setAngleMode}
                memory={memory}
                isSecondMode={isSecondMode}
                ansValue={ansValue}
                isCalculating={isCalculating}
                justEvaluated={justEvaluated}
              />

              <Keypad
                isSecondMode={isSecondMode}
                memory={memory}
                isCalculating={isCalculating}
                handlers={keypadHandlers}
              />

              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono text-center sm:text-left pt-1">
                Keyboard: 0–9 · + − * / ^ ! % ( ) · Enter = · Backspace · Esc AC
              </p>
            </div>

            {/* Persistent Calculation History Tape */}
            <HistoryPanel
              items={history}
              isLoading={isHistoryLoading}
              onSelectEntry={handleSelectHistory}
              onClearHistory={handleClearHistory}
            />
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
