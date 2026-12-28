'use strict';
// The in-system map generator: who lives at a port, as the overview tells it. A port's own count is
// made whole when the port is made (wholeShares); what the captain reads, the shares as whole
// percentages that come to 100 and the peoples described largest first, is worked out here
// (peoplesShown, whoLives). No markup: the GUI only draws what these return.
const NUMWORD = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen',
  'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty', 'Twenty-one', 'Twenty-two', 'Twenty-three', 'Twenty-four', 'Twenty-five', 'Twenty-six', 'Twenty-seven', 'Twenty-eight'];
const rosterPlace = k => { const i = MAJOR.indexOf(k); return i >= 0 ? i : k === 'free' ? MAJOR.length : k === 'vesper' ? MAJOR.length + 1 : MAJOR.length + 2; };
// A port's own count, made whole: each share divided by the sum, in new objects (the system's own are never touched).
function wholeShares(pops) {
  const t = pops.reduce((a, p) => a + p.share, 0);
  return pops.map(p => Object.assign({}, p, { share: t > 0 ? p.share / t : p.share }));
}
// Every people of a count, largest share first (equal shares in the roster's order), each with the
// share as a whole percentage ('62%', or 'under 1%'). The percentages come to exactly 100: each is
// rounded down, and the points still missing go one at a time to the share that lost most in rounding
// down; of two that lost the same, the larger share first, then the roster's order.
function peoplesShown(pops) {
  const out = pops.map(p => ({ sp: p.sp, share: p.share, origin: p.origin })).sort((a, b) => b.share - a.share || rosterPlace(a.sp) - rosterPlace(b.sp));
  const big = out.filter(p => p.share >= 0.01);
  const pct = new Map(big.map(p => [p, Math.floor(p.share * 100 + 1e-9)]));
  let missing = 100 - [...pct.values()].reduce((a, v) => a + v, 0);
  const lost = p => Math.round((p.share * 100 - pct.get(p)) * 1e9);
  const order = big.slice().sort((a, b) => lost(b) - lost(a) || b.share - a.share || rosterPlace(a.sp) - rosterPlace(b.sp));
  for (let i = 0; missing > 0 && order.length; i++, missing--) pct.set(order[i % order.length], pct.get(order[i % order.length]) + 1);
  for (const p of out) p.shown = p.share < 0.01 ? 'under 1%' : pct.get(p) + '%';
  return out;
}
// A people's name as a sentence has it: 'the Kesh', 'Humans', 'Freeholders', 'the Quiet'.
function peopleInText(k) {
  const n = SP[k].name;
  return k === 'human' || k === 'free' ? n : /^The /.test(n) ? 't' + n.slice(1) : 'the ' + n;
}
const firstSentence = t => t.split(/(?<=[.!?])\s+/)[0];
// A people's heading name: 'Name (common name)' where it has a common name.
const peopleTitle = k => SP[k].common ? `${SP[k].name} (${SP[k].common})` : SP[k].name;
function residentHead(k, shown, origin, builds) {
  return [peopleTitle(k)].concat(shown ? [shown] : [], origin ? [ORIGIN[origin] || origin] : [], builds ? ['built this place'] : []).join(' · ');
}
// Who lives at a port, for its overview: { count, rows, builders, counted }, counted being whether any people has a share. Each row is { sp, share, origin, shown,
// builders, head, text }: the largest people's text is the whole descriptor, every other's its opening sentence.
// A port with no count of its own speaks for its system; where the system has none either, only the builders are told of.
function whoLives(l) {
  const pops = l.pops || (l.sys != null && SYS(l.sys).peoples) || [];
  const shown = peoplesShown(pops);
  const rows = shown.map((p, i) => ({ sp: p.sp, share: p.share, origin: p.origin, shown: p.shown, builders: p.sp === l.sp,
    head: residentHead(p.sp, p.shown, p.origin, p.sp === l.sp), text: i === 0 ? SP[p.sp].port : firstSentence(SP[p.sp].port) }));
  const lives = rows.length, counted = lives > 0;
  if (l.sp && !rows.some(r => r.builders)) rows.push({ sp: l.sp, share: null, origin: null, shown: null, builders: true, head: residentHead(l.sp, null, null, true),
    text: lives ? firstSentence(SP[l.sp].port) : SP[l.sp].port });
  let count = 'Nobody has counted who lives here.';
  if (lives === 1) count = `Only ${peopleInText(rows[0].sp)} live here.`;
  else if (lives > 1) count = `${NUMWORD[lives] || lives} peoples live here, and ${rows[0].share > 0.5 ? 'most are ' + peopleInText(rows[0].sp).replace(/^the /, '') : peopleInText(rows[0].sp) + ' are the largest of them'}.`;
  return { count, rows, builders: l.sp, counted };
}
// A port's quarters: one for each people of "Who lives here", in its order, builders who do not live there last. The builders' own are the port's
// halls, at the hazard stored for the port; every other people's are at its own habitat's hazard, in its own habitat's words. A concourse is one
// shirt-sleeve ring built for visitors, and has no quarters beside it. Each is { sp, hazard, hazText, builders }.
function quartersOf(l) {
  if (l.stype === 'concourse') return [{ sp: l.sp, hazard: 0, hazText: 'Shirt-sleeve concourse', builders: true }];
  return whoLives(l).rows.map(r => r.builders ? { sp: r.sp, hazard: l.hazard, hazText: SP[r.sp].hazText, builders: true }
    : { sp: r.sp, hazard: SP[r.sp].hab, hazText: SP[r.sp].hazText, builders: false });
}
// The Interior row: a line for each of the quarters, named for its people and marked "builders" where they built the port; a port with 1 interior has no name.
function interiorLines(l) {
  const qs = quartersOf(l);
  return qs.map(q => ({ name: qs.length < 2 ? '' : SP[q.sp].name + (q.builders ? ' (builders)' : ''), hazText: q.hazText, hazard: q.hazard }));
}
