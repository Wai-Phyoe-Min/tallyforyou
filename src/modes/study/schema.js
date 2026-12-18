import { normalizeFields, toISODate } from '../../shared/validate.js';

export const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_FULL_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const fields = [
  { id: 'totalHours', type: 'number', label: 'Total study effort', unit: 'h', min: 1, max: 5000, step: 5, default: 120 },
  { id: 'totalTopics', type: 'number', integer: true, label: 'Topics to cover', unit: 'topics', min: 0, max: 200, step: 1, default: 12, help: 'Set to 0 for hour-based milestones only.' },
  { id: 'bufferPct', type: 'pct', rateKey: 'bufferRate', label: 'Revision buffer', min: 0, max: 100, step: 1, default: 10, help: 'Extra time for review and slippage.' },
  { id: 'startDate', type: 'date', required: true, label: 'Start date', help: 'First study day.', default: ({ today }) => toISODate(today) },
  { id: 'examDate', type: 'date', label: 'Exam date', help: 'Optional deadline.', default: '' },
  { id: 'weekdayHours', type: 'weekdays', label: 'Hours available per weekday', default: [2, 2, 2, 2, 2, 0, 0] },
  // Optional days off. Accepted from the URL (?skipDates=2026-12-25,2026-12-26); no input control in v1.
  { id: 'skipDates', type: 'datelist', label: 'Days off', default: [] },
];

export const groups = [
  { title: 'Scope', sub: 'How much there is to learn.', fieldIds: ['totalHours', 'totalTopics', 'bufferPct'] },
  { title: 'Schedule', sub: 'When you can study.', fieldIds: ['startDate', 'examDate', 'weekdayHours'] },
];

export function normalize(raw, opts) {
  return normalizeFields(fields, raw, opts);
}

export const schema = { fields, groups, normalize };
