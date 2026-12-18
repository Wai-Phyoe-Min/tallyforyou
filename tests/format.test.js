import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENCIES,
  CURRENCY_CODES,
  DEFAULT_CURRENCY,
  createFormatter,
  currencyLabel,
  currencyScale,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
  isSupportedCurrency,
  normalizeCurrency,
} from '../src/shared/format.js';
import { loadSettings, normalizeSettings, saveSettings } from '../src/core/persistence.js';

const EN = 'en-US';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

test('supports exactly the nine whitelisted currencies', () => {
  assert.deepEqual([...CURRENCY_CODES], ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'THB', 'MMK', 'KRW', 'MYR']);
});

test('currencyLabel: short, distinct labels (JP¥ and CN¥ are never a bare ¥)', () => {
  assert.equal(currencyLabel('USD'), '$');
  assert.equal(currencyLabel('EUR'), '€');
  assert.equal(currencyLabel('GBP'), '£');
  assert.equal(currencyLabel('JPY'), 'JP¥');
  assert.equal(currencyLabel('CNY'), 'CN¥');
  assert.equal(currencyLabel('THB'), '฿');
  assert.equal(currencyLabel('MMK'), 'K');
  assert.equal(currencyLabel('KRW'), '₩');
  assert.equal(currencyLabel('MYR'), 'RM');
  assert.notEqual(currencyLabel('JPY'), currencyLabel('CNY'));
  const labels = CURRENCY_CODES.map(currencyLabel);
  assert.equal(new Set(labels).size, labels.length, 'every label is unique');
  assert.ok(!labels.includes('¥'));
});

test('currencyScale: slider scale per currency', () => {
  const expected = { USD: 1, EUR: 1, GBP: 1, JPY: 100, CNY: 10, THB: 50, MMK: 1000, KRW: 1000, MYR: 5 };
  for (const [code, scale] of Object.entries(expected)) assert.equal(currencyScale(code), scale, code);
});

test('selector text matches the spec', () => {
  assert.equal(CURRENCIES.MMK.selector, 'MMK K');
  assert.equal(CURRENCIES.KRW.selector, 'KRW ₩');
  assert.equal(CURRENCIES.MYR.selector, 'MYR RM');
  assert.equal(CURRENCIES.JPY.selector, 'JPY JP¥');
  assert.equal(CURRENCIES.CNY.selector, 'CNY CN¥');
  assert.equal(CURRENCIES.THB.selector, 'THB ฿');
});

