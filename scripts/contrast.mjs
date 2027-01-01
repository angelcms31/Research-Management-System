// Checks the text and control colors of client/src/theme.css against WCAG AA (run: npm run check:contrast).
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../client/src/theme.css', import.meta.url), 'utf8');
const tokens = (selector) => Object.fromEntries([...css.slice(css.indexOf(`${selector} {`)).split('}')[0].matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6});/g)].map((m) => [m[1], m[2]]));
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// text on background needs 4.5; borders, underlines and marks need 3
const TEXT = [['text', 'card soft table-head page flash highlight'], ['muted', 'card soft table-head page highlight'], ['link', 'card soft page highlight'], ['on-primary', 'primary primary-hover'], ['good', 'card soft highlight'], ['bad', 'card soft'], ['warn', 'card soft highlight'], ['attention', 'card soft'],
  ['sidebar-text', 'sidebar sidebar-hover'], ['sidebar-muted', 'sidebar'], ['logout', 'sidebar sidebar-hover'], ['on-active', 'page']];
const MARKS = [['control-line', 'card'], ['dot', 'card'], ['chart', 'card'], ...[1, 2, 3, 4, 5].map((n) => [`series-${n}`, 'card'])];
let failed = 0;
for (const [mode, selector] of [['light', '[data-theme="light"]'], ['dark', '[data-theme="dark"]']]) {
  const t = tokens(selector);
  for (const [list, min] of [[TEXT, 4.5], [MARKS, 3]]) for (const [fg, bgs] of list) for (const bg of bgs.split(' ')) {
    const r = ratio(t[fg], t[bg]);
    if (!(r >= min)) failed += 1;
    console.log(`${r >= min ? 'ok  ' : 'FAIL'} ${mode.padEnd(5)} ${`${fg} on ${bg}`.padEnd(30)} ${r.toFixed(2)} (needs ${min})`);
  }
}
if (failed) { console.error(`\n${failed} pair(s) below WCAG AA.`); process.exit(1); }
console.log('\nAll color pairs meet WCAG AA.');
