/**
 * Share / export helpers. The CSV builders are pure; the browser helpers touch the
 * DOM only when called.
 */

/** Characters that make a spreadsheet treat a text cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Encode one CSV cell. Numbers are written as plain numbers. Text that could be read
 * as a formula gets a leading single quote, and quotes/commas/newlines are escaped.
 */
export function csvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/**
 * Build the CSV: an Inputs section (field, value) and an Outputs section (metric, value).
 * `.` decimals, CRLF line endings, UTF-8 BOM at the start.
 */
export function buildCsv({ currency = 'USD', inputs = [], outputs = [] } = {}) {
  const row = (cells) => cells.map(csvCell).join(',');
  const lines = [
    row(['Inputs']),
    row(['field', 'value']),
    row(['currency', currency]),
    ...inputs.map(([field, value]) => row([field, value])),
    '',
    row(['Outputs']),
    row(['metric', 'value']),
    ...outputs.map(([metric, value]) => row([metric, value])),
  ];
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** Copy text to the clipboard. Resolves true on success, false if refused. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.className = 'sr-only';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Download text content as a file. */
export function downloadFile(filename, content, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Message shown when Print / PDF is used. Browsers never let a script skip the print dialog. */
export const PRINT_HINT = 'Select "Save as PDF" or your printer in the dialog';

/**
 * Open the native print dialog (print.css hides the controls). A page cannot save a PDF
 * silently: the browser always shows its own dialog, where "Save as PDF" is one of the choices.
 * Returns false if printing is unavailable.
 */
export function printPage() {
  try {
    if (typeof window === 'undefined' || typeof window.print !== 'function') return false;
    window.print();
    return true;
  } catch {
    return false;
  }
}
