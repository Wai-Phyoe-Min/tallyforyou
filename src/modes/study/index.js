import { schema } from './schema.js';
import { calc } from './calc.js';
import { render, copy } from './view.js';

export const mode = { id: 'study', label: 'Study Roadmap', blurb: copy.blurb, schema, calc, render };
