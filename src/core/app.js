/**
 * App shell: settings, theme, currency, tabs, actions and the render loop.
 * Knows modes only through modes/registry.js.
 */
import { MODES, MODE_IDS, getMode } from '../modes/registry.js';
import { createFormatter, normalizeCurrency } from '../shared/format.js';
import { PRINT_HINT, buildCsv, copyText, downloadFile, printPage } from '../shared/export.js';
import { debounce } from '../shared/debounce.js';
import { $, $$ } from '../ui/dom.js';
import { createToast } from '../ui/toast.js';
import { createTabs } from '../ui/tabs.js';
import { createResultsUI } from '../ui/kpi-card.js';
import { renderInputGroups } from '../ui/slider-field.js';
import { createDonut } from '../ui/chart-donut.js';
import { observeWidth } from '../ui/chart-line.js';
import { createChecklist } from '../ui/checklist.js';
import { setupPrivacyDialog } from '../ui/privacy-dialog.js';
import {
  buildShareQuery, clearAllModeData, loadModeState, loadSettings, localToday, readMode, saveModeState, saveSettings,
} from './persistence.js';

function safeStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function startApp() {
  const storage = safeStorage();
  const locale = navigator.language || 'en-US';
  const initialSearch = location.search;
  const today = localToday();

  let settings = loadSettings({ search: initialSearch, storage });
  let mode = getMode(readMode(initialSearch, MODE_IDS));
  let state = null;
  let outcome = { summary: '', csv: { inputs: [], outputs: [] } };
  let redraw = null;
  let urlPending = true; // URL inputs apply once, to the mode named in the first URL

  const toast = createToast($('#toast'));
  const ui = createResultsUI(document);
  const panel = $('#panel');
  const currencySelect = $('#currency');
  const checklist = createChecklist(['25', '50', '75', '100'], storage);
  let fmt = createFormatter({ currency: settings.currency, locale });
  const donut = createDonut(ui.chartHost, fmt);

  const persistState = debounce(() => saveModeState(mode, state, storage), 250);
  const persistSettings = () => saveSettings(settings, storage);

  /* ---------- rendering ---------- */
  function normalized(raw) {
    return mode.schema.normalize(raw, { currency: settings.currency, today });
  }

  function update() {
    const { values } = normalized(state);
    const result = mode.calc(values);
    outcome = mode.render({
      result, values, state, fmt, ui, locale,
      charts: { donut },
      checklist,
      setRedraw: (fn) => { redraw = fn; },
    });
    if (redraw) redraw();
  }

  function buildInputs() {
    const ctx = {
      get state() { return state; },
      currency: settings.currency,
      fmt,
      onChange(id, value) {
        state = normalized({ ...state, [id]: value }).state;
        persistState();
        update();
      },
    };
    renderInputGroups($('#inputs'), mode.schema, ctx);
  }

  function enterPanel() {
    panel.classList.remove('is-entering');
    void panel.offsetWidth; // restart the CSS animation
    panel.classList.add('is-entering');
  }

  function loadMode(id, { animate }) {
    mode = getMode(id);
    const useUrl = urlPending && mode.id === readMode(initialSearch, MODE_IDS);
    state = loadModeState(mode, { search: initialSearch, storage, currency: settings.currency, today, useUrl });
    urlPending = false;
    $('#mode-blurb').textContent = mode.blurb;
    buildInputs();
    update();
    if (animate) enterPanel();
    try {
      history.replaceState(null, '', `${location.pathname}?mode=${mode.id}`);
    } catch {
      /* history unavailable */
    }
  }

  /* ---------- tabs ---------- */
  const tabs = createTabs($$('.tab'), panel, (id) => {
    persistState.flush();
    loadMode(id, { animate: true });
  });

  /* ---------- theme ---------- */
  const prefersDark = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    if (settings.theme === 'light' || settings.theme === 'dark') document.documentElement.dataset.theme = settings.theme;
    else delete document.documentElement.dataset.theme;
    const effective = settings.theme === 'system' ? (prefersDark.matches ? 'dark' : 'light') : settings.theme;
    $$('[data-theme-btn]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeBtn === effective ? 'true' : 'false'));
  }
  $$('[data-theme-btn]').forEach((b) => b.addEventListener('click', () => {
    settings = { ...settings, theme: b.dataset.themeBtn };
    applyTheme();
    persistSettings();
  }));
  prefersDark.addEventListener('change', applyTheme);

  /* ---------- currency ---------- */
  currencySelect.value = settings.currency;
  if (currencySelect.value !== settings.currency) currencySelect.value = 'USD';
  currencySelect.addEventListener('change', () => {
    settings = { ...settings, currency: normalizeCurrency(currencySelect.value) };
    currencySelect.value = settings.currency;
    fmt = createFormatter({ currency: settings.currency, locale });
    donut.setFormatter(fmt);
    state = normalized(state).state; // re-clamp against the new currency's slider range
    persistState();
    persistSettings();
    buildInputs();
    update();
  });

  /* ---------- resets ---------- */
  function resetCurrent() {
    state = normalized({}).state;
    if (mode.id === 'study') checklist.clear();
    persistState();
    buildInputs();
    update();
  }
  $('#reset').addEventListener('click', () => {
    resetCurrent();
    toast('Reset to defaults');
  });

  const resetAll = $('#reset-all');
  let armTimer = null;
  const disarm = () => {
    clearTimeout(armTimer);
    armTimer = null;
    resetAll.textContent = 'Reset all modes';
  };
  resetAll.addEventListener('click', () => {
    if (armTimer === null) {
      resetAll.textContent = 'Click again to confirm';
      armTimer = setTimeout(disarm, 4000);
      return;
    }
    disarm();
    persistState.cancel();
    clearAllModeData(MODES.map((m) => m.id), storage);
    checklist.clear();
    resetCurrent();
    toast('All modes reset');
  });

  /* ---------- dialog, summary bar, actions ---------- */
  setupPrivacyDialog({
    dialog: $('#privacy-dialog'),
    openBtn: $('#open-privacy'),
    closeBtns: [$('#close-privacy'), $('#close-privacy-2')],
  });
  $('#sb-jump').addEventListener('click', () => $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' }));

  async function copyWithToast(text, done) {
    toast((await copyText(text)) ? done : 'Copy is not available in this browser');
  }
  $$('[data-action]').forEach((btn) => btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    if (action === 'link') {
      const query = buildShareQuery(mode, state, { currency: settings.currency, today });
      copyWithToast(`${location.origin}${location.pathname}${query}`, 'Link copied');
    } else if (action === 'summary') {
      copyWithToast(outcome.summary, 'Summary copied');
    } else if (action === 'csv') {
      downloadFile(`tallyforyou-${mode.id}.csv`, buildCsv({ currency: settings.currency, ...outcome.csv }));
      toast('CSV downloaded');
    } else {
      toast(PRINT_HINT);
      setTimeout(() => { if (!printPage()) toast('Printing is not available in this browser'); }, 60); // let the toast paint first
    }
  }));

  observeWidth(ui.chartHost, () => { if (redraw) redraw(); });
  addEventListener('pagehide', () => {
    persistState.flush();
    checklist.flush();
  });

  /* ---------- start ---------- */
  applyTheme();
  tabs.select(mode.id, { notify: false });
  loadMode(mode.id, { animate: false });
}
