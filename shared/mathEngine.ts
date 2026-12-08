/**
 * Safe, zero-eval mathematical expression tokenizer, Shunting-Yard parser,
 * and RPN evaluator supporting DEG / RAD / GRAD angle modes, scientific
 * functions, constants, factorial, percentage, modulo, and precision cleanup.
 */

export type AngleMode = 'DEG' | 'RAD' | 'GRAD';

export class MathEvaluationError extends Error {
  public readonly code: 'SYNTAX' | 'DOMAIN' | 'DIV_ZERO' | 'OVERFLOW' | 'VALIDATION';

  constructor(
    message: string,
    code: 'SYNTAX' | 'DOMAIN' | 'DIV_ZERO' | 'OVERFLOW' | 'VALIDATION' = 'SYNTAX'
  ) {
    super(message);
    this.name = 'MathEvaluationError';
    this.code = code;
  }
}

export interface EvaluationResult {
  result: number;
  formatted: string;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'operator'; value: '+' | '-' | '*' | '/' | '^' | 'mod' | 'u-' | 'u+' }
  | { type: 'postfix'; value: '!' | '%' }
  | { type: 'function'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

const MAX_EXPRESSION_LENGTH = 500;

// Strict character allowlist before tokenization (defense-in-depth)
const ALLOWED_CHARS_REGEX = /^[0-9a-zA-Z.+\-*/^!%()×÷−π√∛\s]+$/;

const SUPPORTED_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'log',
  'ln',
  'exp',
  'sqrt',
  'cbrt',
  'abs',
  'rand',
]);

const OPERATOR_PRECEDENCE: Record<string, number> = {
  '+': 2,
  '-': 2,
  '*': 3,
  '/': 3,
  mod: 3,
  'u-': 4,
  'u+': 4,
  '^': 5,
  '!': 6,
  '%': 6,
};

const RIGHT_ASSOCIATIVE = new Set(['^', 'u-', 'u+']);

/**
 * Cleans IEEE-754 floating-point rounding artifacts (e.g. 0.1 + 0.2 -> 0.3)
 * while preserving true high-magnitude and microscopic scientific numbers.
 */
export function cleanFloat(value: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  if (value === 0 || Object.is(value, -0)) {
    return 0;
  }
  // 14 significant digits removes binary float tails like 0.30000000000000004
  // and 0.49999999999999994 without truncating 13-digit integers.
  const cleaned = Number(value.toPrecision(14));
  return cleaned === 0 ? 0 : cleaned;
}

/**
 * Formats a numeric result for human-readable display, switching to clean
 * scientific notation for very large or very small magnitudes.
 */
export function formatResult(value: number): string {
  const num = cleanFloat(value);
  if (num === 0) return '0';

  const abs = Math.abs(num);
  if (abs >= 1e12 || abs < 1e-7) {
    // Format exponential without redundant "+" or trailing zeros in mantissa
    const expStr = num.toExponential(10);
    const [mantissa, exponent] = expStr.split('e');
    const trimmedMantissa = mantissa.replace(/\.?0+$/, '');
    return `${trimmedMantissa}e${exponent}`;
  }

  return String(num);
}

/**
 * Validates raw expression string and normalizes display math symbols.
 */
export function validateAndNormalizeExpression(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new MathEvaluationError('Expression must be a string.', 'VALIDATION');
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new MathEvaluationError('Expression cannot be empty.', 'VALIDATION');
  }

  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    throw new MathEvaluationError(
      `Expression exceeds maximum length of ${MAX_EXPRESSION_LENGTH} characters.`,
      'VALIDATION'
    );
  }

  if (!ALLOWED_CHARS_REGEX.test(trimmed)) {
    throw new MathEvaluationError(
      'Expression contains invalid or unsupported characters.',
      'VALIDATION'
    );
  }

  return trimmed
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, ' pi ')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√/g, 'sqrt')
    .replace(/∛\(/g, 'cbrt(')
    .replace(/∛/g, 'cbrt');
}

/**
 * Converts an angle from the active AngleMode into radians.
 */
function toRadians(angle: number, mode: AngleMode): number {
  switch (mode) {
    case 'DEG':
      return (angle * Math.PI) / 180;
    case 'GRAD':
      return (angle * Math.PI) / 200;
    case 'RAD':
      return angle;
  }
}

