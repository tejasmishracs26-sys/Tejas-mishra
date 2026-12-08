import {
  AngleMode,
  EvaluationResult,
  MathEvaluationError,
  evaluateExpression,
} from '../shared/mathEngine';

export { MathEvaluationError, type AngleMode, type EvaluationResult };

export function evaluateCalculationRequest(
  expression: unknown,
  angleMode: unknown = 'DEG',
  ans: unknown = 0
): EvaluationResult {
  if (typeof expression !== 'string') {
    throw new MathEvaluationError('Field "expression" must be a non-empty string.', 'VALIDATION');
  }

  const mode = typeof angleMode === 'string' ? angleMode.toUpperCase() : '';
  if (mode !== 'DEG' && mode !== 'RAD' && mode !== 'GRAD') {
    throw new MathEvaluationError(
      'Field "angleMode" must be one of: DEG, RAD, GRAD.',
      'VALIDATION'
    );
  }

  const ansValue = ans === undefined || ans === null ? 0 : ans;
  if (typeof ansValue !== 'number' || !Number.isFinite(ansValue)) {
    throw new MathEvaluationError('Field "ans" must be a finite number.', 'VALIDATION');
  }

  return evaluateExpression(expression, mode as AngleMode, ansValue);
}
