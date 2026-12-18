import test from 'node:test';
import assert from 'node:assert/strict';
import { calc, daysBetween, MAX_STUDY_DAYS } from '../src/modes/study/calc.js';
import { schema } from '../src/modes/study/schema.js';

const TODAY = new Date(2026, 10, 25); // Wednesday
const values = (raw = {}) => schema.normalize(raw, { currency: 'USD', today: TODAY }).values;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('study defaults', () => {
  const r = calc(values({ startDate: '2026-11-25' }));
  assert.equal(r.ok, true);
  near(r.effectiveHours, 132);
  near(r.weeklyHours, 10);
  assert.equal(r.studyDaysPerWeek, 5);
  near(r.totalWeeks, 13.2);
  assert.ok(r.completionDate instanceof Date);
  near(r.series[r.series.length - 1].cumulative ?? r.series[r.series.length - 1], 132, 1e-6);
});

test('study: milestones are ordered and end at the effective total', () => {
  const r = calc(values({ startDate: '2026-11-25' }));
  assert.deepEqual(r.milestones.map((m) => m.key), ['25', '50', '75', '100']);
  for (let i = 1; i < r.milestones.length; i += 1) {
    assert.ok(r.milestones[i].date >= r.milestones[i - 1].date);
  }
  near(r.milestones[3].cumulative, 132);
  assert.equal(r.milestones[3].date.getTime(), r.completionDate.getTime());
});

test('study: no hours available is a graceful failure', () => {
  const r = calc(values({ weekdayHours: '0,0,0,0,0,0,0' }));
  assert.equal(r.ok, false);
  assert.ok(r.reason && r.message);
});

test('study: days off push the completion date later', () => {
  const base = calc(values({ startDate: '2026-11-25' }));
  const off = calc(values({ startDate: '2026-11-25', skipDates: '2026-11-26,2026-11-27,2026-11-30' }));
  assert.ok(off.completionDate > base.completionDate);
});

test('study: exam status On track vs Behind', () => {
  const easy = calc(values({ startDate: '2026-11-25', examDate: '2027-12-31' }));
  assert.equal(easy.exam.status, 'On track');
  const hard = calc(values({ startDate: '2026-11-25', examDate: '2026-12-05' }));
  assert.equal(hard.exam.status, 'Behind');
  assert.ok(hard.exam.extraHoursNeeded > 0);
});

test('study: hour-only plans with zero topics', () => {
  const r = calc(values({ startDate: '2026-11-25', totalTopics: '0' }));
  assert.equal(r.ok, true);
  assert.equal(r.topics, 0);
});

test('study: daysBetween counts whole local days', () => {
  assert.equal(daysBetween(new Date(2026, 0, 1), new Date(2026, 0, 31)), 30);
  assert.equal(daysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30)), 2);
  assert.ok(MAX_STUDY_DAYS >= 3650);
});