/**
 * Converts an angle from radians into the active AngleMode.
 */
function fromRadians(radians: number, mode: AngleMode): number {
  switch (mode) {
    case 'DEG':
      return (radians * 180) / Math.PI;
    case 'GRAD':
      return (radians * 200) / Math.PI;
    case 'RAD':
      return radians;
  }
}

/**
 * Computes exact factorial for non-negative integers up to 170.
 */
function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) {
    throw new MathEvaluationError(
      'Domain error: factorial is only defined for non-negative integers.',
      'DOMAIN'
    );
  }
  if (n > 170) {
    throw new MathEvaluationError(
      'Result exceeds maximum representable value (factorial max 170!).',
      'OVERFLOW'
    );
  }
  let acc = 1;
  for (let i = 2; i <= n; i++) {
    acc *= i;
  }
  return acc;
}

/**
 * Tokenizes a normalized math expression and inserts implicit multiplication
 * tokens (e.g. `2pi` -> `2 * pi`, `2(3)` -> `2 * (3)`, `2sin(30)` -> `2 * sin(30)`).
 */
function tokenize(expr: string, ansValue: number): Token[] {
  const rawTokens: Token[] = [];
  let i = 0;

  // Determines whether a '+' or '-' at the current position is unary prefix
  const expectsOperand = (): boolean => {
    if (rawTokens.length === 0) return true;
    const prev = rawTokens[rawTokens.length - 1];
    return prev.type === 'operator' || prev.type === 'lparen' || prev.type === 'function';
  };

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number literal (including decimal and scientific notation like 1.5E-4 or 2e3)
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < expr.length && /[0-9]/.test(expr[i + 1]))) {
      const slice = expr.slice(i);
      const numMatch = slice.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!numMatch) {
        throw new MathEvaluationError('Invalid numeric format.', 'SYNTAX');
      }

      const tokenStr = numMatch[0];
      // Guard against malformed trailing decimal followed immediately by another dot (e.g. 1.2.3)
      const afterIndex = i + tokenStr.length;
      if (afterIndex < expr.length && expr[afterIndex] === '.') {
        throw new MathEvaluationError('Invalid numeric format: multiple decimal points.', 'SYNTAX');
      }

      const numVal = Number(tokenStr);
      if (!Number.isFinite(numVal)) {
        throw new MathEvaluationError('Numeric literal out of range.', 'OVERFLOW');
      }

      rawTokens.push({ type: 'number', value: numVal });
      i += tokenStr.length;
      continue;
    }

    if (ch === '.') {
      throw new MathEvaluationError('Invalid standalone decimal point.', 'SYNTAX');
    }

    // Identifiers: functions, constants (pi, e, ans), or 'mod' operator
    if (/[a-zA-Z]/.test(ch)) {
      const slice = expr.slice(i);
      const idMatch = slice.match(/^[a-zA-Z]+/);
      const rawId = idMatch![0];
      const id = rawId.toLowerCase();
      i += rawId.length;

      if (id === 'pi') {
        rawTokens.push({ type: 'number', value: Math.PI });
      } else if (id === 'e') {
        rawTokens.push({ type: 'number', value: Math.E });
      } else if (id === 'ans') {
        rawTokens.push({ type: 'number', value: ansValue });
      } else if (id === 'mod') {
        rawTokens.push({ type: 'operator', value: 'mod' });
      } else if (SUPPORTED_FUNCTIONS.has(id)) {
        rawTokens.push({ type: 'function', value: id });
      } else {
        throw new MathEvaluationError(`Unknown function or constant: "${rawId}".`, 'SYNTAX');
      }
      continue;
    }

    if (ch === '(') {
      rawTokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      rawTokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if (ch === '!' || ch === '%') {
      rawTokens.push({ type: 'postfix', value: ch });
      i++;
      continue;
    }

    if (ch === '+' || ch === '-') {
      if (expectsOperand()) {
        rawTokens.push({ type: 'operator', value: ch === '-' ? 'u-' : 'u+' });
      } else {
        rawTokens.push({ type: 'operator', value: ch });
      }
      i++;
      continue;
    }

    if (ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'operator', value: ch });
      i++;
      continue;
    }

    throw new MathEvaluationError(`Unexpected symbol: "${ch}".`, 'SYNTAX');
  }

  // Insert implicit multiplication where mathematically unambiguous
  const withImplicit: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const curr = rawTokens[idx];
    if (idx > 0) {
      const prev = rawTokens[idx - 1];
      const prevProducesValue =
        prev.type === 'number' || prev.type === 'rparen' || prev.type === 'postfix';
      const currStartsValue =
        curr.type === 'number' || curr.type === 'lparen' || curr.type === 'function';

      if (prevProducesValue && currStartsValue) {
        withImplicit.push({ type: 'operator', value: '*' });
      }
    }
    withImplicit.push(curr);
  }

  return withImplicit;
}

