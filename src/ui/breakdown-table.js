import { h } from './dom.js';

/**
 * Cells are { t, num?, swatch?, check? }.
 *  - swatch: legend colour index (1-4) shown before the text
 *  - check: milestone key; renders a checkbox wired to `checklist`
 */
function cell(c, checklist) {
  const td = h('td', { class: c.num ? 'is-num' : null });
  if (c.check !== undefined && checklist) {
    const box = h('input', { type: 'checkbox', class: 'check', id: `ms-${c.check}`, 'aria-label': `Mark ${c.t} done` });
    box.checked = checklist.has(c.check);
    box.addEventListener('change', () => {
      checklist.set(c.check, box.checked);
      td.parentElement.classList.toggle('is-done', box.checked);
    });
    td.append(h('span', { class: 'row-label' }, box, c.t));
  } else if (c.swatch) {
    td.append(h('span', { class: 'row-label' }, h('span', { class: `swatch swatch--${c.swatch}`, 'aria-hidden': 'true' }), c.t));
  } else {
    td.textContent = c.t;
  }
  return td;
}

export function setTable(tableEl, { caption, head, rows, total }, checklist) {
  tableEl.replaceChildren(
    h('caption', { class: 'sr-only', text: caption }),
    h('thead', {}, h('tr', {}, ...head.map((c) => h('th', { scope: 'col', class: c.num ? 'is-num' : null, text: c.t })))),
    h('tbody', {}, ...rows.map((row) => {
      const done = row[0] && row[0].check !== undefined && checklist && checklist.has(row[0].check);
      return h('tr', { class: done ? 'is-done' : null }, ...row.map((c) => cell(c, checklist)));
    })),
  );
  if (total) tableEl.append(h('tfoot', {}, h('tr', {}, ...total.map((c) => cell(c, checklist)))));
}
