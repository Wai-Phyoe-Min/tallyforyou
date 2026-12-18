import test from 'node:test';
import assert from 'node:assert/strict';
import { calc } from '../src/modes/freelance/calc.js';
import { schema } from '../src/modes/freelance/schema.js';

const TODAY = new Date(2026, 10, 25);
const values = (raw = {}) => schema.normalize(raw, { currency: 'USD', today: TODAY }).values;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('freelance defaults produce the documented rate', () => {
  const r = calc(values());
  assert.equal(r.ok, true);
  near(r.annualNetTarget, 36000);
  near(r.preTaxProfit, 45000);
  near(r.revenueAfterFees, 48600);
  near(r.grossRevenue, 54000);
  assert.equal(r.workingWeeks, 46);
  near(r.billableHours, 1104);
  near(r.hourlyRate, 54000 / 1104);
  assert.equal(r.hourlyRate.toFixed(2), '48.91');
  near(r.dailyRate, r.hourlyRate * 8);
  near(r.monthlyGross, 4500);
  near(r.taxAmount, 9000);
  near(r.feeAmount, 5400);
  assert.deepEqual(r.warnings, []);
});

test('freelance: day rate uses a full average workday, not billable share', () => {
  const r = calc(values({ hoursPerWeek: '35', billablePct: '40' }));
  near(r.dailyRate, r.hourlyRate * 7);
});

test('freelance: gross-up stages and billable-hour denominator use normalized percentages', () => {
  const r = calc(values({
    netMonthlyTarget: '2000',
    monthlyExpenses: '500',
    taxPct: '25',
    platformFeePct: '12',
    vacationWeeks: '5',
    otherNonWorkingWeeks: '3',
    hoursPerWeek: '35',
    billablePct: '40',
  }));
  near(r.annualNetTarget, 24000);
  near(r.preTaxProfit, 32000);
  near(r.taxAmount, 8000);
  near(r.annualExpenses, 6000);
  near(r.revenueAfterFees, 38000);
  near(r.grossRevenue, 38000 / 0.88);
  near(r.feeAmount, r.grossRevenue * 0.12);
  near(r.workingWeeks, 44);
  near(r.billableHours, 44 * 35 * 0.4);
  near(r.hourlyRate, r.grossRevenue / (44 * 35 * 0.4));
});

test('freelance: tax and fee slices reconcile with gross revenue', () => {
  const r = calc(values({ taxPct: '25', platformFeePct: '12', monthlyExpenses: '500' }));
  near(r.annualNetTarget + r.taxAmount + r.annualExpenses + r.feeAmount, r.grossRevenue);
});

test('freelance: no billable hours gives null rates and a warning, never NaN/Infinity', () => {
  const r = calc({ ...values(), billableRate: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.hourlyRate, null);
  assert.equal(r.dailyRate, null);
  assert.equal(r.warnings[0].code, 'no-billable-hours');
  const weeks = calc({ ...values(), vacationWeeks: 40, otherNonWorkingWeeks: 40 });
  assert.equal(weeks.workingWeeks, 0);
  assert.equal(weeks.hourlyRate, null);
});

test('freelance: rates of 100% or more are errors', () => {
  const r = calc({ ...values(), taxRate: 1 });
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, 'taxPct');
  const f = calc({ ...values(), platformFeeRate: 1.2 });
  assert.equal(f.ok, false);
  assert.equal(f.errors[0].field, 'platformFeePct');
});

test('freelance: normalize clamps out-of-range and hostile input', () => {
  const { values: v, warnings } = schema.normalize({ taxPct: '999', hoursPerWeek: 'abc', netMonthlyTarget: '1e9', __proto__: 'x' }, { currency: 'USD', today: TODAY });
  assert.ok(v.taxRate < 1);
  assert.equal(v.hoursPerWeek, 40);
  assert.ok(Number.isFinite(v.netMonthlyTarget));
  assert.ok(warnings.length > 0);
});

test('freelance: currency max scales the slider range, not the entered value', () => {
  const jpy = schema.normalize({ netMonthlyTarget: '300000' }, { currency: 'JPY', today: TODAY }).values;
  assert.equal(jpy.netMonthlyTarget, 300000);
  const usd = schema.normalize({ netMonthlyTarget: '300000' }, { currency: 'USD', today: TODAY }).values;
  assert.ok(usd.netMonthlyTarget < 300000, 'clamped at the USD maximum');
});
