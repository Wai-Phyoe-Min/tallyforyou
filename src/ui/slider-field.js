import { h } from './dom.js';
import { currencyLabel, currencyScale } from '../shared/format.js';
import { WEEKDAY_NAMES, WEEKDAY_FULL_NAMES } from '../modes/study/schema.js';

const clean = (n) => parseFloat(Number(n).toFixed(4));

/**
 * Slider + number input pair. Currency fields scale the slider range and step by the
 * currency's scale; typed values are never converted.
 * ctx = { state, currency, fmt, onChange(id, value) }
 */
export function createSliderField(f, ctx) {
  const scale = f.type === 'currency' ? currencyScale(ctx.currency) : 1;
  const lo = f.min;
  const hi = f.max * scale;
  const id = `f-${f.id}`;
  const range = h('input', { type: 'range', class: 'range', id: `${id}-range`, min: lo, max: hi, step: f.step * scale, 'aria-label': `${f.label} slider` });
  const input = h('input', { type: 'number', id, inputmode: 'decimal', step: 'any', min: lo, max: hi });
  const msg = h('p', { class: 'field__msg', id: `${id}-msg`, hidden: true, role: 'status' });
  const suffix = f.type === 'pct' ? '%' : f.unit;
  const field = h('div', { class: 'field' },
    h('div', { class: 'field__head' },
      h('label', { class: 'field__label', for: id, text: f.label }),
      h('div', { class: 'num-input' },
        f.type === 'currency' && h('span', { class: 'affix', text: currencyLabel(ctx.currency) }),
        input,
        suffix && h('span', { class: 'affix', text: suffix }))),
    range,
    f.help && h('p', { class: 'field__help', text: f.help }),
    msg);

  const paint = () => {
    const v = Math.min(Math.max(Number(ctx.state[f.id]), lo), hi);
    range.style.setProperty('--fill', `${hi > lo ? ((v - lo) / (hi - lo)) * 100 : 0}%`);
  };
  const note = (text) => {
    msg.hidden = !text;
    msg.textContent = text || '';
    field.classList.toggle('is-warn', Boolean(text));
  };
  const limit = (raw) => {
    if (raw < lo) return [lo, raw < 0 ? `Negative values are set to ${ctx.fmt.num(lo)}.` : `Minimum is ${ctx.fmt.num(lo)}.`];
    if (raw > hi) return [hi, `Maximum is ${ctx.fmt.num(hi)}.`];
    return [raw, null];
  };

  input.value = clean(ctx.state[f.id]);
  range.value = ctx.state[f.id];
  paint();

  const syncRange = () => {
    const v = clean(Number(range.value));
    input.value = v;
    note(null);
    ctx.onChange(f.id, v);
    paint();
  };
  range.addEventListener('input', syncRange);
  range.addEventListener('change', syncRange);
  input.addEventListener('input', () => {
    const raw = Number(input.value);
    if (input.value.trim() === '' || !Number.isFinite(raw)) return;
    const [v, warning] = limit(raw);
    range.value = v;
    note(warning);
    ctx.onChange(f.id, v);
    paint();
  });
  input.addEventListener('change', () => {
    input.value = clean(ctx.state[f.id]);
    note(null);
  });
  return field;
}

export function createDateField(f, ctx) {
  const id = `f-${f.id}`;
  const input = h('input', { type: 'date', class: 'date-input', id });
  input.value = ctx.state[f.id] || '';
  input.addEventListener('change', () => ctx.onChange(f.id, input.value));
  return h('div', { class: 'field' },
    h('label', { class: 'field__label', for: id, text: f.label }),
    input,
    f.help && h('p', { class: 'field__help', text: f.help }));
}

export function createWeekdayGrid(f, ctx) {
  const hours = ctx.state[f.id].slice();
  const total = h('span', { class: 'field__total', id: 'wk-total' });
  const sync = () => {
    total.textContent = `${ctx.fmt.num(hours.reduce((a, b) => a + b, 0), 1)} h / week`;
  };
  const grid = h('div', { class: 'weekday-grid', role: 'group', 'aria-labelledby': 'wk-label' });
  WEEKDAY_NAMES.forEach((name, i) => {
    const input = h('input', { type: 'number', class: 'weekday__input', id: `wd-${i}`, min: 0, max: 16, step: 'any', inputmode: 'decimal', 'aria-label': `${WEEKDAY_FULL_NAMES[i]} hours` });
    input.value = hours[i];
    const cell = h('div', { class: `weekday${hours[i] > 0 ? '' : ' is-off'}` }, h('span', { class: 'weekday__name', text: name }), input);
    input.addEventListener('input', () => {
      const raw = Number(input.value);
      if (input.value.trim() === '' || !Number.isFinite(raw)) return;
      hours[i] = Math.min(16, Math.max(0, raw));
      cell.classList.toggle('is-off', !(hours[i] > 0));
      sync();
      ctx.onChange(f.id, hours.slice());
    });
    input.addEventListener('change', () => {
      input.value = hours[i];
    });
    grid.append(cell);
  });
  sync();
  return h('div', { class: 'field' },
    h('div', { class: 'field__head' }, h('span', { class: 'field__label', id: 'wk-label', text: f.label }), total),
    grid,
    h('p', { class: 'field__help', text: 'Set a day to 0 to skip it.' }));
}

/** Render every group of a schema into `host`. Date fields in a group share one row. */
export function renderInputGroups(host, schema, ctx) {
  const byId = new Map(schema.fields.map((f) => [f.id, f]));
  host.replaceChildren();
  for (const group of schema.groups) {
    const body = h('div', { class: 'card__body fields' });
    const dates = [];
    const flushDates = () => {
      if (dates.length) body.append(h('div', { class: 'date-row' }, ...dates.splice(0)));
    };
    for (const fid of group.fieldIds) {
      const f = byId.get(fid);
      if (f.type === 'date') {
        dates.push(createDateField(f, ctx));
        continue;
      }
      flushDates();
      body.append(f.type === 'weekdays' ? createWeekdayGrid(f, ctx) : createSliderField(f, ctx));
    }
    flushDates();
    host.append(h('section', { class: 'card' },
      h('div', { class: 'card__header card__header--stack' },
        h('h2', { class: 'card__title', text: group.title }),
        group.sub && h('p', { class: 'card__sub', text: group.sub })),
      body));
  }
}
