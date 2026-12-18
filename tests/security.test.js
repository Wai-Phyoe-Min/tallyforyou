import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITS, STORAGE_PREFIX, buildShareQuery, clearAllModeData, loadChecklist, loadModeState,
  parseQuery, readMode, saveChecklist, saveModeState,
} from '../src/core/persistence.js';
import { csvCell, buildCsv } from '../src/shared/export.js';
import { toNumber, parseDate } from '../src/shared/validate.js';
import { schema as freelance } from '../src/modes/freelance/schema.js';
import { schema as study } from '../src/modes/study/schema.js';

const TODAY = new Date(2026, 10, 25);
const mode = (id, schema) => ({ id, schema });
const FL = mode('freelance', freelance);
const ST = mode('study', study);

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

test('readMode whitelists the mode id', () => {
  const ids = ['freelance', 'study', 'saas'];
  assert.equal(readMode('?mode=study', ids), 'study');
  assert.equal(readMode('?mode=__proto__', ids), 'freelance');
  assert.equal(readMode('?mode=<script>', ids), 'freelance');
  assert.equal(readMode('?mode=STUDY', ids), 'freelance');
  assert.equal(readMode('', ids), 'freelance');
  assert.equal(readMode('?mode=saas', ids, 'nope'), 'saas');
});

test('parseQuery enforces size limits and has no prototype', () => {
  assert.equal(parseQuery('?a=' + 'x'.repeat(LIMITS.queryLength)), null);
  const many = '?' + Array.from({ length: LIMITS.queryParams + 1 }, (_, i) => `k${i}=1`).join('&');
  assert.equal(parseQuery(many), null);
  const q = parseQuery('?__proto__=evil&constructor=x');
  assert.equal(Object.getPrototypeOf(q), null);
  assert.equal({}.evil, undefined);
  assert.equal(parseQuery(null), null);
});

test('hostile URL params are clamped by the schema; unknown keys are ignored', () => {
  const state = loadModeState(FL, {
    search: '?taxPct=9999&hoursPerWeek=-5&netMonthlyTarget=1e308&evil=1&__proto__=x',
    storage: fakeStorage(), currency: 'USD', today: TODAY, useUrl: true,
  });
  assert.ok(state.taxPct <= 90 || state.taxPct < 100);
  assert.ok(state.hoursPerWeek >= 1);
  assert.ok(Number.isFinite(state.netMonthlyTarget));
  assert.equal(state.evil, undefined);
  assert.equal(Object.getPrototypeOf(state), null);
});

test('URL params are ignored unless useUrl is set', () => {
  const state = loadModeState(FL, { search: '?taxPct=33', storage: fakeStorage(), today: TODAY });
  assert.equal(state.taxPct, 20);
});

test('URL beats storage, storage beats defaults', () => {
  const storage = fakeStorage({ [STORAGE_PREFIX + 'freelance']: '{"taxPct":30,"vacationWeeks":6}' });
  const s = loadModeState(FL, { search: '?taxPct=15', storage, today: TODAY, useUrl: true });
  assert.equal(s.taxPct, 15);
  assert.equal(s.vacationWeeks, 6);
  assert.equal(s.hoursPerWeek, 40);
});

test('corrupted, oversized and non-object storage falls back to defaults', () => {
  const key = STORAGE_PREFIX + 'freelance';
  for (const bad of ['{not json', '[1,2,3]', 'null', '"str"', '{"taxPct":' + '9'.repeat(LIMITS.storedLength) + '}']) {
    const s = loadModeState(FL, { storage: fakeStorage({ [key]: bad }), today: TODAY });
    assert.equal(s.taxPct, 20, bad.slice(0, 20));
  }
  const throwing = { getItem() { throw new Error('denied'); } };
  assert.equal(loadModeState(FL, { storage: throwing, today: TODAY }).taxPct, 20);
  assert.equal(loadModeState(FL, { storage: null, today: TODAY }).taxPct, 20);
});

test('stored values of the wrong type are normalised', () => {
  const storage = fakeStorage({ [STORAGE_PREFIX + 'freelance']: '{"taxPct":{"a":1},"vacationWeeks":["x"],"hoursPerWeek":true}' });
  const s = loadModeState(FL, { storage, today: TODAY });
  assert.equal(s.taxPct, 20);
  assert.equal(s.vacationWeeks, 4);
  assert.equal(s.hoursPerWeek, 40);
});

