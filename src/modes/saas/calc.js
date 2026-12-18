import { safeDivide } from '../../shared/math.js';

/**
 * SaaS break-even. Pure function: `v` is the `values` object from schema.normalize()
 * (percentages already converted to decimal rates).
 *
 * Model (v1): paying customers = visitors x conversion, as a monthly snapshot (no churn).
 *
 * @returns {{ok: false, errors: object[]} | {ok: true, ...}}
 */
export function calc(v) {
  if (!(v.paymentFeeRate < 1)) {
    return { ok: false, errors: [{ field: 'paymentFeePct', message: 'Processing fee must be below 100%.' }] };
  }

  const customers = v.visitors * v.conversionRate;
  const revenue = customers * v.price;
  const feePerCustomer = v.price * v.paymentFeeRate + v.paymentFixedFee;
  const fees = customers * feePerCustomer;
  const varCosts = customers * v.variableCostPerCustomer;
  const fixedCosts = v.hostingCost + v.otherFixedCost;
  const profit = revenue - fees - varCosts - fixedCosts;
  const margin = revenue > 0 ? profit / revenue : null;

  const contribution = v.price - feePerCustomer - v.variableCostPerCustomer;
  const breakEvenCustomers = contribution > 0 ? Math.ceil(fixedCosts / contribution) : null;
  const breakEvenVisitors =
    breakEvenCustomers !== null && v.conversionRate > 0 ? breakEvenCustomers / v.conversionRate : null;
  const breakEvenPrice =
    customers > 0
      ? safeDivide(fixedCosts / customers + v.variableCostPerCustomer + v.paymentFixedFee, 1 - v.paymentFeeRate, null)
      : null;

  let status;
  if (contribution <= 0) status = 'never';
  else if (profit >= 0) status = 'profitable';
  else status = 'below';

  return {
    ok: true,
    customers,
    revenue,
    feePerCustomer,
    fees,
    varCosts,
    fixedCosts,
    profit,
    margin,
    contribution,
    breakEvenCustomers,
    breakEvenVisitors,
    breakEvenPrice,
    annualProfit: profit * 12,
    status,
  };
}

/** Monthly profit at a given visitor count (same model as calc()). Used by the chart. */
export function profitAtVisitors(v, visitors) {
  const feePerCustomer = v.price * v.paymentFeeRate + v.paymentFixedFee;
  const contribution = v.price - feePerCustomer - v.variableCostPerCustomer;
  return visitors * v.conversionRate * contribution - (v.hostingCost + v.otherFixedCost);
}
