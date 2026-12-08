import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MathEvaluationError,
  evaluateCalculationRequest,
} from './evaluator';

test('basic arithmetic and operator precedence', () => {
  assert.equal(evaluateCalculationRequest('2 + 3 * 4', 'DEG').result, 14);
  assert.equal(evaluateCalculationRequest('(2 + 3) * 4', 'DEG').result, 20);
  assert.equal(evaluateCalculationRequest('((10 - 2) / 4) ^ 3', 'DEG').result, 8);
});

test('floating-point precision cleanup', () => {
  assert.equal(evaluateCalculationRequest('0.1 + 0.2', 'DEG').result, 0.3);
  assert.equal(evaluateCalculationRequest('0.3 - 0.1', 'DEG').result, 0.2);
  assert.equal(evaluateCalculationRequest('0.1 + 0.2', 'DEG').formatted, '0.3');
});

test('trigonometric functions across DEG, RAD, and GRAD', () => {
  assert.equal(evaluateCalculationRequest('sin(30)', 'DEG').result, 0.5);
  assert.equal(evaluateCalculationRequest('cos(90)', 'DEG').result, 0);
  assert.equal(evaluateCalculationRequest('tan(45)', 'DEG').result, 1);
  assert.equal(evaluateCalculationRequest('asin(0.5)', 'DEG').result, 30);

  assert.equal(evaluateCalculationRequest('sin(pi / 6)', 'RAD').result, 0.5);
  assert.equal(evaluateCalculationRequest('cos(pi / 2)', 'RAD').result, 0);

  assert.equal(evaluateCalculationRequest('sin(100)', 'GRAD').result, 1);
  assert.equal(evaluateCalculationRequest('cos(100)', 'GRAD').result, 0);
});

test('hyperbolic functions', () => {
  assert.equal(evaluateCalculationRequest('sinh(0)', 'DEG').result, 0);
  assert.equal(evaluateCalculationRequest('cosh(0)', 'DEG').result, 1);
  assert.equal(evaluateCalculationRequest('tanh(0)', 'DEG').result, 0);
});

test('logarithms, roots, and exponents', () => {
  assert.equal(evaluateCalculationRequest('log(1000)', 'DEG').result, 3);
  assert.equal(evaluateCalculationRequest('ln(e)', 'DEG').result, 1);
  assert.equal(evaluateCalculationRequest('2^10', 'DEG').result, 1024);
  assert.equal(evaluateCalculationRequest('2^3^2', 'DEG').result, 512);
  assert.equal(evaluateCalculationRequest('-2^2', 'DEG').result, -4);
  assert.equal(evaluateCalculationRequest('(-2)^2', 'DEG').result, 4);
  assert.equal(evaluateCalculationRequest('2^-3', 'DEG').result, 0.125);
  assert.equal(evaluateCalculationRequest('√(144)', 'DEG').result, 12);
  assert.equal(evaluateCalculationRequest('∛(-27)', 'DEG').result, -3);
  assert.equal(evaluateCalculationRequest('10^(3)', 'DEG').result, 1000);
});

test('factorial, percentage, modulo, abs, and scientific notation', () => {
  assert.equal(evaluateCalculationRequest('5!', 'DEG').result, 120);
  assert.equal(evaluateCalculationRequest('0!', 'DEG').result, 1);
  assert.equal(evaluateCalculationRequest('-5!', 'DEG').result, -120);
  assert.equal(evaluateCalculationRequest('50%', 'DEG').result, 0.5);
  assert.equal(evaluateCalculationRequest('200 * 50%', 'DEG').result, 100);
  assert.equal(evaluateCalculationRequest('10 mod 3', 'DEG').result, 1);
  assert.equal(evaluateCalculationRequest('abs(-42.5)', 'DEG').result, 42.5);
  assert.equal(evaluateCalculationRequest('2.5E3', 'DEG').result, 2500);
  assert.equal(evaluateCalculationRequest('1.5e-2', 'DEG').result, 0.015);
});

test('implicit multiplication and Ans register', () => {
  assert.equal(evaluateCalculationRequest('2(3 + 4)', 'DEG').result, 14);
  assert.equal(evaluateCalculationRequest('(2 + 3)(4 + 1)', 'DEG').result, 25);
  assert.equal(evaluateCalculationRequest('2sin(30)', 'DEG').result, 1);
  assert.equal(evaluateCalculationRequest('Ans * 2', 'DEG', 21).result, 42);
});

test('rejects invalid inputs, domain errors, and division by zero cleanly', () => {
  assert.throws(
    () => evaluateCalculationRequest('1 / 0', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DIV_ZERO'
  );
  assert.throws(
    () => evaluateCalculationRequest('10 mod 0', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DIV_ZERO'
  );
  assert.throws(
    () => evaluateCalculationRequest('√(-1)', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DOMAIN'
  );
  assert.throws(
    () => evaluateCalculationRequest('log(0)', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DOMAIN'
  );
  assert.throws(
    () => evaluateCalculationRequest('asin(2)', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DOMAIN'
  );
  assert.throws(
    () => evaluateCalculationRequest('tan(90)', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DOMAIN'
  );
  assert.throws(
    () => evaluateCalculationRequest('(-1)!', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DOMAIN'
  );
  assert.throws(
    () => evaluateCalculationRequest('2.5!', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'DOMAIN'
  );
  assert.throws(
    () => evaluateCalculationRequest('(2 + 3', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'SYNTAX'
  );
  assert.throws(
    () => evaluateCalculationRequest('process.exit(1)', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'SYNTAX'
  );
  assert.throws(
    () => evaluateCalculationRequest('1 + 2; alert(1)', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'VALIDATION'
  );
  assert.throws(
    () => evaluateCalculationRequest('1+'.repeat(260) + '1', 'DEG'),
    (err: unknown) => err instanceof MathEvaluationError && err.code === 'VALIDATION'
  );
});