/**
 * Shunting-Yard parser: converts infix tokens into Reverse Polish Notation (RPN).
 */
function toRPN(tokens: Token[]): Token[] {
  const output: Token[] = [];
  const opStack: Token[] = [];

  for (let idx = 0; idx < tokens.length; idx++) {
    const token = tokens[idx];

    if (token.type === 'number') {
      output.push(token);
      continue;
    }

    if (token.type === 'function') {
      // Allow both sqrt(9) and unary shorthand like sqrt9
      const next = tokens[idx + 1];
      if (!next) {
        throw new MathEvaluationError(`Missing argument for function "${token.value}".`, 'SYNTAX');
      }
      opStack.push(token);
      continue;
    }

    if (token.type === 'postfix') {
      if (
        idx === 0 ||
        (tokens[idx - 1].type !== 'number' &&
          tokens[idx - 1].type !== 'rparen' &&
          tokens[idx - 1].type !== 'postfix')
      ) {
        throw new MathEvaluationError(`Operator "${token.value}" requires a preceding operand.`, 'SYNTAX');
      }
      // Postfix has highest precedence (6), pop equal-precedence postfix or functions if any
      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1];
        if (top.type === 'postfix' || top.type === 'function') {
          output.push(opStack.pop()!);
        } else {
          break;
        }
      }
      output.push(token);
      continue;
    }

    if (token.type === 'operator') {
      if (token.value === 'u-' || token.value === 'u+') {
        // Prefix unary operators bind to what follows; do not pop pending operators
        opStack.push(token);
        continue;
      }

      const currPrec = OPERATOR_PRECEDENCE[token.value];
      const isRightAssoc = RIGHT_ASSOCIATIVE.has(token.value);

      while (opStack.length > 0) {
        const top = opStack[opStack.length - 1];
        if (top.type === 'lparen') break;

        if (top.type === 'function') {
          output.push(opStack.pop()!);
          continue;
        }

        if (top.type === 'operator') {
          const topPrec = OPERATOR_PRECEDENCE[top.value];
          if ((!isRightAssoc && currPrec <= topPrec) || (isRightAssoc && currPrec < topPrec)) {
            output.push(opStack.pop()!);
            continue;
          }
        }
        break;
      }

      opStack.push(token);
      continue;
    }

    if (token.type === 'lparen') {
      opStack.push(token);
      continue;
    }

    if (token.type === 'rparen') {
      // Reject empty parentheses like "()" except zero-arg rand()
      if (idx > 0 && tokens[idx - 1].type === 'lparen') {
        const fnToken = idx >= 2 ? tokens[idx - 2] : undefined;
        const isZeroArgRand =
          fnToken !== undefined && fnToken.type === 'function' && fnToken.value === 'rand';
        if (isZeroArgRand) {
          output.push({ type: 'number', value: 1 });
        } else {
          throw new MathEvaluationError('Empty parentheses "()" are not valid.', 'SYNTAX');
        }
      }

      let foundLeft = false;
      while (opStack.length > 0) {
        const top = opStack.pop()!;
        if (top.type === 'lparen') {
          foundLeft = true;
          break;
        }
        output.push(top);
      }

      if (!foundLeft) {
        throw new MathEvaluationError('Mismatched parentheses: unexpected ")".', 'SYNTAX');
      }

      if (opStack.length > 0 && opStack[opStack.length - 1].type === 'function') {
        output.push(opStack.pop()!);
      }
    }
  }

  while (opStack.length > 0) {
    const top = opStack.pop()!;
    if (top.type === 'lparen' || top.type === 'rparen') {
      throw new MathEvaluationError('Mismatched parentheses: missing ")".', 'SYNTAX');
    }
    output.push(top);
  }

  return output;
}

