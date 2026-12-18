/** The only place that knows which modes exist. core/ imports modes through here. */
import { mode as freelance } from './freelance/index.js';
import { mode as study } from './study/index.js';
import { mode as saas } from './saas/index.js';

export const MODES = Object.freeze([freelance, study, saas]);
export const MODE_IDS = Object.freeze(MODES.map((m) => m.id));
export const getMode = (id) => MODES.find((m) => m.id === id) || MODES[0];
