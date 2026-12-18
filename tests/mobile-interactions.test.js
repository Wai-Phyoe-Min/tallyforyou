import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDonut } from '../src/ui/chart-donut.js';
import { drawLineChart } from '../src/ui/chart-line.js';
import { createSliderField } from '../src/ui/slider-field.js';
import { FakeElement, fakeDocument } from './dom-fixture.js';

function withDom(run) {
  const previousDocument = globalThis.document;
  const previousFrame = globalThis.requestAnimationFrame;
  globalThis.document = fakeDocument();
  globalThis.requestAnimationFrame = (callback) => callback();
  try {
    run();
  } finally {
    globalThis.document = previousDocument;
    globalThis.requestAnimationFrame = previousFrame;
  }
}

const formatter = {
  pct: (value) => `${Math.round(value * 100)}%`,
  money: (value) => `$${value.toFixed(2)}`,
  num: (value) => String(value),
};

test('range slider syncs the value on its first live input and final change', () => {
  withDom(() => {
    const calls = [];
    const field = createSliderField(
      { id: 'target', type: 'number', label: 'Target', min: 0, max: 100, step: 1 },
      { state: { target: 10 }, currency: 'USD', fmt: formatter, onChange: (...args) => calls.push(args) },
    );
    const slider = field.querySelector('.range');
    const number = field.querySelector('input');
    slider.dispatchEvent({ type: 'pointerdown', pointerType: 'touch' });
    slider.value = '35';
    slider.dispatchEvent({ type: 'input' });
    assert.equal(number.value, 35);
    assert.deepEqual(calls, [['target', 35]]);
    slider.value = '40';
    slider.dispatchEvent({ type: 'change' });
    assert.equal(number.value, 40);
    assert.deepEqual(calls[1], ['target', 40]);
  });
});

test('range slider has a 44px touch target and preserves vertical page scrolling', () => {
  const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width: 639px\)\s*\{\s*\.range\s*\{[^}]*height:\s*48px/s);
  assert.match(css, /\.range\s*\{[^}]*touch-action:\s*pan-y/s);
  assert.match(css, /\.range::-webkit-slider-thumb\s*\{[^}]*width:\s*28px/s);
  assert.match(css, /\.range::-moz-range-thumb\s*\{[^}]*width:\s*28px/s);
});

test('donut slice and legend taps select exact values and outside taps dismiss', () => {
  withDom(() => {
    const host = new FakeElement('div');
    const donut = createDonut(host, formatter);
    donut.update([
      { name: 'Take-home', n: 1, share: 0.6, value: '$600.00' },
      { name: 'Tax', n: 2, share: 0.4, value: '$400.00' },
    ], 'Gross', '$1,000');
    const slice = host.querySelector('.donut__seg');
    slice.dispatchEvent({ type: 'click' });
    assert.equal(slice.getAttribute('aria-pressed'), 'true');
    assert.match(host.querySelector('.chart-readout').textContent, /Take-home: \$600\.00 \(60%\)/);
    slice.dispatchEvent({ type: 'click' });
    assert.equal(host.querySelector('.chart-readout').hidden, true);

    const legend = host.querySelector('.legend__item');
    legend.dispatchEvent({ type: 'click' });
    assert.equal(legend.getAttribute('aria-pressed'), 'true');
    const outside = new FakeElement('button');
    host.append(outside);
    outside.dispatchEvent({ type: 'click' });
    assert.equal(host.querySelector('.chart-readout').hidden, true);
  });
});

test('line chart marker taps reveal details and can be dismissed', () => {
  withDom(() => {
    const host = new FakeElement('div');
    drawLineChart(host, {
      label: 'Visitors and profit',
      x: [0, 100],
      y: [0, 100],
      yTicks: [],
      xTicks: [],
      points: [[0, 0], [100, 100]],
      markers: [{ x: 50, y: 50, label: 'You' }],
      hover(value) {
        return { x: value, y: value, lines: [`Date ${value}`, `Value ${value}`] };
      },
    });
    const marker = host.querySelector('.chart-marker-hit');
    marker.dispatchEvent({ type: 'click' });
    assert.equal(marker.getAttribute('aria-pressed'), 'true');
    assert.equal(host.querySelector('.chart-readout').hidden, false);
    assert.match(host.querySelector('.chart-readout').textContent, /Date 50\nValue 50/);
    marker.dispatchEvent({ type: 'click' });
    assert.equal(host.querySelector('.chart-readout').hidden, true);

    const hit = host.querySelector('.chart-hit');
    hit.dispatchEvent({ type: 'click', clientX: 195 });
    assert.equal(hit.getAttribute('aria-pressed'), 'true');
    assert.equal(host.querySelector('.chart-readout').hidden, false);
    host.querySelector('.chart-svg').dispatchEvent({ type: 'click' });
    assert.equal(host.querySelector('.chart-readout').hidden, true);
  });
});
