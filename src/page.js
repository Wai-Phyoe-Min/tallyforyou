/**
 * Tiny module for the static pages (about, contact, terms): applies the saved theme
 * so these pages match the calculator. No other behaviour.
 */
import { loadSettings } from './core/persistence.js';

const { theme } = loadSettings({ search: '' });
if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
