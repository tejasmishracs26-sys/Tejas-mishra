import { Delete } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { KeypadButtonCategory } from '../types';

export interface KeypadHandlers {
  onInsert: (token: string) => void;
  onOperator: (op: string) => void;
  onFunction: (fn: string) => void;
  onPostfix: (op: string) => void;
  onEquals: () => void;
  onBackspace: () => void;
  onClearEntry: () => void;
  onAllClear: () => void;
  onToggleSign: () => void;
  onToggleSecond: () => void;
  onRandom: () => void;
  onExpNotation: () => void;
  onMemoryClear: () => void;
  onMemoryRecall: () => void;
  onMemoryAdd: () => void;
  onMemorySubtract: () => void;
}

interface KeypadProps {
  isSecondMode: boolean;
  memory: number;
  isCalculating: boolean;
  handlers: KeypadHandlers;
}

interface KeyDef {
  id: string;
  label: ReactNode;
  ariaLabel: string;
  category: KeypadButtonCategory;
  onClick: () => void;
  active?: boolean;
  title?: string;
}

const CATEGORY_STYLES: Record<KeypadButtonCategory, string> = {
  number:
    'bg-white dark:bg-slate-800/90 text-slate-900 dark:text-slate-50 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-mono text-base font-semibold',
  operator:
    'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-cyan-300 border-sky-200 dark:border-sky-800/80 hover:bg-sky-100 dark:hover:bg-sky-900/60 font-mono text-lg font-medium',
  scientific:
    'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-200/75 dark:hover:bg-slate-800 font-sans text-xs sm:text-sm font-medium',
  action:
    'bg-amber-50/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border-amber-200/90 dark:border-amber-900/70 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 text-xs sm:text-sm font-semibold',
  equals:
    'bg-sky-600 dark:bg-cyan-500 text-white dark:text-slate-950 border-sky-600 dark:border-cyan-500 hover:bg-sky-700 dark:hover:bg-cyan-400 font-mono text-xl font-semibold',
};

function CalcButton({
  item,
  disabled = false,
}: {
  item: KeyDef;
  disabled?: boolean;
}) {
  const activeStyle = item.active
    ? 'bg-sky-600 dark:bg-cyan-500 text-white dark:text-slate-950 border-sky-600 dark:border-cyan-500 hover:bg-sky-700 dark:hover:bg-cyan-400'
    : CATEGORY_STYLES[item.category];

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.08 }}
      disabled={disabled}
      onClick={(e) => {
        // Blur after pointer click so keyboard Enter immediately evaluates '='
        if (e.detail > 0) e.currentTarget.blur();
        item.onClick();
      }}
      aria-label={item.ariaLabel}
      aria-pressed={item.active !== undefined ? item.active : undefined}
      title={item.title ?? item.ariaLabel}
      className={`h-11 sm:h-12 w-full rounded-lg border flex items-center justify-center select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-950 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${activeStyle}`}
    >
      {item.label}
    </motion.button>
  );
}

