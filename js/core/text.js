'use strict';
// The toolbox: numbers and words as the player reads them, and made-up names.
const fmt = n => (Math.round(n) + 0).toLocaleString('en-US'); // + 0: a little under nothing is 0, not -0
function fmtBig(n) {
  const u = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  // a number takes the unit it rounds up into: 999,999 is "1 million", never "1000 thousand"
  for (const [v, w] of u) if (Math.round(n / v * 1e3) >= 1e3) { const x = n / v; return `${x >= 100 ? fmt(x) : x >= 10 ? x.toFixed(0) : +x.toFixed(1)} ${w}`; }
  return String(Math.round(n) + 0);
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const SYL = ['ka', 've', 'tha', 'ra', 'lo', 'mi', 'sen', 'dar', 'qu', 'is', 'or', 'an', 'tel', 'ux', 'yr', 'bel', 'co', 'zan', 'fi', 'mor', 'ak', 'ith', 'oss', 'em', 'rha', 'vel', 'sha', 'dun', 'pri', 'tal', 'ne', 'gol', 'ere', 'kai', 'nox', 'ul', 'vor', 'ba', 'li', 'sar'];
function genName(r) { let s = ''; const n = r.chance(0.6) ? 2 : 3; for (let i = 0; i < n; i++) s += r.pick(SYL); return cap(s); }
const ago = d => { d = Math.round(d); return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${fmt(d)} days ago`; };