test('whitelist: unsupported codes fall back to USD', () => {
  for (const bad of ['usd', 'BTC', '', null, undefined, 42, {}, '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'USD ']) {
    assert.equal(isSupportedCurrency(bad), false, String(bad));
    assert.equal(normalizeCurrency(bad), DEFAULT_CURRENCY, String(bad));
  }
  assert.equal(normalizeCurrency('MMK'), 'MMK');
  assert.equal(currencyLabel('nope'), '$');
  assert.equal(currencyScale('nope'), 1);
});

test('formatCurrency swaps in our label and drops the spacer after a prefix code', () => {
  assert.equal(formatCurrency(48.913, 'USD', EN, { decimals: 2 }), '$48.91');
  assert.equal(formatCurrency(48.913, 'EUR', EN, { decimals: 2 }), '€48.91');
  assert.equal(formatCurrency(48.913, 'GBP', EN, { decimals: 2 }), '£48.91');
  assert.equal(formatCurrency(1200, 'JPY', EN), 'JP¥1,200');
  assert.equal(formatCurrency(48.913, 'CNY', EN, { decimals: 2 }), 'CN¥48.91');
  assert.equal(formatCurrency(48.913, 'THB', EN, { decimals: 2 }), '฿48.91');
});

test('formatCurrency: MMK, KRW and MYR', () => {
  assert.equal(formatCurrency(1500, 'MMK', EN), 'K1,500');
  assert.equal(formatCurrency(1500.5, 'MMK', EN, { decimals: 2 }), 'K1,500.50');
  assert.equal(formatCurrency(1200, 'KRW', EN), '₩1,200');
  assert.equal(formatCurrency(1234567, 'KRW', EN), '₩1,234,567');
  assert.equal(formatCurrency(48.913, 'MYR', EN, { decimals: 2 }), 'RM48.91');
  assert.equal(formatCurrency(3500, 'MYR', EN), 'RM3,500');
  for (const code of ['MMK', 'KRW', 'MYR']) {
    const text = formatCurrency(1234.5, code, EN, { decimals: 2 });
    assert.ok(!text.includes(code), `${code} must not leak into "${text}"`);
    assert.ok(!/\s/.test(text), `no stray spaces in "${text}"`);
  }
});

test('formatCurrency: negatives, compact notation and non-finite input', () => {
  assert.equal(formatCurrency(-85.1, 'MYR', EN, { decimals: 2 }), '-RM85.10');
  assert.equal(formatCurrency(-85.1, 'USD', EN, { decimals: 2 }), '-$85.10');
  assert.equal(formatCurrency(1234567, 'USD', EN, { compact: true }), '$1.2M');
  assert.equal(formatCurrency(1500, 'MMK', EN, { compact: true }), 'K1.5K');
  assert.equal(formatCurrency(NaN, 'USD', EN), '—');
  assert.equal(formatCurrency(Infinity, 'USD', EN), '—');
  assert.equal(formatCurrency(null, 'USD', EN), '—');
  assert.equal(formatCurrency(undefined, 'USD', EN), '—');
});

test('formatCurrency keeps spacing for locales that put the label after the number', () => {
  const text = formatCurrency(1234.5, 'MYR', 'de-DE', { decimals: 2 });
  assert.ok(text.endsWith('RM'), text);
  assert.ok(!text.includes('MYR'), text);
  assert.ok(/\s/.test(text), 'spacer before a suffix label is kept');
});

test('formatCurrency: unsupported code uses USD, invalid locale does not throw', () => {
  assert.equal(formatCurrency(10, 'ZZZ', EN), '$10');
  assert.equal(formatCurrency(10, 'USD', 'not a locale!!', { decimals: 0 }), '$10');
});

test('number, percent and date helpers return an em dash for bad input', () => {
  assert.equal(formatNumber(1234.567, 1, EN), '1,234.6');
  assert.equal(formatNumber(NaN, 1, EN), '—');
  assert.equal(formatPercent(0.667, 1, EN), '66.7%');
  assert.equal(formatPercent(null, 1, EN), '—');
  assert.equal(formatDate(new Date(2027, 1, 22), EN), 'Feb 22, 2027');
  assert.equal(formatDate(new Date('nope'), EN), '—');
  assert.equal(formatDate('2027-02-22', EN), '—');
});

test('createFormatter binds currency and locale', () => {
  const f = createFormatter({ currency: 'MYR', locale: EN });
  assert.equal(f.label, 'RM');
  assert.equal(f.money(48.913, 2), 'RM48.91');
  assert.equal(f.compactMoney(2500), 'RM2.5K');
  assert.equal(f.pct(0.25), '25.0%');
  assert.equal(createFormatter({ currency: 'bad', locale: EN }).money(5), '$5');
});

test('settings: stored currency is whitelisted, including the new currencies', () => {
  for (const code of ['MMK', 'KRW', 'MYR', 'THB', 'CNY']) {
    assert.equal(normalizeSettings({ currency: code, theme: 'dark' }).currency, code);
  }
  assert.deepEqual(normalizeSettings({ currency: 'BTC', theme: 'neon' }), { currency: 'USD', theme: 'system' });
  assert.deepEqual(normalizeSettings(null), { currency: 'USD', theme: 'system' });
  assert.deepEqual(normalizeSettings('x'), { currency: 'USD', theme: 'system' });
});

test('loadSettings: localStorage, URL override and safe fallback', () => {
  const key = 'tallyforyou.v1.settings';
  assert.deepEqual(loadSettings({ storage: fakeStorage({ [key]: '{"currency":"MMK","theme":"dark"}' }) }), { currency: 'MMK', theme: 'dark' });
  assert.deepEqual(loadSettings({ storage: fakeStorage({ [key]: '{"currency":"KRW"}' }), search: '?currency=MYR' }), { currency: 'MYR', theme: 'system' });
  assert.equal(loadSettings({ storage: fakeStorage({ [key]: '{"currency":"KRW"}' }), search: '?currency=EVIL' }).currency, 'KRW');
  assert.equal(loadSettings({ storage: fakeStorage({ [key]: '{"currency":"BTC"}' }) }).currency, 'USD');
  assert.equal(loadSettings({ search: '?currency=%3Cscript%3E', storage: fakeStorage() }).currency, 'USD');
  assert.equal(loadSettings({ storage: fakeStorage({ [key]: '{not json' }) }).currency, 'USD');
  assert.equal(loadSettings({ storage: { getItem() { throw new Error('blocked'); } } }).currency, 'USD');
  assert.equal(loadSettings({ storage: null }).currency, 'USD');
});

test('saveSettings stores only validated values', () => {
  const storage = fakeStorage();
  assert.equal(saveSettings({ currency: 'MYR', theme: 'light', extra: 'x' }, storage), true);
  assert.deepEqual(JSON.parse(storage.data['tallyforyou.v1.settings']), { currency: 'MYR', theme: 'light' });
  saveSettings({ currency: 'nope', theme: 'nope' }, storage);
  assert.deepEqual(JSON.parse(storage.data['tallyforyou.v1.settings']), { currency: 'USD', theme: 'system' });
  assert.equal(saveSettings({ currency: 'USD' }, { setItem() { throw new Error('quota'); } }), false);
});
