/**
 * Accessible tab switcher: roving tabindex, arrow keys, Home/End.
 * Tabs are existing <button role="tab" data-mode="..."> elements.
 */
export function createTabs(tabEls, panelEl, onSelect) {
  const ids = tabEls.map((t) => t.dataset.mode);

  function select(id, { focus = false, notify = true } = {}) {
    tabEls.forEach((tab) => {
      const on = tab.dataset.mode === id;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on) {
        panelEl.setAttribute('aria-labelledby', tab.id);
        if (focus) tab.focus();
      }
    });
    if (notify) onSelect(id);
  }

  tabEls.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab.dataset.mode));
    tab.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight') next = (i + 1) % tabEls.length;
      else if (e.key === 'ArrowLeft') next = (i + tabEls.length - 1) % tabEls.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabEls.length - 1;
      if (next !== null) {
        e.preventDefault();
        select(ids[next], { focus: true });
      }
    });
  });

  return { select, ids };
}
