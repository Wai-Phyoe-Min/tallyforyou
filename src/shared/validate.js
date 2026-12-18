/**
 * Generic, schema-driven normalisation.
 *
 * Untrusted input (URL params, localStorage) is only ever read by looking up the
 * schema's own field ids, never by iterating incoming keys. Output objects have no
 * prototype, so keys such as __proto__ or constructor can never matter.
 */
import { clamp, pctToRate } from './math.js';
import { currencyScale } from './format.js';

const MAX_LIST_ITEMS = 366;
const MAX_LIST_STRING = 8000;

/**
 * Parse a number from a number or a string. Accepts "." or a single "," as the
 * decimal mark. Rejects exponents, hex, "Infinity", thousands separators and
 * anything non-numeric. Returns `fallback` when invalid.
 */
export function toNumber(raw, fallback = null) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  if (typeof raw !== 'string') return fallback;
  let s = raw.trim();
  if (s === '' || s.length > 32) return fallback;
  const commas = (s.match(/,/g) || []).length;
  if (commas > 1 || (commas === 1 && s.includes('.'))) return fallback;
  if (commas === 1) s = s.replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

/** Strict YYYY-MM-DD to a real local-calendar Date, or null. */
export function parseDate(str) {
  if (typeof str !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

/** Local-calendar YYYY-MM-DD (no UTC conversion, so no timezone drift). */
export function toISODate(date) {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function listFrom(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.length <= MAX_LIST_STRING) return raw.split(',');
  return null;
}

/**
 * Normalise raw input against a list of field definitions.
 *
 * Field shape: { id, type, label, min, max, step, default, unit, help, rateKey?, integer?, required? }
 * Types: 'currency' | 'number' | 'pct' | 'date' | 'weekdays' | 'datelist'
 *
 * Returns:
 *   state     sanitised UI values (percentages stay 0-100, dates are YYYY-MM-DD strings)
 *   values    calc-ready values (percentages already converted to decimal rates under
 *             `rateKey`, dates as Date objects). This is the only place pct -> rate happens.
 *   warnings  clamped or invalid fields, for inline messages
 *   errors    reserved for blocking problems (none at field level)
 */
export function normalizeFields(fields, raw, opts = {}) {
  const { currency = 'USD', today = new Date() } = opts;
  const scale = currencyScale(currency);
  const source = raw !== null && typeof raw === 'object' ? raw : {};
  const state = Object.create(null);
  const values = Object.create(null);
  const warnings = [];
  const errors = [];

  for (const f of fields) {
    const incoming = Object.prototype.hasOwnProperty.call(source, f.id) ? source[f.id] : undefined;
    const provided = incoming !== undefined && incoming !== null && incoming !== '';
    const def = typeof f.default === 'function' ? f.default({ today }) : f.default;

    if (f.type === 'weekdays') {
      const out = def.slice();
      const list = provided ? listFrom(incoming) : null;
      if (list && list.length === 7) {
        for (let i = 0; i < 7; i += 1) {
          const n = toNumber(list[i], null);
          out[i] = n === null ? def[i] : clamp(n, 0, 16);
        }
      } else if (provided) {
        warnings.push({ field: f.id, code: 'invalid', message: `${f.label}: expected 7 values, using defaults.` });
      }
      state[f.id] = out;
      values[f.id] = out.slice();
      continue;
    }

    if (f.type === 'datelist') {
      const list = provided ? listFrom(incoming) : null;
      const out = [];
      if (list) {
        if (list.length > MAX_LIST_ITEMS) {
          warnings.push({ field: f.id, code: 'max', message: `${f.label}: only the first ${MAX_LIST_ITEMS} dates are used.` });
        }
        for (const item of list.slice(0, MAX_LIST_ITEMS)) {
          const d = typeof item === 'string' ? parseDate(item.trim()) : null;
          if (d) {
            const iso = toISODate(d);
            if (!out.includes(iso)) out.push(iso);
          }
        }
      } else if (provided) {
        warnings.push({ field: f.id, code: 'invalid', message: `${f.label}: not a valid date list.` });
      }
      state[f.id] = out;
      values[f.id] = out.slice();
      continue;
    }

    if (f.type === 'date') {
      const d = provided ? parseDate(typeof incoming === 'string' ? incoming.trim() : incoming) : null;
      if (provided && !d) {
        warnings.push({ field: f.id, code: 'invalid', message: `${f.label}: not a valid date (use YYYY-MM-DD).` });
      }
      if (d) {
        state[f.id] = toISODate(d);
        values[f.id] = d;
      } else if (f.required) {
        const fallback = parseDate(def);
        state[f.id] = fallback ? def : toISODate(today);
        values[f.id] = fallback || new Date(today.getFullYear(), today.getMonth(), today.getDate());
      } else {
        state[f.id] = '';
        values[f.id] = null;
      }
      continue;
    }

    // numeric: currency | number | pct
    const min = f.min;
    const max = f.type === 'currency' ? f.max * scale : f.max;
    let v = provided ? toNumber(incoming, null) : null;
    if (v === null) {
      if (provided) {
        warnings.push({ field: f.id, code: 'invalid', message: `${f.label}: not a valid number, using ${def}.` });
      }
      v = def;
    } else if (v < min) {
      const negative = v < 0;
      warnings.push({
        field: f.id,
        code: negative ? 'negative' : 'min',
        message: negative ? `${f.label} cannot be negative. Set to ${min}.` : `${f.label} must be at least ${min}.`,
      });
      v = min;
    } else if (v > max) {
      warnings.push({ field: f.id, code: 'max', message: `${f.label} is capped at ${max}.` });
      v = max;
    }
    if (f.integer) v = Math.round(v);
    state[f.id] = v;
    if (f.type === 'pct') values[f.rateKey] = pctToRate(v);
    else values[f.id] = v;
  }

  return { state, values, warnings, errors };
}
