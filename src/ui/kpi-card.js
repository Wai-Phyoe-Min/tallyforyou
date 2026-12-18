import { $, h } from './dom.js';
import { setTable } from './breakdown-table.js';

/** Bound controller for the results column and the mobile summary bar. */
export function createResultsUI(root = document) {
  const el = {
    eyebrow: $('#kp-eyebrow', root),
    value: $('#kp-value', root),
    unit: $('#kp-unit', root),
    chips: $('#kp-chips', root),
    sbLabel: $('#sb-label', root),
    sbValue: $('#sb-value', root),
    sbUnit: $('#sb-unit', root),
    banner: $('#banner', root),
    kpis: $('#kpis', root),
    chartTitle: $('#chart-title', root),
    legend: $('#chart-legend', root),
    chartHost: $('#chart-body', root),
    chartNote: $('#chart-note', root),
    tableTitle: $('#table-title', root),
    table: $('#table', root),
  };

  return {
    chartHost: el.chartHost,

    /** { eyebrow, value, unit?, tone?, chips?: [[label, value], ...] } */
    setPrimary(o) {
      el.eyebrow.textContent = o.eyebrow;
      el.value.textContent = o.value;
      el.value.className = `kpi-primary__value${o.tone ? ` is-${o.tone}` : ''}`;
      el.unit.textContent = o.unit || '';
      el.chips.replaceChildren(...(o.chips || []).map(([label, value]) => h('span', { class: 'chip' }, `${label} `, h('strong', { text: value }))));
      el.sbLabel.textContent = o.eyebrow;
      el.sbValue.textContent = o.value;
      el.sbValue.className = o.tone ? `is-${o.tone}` : '';
      el.sbUnit.textContent = o.unit || '';
    },

    /** list of { label, value, sub?, tone? } */
    setKpis(list) {
      el.kpis.replaceChildren(...list.map((k) => h('div', { class: 'kpi' },
        h('p', { class: 'kpi__label', text: k.label }),
        h('p', { class: `kpi__value${k.tone ? ` is-${k.tone}` : ''}`, text: k.value }),
        h('p', { class: 'kpi__sub', text: k.sub || '' }))));
    },

    /** banner: { tone: 'warn'|'good'|'crit', text } or null */
    setBanner(b) {
      el.banner.hidden = !b;
      el.banner.className = `banner${b ? ` banner--${b.tone}` : ''}`;
      el.banner.textContent = b ? b.text : '';
    },

    setCardTitles(chart, table) {
      el.chartTitle.textContent = chart;
      el.tableTitle.textContent = table;
      el.chartNote.hidden = true;
      el.chartNote.textContent = '';
    },

    setChartNote(text) {
      el.chartNote.hidden = !text;
      el.chartNote.textContent = text || '';
    },

    /** items: [[swatchIndex, text], ...] */
    setLegend(items) {
      el.legend.replaceChildren(...items.map(([n, text]) => h('li', { class: 'legend__item' },
        h('span', { class: `swatch swatch--${n}`, 'aria-hidden': 'true' }), text)));
    },

    setTable(spec, checklist) {
      setTable(el.table, spec, checklist);
    },

    /** Shared empty / error state. Returns the summary text. */
    setEmpty(eyebrow, message) {
      this.setPrimary({ eyebrow, value: '—' });
      this.setBanner({ tone: 'warn', text: message });
      this.setKpis([1, 2, 3, 4].map(() => ({ label: '—', value: '—' })));
      this.setLegend([]);
      el.chartHost.replaceChildren(h('p', { class: 'chart-empty', text: message }));
      this.setTable({ caption: 'No data', head: [{ t: 'Item' }], rows: [] });
      return `TallyForYou — ${message}`;
    },
  };
}
