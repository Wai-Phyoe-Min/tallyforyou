/**
 * URL params + localStorage read/write.
 *
 * Both sources are untrusted. Every read is size-capped, parsed inside try/catch and passed
 * through the mode's normalize() (schema-driven: only the schema's own field ids are read).
 * Storage is injectable so the logic can be tested without a browser.
 */
import { CURRENCY_CODES, DEFAULT_CURRENCY, normalizeCurrency } from '../shared/format.js';
import { toISODate } from '../shared/validate.js';

export const STORAGE_PREFIX = 'tallyforyou.v1.';
export const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;
export const CHECKLIST_KEY = `${STORAGE_PREFIX}checklist`;

export const LIMITS = Object.freeze({
  queryLength: 2000,
  queryParams: 40,
  storedLength: 20000,
  checklistItems: 200,
});

export const THEMES = Object.freeze(['system', 'light', 'dark']);

function defaultStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

/** Parse a query string into a prototype-less object. Returns null (ignore everything) if over the limits. */
export function parseQuery(search) {
  if (typeof search !== 'string' || search.length > LIMITS.queryLength) return null;
  let params;
  try {
    params = new URLSearchParams(search);
  } catch {
    return null;
  }
  const out = Object.create(null);
  let count = 0;
  for (const [key, value] of params) {
    count += 1;
    if (count > LIMITS.queryParams) return null;
    out[key] = value;
  }
  return out;
}

/** `?mode=` validated against the registry ids. Anything else falls back. */
export function readMode(search, validIds, fallback = 'freelance') {
  const safeFallback = validIds.includes(fallback) ? fallback : validIds[0];
  const query = parseQuery(search);
  const mode = query ? query.mode : undefined;
  return typeof mode === 'string' && validIds.includes(mode) ? mode : safeFallback;
}

function readStoredObject(storage, key) {
  try {
    const text = storage ? storage.getItem(key) : null;
    if (typeof text !== 'string' || text.length > LIMITS.storedLength) return null;
    const data = JSON.parse(text);
    return data !== null && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function writeStored(storage, key, value) {
  try {
    if (!storage) return false;
    const text = JSON.stringify(value);
    if (text.length > LIMITS.storedLength) return false;
    storage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Initial state for a mode: defaults, then localStorage, then URL params (when `useUrl`).
 * Only the schema's own field ids are copied across, then everything is normalised.
 */
export function loadModeState(mode, { search = '', storage = defaultStorage(), currency = DEFAULT_CURRENCY, today = new Date(), useUrl = false } = {}) {
  const raw = Object.create(null);
  const stored = readStoredObject(storage, STORAGE_PREFIX + mode.id);
  const query = useUrl ? parseQuery(search) : null;
  for (const field of mode.schema.fields) {
    if (stored && Object.prototype.hasOwnProperty.call(stored, field.id)) raw[field.id] = stored[field.id];
    if (query && Object.prototype.hasOwnProperty.call(query, field.id)) raw[field.id] = query[field.id];
  }
  return mode.schema.normalize(raw, { currency, today }).state;
}

export function saveModeState(mode, state, storage = defaultStorage()) {
  return writeStored(storage, STORAGE_PREFIX + mode.id, state);
}

/**
 * Query string for the current state: `mode`, every non-default field, and `currency`
 * when it is not USD. Lists are written comma-separated.
 */
export function buildShareQuery(mode, state, { currency = DEFAULT_CURRENCY, today = new Date() } = {}) {
  const defaults = mode.schema.normalize({}, { currency, today }).state;
  const params = new URLSearchParams();
  params.set('mode', mode.id);
  for (const field of mode.schema.fields) {
    const value = state[field.id];
    if (JSON.stringify(value) === JSON.stringify(defaults[field.id])) continue;
    params.set(field.id, Array.isArray(value) ? value.join(',') : String(value));
  }
  if (currency !== DEFAULT_CURRENCY) params.set('currency', currency);
  return `?${params.toString()}`;
}

/** Validated global settings: currency (whitelist, URL beats storage) and theme. */
export function normalizeSettings(raw) {
  const source = raw !== null && typeof raw === 'object' ? raw : {};
  const currency = Object.prototype.hasOwnProperty.call(source, 'currency') ? normalizeCurrency(source.currency) : DEFAULT_CURRENCY;
  const theme = Object.prototype.hasOwnProperty.call(source, 'theme') && THEMES.includes(source.theme) ? source.theme : 'system';
  return { currency, theme };
}

export function loadSettings({ search = '', storage = defaultStorage() } = {}) {
  const settings = normalizeSettings(readStoredObject(storage, SETTINGS_KEY));
  const query = parseQuery(search);
  if (query && CURRENCY_CODES.includes(query.currency)) settings.currency = query.currency;
  return settings;
}

export function saveSettings(settings, storage = defaultStorage()) {
  return writeStored(storage, SETTINGS_KEY, normalizeSettings(settings));
}

/** Checklist ticks as { "25": true, ... }. Only `allowedKeys` with a real boolean true are kept. */
export function loadChecklist(allowedKeys, storage = defaultStorage()) {
  const stored = readStoredObject(storage, CHECKLIST_KEY);
  const out = Object.create(null);
  if (!stored) return out;
  let count = 0;
  for (const key of allowedKeys) {
    if (count >= LIMITS.checklistItems) break;
    if (Object.prototype.hasOwnProperty.call(stored, key) && stored[key] === true) {
      out[key] = true;
      count += 1;
    }
  }
  return out;
}

export function saveChecklist(map, storage = defaultStorage()) {
  return writeStored(storage, CHECKLIST_KEY, map);
}

/** Remove every saved mode state and the checklist. Keeps global settings (currency, theme). */
export function clearAllModeData(modeIds, storage = defaultStorage()) {
  try {
    if (!storage) return;
    for (const id of modeIds) storage.removeItem(STORAGE_PREFIX + id);
    storage.removeItem(CHECKLIST_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

/** Local calendar date for "today". */
export function localToday(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export { toISODate };
