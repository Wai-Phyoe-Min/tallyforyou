/**
 * Freelance view: turns calc() output into KPIs, the revenue donut and the breakdown table.
 * ctx = { result, values, state, fmt, ui, charts, setRedraw, checklist }
 * Returns { summary, csv: { inputs, outputs } }.
 */
export const copy = {
  blurb: 'Work backwards from the take-home you want to the hourly rate you should quote.',
  chartTitle: 'Where gross revenue goes',
  tableTitle: 'Annual breakdown',
};

export function render({ result: r, values: v, state, fmt, ui, charts, setRedraw }) {
  ui.setCardTitles(copy.chartTitle, copy.tableTitle);
  setRedraw(null);
  if (!r.ok) {
    return { summary: ui.setEmpty('Target hourly rate', 'Tax and fee rates must stay below 100%.'), csv: { inputs: [], outputs: [] } };
  }

  ui.setPrimary({
    eyebrow: 'Target hourly rate',
    value: r.hourlyRate === null ? '—' : fmt.money(r.hourlyRate, 2),
    unit: r.hourlyRate === null ? '' : '/ hour',
    chips: [['Gross / month', fmt.money(r.monthlyGross)], ['Take-home', `${fmt.money(v.netMonthlyTarget)}/mo`]],
  });
  ui.setChartNote(
    `Gross-up (assuming deductible expenses and fees): ${fmt.money(r.annualNetTarget, 2)} take-home + ${fmt.money(r.taxAmount, 2)} tax = ${fmt.money(r.preTaxProfit, 2)} pre-tax profit; + ${fmt.money(r.annualExpenses, 2)} expenses = ${fmt.money(r.revenueAfterFees, 2)} before platform fees; + ${fmt.money(r.feeAmount, 2)} platform fees = ${fmt.money(r.grossRevenue, 2)} gross. Divide by ${fmt.num(r.billableHours)} billable hours to get ${r.hourlyRate === null ? '—' : fmt.money(r.hourlyRate, 2)}/h.`);
  ui.setBanner(r.hourlyRate === null ? { tone: 'warn', text: r.warnings[0].message } : null);
  ui.setKpis([
    { label: 'Gross revenue / month', value: fmt.money(r.monthlyGross), sub: `${fmt.money(r.grossRevenue)} per year` },
    { label: 'Billable hours / year', value: fmt.num(r.billableHours), sub: `${fmt.num(state.billablePct, 0)}% of ${fmt.num(v.hoursPerWeek)} h weeks` },
    { label: 'Working weeks / year', value: fmt.num(r.workingWeeks), sub: `${fmt.num(52 - r.workingWeeks)} weeks off` },
    { label: 'Day rate', value: fmt.money(r.dailyRate, 2), sub: `per ${fmt.num(v.hoursPerWeek / 5, 1)} h billable day` },
  ]);
  ui.setLegend([]);

  const share = (x) => (r.grossRevenue > 0 ? x / r.grossRevenue : 0);
  const rows = [
    ['Take-home', r.annualNetTarget, 1],
    ['Tax', r.taxAmount, 2],
    ['Expenses', r.annualExpenses, 3],
    ['Platform fees', r.feeAmount, 4],
  ];
  charts.donut.update(rows.map(([name, amount, n]) => ({ name, n, share: share(amount), value: fmt.money(amount, 2) })), 'Gross / year', fmt.compactMoney(r.grossRevenue));

  ui.setTable({
    caption: 'Annual revenue breakdown',
    head: [{ t: 'Item' }, { t: 'Annual', num: true }, { t: 'Monthly', num: true }, { t: '% of gross', num: true }],
    rows: rows.map(([name, amount, n]) => [
      { t: name, swatch: n },
      { t: fmt.money(amount), num: true },
      { t: fmt.money(amount / 12), num: true },
      { t: r.grossRevenue > 0 ? fmt.pct(share(amount)) : '—', num: true },
    ]),
    total: [
      { t: 'Gross revenue' },
      { t: fmt.money(r.grossRevenue), num: true },
      { t: fmt.money(r.monthlyGross), num: true },
      { t: r.grossRevenue > 0 ? fmt.pct(1) : '—', num: true },
    ],
  });

  const summary = `TallyForYou — Freelance rate: ${fmt.money(r.hourlyRate, 2)}/h | Gross: ${fmt.money(r.grossRevenue)}/yr | Billable hours: ${fmt.num(r.billableHours)}/yr | Assumptions: tax ${state.taxPct}%, fee ${state.platformFeePct}%`;
  return {
    summary,
    csv: {
      inputs: [
        ['Net monthly target', fmt.money(v.netMonthlyTarget, 2)],
        ['Monthly expenses', fmt.money(v.monthlyExpenses, 2)],
        ['Tax rate', `${state.taxPct}%`],
        ['Platform fee', `${state.platformFeePct}%`],
        ['Vacation (weeks)', v.vacationWeeks],
        ['Holidays & sick days (weeks)', v.otherNonWorkingWeeks],
        ['Working hours per week', v.hoursPerWeek],
        ['Billable share', `${state.billablePct}%`],
      ],
      outputs: [
        ['Target hourly rate', r.hourlyRate === null ? '' : fmt.money(r.hourlyRate, 2)],
        ['Day rate', r.dailyRate === null ? '' : fmt.money(r.dailyRate, 2)],
        ['Gross revenue / year', fmt.money(r.grossRevenue, 2)],
        ['Gross revenue / month', fmt.money(r.monthlyGross, 2)],
        ['Tax / year', fmt.money(r.taxAmount, 2)],
        ['Expenses / year', fmt.money(r.annualExpenses, 2)],
        ['Platform fees / year', fmt.money(r.feeAmount, 2)],
        ['Billable hours / year', Math.round(r.billableHours)],
        ['Working weeks / year', r.workingWeeks],
      ],
    },
  };
}
