/**
 * Currency table plus Intl-based formatting.
 *
 * Intl picks a currency symbol per locale, and some locales print yen and yuan
 * both as "¥" or use long codes such as "MYR". To keep every label short and
 * distinct, formatCurrency() formats with formatToParts(), swaps the currency
 * part for our own label, and drops the spacer Intl adds after a prefix code
 * (so "THB 48.91" becomes "฿48.91", not "฿ 48.91").
 */

export const EM_DASH = '—';
export const DEFAULT_CURRENCY = 'USD';

/**
 * label    shown in the UI (input prefixes, KPIs, tables, chart axes, summaries)
 * scale    multiplier for currency slider range and step only (never for values)
 * selector text of the header <select> option
 */
export const CURRENCIES = Object.freeze({
  USD: Object.freeze({ label: '$', scale: 1, selector: 'USD $' }),
  EUR: Object.freeze({ label: '€', scale: 1, selector: 'EUR €' }),
  GBP: Object.freeze({ label: '£', scale: 1, selector: 'GBP £' }),
  JPY: Object.freeze({ label: 'JP¥', scale: 100, selector: 'JPY JP¥' }),
  CNY: Object.freeze({ label: 'CN¥', scale: 10, selector: 'CNY CN¥' }),
  THB: Object.freeze({ label: '฿', scale: 50, selector: 'THB ฿' }),
  MMK: Object.freeze({ label: 'K', scale: 1000, selector: 'MMK K' }),
  KRW: Object.freeze({ label: '₩', scale: 1000, selector: 'KRW ₩' }),
  MYR: Object.freeze({ label: 'RM', scale: 5, selector: 'MYR RM' }),
});

export const CURRENCY_CODES = Object.freeze(Object.keys(CURRENCIES));

/** True only for an exact, supported ISO code (whitelist). */
export function isSupportedCurrency(code) {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(CURRENCIES, code);
}

/** Returns `code` when supported, otherwise `fallback` (USD). */
export function normalizeCurrency(code, fallback = DEFAULT_CURRENCY) {
  return isSupportedCurrency(code) ? code : fallback;
}

/** Display label for a currency. Unsupported codes use the USD label. */
export function currencyLabel(code) {
  return CURRENCIES[normalizeCurrency(code)].label;
}

/** Slider scale factor for a currency. Unsupported codes use 1. */
export function currencyScale(code) {
  return CURRENCIES[normalizeCurrency(code)].scale;
}

function makeFormat(locale, options) {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat('en-US', options);
  }
}

/**
 * Format an amount with the currency label from the table above.
 * @param {number} n
 * @param {string} code      ISO code (unsupported codes fall back to USD)
 * @param {string} [locale]  BCP 47 tag; undefined uses the runtime default
 * @param {{decimals?: number, compact?: boolean}} [opts]
 * @returns {string} "—" for null / NaN / Infinity
 */
export function formatCurrency(n, code = DEFAULT_CURRENCY, locale, { decimals = 0, compact = false } = {}) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return EM_DASH;
  const currency = normalizeCurrency(code);
  const label = CURRENCIES[currency].label;
  const options = compact
    ? { style: 'currency', currency, currencyDisplay: 'code', notation: 'compact', maximumFractionDigits: 1 }
    : { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  return makeFormat(locale, options)
    .formatToParts(n)
    .filter((part, i, parts) => !(part.type === 'literal' && i > 0 && parts[i - 1].type === 'currency'))
    .map((part) => (part.type === 'currency' ? label : part.value))
    .join('');
}

/** Plain number. "—" for non-finite input. */
export function formatNumber(n, decimals = 0, locale) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return EM_DASH;
  return makeFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
}

/** Compact number such as 1.2M. */
export function formatCompactNumber(n, locale) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return EM_DASH;
  return makeFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Takes a decimal rate (0.25 -> "25.0%"). "—" for non-finite input. */
export function formatPercent(rate, decimals = 1, locale) {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return EM_DASH;
  return makeFormat(locale, { style: 'percent', minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(rate);
}

/** Medium date style. "—" for invalid dates. */
export function formatDate(date, locale) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return EM_DASH;
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(date);
  }
}

/** Bundle of formatters bound to one currency and locale. */
export function createFormatter({ currency = DEFAULT_CURRENCY, locale } = {}) {
  const code = normalizeCurrency(currency);
  return {
    currency: code,
    label: currencyLabel(code),
    money: (n, decimals = 0) => formatCurrency(n, code, locale, { decimals }),
    compactMoney: (n) => formatCurrency(n, code, locale, { compact: true }),
    num: (n, decimals = 0) => formatNumber(n, decimals, locale),
    compactNum: (n) => formatCompactNumber(n, locale),
    pct: (rate, decimals = 1) => formatPercent(rate, decimals, locale),
    date: (d) => formatDate(d, locale),
  };
}