export function Keypad({
  isSecondMode,
  memory,
  isCalculating,
  handlers,
}: KeypadProps) {
  const memoryKeys: KeyDef[] = [
    {
      id: 'mc',
      label: 'MC',
      ariaLabel: 'Memory clear',
      category: 'scientific',
      onClick: handlers.onMemoryClear,
    },
    {
      id: 'mr',
      label: 'MR',
      ariaLabel: 'Memory recall',
      category: 'scientific',
      onClick: handlers.onMemoryRecall,
    },
    {
      id: 'm-plus',
      label: 'M+',
      ariaLabel: 'Add current value to memory',
      category: 'scientific',
      onClick: handlers.onMemoryAdd,
    },
    {
      id: 'm-minus',
      label: 'M−',
      ariaLabel: 'Subtract current value from memory',
      category: 'scientific',
      onClick: handlers.onMemorySubtract,
    },
  ];

  // Left 4x6 Scientific Function Matrix
  const scientificKeys: KeyDef[] = [
    // Row 1
    {
      id: '2nd',
      label: '2nd',
      ariaLabel: 'Toggle second inverse functions',
      category: 'scientific',
      active: isSecondMode,
      onClick: handlers.onToggleSecond,
    },
    {
      id: 'pi',
      label: 'π',
      ariaLabel: 'Pi constant',
      category: 'scientific',
      onClick: () => handlers.onInsert('π'),
    },
    {
      id: 'e',
      label: 'e',
      ariaLabel: "Euler's number e",
      category: 'scientific',
      onClick: () => handlers.onInsert('e'),
    },
    {
      id: 'rand',
      label: 'Rand',
      ariaLabel: 'Insert random number between 0 and 1',
      category: 'scientific',
      onClick: handlers.onRandom,
    },

    // Row 2: Trig / Inverse Trig + Reciprocal
    {
      id: 'sin',
      label: isSecondMode ? (
        <span>
          sin<sup>−1</sup>
        </span>
      ) : (
        'sin'
      ),
      ariaLabel: isSecondMode ? 'Inverse sine (asin)' : 'Sine',
      category: 'scientific',
      onClick: () => handlers.onFunction(isSecondMode ? 'asin(' : 'sin('),
    },
    {
      id: 'cos',
      label: isSecondMode ? (
        <span>
          cos<sup>−1</sup>
        </span>
      ) : (
        'cos'
      ),
      ariaLabel: isSecondMode ? 'Inverse cosine (acos)' : 'Cosine',
      category: 'scientific',
      onClick: () => handlers.onFunction(isSecondMode ? 'acos(' : 'cos('),
    },
    {
      id: 'tan',
      label: isSecondMode ? (
        <span>
          tan<sup>−1</sup>
        </span>
      ) : (
        'tan'
      ),
      ariaLabel: isSecondMode ? 'Inverse tangent (atan)' : 'Tangent',
      category: 'scientific',
      onClick: () => handlers.onFunction(isSecondMode ? 'atan(' : 'tan('),
    },
    {
      id: 'inv',
      label: '1/x',
      ariaLabel: 'Reciprocal 1 divided by x',
      category: 'scientific',
      onClick: () => handlers.onFunction('1/('),
    },

    // Row 3: Hyperbolic + Absolute Value
    {
      id: 'sinh',
      label: isSecondMode ? (
        <span>
          sinh<sup>−1</sup>
        </span>
      ) : (
        'sinh'
      ),
      ariaLabel: isSecondMode ? 'Inverse hyperbolic sine' : 'Hyperbolic sine',
      category: 'scientific',
      onClick: () => handlers.onFunction(isSecondMode ? 'asinh(' : 'sinh('),
    },
    {
      id: 'cosh',
      label: isSecondMode ? (
        <span>
          cosh<sup>−1</sup>
        </span>
      ) : (
        'cosh'
      ),
      ariaLabel: isSecondMode ? 'Inverse hyperbolic cosine' : 'Hyperbolic cosine',
      category: 'scientific',
      onClick: () => handlers.onFunction(isSecondMode ? 'acosh(' : 'cosh('),
    },
    {
      id: 'tanh',
      label: isSecondMode ? (
        <span>
          tanh<sup>−1</sup>
        </span>
      ) : (
        'tanh'
      ),
      ariaLabel: isSecondMode ? 'Inverse hyperbolic tangent' : 'Hyperbolic tangent',
      category: 'scientific',
      onClick: () => handlers.onFunction(isSecondMode ? 'atanh(' : 'tanh('),
    },
    {
      id: 'abs',
      label: '|x|',
      ariaLabel: 'Absolute value',
      category: 'scientific',
      onClick: () => handlers.onFunction('abs('),
    },

    // Row 4: Powers + Factorial
    {
      id: 'sq',
      label: (
        <span>
          x<sup>2</sup>
        </span>
      ),
      ariaLabel: 'Square',
      category: 'scientific',
      onClick: () => handlers.onPostfix('^2'),
    },
    {
      id: 'cube',
      label: (
        <span>
          x<sup>3</sup>
        </span>
      ),
      ariaLabel: 'Cube',
      category: 'scientific',
      onClick: () => handlers.onPostfix('^3'),
    },
    {
      id: 'pow',
      label: (
        <span>
          x<sup>y</sup>
        </span>
      ),
      ariaLabel: 'Power x to the y',
      category: 'scientific',
      onClick: () => handlers.onOperator('^'),
    },
    {
      id: 'fact',
      label: 'n!',
      ariaLabel: 'Factorial',
      category: 'scientific',
      onClick: () => handlers.onPostfix('!'),
    },

    // Row 5: Roots + Exponential Powers
    {
      id: 'sqrt',
      label: '√x',
      ariaLabel: 'Square root',
      category: 'scientific',
      onClick: () => handlers.onFunction('√('),
    },
    {
      id: 'cbrt',
      label: '∛x',
      ariaLabel: 'Cube root',
      category: 'scientific',
      onClick: () => handlers.onFunction('∛('),
    },
    {
      id: 'pow10',
      label: (
        <span>
          10<sup>x</sup>
        </span>
      ),
      ariaLabel: '10 raised to the power x',
      category: 'scientific',
      onClick: () => handlers.onFunction('10^('),
    },
    {
      id: 'exp-e',
      label: (
        <span>
          e<sup>x</sup>
        </span>
      ),
      ariaLabel: 'e raised to the power x',
      category: 'scientific',
      onClick: () => handlers.onFunction('e^('),
    },

    // Row 6: Logarithms + Modulo + EXP
    {
      id: 'log',
      label: 'log',
      ariaLabel: 'Base 10 logarithm',
      category: 'scientific',
      onClick: () => handlers.onFunction('log('),
    },
    {
      id: 'ln',
      label: 'ln',
      ariaLabel: 'Natural logarithm',
      category: 'scientific',
      onClick: () => handlers.onFunction('ln('),
    },
    {
      id: 'mod',
      label: 'mod',
      ariaLabel: 'Modulo remainder',
      category: 'scientific',
      onClick: () => handlers.onOperator(' mod '),
    },
    {
      id: 'exp-sci',
      label: 'EXP',
      ariaLabel: 'Scientific notation exponent (E)',
      category: 'scientific',
      onClick: handlers.onExpNotation,
    },
  ];

  // Right 4x6 Primary Number, Operator & Action Matrix
  const basicKeys: KeyDef[] = [
    // Row 1
    {
      id: 'lparen',
      label: '(',
      ariaLabel: 'Open parenthesis',
      category: 'scientific',
      onClick: () => handlers.onInsert('('),
    },
    {
      id: 'rparen',
      label: ')',
      ariaLabel: 'Close parenthesis',
      category: 'scientific',
      onClick: () => handlers.onInsert(')'),
    },
    {
      id: 'percent',
      label: '%',
      ariaLabel: 'Percentage',
      category: 'scientific',
      onClick: () => handlers.onPostfix('%'),
    },
    {
      id: 'ac',
      label: 'AC',
      ariaLabel: 'All clear',
      category: 'action',
      onClick: handlers.onAllClear,
    },

    // Row 2
    {
      id: 'c',
      label: 'C',
      ariaLabel: 'Clear current entry',
      category: 'action',
      onClick: handlers.onClearEntry,
    },
    {
      id: 'backspace',
      label: <Delete className="w-4 h-4" aria-hidden="true" />,
      ariaLabel: 'Backspace',
      category: 'action',
      onClick: handlers.onBackspace,
    },
    {
      id: 'sign',
      label: '±',
      ariaLabel: 'Toggle positive or negative sign',
      category: 'scientific',
      onClick: handlers.onToggleSign,
    },
    {
      id: 'divide',
      label: '÷',
      ariaLabel: 'Divide',
      category: 'operator',
      onClick: () => handlers.onOperator('÷'),
    },

    // Row 3
    {
      id: '7',
      label: '7',
      ariaLabel: '7',
      category: 'number',
      onClick: () => handlers.onInsert('7'),
    },
    {
      id: '8',
      label: '8',
      ariaLabel: '8',
      category: 'number',
      onClick: () => handlers.onInsert('8'),
    },
    {
      id: '9',
      label: '9',
      ariaLabel: '9',
      category: 'number',
      onClick: () => handlers.onInsert('9'),
    },
    {
      id: 'multiply',
      label: '×',
      ariaLabel: 'Multiply',
      category: 'operator',
      onClick: () => handlers.onOperator('×'),
    },

    // Row 4
    {
      id: '4',
      label: '4',
      ariaLabel: '4',
      category: 'number',
      onClick: () => handlers.onInsert('4'),
    },
    {
      id: '5',
      label: '5',
      ariaLabel: '5',
      category: 'number',
      onClick: () => handlers.onInsert('5'),
    },
    {
      id: '6',
      label: '6',
      ariaLabel: '6',
      category: 'number',
      onClick: () => handlers.onInsert('6'),
    },
    {
      id: 'subtract',
      label: '−',
      ariaLabel: 'Subtract',
      category: 'operator',
      onClick: () => handlers.onOperator('−'),
    },

    // Row 5
    {
      id: '1',
      label: '1',
      ariaLabel: '1',
      category: 'number',
      onClick: () => handlers.onInsert('1'),
    },
    {
      id: '2',
      label: '2',
      ariaLabel: '2',
      category: 'number',
      onClick: () => handlers.onInsert('2'),
    },
    {
      id: '3',
      label: '3',
      ariaLabel: '3',
      category: 'number',
      onClick: () => handlers.onInsert('3'),
    },
    {
      id: 'add',
      label: '+',
      ariaLabel: 'Add',
      category: 'operator',
      onClick: () => handlers.onOperator('+'),
    },

    // Row 6
    {
      id: '0',
      label: '0',
      ariaLabel: '0',
      category: 'number',
      onClick: () => handlers.onInsert('0'),
    },
    {
      id: 'decimal',
      label: '.',
      ariaLabel: 'Decimal point',
      category: 'number',
      onClick: () => handlers.onInsert('.'),
    },
    {
      id: 'ans',
      label: 'Ans',
      ariaLabel: 'Insert previous answer',
      category: 'scientific',
      onClick: () => handlers.onInsert('Ans'),
    },
    {
      id: 'equals',
      label: '=',
      ariaLabel: 'Calculate result',
      category: 'equals',
      onClick: handlers.onEquals,
    },
  ];

  return (
    <section aria-label="Calculator keypad" className="space-y-3">
      {/* Memory register controls */}
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Memory controls">
        {memoryKeys.map((item) => (
          <CalcButton
            key={item.id}
            item={item}
            disabled={(item.id === 'mc' || item.id === 'mr') && memory === 0}
          />
        ))}
      </div>

      {/* Color-grouped keypad: Basic first on mobile, Scientific left + Basic right on desktop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className="order-2 md:order-1 grid grid-cols-4 gap-2"
          role="group"
          aria-label="Scientific functions"
        >
          {scientificKeys.map((item) => (
            <CalcButton key={item.id} item={item} />
          ))}
        </div>

        <div
          className="order-1 md:order-2 grid grid-cols-4 gap-2"
          role="group"
          aria-label="Numbers and basic operators"
        >
          {basicKeys.map((item) => (
            <CalcButton
              key={item.id}
              item={item}
              disabled={item.id === 'equals' && isCalculating}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
