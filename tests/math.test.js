import test from 'node:test';
import assert from 'node:assert/strict';
import { safeDivide, clamp, pctToRate, roundTo, niceTicks } from '../src/shared/math.js';

test('safeDivide returns the fallback for zero, NaN and Infinity', () => {
  assert.equal(safeDivide(10, 4), 2.5);
  assert.equal(safeDivide(10, 0), null);
  assert.equal(safeDivide(10, 0, 0), 0);
  assert.equal(safeDivide(10, NaN, -1), -1);
  assert.equal(safeDivide(10, Infinity, -1), -1);
  assert.equal(safeDivide(Infinity, 2, -1), -1);
  assert.equal(safeDivide(NaN, 2), null);
  assert.equal(safeDivide(-6, 3), -2);
});

test('clamp keeps values in range and sends non-finite values to min', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(50, 0, 10), 10);
  assert.equal(clamp(NaN, 1, 10), 1);
  assert.equal(clamp(Infinity, 1, 10), 1);
  assert.equal(clamp(-Infinity, 1, 10), 1);
});

test('pctToRate converts 0-100 to 0-1', () => {
  assert.equal(pctToRate(0), 0);
  assert.ok(Math.abs(pctToRate(2.9) - 0.029) < 1e-12);
  assert.equal(pctToRate(100), 1);
});

test('roundTo rounds for display and passes non-finite values through', () => {
  assert.equal(roundTo(48.9130435, 2), 48.91);
  assert.equal(roundTo(1.005, 2), 1.01);
  assert.equal(roundTo(99.6, 0), 100);
  assert.ok(Number.isNaN(roundTo(NaN, 2)));
  assert.equal(roundTo(Infinity, 2), Infinity);
});

test('niceTicks returns round values inside the range', () => {
  assert.deepEqual(niceTicks(0, 100, 4), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(niceTicks(-100, 300, 4), [-100, 0, 100, 200, 300]);
  const ticks = niceTicks(0, 3456, 3);
  assert.ok(ticks[0] >= 0 && ticks[ticks.length - 1] <= 3456);
  assert.deepEqual(niceTicks(5, 5), [5]);
  assert.deepEqual(niceTicks(NaN, 5), [NaN]);
});
