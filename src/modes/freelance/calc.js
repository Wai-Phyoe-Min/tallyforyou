import { safeDivide } from '../../shared/math.js';

/**
 * Freelance rate. Pure function: `v` is the `values` object from schema.normalize()
 * (percentages already converted to decimal rates).
 *
 * Assumption: platform fees and business expenses are tax-deductible; tax applies to profit.
 *
 * @returns {{ok: false, errors: object[]} | {ok: true, ...}}
 */
export function calc(v) {
  const errors = [];
  if (!(v.taxRate < 1)) errors.push({ field: 'taxPct', message: 'Tax rate must be below 100%.' });
  if (!(v.platformFeeRate < 1)) errors.push({ field: 'platformFeePct', message: 'Platform fee must be below 100%.' });
  if (errors.length > 0) return { ok: false, errors };

  const annualNetTarget = v.netMonthlyTarget * 12;
  const preTaxProfit = annualNetTarget / (1 - v.taxRate);
  const annualExpenses = v.monthlyExpenses * 12;
  const revenueAfterFees = preTaxProfit + annualExpenses;
  const grossRevenue = revenueAfterFees / (1 - v.platformFeeRate);

  const workingWeeks = Math.max(0, 52 - v.vacationWeeks - v.otherNonWorkingWeeks);
  const billableHours = workingWeeks * v.hoursPerWeek * v.billableRate;
  const hourlyRate = billableHours > 0 ? safeDivide(grossRevenue, billableHours, null) : null;
  const dailyRate = hourlyRate === null ? null : hourlyRate * (v.hoursPerWeek / 5);

  const warnings = [];
  if (hourlyRate === null) {
    warnings.push({ code: 'no-billable-hours', message: 'No billable hours. Check weeks off, hours per week and billable share.' });
  }

  return {
    ok: true,
    annualNetTarget,
    preTaxProfit,
    annualExpenses,
    revenueAfterFees,
    grossRevenue,
    workingWeeks,
    billableHours,
    hourlyRate,
    dailyRate,
    monthlyGross: grossRevenue / 12,
    taxAmount: preTaxProfit * v.taxRate,
    feeAmount: grossRevenue * v.platformFeeRate,
    warnings,
  };
}
