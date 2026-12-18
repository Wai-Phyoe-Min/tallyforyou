import { h, s } from './dom.js';

/**
 * Donut with persistent DOM so CSS transitions on stroke-dasharray / stroke-dashoffset run
 * between updates. segs: [{ name, n (swatch 1-4), share (0-1), value? }]
 */
export function createDonut(host, fmt) {
  let refs = null;
  let selected = null;
  let hovered = null;

  function show(i) {
    if (!refs) return;
    const active = selected === null ? hovered : selected;
    refs.svg.classList.toggle('has-active', active !== null);
    refs.circles.forEach((c, j) => {
      c.classList.toggle('is-active', j === active);
      c.setAttribute('aria-pressed', selected === j ? 'true' : 'false');
    });
    refs.items.forEach((it, j) => {
      it.li.classList.toggle('is-active', j === active);
      it.li.setAttribute('aria-pressed', selected === j ? 'true' : 'false');
    });
    refs.label.textContent = active === null ? refs.centerLabel : refs.segs[active].name;
    refs.value.textContent = active === null ? refs.centerValue : fmt.pct(refs.segs[active].share);
    refs.readout.hidden = selected === null;
    if (selected !== null) {
      const seg = refs.segs[selected];
      refs.readoutText.textContent = `${seg.name}: ${seg.value || fmt.pct(seg.share)} (${fmt.pct(seg.share)})`;
    }
  }

  function clearSelection() {
    selected = null;
    hovered = null;
    show(null);
  }

  function select(i) {
    selected = selected === i ? null : i;
    hovered = null;
    show(null);
  }

  function apply(segs, centerLabel, centerValue) {
    if (!refs) return;
    refs.segs = segs;
    refs.centerLabel = centerLabel;
    refs.centerValue = centerValue;
    selected = null;
    hovered = null;
    let cum = 0;
    segs.forEach((x, i) => {
      const p = x.share * 100;
      const dash = p > 1.6 ? p - 0.8 : p;
      const shown = p > 0.01 ? dash : 0;
      refs.circles[i].setAttribute('stroke-dasharray', `${shown} ${100 - shown}`);
      refs.circles[i].setAttribute('stroke-dashoffset', -cum);
      refs.circles[i].setAttribute('aria-label', `${x.name}: ${x.value || fmt.pct(x.share)}, ${fmt.pct(x.share)}`);
      refs.items[i].pct.textContent = fmt.pct(x.share);
      cum += p;
    });
    refs.svg.setAttribute('aria-label', `Where gross revenue goes: ${segs.map((x) => `${x.name} ${fmt.pct(x.share)}`).join(', ')}`);
    show(null);
  }

  host.addEventListener('click', (event) => {
    if (!event.target.closest('.donut__seg, .legend__item')) clearSelection();
  });

  return {
    /** Swap the formatter (currency change) without rebuilding. */
    setFormatter(next) {
      fmt = next;
    },
    update(segs, centerLabel, centerValue) {
      if (refs && host.contains(refs.svg)) {
        apply(segs, centerLabel, centerValue);
        return;
      }
      const svg = s('svg', { class: 'donut', viewBox: '0 0 200 200', role: 'group', 'aria-label': 'Chart' });
      svg.append(s('circle', { class: 'donut__track', cx: 100, cy: 100, r: 72 }));
      const g = s('g', { transform: 'rotate(-90 100 100)' });
      const circles = segs.map((x, i) => {
        const c = s('circle', { class: `donut__seg donut__seg--${x.n}`, cx: 100, cy: 100, r: 72, pathLength: 100, 'stroke-dasharray': '0 100', 'stroke-dashoffset': 0, tabindex: 0, role: 'button', 'aria-pressed': 'false' });
        c.addEventListener('pointerenter', () => {
          hovered = i;
          show(i);
        });
        c.addEventListener('pointerleave', () => {
          hovered = null;
          show(null);
        });
        c.addEventListener('focus', () => {
          hovered = i;
          show(i);
        });
        c.addEventListener('blur', () => {
          hovered = null;
          show(null);
        });
        c.addEventListener('click', () => select(i));
        c.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            select(i);
          }
        });
        g.append(c);
        return c;
      });
      const label = s('text', { class: 'donut__label', x: 100, y: 94 });
      const value = s('text', { class: 'donut__value', x: 100, y: 118 });
      svg.append(g, label, value);
      const items = segs.map((x, i) => {
        const pct = h('span', { class: 'legend__pct' });
        const li = h('li', { class: 'legend__item', tabindex: 0, role: 'button', 'aria-pressed': 'false' },
          h('span', { class: 'legend__name' }, h('span', { class: `swatch swatch--${x.n}`, 'aria-hidden': 'true' }), x.name), pct);
        li.addEventListener('pointerenter', () => {
          hovered = i;
          show(i);
        });
        li.addEventListener('pointerleave', () => {
          hovered = null;
          show(null);
        });
        li.addEventListener('focus', () => {
          hovered = i;
          show(i);
        });
        li.addEventListener('blur', () => {
          hovered = null;
          show(null);
        });
        li.addEventListener('click', () => select(i));
        li.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            select(i);
          }
        });
        return { li, pct };
      });
      const layout = h('div', { class: 'donut-layout' }, svg, h('ul', { class: 'legend legend--stacked' }, ...items.map((it) => it.li)));
      const readoutText = h('span', { class: 'chart-readout__text' });
      const close = h('button', { type: 'button', class: 'chart-readout__close', 'aria-label': 'Close chart detail', text: '×' });
      const readout = h('div', { class: 'chart-readout', role: 'status', 'aria-live': 'polite', hidden: true }, readoutText, close);
      close.addEventListener('click', clearSelection);
      host.replaceChildren(layout, readout);
      refs = { svg, circles, label, value, items, segs, centerLabel, centerValue, readout, readoutText };
      requestAnimationFrame(() => requestAnimationFrame(() => apply(segs, centerLabel, centerValue)));
    },
  };
}