/**
 * Evaluates a function token on a single numeric argument under the given AngleMode.
 */
function applyFunction(name: string, arg: number, mode: AngleMode): number {
  switch (name) {
    case 'sin': {
      if (mode === 'DEG') {
        const norm = ((arg % 360) + 360) % 360;
        if (norm === 0 || norm === 180) return 0;
        if (norm === 30 || norm === 150) return 0.5;
        if (norm === 210 || norm === 330) return -0.5;
      }
      if (mode === 'GRAD') {
        const norm = ((arg % 400) + 400) % 400;
        if (norm === 0 || norm === 200) return 0;
      }
      const val = Math.sin(toRadians(arg, mode));
      return Math.abs(val) < 1e-14 ? 0 : val;
    }
    case 'cos': {
      if (mode === 'DEG') {
        const norm = ((arg % 360) + 360) % 360;
        if (norm === 90 || norm === 270) return 0;
        if (norm === 60 || norm === 300) return 0.5;
        if (norm === 120 || norm === 240) return -0.5;
      }
      if (mode === 'GRAD') {
        const norm = ((arg % 400) + 400) % 400;
        if (norm === 100 || norm === 300) return 0;
      }
      const val = Math.cos(toRadians(arg, mode));
      return Math.abs(val) < 1e-14 ? 0 : val;
    }
    case 'tan': {
      if (mode === 'DEG') {
        const norm = ((arg % 360) + 360) % 360;
        if (norm === 90 || norm === 270) {
          throw new MathEvaluationError('Domain error: tan is undefined at 90° and 270°.', 'DOMAIN');
        }
        if (norm === 0 || norm === 180) return 0;
        if (norm === 45 || norm === 225) return 1;
        if (norm === 135 || norm === 315) return -1;
      }
      if (mode === 'GRAD') {
        const norm = ((arg % 400) + 400) % 400;
        if (norm === 100 || norm === 300) {
          throw new MathEvaluationError('Domain error: tan is undefined at 100 and 300 gradians.', 'DOMAIN');
        }
      }
      const rad = toRadians(arg, mode);
      if (Math.abs(Math.cos(rad)) < 1e-14) {
        throw new MathEvaluationError('Domain error: tan is undefined at this angle.', 'DOMAIN');
      }
      const val = Math.tan(rad);
      return Math.abs(val) < 1e-14 ? 0 : val;
    }
    case 'asin': {
      if (arg < -1 || arg > 1) {
        throw new MathEvaluationError('Domain error: asin(x) requires -1 ≤ x ≤ 1.', 'DOMAIN');
      }
      return fromRadians(Math.asin(arg), mode);
    }
    case 'acos': {
      if (arg < -1 || arg > 1) {
        throw new MathEvaluationError('Domain error: acos(x) requires -1 ≤ x ≤ 1.', 'DOMAIN');
      }
      return fromRadians(Math.acos(arg), mode);
    }
    case 'atan':
      return fromRadians(Math.atan(arg), mode);
    case 'sinh':
      return Math.sinh(arg);
    case 'cosh':
      return Math.cosh(arg);
    case 'tanh':
      return Math.tanh(arg);
    case 'asinh':
      return Math.asinh(arg);
    case 'acosh':
      if (arg < 1) {
        throw new MathEvaluationError('Domain error: acosh(x) requires x ≥ 1.', 'DOMAIN');
      }
      return Math.acosh(arg);
    case 'atanh':
      if (arg <= -1 || arg >= 1) {
        throw new MathEvaluationError('Domain error: atanh(x) requires -1 < x < 1.', 'DOMAIN');
      }
      return Math.atanh(arg);
    case 'log':
      if (arg <= 0) {
        throw new MathEvaluationError('Domain error: log(x) requires x > 0.', 'DOMAIN');
      }
      return Math.log10(arg);
    case 'ln':
      if (arg <= 0) {
        throw new MathEvaluationError('Domain error: ln(x) requires x > 0.', 'DOMAIN');
      }
      return Math.log(arg);
    case 'exp':
      return Math.exp(arg);
    case 'sqrt':
      if (arg < 0) {
        throw new MathEvaluationError('Domain error: √x is undefined for negative numbers.', 'DOMAIN');
      }
      return Math.sqrt(arg);
    case 'cbrt':
      return Math.cbrt(arg);
    case 'abs':
      return Math.abs(arg);
    case 'rand':
      // Supports rand() or rand(scale)
      return Math.random() * (arg === 0 ? 1 : arg);
    default:
      throw new MathEvaluationError(`Unsupported function: "${name}".`, 'SYNTAX');
  }
}

