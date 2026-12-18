import { h, s } from './dom.js';

/**
 * Hand-built SVG line chart. Options:
 *  label, x:[min,max], y:[min,max], left, area, yTicks, xTicks [{v,label}], points [[x,y]],
 *  vlines [{x,label}], markers [{x,y,label,solid,warn,below}], hover(xValue) -> {x,y,lines}
 */
export function drawLineChart(host, o) {
  const W = Math.max(280, Math.floor(host.clientWidth));
  const H = 240;
  const m = { t: 16, r: 14, b: 30, l: o.left || 46 };
  const x = (v) => m.l + ((v - o.x[0]) / (o.x[1] - o.x[0] || 1)) * (W - m.l - m.r);
  const y = (v) => H - m.b - ((v - o.y[0]) / (o.y[1] - o.y[0] || 1)) * (H - m.t - m.b);
  const svg = s('svg', { class: 'chart-svg', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': o.label });

  o.yTicks.forEach((t) => {
    svg.append(s('line', { class: 'chart-grid', x1: m.l, x2: W - m.r, y1: y(t.v), y2: y(t.v) }),
      s('text', { class: 'chart-label', x: m.l - 8, y: y(t.v) + 4, 'text-anchor': 'end', text: t.label }));
  });
  o.xTicks.forEach((t, i) => {
    const anchor = i === 0 ? 'start' : i === o.xTicks.length - 1 ? 'end' : 'middle';
    svg.append(s('text', { class: 'chart-label', x: x(t.v), y: H - 8, 'text-anchor': anchor, text: t.label }));
  });
  if (o.y[0] < 0 && o.y[1] > 0) svg.append(s('line', { class: 'chart-zero', x1: m.l, x2: W - m.r, y1: y(0), y2: y(0) }));

  (o.vlines || []).forEach((l) => {
    const near = x(l.x) > W - 60;
    svg.append(s('line', { class: 'chart-vline', x1: x(l.x), x2: x(l.x), y1: m.t, y2: H - m.b }),
      s('text', { class: 'chart-note chart-note--warn', x: x(l.x) + (near ? -6 : 6), y: m.t + 10, 'text-anchor': near ? 'end' : 'start', text: l.label }));
  });

  const d = o.points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('');
  if (o.area) {
    const last = o.points[o.points.length - 1];
    svg.append(s('path', { class: 'chart-area', d: `${d}L${x(last[0]).toFixed(1)} ${y(o.y[0]).toFixed(1)}L${x(o.points[0][0]).toFixed(1)} ${y(o.y[0]).toFixed(1)}Z` }));
  }
  svg.append(s('path', { class: 'chart-line', d }));

  const markerHits = [];
  (o.markers || []).forEach((k, i) => {
    const px = x(k.x);
    const py = y(k.y);
    svg.append(s('circle', { class: `chart-dot${k.solid ? ' chart-dot--solid' : ''}${k.warn ? ' chart-dot--warn' : ''}`, cx: px, cy: py, r: k.solid ? 5 : 4.5 }));
    if (k.label) {
      const anchor = px > W - 56 ? 'end' : px < m.l + 28 ? 'start' : 'middle';
      svg.append(s('text', { class: 'chart-note', x: px + (anchor === 'end' ? 4 : anchor === 'start' ? -4 : 0), y: py + (k.below ? 20 : -11), 'text-anchor': anchor, text: k.label }));
    }
    const hit = s('circle', {
      class: 'chart-marker-hit', cx: px, cy: py, r: 18, tabindex: 0, role: 'button',
      'aria-label': k.label || `Chart point ${i + 1}`, 'aria-pressed': 'false',
    });
    markerHits.push(hit);
  });

  if (o.hover) {
    const plotW = W - m.l - m.r;
    const cross = s('line', { class: 'chart-cross', y1: m.t, y2: H - m.b });
    const dot = s('circle', { class: 'chart-dot chart-dot--hover', r: 5 });
    const tip = s('g', {});
    const layer = s('g', { class: 'chart-hover' }, cross, dot, tip);
    const hit = s('rect', {
      class: 'chart-hit', x: m.l, y: m.t, width: plotW, height: H - m.t - m.b,
      tabindex: 0, role: 'button', 'aria-label': `${o.label}. Tap or click to inspect a point.`,
      'aria-pressed': 'false',
    });
    let selectedPoint = null;
    let selectedMarker = null;
    const readoutText = h('span', { class: 'chart-readout__text' });
    const close = h('button', { type: 'button', class: 'chart-readout__close', 'aria-label': 'Close chart detail', text: '×' });
    const readout = h('div', { class: 'chart-readout', role: 'status', 'aria-live': 'polite', hidden: true }, readoutText, close);
    const hide = () => {
      if (selectedPoint) return;
      layer.classList.remove('is-visible');
    };
    const drawTooltip = (pt) => {
      const cx = x(pt.x);
      const cy = y(pt.y);
      cross.setAttribute('x1', cx);
      cross.setAttribute('x2', cx);
      dot.setAttribute('cx', cx);
      dot.setAttribute('cy', cy);
      tip.replaceChildren();
      const bg = s('rect', { class: 'chart-tip__bg', rx: 6 });
      const texts = pt.lines.map((ln, i) => s('text', { class: `chart-tip__text${i === 0 ? ' chart-tip__text--head' : ''}`, x: 8, y: 17 + i * 15, text: ln }));
      tip.append(bg, ...texts);
      layer.classList.add('is-visible');
      const w = Math.max(...texts.map((tx) => tx.getComputedTextLength())) + 16;
      const hh = pt.lines.length * 15 + 8;
      bg.setAttribute('width', w);
      bg.setAttribute('height', hh);
      let tx = cx + 12;
      let ty = cy - hh - 10;
      if (tx + w > W - 4) tx = cx - 12 - w;
      tx = Math.max(4, tx);
      if (ty < 2) ty = cy + 12;
      tip.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)})`);
    };
    const clearSelection = () => {
      selectedPoint = null;
      selectedMarker = null;
      readout.hidden = true;
      hit.setAttribute('aria-pressed', 'false');
      markerHits.forEach((marker) => marker.setAttribute('aria-pressed', 'false'));
      layer.classList.remove('is-visible');
    };
    const selectPoint = (pt, markerIndex = null) => {
      selectedPoint = pt;
      selectedMarker = markerIndex;
      hit.setAttribute('aria-pressed', 'true');
      markerHits.forEach((marker, i) => marker.setAttribute('aria-pressed', i === markerIndex ? 'true' : 'false'));
      readoutText.textContent = pt.lines.join('\n');
      readout.hidden = false;
      drawTooltip(pt);
    };
    const pointFromEvent = (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) * W) / r.width;
      const raw = o.x[0] + ((px - m.l) / plotW) * (o.x[1] - o.x[0]);
      return o.hover(Math.min(o.x[1], Math.max(o.x[0], raw)));
    };
    const togglePoint = (pt) => {
      if (selectedPoint && Math.abs(selectedPoint.x - pt.x) <= (o.x[1] - o.x[0]) * 0.02) clearSelection();
      else selectPoint(pt);
    };
    hit.addEventListener('pointerleave', hide);
    hit.addEventListener('pointermove', (e) => {
      const pt = pointFromEvent(e);
      if (!pt) {
        hide();
        return;
      }
      drawTooltip(pt);
    });
    hit.addEventListener('click', (e) => {
      const pt = pointFromEvent(e);
      if (pt) togglePoint(pt);
    });
    hit.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const pt = o.hover((o.x[0] + o.x[1]) / 2);
        if (pt) togglePoint(pt);
      }
    });
    markerHits.forEach((marker, i) => {
      marker.addEventListener('pointerenter', () => {
        if (!selectedPoint) drawTooltip(o.hover(o.markers[i].x));
      });
      marker.addEventListener('pointerleave', hide);
      marker.addEventListener('click', (e) => {
        e.stopPropagation();
        if (selectedMarker === i) clearSelection();
        else selectPoint(o.hover(o.markers[i].x), i);
      });
      marker.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (selectedMarker === i) clearSelection();
          else selectPoint(o.hover(o.markers[i].x), i);
        }
      });
    });
    svg.addEventListener('click', (e) => {
      if (!e.target.closest('.chart-hit, .chart-marker-hit')) clearSelection();
    });
    close.addEventListener('click', clearSelection);
    svg.append(hit, layer, ...markerHits);
    host.replaceChildren(svg, readout);
    return;
  }
  host.replaceChildren(svg);
}

/** Calls `redraw` when the host's width changes. Returns a stop function. */
export function observeWidth(host, redraw) {
  if (typeof ResizeObserver === 'undefined') return () => {};
  let last = 0;
  const ro = new ResizeObserver(() => {
    const w = Math.floor(host.clientWidth);
    if (w !== last) {
      last = w;
      redraw();
    }
  });
  ro.observe(host);
  return () => ro.disconnect();
}
