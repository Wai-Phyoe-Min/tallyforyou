import { normalizeFields } from '../../shared/validate.js';

/** Currency fields use USD-scale min/max/step. The UI scales slider range and step per currency. */
export const fields = [
  { id: 'netMonthlyTarget', type: 'currency', label: 'Net monthly target', unit: '/mo', min: 0, max: 100000, step: 50, default: 3000, help: 'Take-home pay you want each month, after tax.' },
  { id: 'monthlyExpenses', type: 'currency', label: 'Monthly expenses', unit: '/mo', min: 0, max: 50000, step: 10, default: 300, help: 'Software, equipment, insurance, coworking.' },
  { id: 'taxPct', type: 'pct', rateKey: 'taxRate', label: 'Tax rate', min: 0, max: 80, step: 0.5, default: 20, help: 'Effective rate on profit.' },
  { id: 'platformFeePct', type: 'pct', rateKey: 'platformFeeRate', label: 'Platform fee', min: 0, max: 50, step: 0.5, default: 10, help: 'Marketplace cut, such as Upwork or Fiverr.' },
  { id: 'vacationWeeks', type: 'number', label: 'Vacation', unit: 'wks', min: 0, max: 20, step: 1, default: 4 },
  { id: 'otherNonWorkingWeeks', type: 'number', label: 'Holidays & sick days', unit: 'wks', min: 0, max: 20, step: 1, default: 2 },
  { id: 'hoursPerWeek', type: 'number', label: 'Working hours per week', unit: 'h', min: 1, max: 80, step: 1, default: 40 },
  { id: 'billablePct', type: 'pct', rateKey: 'billableRate', label: 'Billable share', min: 1, max: 100, step: 1, default: 60, help: 'Share of working hours you can actually invoice.' },
];

export const groups = [
  { title: 'Income goal', sub: 'What you want to earn and what the business costs to run.', fieldIds: ['netMonthlyTarget', 'monthlyExpenses'] },
  { title: 'Tax & platform', sub: 'Both are treated as deductible business costs.', fieldIds: ['taxPct', 'platformFeePct'] },
  { title: 'Time & capacity', sub: 'Fewer billable hours means a higher rate.', fieldIds: ['vacationWeeks', 'otherNonWorkingWeeks', 'hoursPerWeek', 'billablePct'] },
];

/** raw UI/URL/storage data -> { state, values, warnings, errors }. Percent to rate happens here only. */
export function normalize(raw, opts) {
  return normalizeFields(fields, raw, opts);
}

export const schema = { fields, groups, normalize };
