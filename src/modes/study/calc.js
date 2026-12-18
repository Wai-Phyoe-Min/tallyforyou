import { toISODate } from '../../shared/validate.js';

export const MAX_STUDY_DAYS = 3650;
export const MILESTONE_FRACTIONS = [0.25, 0.5, 0.75, 1];

const EPSILON = 1e-9;
const MS_PER_DAY = 86400000;

function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

/** Whole calendar days from a to b (DST safe). */
export function daysBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

/**
 * Study roadmap. Pure function: `v` is the `values` object from schema.normalize().
 * Dates are local calendar dates (Date objects built from y/m/d, never UTC strings).
 *
 * @returns {{ok: false, reason: string, message: string} | {ok: true, ...}}
 */
export function calc(v) {
  if (!(v.totalHours > 0)) {
    return { ok: false, reason: 'no-hours', message: 'Enter the total hours you need to study.' };
  }
  const weeklyHours = v.weekdayHours.reduce((sum, h) => sum + h, 0);
  if (!(weeklyHours > 0)) {
    return { ok: false, reason: 'no-study-days', message: 'Select at least one study day with hours above 0.' };
  }

  const effectiveHours = v.totalHours * (1 + v.bufferRate);
  const studyDaysPerWeek = v.weekdayHours.filter((h) => h > 0).length;
  const totalWeeks = effectiveHours / weeklyHours;
  const skip = new Set(v.skipDates || []);

  const start = v.startDate;
  const series = [{ date: start, cumulative: 0 }];
  let cursor = start;
  let cumulative = 0;
  let walked = 0;
  while (cumulative < effectiveHours - EPSILON && walked < MAX_STUDY_DAYS) {
    const hours = v.weekdayHours[(cursor.getDay() + 6) % 7]; // Monday = 0
    if (hours > 0 && !skip.has(toISODate(cursor))) {
      cumulative += hours;
      series.push({ date: cursor, cumulative });
    }
    cursor = addDays(cursor, 1);
    walked += 1;
  }
  if (cumulative < effectiveHours - EPSILON) {
    return { ok: false, reason: 'too-long', message: 'Over 10 years. Increase your daily hours.' };
  }

  const completionDate = series[series.length - 1].date;
  const topics = Math.round(v.totalTopics);
  let previousTopics = 0;
  const milestones = MILESTONE_FRACTIONS.map((p) => {
    const point = series.find((s) => s.cumulative >= p * effectiveHours - EPSILON);
    const upToTopic = Math.round(p * topics);
    const milestone = { fraction: p, key: String(Math.round(p * 100)), date: point.date, cumulative: point.cumulative, fromTopic: previousTopics + 1, toTopic: upToTopic };
    previousTopics = upToTopic;
    return milestone;
  });

  let exam = null;
  let examBeforeStart = false;
  if (v.examDate) {
    if (v.examDate.getTime() >= start.getTime()) {
      const daysUntilExam = daysBetween(start, v.examDate);
      const requiredWeekly = daysUntilExam > 0 ? effectiveHours / (daysUntilExam / 7) : null;
      const slackDays = daysBetween(completionDate, v.examDate);
      exam = {
        date: v.examDate,
        daysUntilExam,
        requiredWeekly,
        slackDays,
        status: daysUntilExam > 0 && completionDate.getTime() <= v.examDate.getTime() ? 'On track' : 'Behind',
        extraHoursNeeded: requiredWeekly === null ? null : Math.max(0, requiredWeekly - weeklyHours),
      };
    } else {
      examBeforeStart = true;
    }
  }

  return {
    ok: true,
    effectiveHours,
    weeklyHours,
    studyDaysPerWeek,
    totalWeeks,
    studyDays: series.length - 1,
    series,
    completionDate,
    milestones,
    topics,
    topicsPerWeek: topics > 0 ? topics / totalWeeks : null,
    hoursPerTopic: topics > 0 ? effectiveHours / topics : null,
    exam,
    examBeforeStart,
  };
}
