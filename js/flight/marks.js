'use strict';
// Flight: what a Tactician marks round other peoples' ships. A mark is a ship whose people keep a
// custom (mannersOf), with the ring where it bites, its words, and whether it needs the captain now.
// No canvas and no dice: js/gui/hud/marks.js draws what tacMarks() returns.
const MARK = { lead: 3, worded: 3, countdown: 10, over: 3 };
const MARK_NOUN = { hail: 'no-go', proximity: 'no-go', speed: 'slow zone', weapons: 'hold-fire zone' };
// A Tactician aboard, the Tactical HUD on, and the captain's ship not lost.
function marksOn() { return hudOn('tactical') && nRole('tactician') > 0 && !F.dead && !F.lost; }
// The warning time: 3 s, or the time to turn about and stop from the present speed when that is longer.
function markLead() { return Math.max(MARK.lead, Math.PI / P.st.turn + hyp(P.vx, P.vy) / P.st.acc); }
// On both ships' present courses and speeds, do they come closer than r within lead seconds?
function nears(e, r, lead) {
  const rx = e.x - P.x, ry = e.y - P.y, vx = (e.vx || 0) - P.vx, vy = (e.vy || 0) - P.vy, vv = vx * vx + vy * vy;
  const t = vv > 0 ? clamp(-(rx * vx + ry * vy) / vv, 0, lead) : 0;
  return hyp(rx + vx * t, ry + vy * t) < r;
}
// The hail key, and the target key before it when a hail would not reach this ship now and it is not her target.
const markHailKey = (e, hl) => hl === e || e === F.target ? `(${keyName('H')})` : `(${keyName('Tab')}, then ${keyName('H')})`;
function markOf(e, m, lead, hl) {
  const dist = hyp(e.x - P.x, e.y - P.y), ring = m.kind !== 'scan' && m.r != null, people = SP[e.fac].name.replace(/^The /, '');
  const mk = { e, people, kind: m.kind, r: ring ? m.r : null, dist, edge: ring ? Math.abs(dist - m.r) : dist, inside: ring && dist < m.r, state: 'calm', asks: false, left: null, words: null, line: null };
  if (!ring) { mk.words = 'Do not scan'; return mk; }
  let now = m.now; const asks = now === 'asks' && typeof m.left === 'number';
  if (now === 'asks' && !asks) now = 'offence';
  if (now === 'passes' && typeof m.left === 'number' && m.left <= MARK.over) now = 'offence'; // a place's pass has no clock
  const sp = hyp(P.vx, P.vy), goNo = m.kind === 'hail' || m.kind === 'proximity', hk = markHailKey(e, hl);
  if ((asks || now === 'passes') && typeof m.left === 'number') mk.left = Math.ceil(m.left);
  mk.asks = asks;
  if (asks) mk.state = 'red';
  else if (now === 'passes') mk.state = 'passes';
  else if (goNo) mk.state = mk.inside || nears(e, m.r, lead) ? 'red' : 'calm';
  else if (m.kind === 'speed' && sp > m.speed) mk.state = mk.inside || (!F.auto && nears(e, m.r, lead)) ? 'red' : 'calm';
  const noun = MARK_NOUN[m.kind], count = mk.left != null && m.left <= MARK.countdown;
  if (asks) mk.line = m.hail ? `Hail or leave: ${people}, ${mk.left} s ${hk}` : `Leave: ${people}, ${mk.left} s`;
  else if (mk.state === 'red') mk.line = m.kind === 'hail' ? `Hail first: ${people} ${hk}` : goNo ? `${mk.inside ? 'Leave' : 'Turn away'}: ${people} no-go` : `Slow down: ${people}, under ${m.speed}`;
  else if (mk.state === 'passes' && mk.inside) mk.line = count ? `${people} ${noun} in ${mk.left} s` : `${people} ${noun}: lets you pass`;
  else if (mk.inside) mk.line = m.kind === 'speed' ? `${people} slow zone: ${Math.round(sp)} / ${m.speed}` : `Hold fire: ${people}`;
  if (mk.state === 'red' || mk.inside) return mk;
  const base = goNo ? `No-go ${m.r} m` : m.kind === 'speed' ? `Slow: under ${m.speed}` : `Hold fire ${m.r} m`;
  mk.words = mk.state === 'passes' ? base + (count ? ` in ${mk.left} s` : ' · lets you pass') : m.kind === 'hail' ? `${base} · hail first ${hk}` : base;
  return mk;
}
// One mark for each living ship in radar range whose people keep a custom and have not been settled,
// nearest ring edge first. Only the nearest MARK.worded rings carry words.
function tacMarks() {
  if (!marksOn()) return [];
  const lead = markLead(), hl = hailee(), out = [];
  for (const e of F.ents) {
    if (e.dead || e.gone || hyp(e.x - P.x, e.y - P.y) >= P.st.radar) continue;
    const m = mannersOf(e); if (!m || m.settled) continue;
    out.push(markOf(e, m, lead, hl));
  }
  out.sort((a, b) => a.edge - b.edge);
  let rings = 0; for (const k of out) if (k.r != null && rings++ >= MARK.worded) k.words = null;
  return out;
}
// "Do not scan" for the targeted ship when it is marked and Sweep-shy.
function tacWords(e) { return e === F.target && tacMarks().some(m => m.e === e && m.kind === 'scan') ? 'Do not scan' : null; }
// The one line under her ship: asking first (fewest seconds), then red, then the rest, nearest edge first.
function tacLine(marks = tacMarks()) {
  const lines = marks.filter(m => m.line);
  if (!lines.length) return null;
  const rank = m => m.asks ? 0 : m.state === 'red' ? 1 : 2;
  lines.sort((a, b) => rank(a) - rank(b) || (a.asks ? a.left - b.left : 0) || a.edge - b.edge);
  const m = lines[0];
  return { text: m.line, red: m.state === 'red', more: lines.length - 1, mark: m };
}
// The first time a people's zone is marked, the Tactician says the custom, and the encyclopedia keeps it.
function teachManners() {
  for (const m of tacMarks()) {
    const fac = m.e.fac;
    if (G.etiqKnown[fac]) continue;
    G.etiqKnown[fac] = 1; msg(`Tactician: ${SP[fac].etiqText.replace(/H(?=[)\]])/, keyName('H'))}`, '#ffe28a', true);
  }
}
