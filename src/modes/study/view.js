import { drawLineChart } from '../../ui/chart-line.js';
import { niceTicks } from '../../shared/math.js';
import { daysBetween } from './calc.js';

export const copy = {
  blurb: 'Turn total study hours and your weekly availability into a finish date and milestones.',
  chartTitle: 'Cumulative study hours',
  tableTitle: 'Milestones',
};

export function render({ result: r, values: v, state, fmt, ui, setRedraw, checklist, locale }) {
  ui.setCardTitles(copy.chartTitle, copy.tableTitle);
  if (!r.ok) {
    setRedraw(null);
    return { summary: ui.setEmpty('Estimated completion', r.message), csv: { inputs: [], outputs: [] } };
  }

  ui.setPrimary({
    eyebrow: 'Estimated completion',
    value: fmt.date(r.completionDate),
    chips: [['Duration', `${fmt.num(r.totalWeeks, 1)} weeks`], ['Study days', fmt.num(r.studyDays)], ['With buffer', `${fmt.num(r.effectiveHours, 1)} h`]],
  });

  let banner = null;
  let examKpi = { label: 'Exam status', value: 'No exam date', sub: 'Set one to check your pace' };
  if (r.exam) {
    const onTrack = r.exam.status === 'On track';
    examKpi = {
      label: 'Exam status',
      value: r.exam.status,
      tone: onTrack ? 'good' : 'warn',
      sub: onTrack ? `${fmt.num(r.exam.slackDays)} days to spare` : r.exam.slackDays < 0 ? `${fmt.num(-r.exam.slackDays)} days late` : 'No time before the exam',
    };
    if (!onTrack && r.exam.extraHoursNeeded !== null) {
      banner = { tone: 'warn', text: `About ${fmt.num(r.exam.extraHoursNeeded, 1)} more hours per week would reach your exam date.` };
    }
  } else if (r.examBeforeStart) {
    banner = { tone: 'warn', text: 'Exam date is before the start date, so the exam check is off.' };
  }
  ui.setBanner(banner);

  ui.setKpis([
    { label: 'Total weeks', value: fmt.num(r.totalWeeks, 1), sub: 'at your current pace' },
    { label: 'Weekly study hours', value: `${fmt.num(r.weeklyHours, 1)} h`, sub: 'across the week' },
    { label: 'Study days / week', value: fmt.num(r.studyDaysPerWeek), sub: 'days with study time' },
    examKpi,
  ]);
  ui.setLegend([[1, 'Cumulative hours']].concat(r.exam ? [[2, 'Exam date']] : []));

  const start = v.startDate;
  const end = r.exam && r.exam.date > r.completionDate ? r.exam.date : r.completionDate;
  const x0 = start.getTime();
  const x1 = end.getTime();
  const yMax = r.series[r.series.length - 1].cumulative * 1.06;

  setRedraw(() => {
    const long = daysBetween(start, end) > 330;
    const tickFmt = new Intl.DateTimeFormat(locale, long ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' });
    drawLineChart(ui.chartHost, {
      label: `Cumulative study hours from ${fmt.date(start)} to ${fmt.date(r.completionDate)}`,
      x: [x0, x1],
      y: [0, yMax],
      area: true,
      left: 42,
      yTicks: niceTicks(0, yMax, 3).map((t) => ({ v: t, label: fmt.num(t) })),
      xTicks: [0, 1 / 3, 2 / 3, 1].map((f) => ({ v: x0 + (x1 - x0) * f, label: tickFmt.format(new Date(x0 + (x1 - x0) * f)) })),
      points: r.series.map((p) => [p.date.getTime(), p.cumulative]),
      vlines: r.exam ? [{ x: r.exam.date.getTime(), label: 'Exam' }] : [],
      markers: r.milestones.map((ms) => ({ x: ms.date.getTime(), y: ms.cumulative, label: `${ms.key}%`, solid: ms.fraction === 1 })),
      hover(xv) {
        let best = r.series[0];
        let bestDist = Infinity;
        for (const p of r.series) {
          const dist = Math.abs(p.date.getTime() - xv);
          if (dist < bestDist) {
            bestDist = dist;
            best = p;
          }
        }
        const lines = [fmt.date(best.date), `${fmt.num(best.cumulative, 1)} h studied`];
        const ms = r.milestones.find((q) => q.date.getTime() === best.date.getTime());
        if (ms) lines.push(`${ms.key}% milestone`);
        return { x: best.date.getTime(), y: best.cumulative, lines };
      },
    });
  });

  ui.setTable({
    caption: 'Study milestones',
    head: [{ t: 'Milestone' }, { t: 'Target date' }, { t: 'Hours', num: true }, { t: 'Topics', num: true }],
    rows: r.milestones.map((ms) => [
      { t: `${ms.key}%${ms.fraction === 1 ? ' · Finish' : ''}`, check: ms.key },
      { t: fmt.date(ms.date) },
      { t: fmt.num(ms.cumulative, 1), num: true },
      { t: r.topics > 0 && ms.toTopic >= ms.fromTopic ? `${ms.fromTopic}–${ms.toTopic}` : '—', num: true },
    ]),
  }, checklist);

  const summary = `TallyForYou — Study plan: finish ${fmt.date(r.completionDate)} | ${fmt.num(r.totalWeeks, 1)} weeks | ${fmt.num(r.weeklyHours, 1)} h/week | Assumptions: ${state.totalHours} h + ${state.bufferPct}% buffer`;
  return {
    summary,
    csv: {
      inputs: [
        ['Total study effort (h)', v.totalHours],
        ['Topics', v.totalTopics],
        ['Revision buffer', `${state.bufferPct}%`],
        ['Start date', state.startDate],
        ['Exam date', state.examDate],
        ['Hours per weekday (Mon-Sun)', state.weekdayHours.join(' / ')],
        ['Days off', state.skipDates.join(' ')],
      ],
      outputs: [
        ['Estimated completion', fmt.date(r.completionDate)],
        ['Total weeks', Number(r.totalWeeks.toFixed(1))],
        ['Weekly study hours', Number(r.weeklyHours.toFixed(1))],
        ['Study days', r.studyDays],
        ['Hours with buffer', Number(r.effectiveHours.toFixed(1))],
        ...r.milestones.map((ms) => [`Milestone ${ms.key}%`, `${fmt.date(ms.date)} (${fmt.num(ms.cumulative, 1)} h)`]),
        ['Exam status', r.exam ? r.exam.status : 'No exam date'],
      ],
    },
  };
}
