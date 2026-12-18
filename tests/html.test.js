import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CURRENCIES, CURRENCY_CODES } from '../src/shared/format.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const root = new URL('../', import.meta.url);

test('index.html currency <select> matches the whitelist, in order, with spec labels', () => {
  const options = [...html.matchAll(/<option value="([A-Z]{3})">([^<]+)<\/option>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(options.map((o) => o[0]), [...CURRENCY_CODES]);
  for (const [code, text] of options) assert.equal(text, CURRENCIES[code].selector);
});

test('index.html carries the strict CSP and no inline script or style', () => {
  const expected = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  assert.ok(html.includes(`content="${expected}"`));
  assert.ok(!/\sstyle=/.test(html));
  assert.ok(!/<style/i.test(html));
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html));
  assert.ok(!/\son[a-z]+=/i.test(html));
});

test('every local href/src in index.html exists', () => {
  const refs = [...html.matchAll(/(?:href|src)="((?!https?:|#|data:)[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 7);
  for (const ref of refs) assert.ok(existsSync(new URL(ref, root)), ref);
});

test('every @font-face file exists', () => {
  const css = readFileSync(new URL('src/styles/fonts.css', root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const files = [...css.matchAll(/^\s*src: url\("([^"]+)"\)/gm)].map((m) => m[1]);
  assert.equal(files.length, 10);
  for (const f of files) assert.ok(existsSync(new URL(f, new URL('src/styles/', root))), f);
  assert.equal((css.match(/^\s*unicode-range:/gm) || []).length, 10);
});

test('print.css is linked exactly once, and the local logo is used as the favicon', () => {
  assert.equal((html.match(/print\.css/g) || []).length, 1);
  assert.ok(html.includes('<link rel="stylesheet" href="src/styles/print.css" media="print">'));
  assert.ok(html.includes('<link rel="icon" href="assets/logo.png" type="image/png">'));
  assert.ok(existsSync(new URL('assets/logo.png', root)));
});

test('print.css keeps colours exact and hides screen-only UI', () => {
  const css = readFileSync(new URL('src/styles/print.css', root), 'utf8');
  assert.ok(css.includes('print-color-adjust: exact;'));
  assert.ok(css.includes('-webkit-print-color-adjust: exact;'));
  for (const sel of ['.brand__mark', '.brand__logo', '.swatch', '.chip', '.chart-svg', '.donut']) assert.ok(css.includes(sel), sel);
  for (const sel of ['.inputs', '.mode-bar', '.app-footer', '.ad-slot', '.toast', '[hidden]', 'dialog']) assert.ok(css.includes(sel), sel);
});

const PAGES = ['about.html', 'contact.html', 'terms.html'];
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";

for (const name of PAGES) {
  test(`${name}: strict CSP, no inline code, valid local links, back link to index.html`, () => {
    assert.ok(existsSync(new URL(name, root)), `${name} exists`);
    const page = readFileSync(new URL(name, root), 'utf8');
    assert.ok(page.includes(`content="${CSP}"`));
    assert.ok(!/\sstyle=/.test(page) && !/<style/i.test(page) && !/\son[a-z]+=/i.test(page));
    assert.ok(!/<script(?![^>]*\bsrc=)/i.test(page));
    assert.equal((page.match(/print\.css/g) || []).length, 1);
    assert.ok(page.includes('<link rel="icon" href="assets/logo.png" type="image/png">'));
    assert.ok(page.includes('<img src="assets/logo.png" alt="" class="brand__logo">'));
    assert.ok(page.includes('href="index.html"'));
    for (const other of PAGES) assert.ok(page.includes(`href="${other}"`), `${name} links to ${other}`);
    const refs = [...page.matchAll(/(?:href|src)="((?!https?:|mailto:|#|data:)[^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) assert.ok(existsSync(new URL(ref, root)), `${name}: ${ref}`);
    assert.ok(/<h1>/.test(page));
  });
}

test('index.html footer links to About, Contact and Terms', () => {
  const footer = html.slice(html.indexOf('<div class="app-footer__links">'));
  for (const name of PAGES) assert.ok(footer.includes(`href="${name}"`), name);
});

test('index.html has the How it works section between the workspace and the footer, and print.css hides it', () => {
  const info = html.indexOf('<section class="info-section" aria-label="How TallyForYou works">');
  assert.ok(info > html.indexOf('</main>'));
  assert.ok(info < html.indexOf('<footer class="app-footer">'));
  assert.ok(html.includes('<details>'));
  const css = readFileSync(new URL('src/styles/print.css', root), 'utf8');
  assert.ok(css.includes('.info-section'));
});

test('print.css keeps each legend row on one line', () => {
  const css = readFileSync(new URL('src/styles/print.css', root), 'utf8');
  assert.ok(/\.legend__item[\s\S]*?flex-wrap: nowrap/.test(css));
  assert.ok(css.includes('white-space: nowrap'));
  assert.ok(css.includes('.legend__swatch'));
});

test('no third-party scripts or analytics anywhere', () => {
  for (const name of ['index.html', ...PAGES]) {
    const page = readFileSync(new URL(name, root), 'utf8');
    assert.ok(!/<script[^>]+src="https?:/i.test(page), name);
  }
});

const read = (name) => readFileSync(new URL(name, root), 'utf8');

test('all three pages say "Last updated 26 November 2026"', () => {
  for (const name of PAGES) assert.ok(read(name).includes('Last updated 26 November 2026'), name);
});

test('contact.html uses the real address, no placeholder or helper note, and a clear response time', () => {
  const page = read('contact.html');
  assert.ok(page.includes('href="mailto:lunarmelt977@gmail.com"'));
  assert.ok(!page.includes('.example'));
  assert.ok(!/replace this address/i.test(page));
  assert.ok(/within 3–5 business days/.test(page));
  assert.ok(!read('README.md').includes('.example'));
  assert.ok(read('README.md').includes('lunarmelt977@gmail.com'));
});

test('terms.html discloses ads, cookies, opt-out links and consent', () => {
  const page = read('terms.html');
  assert.ok(!page.includes('This version shows no ads'));
  assert.ok(/free to use/.test(page) && /Google AdSense/.test(page));
  assert.ok(/cookies, web beacons/.test(page) && /prior visits/.test(page));
  assert.ok(/European Economic Area/.test(page) && /United Kingdom/.test(page) && /Switzerland/.test(page));
  for (const url of ['https://adssettings.google.com', 'https://www.aboutads.info']) {
    const re = new RegExp(`<a href="${url.replace(/\./g, '\\.')}" target="_blank" rel="noopener noreferrer">`);
    assert.ok(re.test(page), url);
  }
});

test('Privacy & Data dialog is accurate for ads and links to the Terms', () => {
  const dialog = html.slice(html.indexOf('<dialog'), html.indexOf('</dialog>'));
  assert.ok(!dialog.includes('No tracking'));
  assert.ok(/no accounts/i.test(dialog) && /never sends what you enter/.test(dialog));
  assert.ok(/Google AdSense/.test(dialog) && /cookies or device identifiers/.test(dialog));
  assert.ok(dialog.includes('href="terms.html"'));
  assert.ok(dialog.includes('aria-labelledby') || html.includes('aria-labelledby="privacy-title"'));
});

test('guide content has worked examples for every mode on index.html and about.html', () => {
  const info = html.slice(html.indexOf('<section class="info-section"'), html.indexOf('<footer class="app-footer">'));
  assert.equal((info.match(/class="info-example"><strong>Example\./g) || []).length, 3);
  assert.equal((info.match(/class="info-example"><strong>Tip\./g) || []).length, 3);
  const about = read('about.html');
  for (const needle of ['$48.91', '$36.68', '22 February 2027', '15 March', '$1,694.90', '$335.50']) assert.ok(about.includes(needle), needle);
});

test('worked-example figures match the app formulas', async () => {
  const { calc: fl } = await import('../src/modes/freelance/calc.js');
  const { schema: fs } = await import('../src/modes/freelance/schema.js');
  const { calc: sa } = await import('../src/modes/saas/calc.js');
  const { schema: ss } = await import('../src/modes/saas/schema.js');
  const o = { currency: 'USD', today: new Date(2026, 10, 26) };
  const rate = (raw) => fl(fs.normalize(raw, o).values).hourlyRate.toFixed(2);
  assert.equal(rate({}), '48.91');
  assert.equal(rate({ billablePct: '80' }), '36.68');
  assert.equal(rate({ billablePct: '40' }), '73.37');
  assert.equal(rate({ taxPct: '30' }), '55.38');
  const profit = (raw) => sa(ss.normalize(raw, o).values).profit.toFixed(2);
  assert.equal(profit({}), '1694.90');
  assert.equal(profit({ price: '5' }), '335.50');
  assert.equal(profit({ price: '2' }), '44.20');
  assert.equal(sa(ss.normalize({ price: '2' }, o).values).breakEvenCustomers, 62);
});

test('ad slot: hidden by default, below the workspace and away from inputs and actions', () => {
  const slot = html.indexOf('<div class="ad-slot" data-ad-slot="bottom-banner" hidden></div>');
  assert.ok(slot > html.indexOf('</main>'));
  assert.ok(slot < html.indexOf('<section class="info-section"'));
  assert.equal((html.match(/class="ad-slot"/g) || []).length, 1);
});

test('README presents public project details without internal planning paths', () => {
  const doc = read('README.md');
  assert.ok(doc.includes('# TallyForYou'));
  assert.ok(doc.includes('https://tallyforyou-preview.netlify.app/'));
  assert.ok(doc.includes('85 tests currently pass'));
  assert.ok(!doc.includes('SPEC.md'));
  assert.ok(!doc.includes('reference/'));
});

test('v1 index.html still loads no ad host', () => {
  assert.ok(!/googlesyndication|doubleclick|adtrafficquality/.test(html));
});
