import {
  AngleMode,
  MathEvaluationError,
  evaluateExpression,
  formatResult,
} from '../../shared/mathEngine';

const SMART_TOKEN_SUFFIXES = [
  'asinh(',
  'acosh(',
  'atanh(',
  'sinh(',
  'cosh(',
  'tanh(',
  'asin(',
  'acos(',
  'atan(',
  'cbrt(',
  'sqrt(',
  'sin(',
  'cos(',
  'tan(',
  'log(',
  'abs(',
  'exp(',
  'ln(',
  '10^(',
  'e^(',
  ' mod ',
  'Ans',
  '√(',
  '∛(',
];

/**
 * Deletes either a complete function/keyword token at the end of the expression
 * or a single character.
 */
export function backspaceExpression(expr: string): string {
  if (!expr) return '';
  for (const suffix of SMART_TOKEN_SUFFIXES) {
    if (expr.endsWith(suffix)) {
      return expr.slice(0, -suffix.length);
    }
  }
  return expr.slice(0, -1);
}

/**
 * Clears only the current trailing operand/entry (C / Clear Entry behavior).
 */
export function clearCurrentEntry(expr: string): string {
  const trimmed = expr.trimEnd();
  if (!trimmed) return '';

  // Remove trailing numeric literal (including scientific notation like 1.5E-4)
  const numMatch = trimmed.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d*)?$/);
  if (numMatch && numMatch.index !== undefined) {
    return trimmed.slice(0, numMatch.index);
  }

  // Remove trailing identifier or Ans/π/e
  const idMatch = trimmed.match(/(?:Ans|π|e|[a-zA-Z]+\(?)$/);
  if (idMatch && idMatch.index !== undefined) {
    return trimmed.slice(0, idMatch.index);
  }

  return backspaceExpression(trimmed);
}

/**
 * Toggles the sign (+/-) of the trailing number or wraps/unwraps the current expression.
 */
export function toggleSignInExpression(expr: string): string {
  if (!expr) return '-';
  if (expr === '-') return '';

  // If wrapped at the end as (-123.45), unwrap it to 123.45
  const wrappedNegMatch = expr.match(/\(-(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)\)$/);
  if (wrappedNegMatch && wrappedNegMatch.index !== undefined) {
    return expr.slice(0, wrappedNegMatch.index) + wrappedNegMatch[1];
  }

  // If expression itself is just -123.45, unwrap to 123.45
  const leadingNegMatch = expr.match(/^-(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)$/);
  if (leadingNegMatch) {
    return leadingNegMatch[1];
  }

  // If expression ends with a standalone number at start, prepend -
  const pureNumberMatch = expr.match(/^(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)$/);
  if (pureNumberMatch) {
    return `-${pureNumberMatch[1]}`;
  }

  // If expression ends with a number after an operator or '(', wrap as (-num)
  const trailingNumMatch = expr.match(/(.*?)(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)$/);
  if (trailingNumMatch) {
    const [, prefix, num] = trailingNumMatch;
    return `${prefix}(-${num})`;
  }

  // If ends with "(-", remove it
  if (expr.endsWith('(-')) {
    return expr.slice(0, -2);
  }

  // Otherwise append "(-"
  return `${expr}(-`;
}

/**
 * Computes a non-intrusive live preview while the user is typing.
 * Incomplete trailing syntax (e.g. "2+", "sin(") yields null instead of an error,
 * while concrete math errors (divide by zero, log(0), sqrt(-1)) are surfaced immediately.
 */
export function computeLivePreview(
  expr: string,
  angleMode: AngleMode,
  ansValue: number
): { preview: string | null; error: string | null } {
  const trimmed = expr.trim();
  if (!trimmed) {
    return { preview: null, error: null };
  }

  // Auto-close unmatched '(' during live preview so "sin(30" previews "0.5" immediately
  let openCount = 0;
  let closeCount = 0;
  for (const ch of trimmed) {
    if (ch === '(') openCount++;
    else if (ch === ')') closeCount++;
  }

  let candidate = trimmed;
  if (openCount > closeCount) {
    candidate = trimmed + ')'.repeat(openCount - closeCount);
  }

  try {
    const evaluated = evaluateExpression(candidate, angleMode, ansValue);
    return { preview: evaluated.formatted, error: null };
  } catch (err) {
    if (err instanceof MathEvaluationError) {
      if (err.code === 'DOMAIN' || err.code === 'DIV_ZERO' || err.code === 'OVERFLOW') {
        return { preview: null, error: err.message };
      }
    }
    // Suppress transient syntax errors while mid-expression
    return { preview: null, error: null };
  }
}

export { evaluateExpression, formatResult, MathEvaluationError };
