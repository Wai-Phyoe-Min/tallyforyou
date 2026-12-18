import test from 'node:test';
import assert from 'node:assert/strict';
import { PRINT_HINT, printPage } from '../src/shared/export.js';

test('printPage calls window.print once and reports success', () => {
  let calls = 0;
  globalThis.window = { print: () => { calls += 1; } };
  try {
    assert.equal(printPage(), true);
    assert.equal(calls, 1);
  } finally {
    delete globalThis.window;
  }
});

test('printPage returns false when printing is missing or throws', () => {
  assert.equal(printPage(), false);
  globalThis.window = {};
  assert.equal(printPage(), false);
  globalThis.window = { print() { throw new Error('blocked'); } };
  try {
    assert.equal(printPage(), false);
  } finally {
    delete globalThis.window;
  }
});

test('print hint tells the user to choose Save as PDF in the dialog', () => {
  assert.equal(PRINT_HINT, 'Select "Save as PDF" or your printer in the dialog');
});
