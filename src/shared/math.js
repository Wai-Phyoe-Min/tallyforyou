/**
 * Pure math helpers. No DOM, no formatting.
 * Rounding is for display only: never round inside intermediate calculations.
 */

/** a / b, or `fallback` when b is 0/non-finite or the result is not finite. */
export function safeDivide(a, b, fallback = null) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return fallback;
  const result = a / b;
  return Number.isFinite(result) ? result : fallback;
}

/** Clamp n into [min, max]. A non-finite n returns min. */
export function clamp(n, min, max) {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/** UI percentage (0-100) to a decimal rate (0-1). */
export function pctToRate(p) {
  return p / 100;
}

/** Round to `dp` decimal places. For display only. Non-finite input is returned unchanged. */
export function roundTo(n, dp = 0) {
  if (!Number.isFinite(n)) return n;
  const factor = 10 ** dp;
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

/**
 * Round tick values between min and max (inclusive), about `count` of them.
 * Used for chart axes.
 */
export function niceTicks(min, max, count = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const raw = (max - min) / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / magnitude;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * magnitude;
  const ticks = [];
  const first = Math.ceil(min / step - 1e-9);
  for (let i = first; i * step <= max + step * 1e-9; i += 1) {
    ticks.push(parseFloat((i * step).toFixed(10)));
  }
  return ticks;
}
