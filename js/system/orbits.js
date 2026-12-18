'use strict';
// The in-system map generator: where everything is on a given day, and what to call it.
function locPos(l, day) {
  if (l.fixed) return l.fixed;
  let cx = 0, cy = 0;
  if (l.orbit.p >= 0) { const p = locPos(SYS(l.sys).locs[l.orbit.p], day); cx = p.x; cy = p.y; }
  const a = l.orbit.a0 + l.orbit.w * day;
  return { x: cx + Math.cos(a) * l.orbit.r, y: cy + Math.sin(a) * l.orbit.r };
}
// Everything that orbits trails a faint arc along its orbit: brightest at the body, fading to
// nothing behind it. The arc covers the ground the body crossed in the last CONTRAIL_DAYS,
// but never less than CONTRAIL_MIN (so slow outer planets still show which way they go) and
// never more than a quarter of the orbit.
const CONTRAIL_DAYS = 0.8, CONTRAIL_MIN = 0.4, CONTRAIL_MAX = Math.PI / 2, CONTRAIL_SEGS = 14;
function contrail(l, day) {
  if (!l.orbit || l.fixed || !l.orbit.w) return null;
  const c = l.orbit.p >= 0 ? locPos(SYS(l.sys).locs[l.orbit.p], day) : { x: 0, y: 0 };
  const head = l.orbit.a0 + l.orbit.w * day, dir = Math.sign(l.orbit.w);
  const span = clamp(Math.abs(l.orbit.w) * CONTRAIL_DAYS, CONTRAIL_MIN, CONTRAIL_MAX), tail = head - dir * span;
  const planet = l.type === 'planet' && !l.moon, a0 = planet ? 0.5 : 0.7;
  // segments from the body backwards, each a little fainter; the last fades to nothing
  const segs = [];
  for (let i = 0; i < CONTRAIL_SEGS; i++) segs.push({ from: head - dir * span * i / CONTRAIL_SEGS, to: head - dir * span * (i + 1) / CONTRAIL_SEGS, alpha: a0 * Math.pow(1 - (i + 1) / CONTRAIL_SEGS, 1.4) });
  return { cx: c.x, cy: c.y, r: l.orbit.r, head, tail, dir, span, width: planet ? 3 : 2, segs };
}
function locVel(l, day) { const a = locPos(l, day), b = locPos(l, day + 0.01); return { x: (b.x - a.x) / (0.01 * DAY_SEC), y: (b.y - a.y) / (0.01 * DAY_SEC) }; }
const locName = l => l.settle ? l.sname : l.name;
const locKind = l => l.giant ? LOCT.giant : l.settle ? LOCT[l.stype] : l.type === 'planet' ? (l.moon ? LOCT.moon : l.rogue ? LOCT.rogue : PK[l.kind]) : l.ruin ? LOCT.ruin : l.type === 'gate' ? GATECLS[l.cls] : LOCT[l.type];
const locType = l => locKind(l).name;
// A world with no ground to land on: a gas giant or an ice giant.
const groundless = l => l.type === 'planet' && !!PK[l.kind].clouds;
const locById = id => { const i = id.lastIndexOf(':'); return SYS(id.slice(0, i)).locs[+id.slice(i + 1)]; };
const settlements = sid => SYS(sid).locs.filter(l => l.settle && l.dock);