test('saveModeState round-trips and survives a throwing storage', () => {
  const storage = fakeStorage();
  const state = loadModeState(FL, { storage, today: TODAY });
  assert.equal(saveModeState(FL, state, storage), true);
  assert.equal(JSON.parse(storage.data[STORAGE_PREFIX + 'freelance']).taxPct, 20);
  assert.equal(saveModeState(FL, state, { setItem() { throw new Error('quota'); } }), false);
  assert.equal(saveModeState(FL, state, null), false);
});

test('buildShareQuery only carries non-default values and the currency', () => {
  const state = loadModeState(FL, { search: '?taxPct=25', today: TODAY, useUrl: true, storage: fakeStorage() });
  const q = buildShareQuery(FL, state, { currency: 'MYR', today: TODAY });
  const p = new URLSearchParams(q);
  assert.equal(p.get('mode'), 'freelance');
  assert.equal(p.get('taxPct'), '25');
  assert.equal(p.get('currency'), 'MYR');
  assert.equal(p.has('hoursPerWeek'), false);
  assert.equal(new URLSearchParams(buildShareQuery(FL, state, { currency: 'USD', today: TODAY })).has('currency'), false);
});

test('study share links round-trip weekday hours and skip dates', () => {
  const state = loadModeState(ST, {
    search: '?startDate=2026-12-01&weekdayHours=1,2,3,4,5,6,7&skipDates=2026-12-25,2026-12-25,bad',
    today: TODAY, useUrl: true, storage: fakeStorage(),
  });
  assert.deepEqual(state.weekdayHours, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(state.skipDates, ['2026-12-25']);
  const q = buildShareQuery(ST, state, { today: TODAY });
  const again = loadModeState(ST, { search: q, today: TODAY, useUrl: true, storage: fakeStorage() });
  assert.deepEqual(again, state);
});

test('checklist keeps only allowed keys with a real true', () => {
  const storage = fakeStorage();
  saveChecklist({ 25: true, 50: 'yes', 75: false, evil: true }, storage);
  const list = loadChecklist(['25', '50', '75', '100'], storage);
  assert.deepEqual({ ...list }, { 25: true });
  assert.equal(Object.getPrototypeOf(list), null);
  assert.deepEqual({ ...loadChecklist(['25'], fakeStorage({ [STORAGE_PREFIX + 'checklist']: '{bad' })) }, {});
});

test('clearAllModeData removes mode data and checklist but keeps settings', () => {
  const storage = fakeStorage({
    [STORAGE_PREFIX + 'freelance']: '{}', [STORAGE_PREFIX + 'study']: '{}',
    [STORAGE_PREFIX + 'checklist']: '{}', [STORAGE_PREFIX + 'settings']: '{"currency":"MYR"}',
  });
  clearAllModeData(['freelance', 'study', 'saas'], storage);
  assert.deepEqual(Object.keys(storage.data), [STORAGE_PREFIX + 'settings']);
  assert.doesNotThrow(() => clearAllModeData(['x'], { removeItem() { throw new Error('no'); } }));
});

test('toNumber rejects exponents, hex, junk and very long strings', () => {
  assert.equal(toNumber('12.5', 0), 12.5);
  assert.equal(toNumber('12,5', 0), 12.5);
  assert.equal(toNumber('1e3', 7), 7);
  assert.equal(toNumber('0x10', 7), 7);
  assert.equal(toNumber('1,2,3', 7), 7);
  assert.equal(toNumber('', 7), 7);
  assert.equal(toNumber('9'.repeat(40), 7), 7);
  assert.equal(toNumber(Infinity, 7), 7);
  assert.equal(toNumber(NaN, 7), 7);
});

test('parseDate accepts only real YYYY-MM-DD dates', () => {
  assert.ok(parseDate('2028-02-29') instanceof Date);
  for (const bad of ['2027-02-29', '2026-13-01', '2026-1-1', '26-01-01', '2026-01-01T00:00', '', null, undefined, 20260101]) {
    assert.equal(parseDate(bad), null, String(bad));
  }
});

test('csvCell neutralises spreadsheet formula injection', () => {
  for (const evil of ['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tx', '\rx']) {
    assert.ok(csvCell(evil).replace(/^"/, '').startsWith("'"), evil);
  }
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell(null), '');
});

test('buildCsv has a BOM, CRLF rows and both sections', () => {
  const csv = buildCsv({ currency: 'MYR', inputs: [['Tax', '20%']], outputs: [['Rate', 'RM48.91']] });
  assert.ok(csv.startsWith('﻿'));
  assert.ok(csv.includes('\r\n'));
  assert.ok(csv.includes('Inputs') && csv.includes('Outputs') && csv.includes('RM48.91'));
});