/**
 * Evaluates an RPN token list safely.
 */
function evaluateRPN(rpn: Token[], mode: AngleMode): number {
  const stack: number[] = [];

  for (const token of rpn) {
    if (token.type === 'number') {
      stack.push(token.value);
      continue;
    }

    if (token.type === 'postfix') {
      if (stack.length < 1) {
        throw new MathEvaluationError(`Missing operand for "${token.value}".`, 'SYNTAX');
      }
      const a = stack.pop()!;
      const res = token.value === '!' ? factorial(a) : a / 100;
      stack.push(res);
      continue;
    }

    if (token.type === 'function') {
      if (token.value === 'rand' && stack.length === 0) {
        stack.push(Math.random());
        continue;
      }
      if (stack.length < 1) {
        throw new MathEvaluationError(`Missing argument for "${token.value}".`, 'SYNTAX');
      }
      const arg = stack.pop()!;
      const res = applyFunction(token.value, arg, mode);
      if (!Number.isFinite(res)) {
        throw new MathEvaluationError('Result exceeds maximum representable value (Overflow).', 'OVERFLOW');
      }
      stack.push(res);
      continue;
    }

    if (token.type === 'operator') {
      if (token.value === 'u-' || token.value === 'u+') {
        if (stack.length < 1) {
          throw new MathEvaluationError('Invalid unary operator usage.', 'SYNTAX');
        }
        const a = stack.pop()!;
        stack.push(token.value === 'u-' ? -a : a);
        continue;
      }

      if (stack.length < 2) {
        throw new MathEvaluationError(`Operator "${token.value}" is missing an operand.`, 'SYNTAX');
      }
      const b = stack.pop()!;
      const a = stack.pop()!;

      let res: number;
      switch (token.value) {
        case '+':
          res = a + b;
          break;
        case '-':
          res = a - b;
          break;
        case '*':
          res = a * b;
          break;
        case '/':
          if (b === 0) {
            throw new MathEvaluationError('Cannot divide by zero.', 'DIV_ZERO');
          }
          res = a / b;
          break;
        case 'mod':
          if (b === 0) {
            throw new MathEvaluationError('Cannot compute modulo by zero.', 'DIV_ZERO');
          }
          res = a % b;
          break;
        case '^':
          res = Math.pow(a, b);
          if (Number.isNaN(res)) {
            throw new MathEvaluationError(
              'Domain error: exponentiation produced an undefined or complex result.',
              'DOMAIN'
            );
          }
          break;
      }

      if (!Number.isFinite(res)) {
        throw new MathEvaluationError('Result exceeds maximum representable value (Overflow).', 'OVERFLOW');
      }
      stack.push(res);
    }
  }

  if (stack.length !== 1) {
    throw new MathEvaluationError('Invalid expression syntax.', 'SYNTAX');
  }

  const finalVal = cleanFloat(stack[0]);
  if (!Number.isFinite(finalVal)) {
    throw new MathEvaluationError('Result exceeds maximum representable value (Overflow).', 'OVERFLOW');
  }

  return finalVal;
}

/**
 * Evaluates a mathematical expression safely without eval() or Function().
 */
export function evaluateExpression(
  rawExpression: string,
  angleMode: AngleMode = 'DEG',
  ansValue = 0
): EvaluationResult {
  if (angleMode !== 'DEG' && angleMode !== 'RAD' && angleMode !== 'GRAD') {
    throw new MathEvaluationError('Invalid angle mode. Expected DEG, RAD, or GRAD.', 'VALIDATION');
  }
  if (typeof ansValue !== 'number' || !Number.isFinite(ansValue)) {
    throw new MathEvaluationError('Invalid Ans value.', 'VALIDATION');
  }

  const normalized = validateAndNormalizeExpression(rawExpression);
  // Special handling for empty rand() call like "rand()" -> transform to "rand(1)" before RPN
  const tokens = tokenize(normalized, ansValue);
  const rpn = toRPN(tokens);
  const result = evaluateRPN(rpn, angleMode);

  return {
    result,
    formatted: formatResult(result),
  };
}
