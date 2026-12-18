import { drawLineChart } from '../../ui/chart-line.js';
import { niceTicks } from '../../shared/math.js';
import { profitAtVisitors } from './calc.js';

export const copy = {
  blurb: 'Simulate monthly profit and find the number of customers you need to break even.',
  chartTitle: 'Profit vs. visitors',
  tableTitle: 'Monthly breakdown',
};

export function render({ result: r, values: v, state, fmt, ui, setRedraw, locale }) {
  ui.setCardTitles(copy.chartTitle, copy.tableTitle);
  if (!r.ok) {
    setRedraw(null);
    return { summary: ui.setEmpty('Monthly profit', r.errors[0].message), csv: { inputs: [], outputs: [] } };
  }

  const good = r.profit >= 0;
  ui.setPrimary({
    eyebrow: 'Monthly profit',
    value: fmt.money(r.profit, 2),
    unit: '/ month',
    tone: good ? 'good' : 'bad',
    chips: [['Per year', fmt.money(r.annualProfit)], ['Margin', r.margin === null ? '—' : fmt.pct(r.margin)]],
  });
  if (r.status === 'never') ui.setBanner({ tone: 'crit', text: 'Never breaks even at this price. Each sale costs more than it earns.' });
  else if (good) ui.setBanner({ tone: 'good', text: `Profitable. About ${fmt.num(Math.max(0, r.customers - r.breakEvenCustomers))} customers above break-even.` });
  else ui.setBanner({ tone: 'warn', text: `Below break-even by ${fmt.num(Math.ceil(r.breakEvenCustomers - r.customers))} customers.` });

  ui.setKpis([
    { label: 'Monthly revenue', value: fmt.money(r.revenue), sub: `${fmt.money(r.revenue * 12)} per year` },
    { label: 'Paying customers', value: fmt.num(r.customers), sub: `${fmt.num(state.conversionPct, 1)}% of ${fmt.num(v.visitors)} visitors` },
    { label: 'Break-even customers', value: r.breakEvenCustomers === null ? 'Never' : fmt.num(r.breakEvenCustomers), sub: r.breakEvenVisitors === null ? 'Price too low' : `about ${fmt.num(r.breakEvenVisitors)} visitors` },
    { label: 'Profit margin', value: r.margin === null ? '—' : fmt.pct(r.margin), tone: r.margin !== null && r.margin < 0 ? 'warn' : null, sub: 'after all costs' },
  ]);
  ui.setLegend([[1, 'Monthly profit']]);

  const xMax = Math.max(1000, v.visitors * 2, r.breakEvenVisitors ? r.breakEvenVisitors * 2 : 0);
  const prof = (visitors) => profitAtVisitors(v, visitors);
  const yLo = Math.min(prof(0), 0);
  const yHi = Math.max(prof(xMax), 0);
  const pad = (yHi - yLo || 1) * 0.1;
  const y0 = yLo < 0 ? yLo - pad : 0;
  const y1 = yHi + pad;
  const compactVisitors = new Intl.NumberFormat(locale, { notation: 'compact' });

  setRedraw(() => {
    const markers = [{ x: v.visitors, y: prof(v.visitors), solid: true, label: 'You' }];
    if (r.breakEvenVisitors !== null && r.breakEvenVisitors <= xMax) markers.push({ x: r.breakEvenVisitors, y: 0, warn: true, label: 'Break-even', below: true });
    drawLineChart(ui.chartHost, {
      label: `Monthly profit as visitors grow from 0 to ${fmt.num(xMax)}`,
      x: [0, xMax],
      y: [y0, y1],
      left: 54,
      yTicks: niceTicks(y0, y1, 4).map((t) => ({ v: t, label: fmt.compactMoney(t) })),
      xTicks: [0, 0.5, 1].map((f) => ({ v: xMax * f, label: compactVisitors.format(xMax * f) })),
      points: [[0, prof(0)], [xMax, prof(xMax)]],
      markers,
      hover(xv) {
        const visitors = Math.round(xv / 50) * 50;
        return { x: visitors, y: prof(visitors), lines: [`${fmt.num(visitors)} visitors`, `${fmt.num(visitors * v.conversionRate, 1)} customers`, `Profit ${fmt.money(prof(visitors), 2)}`] };
      },
    });
  });

  const pctRev = (x) => (r.revenue > 0 ? fmt.pct(x / r.revenue) : '—');
  ui.setTable({
    caption: 'Monthly profit breakdown',
    head: [{ t: 'Line item' }, { t: 'Monthly', num: true }, { t: '% of revenue', num: true }],
    rows: [
      [{ t: 'Revenue' }, { t: fmt.money(r.revenue, 2), num: true }, { t: r.revenue > 0 ? fmt.pct(1) : '—', num: true }],
      [{ t: 'Payment fees' }, { t: fmt.money(-r.fees, 2), num: true }, { t: pctRev(r.fees), num: true }],
      [{ t: 'Variable costs' }, { t: fmt.money(-r.varCosts, 2), num: true }, { t: pctRev(r.varCosts), num: true }],
      [{ t: 'Fixed costs' }, { t: fmt.money(-r.fixedCosts, 2), num: true }, { t: pctRev(r.fixedCosts), num: true }],
    ],
    total: [{ t: 'Profit' }, { t: fmt.money(r.profit, 2), num: true }, { t: r.margin === null ? '—' : fmt.pct(r.margin), num: true }],
  });

  const summary = `TallyForYou — SaaS profit: ${fmt.money(r.profit, 2)}/mo | Revenue: ${fmt.money(r.revenue)} | Break-even: ${r.breakEvenCustomers === null ? 'never' : `${fmt.num(r.breakEvenCustomers)} customers`} | Assumptions: ${state.conversionPct}% conversion, ${state.paymentFeePct}% + ${fmt.money(v.paymentFixedFee, 2)} fees`;
  return {
    summary,
    csv: {
      inputs: [
        ['Price per customer', fmt.money(v.price, 2)],
        ['Visitors / month', v.visitors],
        ['Conversion rate', `${state.conversionPct}%`],
        ['Hosting', fmt.money(v.hostingCost, 2)],
        ['Other fixed costs', fmt.money(v.otherFixedCost, 2)],
        ['Variable cost per customer', fmt.money(v.variableCostPerCustomer, 2)],
        ['Processing fee', `${state.paymentFeePct}%`],
        ['Fixed fee per payment', fmt.money(v.paymentFixedFee, 2)],
      ],
      outputs: [
        ['Monthly profit', fmt.money(r.profit, 2)],
        ['Annual profit', fmt.money(r.annualProfit, 2)],
        ['Monthly revenue', fmt.money(r.revenue, 2)],
        ['Paying customers', Number(r.customers.toFixed(2))],
        ['Break-even customers', r.breakEvenCustomers === null ? 'Never' : r.breakEvenCustomers],
        ['Break-even visitors', r.breakEvenVisitors === null ? '' : Math.ceil(r.breakEvenVisitors)],
        ['Profit margin', r.margin === null ? '' : fmt.pct(r.margin)],
      ],
    },
  };
}
