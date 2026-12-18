import test from 'node:test';
import assert from 'node:assert/strict';
import { calc, profitAtVisitors } from '../src/modes/saas/calc.js';
import { schema } from '../src/modes/saas/schema.js';

const TODAY = new Date(2026, 10, 25);
const values = (raw = {}) => schema.normalize(raw, { currency: 'USD', today: TODAY }).values;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('saas defaults', () => {
  const r = calc(values());
  assert.equal(r.ok, true);
  near(r.customers, 100);
  near(r.revenue, 1900);
  near(r.feePerCustomer, 0.851);
  near(r.fees, 85.1);
  near(r.varCosts, 50);
  near(r.fixedCosts, 70);
  near(r.profit, 1694.9);
  near(r.margin, 1694.9 / 1900);
  assert.equal(r.breakEvenCustomers, 4);
  near(r.breakEvenVisitors, 200);
  near(r.annualProfit, 1694.9 * 12);
  assert.equal(r.status, 'profitable');
});

test('saas: profitAtVisitors matches calc and crosses zero near break-even', () => {
  const v = values();
  near(profitAtVisitors(v, v.visitors), calc(v).profit);
  assert.ok(profitAtVisitors(v, 0) < 0);
  assert.ok(profitAtVisitors(v, calc(v).breakEvenVisitors) >= 0);
});

test('saas: price below per-customer cost never breaks even', () => {
  const r = calc(values({ price: '1', variableCostPerCustomer: '5' }));
  assert.equal(r.status, 'never');
  assert.equal(r.breakEvenCustomers, null);
  assert.equal(r.breakEvenVisitors, null);
});

test('saas: zero conversion gives no break-even visitors and a loss', () => {
  const r = calc(values({ conversionPct: '0' }));
  assert.equal(r.customers, 0);
  assert.equal(r.margin, null);
  assert.equal(r.breakEvenVisitors, null);
  assert.equal(r.breakEvenPrice, null);
  assert.equal(r.status, 'below');
  assert.ok(r.profit < 0);
});

test('saas: fee of 100% or more is an error', () => {
  const r = calc({ ...values(), paymentFeeRate: 1 });
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].field, 'paymentFeePct');
});
