import { normalizeFields } from '../../shared/validate.js';

/** Currency fields use USD-scale min/max/step. The UI scales slider range and step per currency. */
export const fields = [
  { id: 'price', type: 'currency', label: 'Price per customer', unit: '/mo', min: 0, max: 1000, step: 0.5, default: 19 },
  { id: 'visitors', type: 'number', label: 'Visitors', unit: '/mo', min: 0, max: 1000000, step: 100, default: 5000 },
  { id: 'conversionPct', type: 'pct', rateKey: 'conversionRate', label: 'Conversion rate', min: 0, max: 100, step: 0.1, default: 2, help: 'Share of visitors who pay.' },
  { id: 'hostingCost', type: 'currency', label: 'Hosting', unit: '/mo', min: 0, max: 50000, step: 1, default: 40 },
  { id: 'otherFixedCost', type: 'currency', label: 'Other fixed costs', unit: '/mo', min: 0, max: 50000, step: 1, default: 30 },
  { id: 'variableCostPerCustomer', type: 'currency', label: 'Variable cost per customer', unit: '', min: 0, max: 1000, step: 0.1, default: 0.5 },
  { id: 'paymentFeePct', type: 'pct', rateKey: 'paymentFeeRate', label: 'Processing fee', min: 0, max: 20, step: 0.1, default: 2.9 },
  { id: 'paymentFixedFee', type: 'currency', label: 'Fixed fee per payment', unit: '', min: 0, max: 5, step: 0.05, default: 0.3 },
];

export const groups = [
  { title: 'Pricing & traffic', sub: 'A monthly snapshot of visitors turning into customers.', fieldIds: ['price', 'visitors', 'conversionPct'] },
  { title: 'Costs', sub: 'What it costs to keep the product running.', fieldIds: ['hostingCost', 'otherFixedCost', 'variableCostPerCustomer'] },
  { title: 'Payment processor', sub: 'Typical card processing is 2.9% + 0.30.', fieldIds: ['paymentFeePct', 'paymentFixedFee'] },
];

export function normalize(raw, opts) {
  return normalizeFields(fields, raw, opts);
}

export const schema = { fields, groups, normalize };
