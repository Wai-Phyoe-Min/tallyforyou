import { schema } from './schema.js';
import { calc } from './calc.js';
import { render, copy } from './view.js';

export const mode = { id: 'freelance', label: 'Freelance Rate', blurb: copy.blurb, schema, calc, render };
