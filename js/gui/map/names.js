'use strict';
// GUI: where the gate map's names stand, so that no name lies over another.
// Each system with a name to write has one of 7 kinds (mapNameKinds): her own system, a way back, the system picked or
// pointed at, one on her route, one a contract or an offer is bound for, a visited one, and one a gate from a visited one.
// The heading, the core's marker, and the scale are placed first, then the names of kinds 1 to 3, then the arrows at the
// edge, then the names of kinds 4 to 7, the nearer to the viewer first of 2 of a kind. A name stands in the first of 4
// places round its dot (below, above, right, left) that lies in the clear part of the map and over nothing placed before
// it, one that is clear of other dots too being taken first. A name stays on the side it was given while the map is
// open (MAP.sides, forgotten in UI.mapOpen) as long as that side is clear. A name with no place is not written, but one of
// kinds 1 to 3 is, below its dot. Outside the gate network only kinds 1 to 3 are named: any other system there has no name.
MAP.sides = new Map();
// The 4 places for a name w by h beside a dot at (x, y), each 6 to 9 px from it.
const mapNameSpots = (x, y, w, h) => [
  { side: 'below', x: x - w / 2, y: y + 6 }, { side: 'above', x: x - w / 2, y: y - 6 - h },
  { side: 'right', x: x + 9, y: y - h / 2 }, { side: 'left', x: x - 9 - w, y: y - h / 2 }].map(b => ({ ...b, w, h }));
const mapNameClear = (a, b) => a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6;
// The kind of each system on MAP.proj, and with it the words of its name, the room they need, and the order of placing.
function mapNameKinds() {
  const m = UI.mapMarks(), mk = new Set([...m.solid, ...m.dotted]), near = nearSet(), ways = mapWays().by, list = [], set = mapData().set;
  for (const p of MAP.proj) {
    const id = p.id;
    const inNet = set.has(id); // outside the gate network only kinds 1 to 3 are named
    p.kind = id === G.sys ? 1 : ways.has(id) ? 2 : (MAP.sel === id || MAP.hover === id) ? 3 : !inNet ? 0 : (G.route.includes(id) || G.stops.includes(id)) ? 4 : mk.has(id) ? 5 : G.visited[id] != null ? 6 : near.has(id) ? 7 : 0;
    p.label = ''; p.box = null; p.side = null; p.rank = undefined; p.size = undefined;
    if (!p.kind) continue;
    const vis = G.visited[id] != null;
    p.font = (vis ? '700 ' : '500 ') + '11px "LL Figures", "Alegreya Sans", sans-serif'; p.ink = vis ? '#dfe6f5' : 'rgba(170,180,200,0.6)';
    p.text = mapDotLabel(id, p.s || stub(id), true);
    p.size = { w: mapTextW(p.font, p.text) + 4, h: 16 };
    list.push(p);
  }
  list.sort((a, b) => a.kind - b.kind || b.d - a.d).forEach((p, i) => { p.rank = i; });
}
// Places and writes the names of kinds from to to, clear of keep and of every name already written.
function mapDrawNames(from, to, keep, netA) {
  const c = mapClear(), set = keep.slice(), dots = MAP.proj.filter(p => mapInView(p.x, p.y)).map(p => ({ id: p.id, x: p.x - 5, y: p.y - 5, w: 10, h: 10 }));
  const inside = b => b.x >= c.x - 0.01 && b.y >= c.y - 0.01 && b.x + b.w <= c.x + c.w + 0.01 && b.y + b.h <= c.y + c.h + 0.01;
  const mine = MAP.proj.filter(p => p.kind >= from && p.kind <= to && mapInView(p.x, p.y)).sort((a, b) => a.rank - b.rank);
  ctx.textAlign = 'center'; ctx.globalAlpha = netA; ctx.lineJoin = 'round';
  for (const p of mine) {
    const at = mapNameSpots(p.x, p.y, p.size.w, p.size.h), free = at.map(b => inside(b) && set.every(o => mapNameClear(b, o)));
    const mem = at.findIndex(b => b.side === MAP.sides.get(p.id));
    let i = mem >= 0 && free[mem] ? mem : free.findIndex((f, j) => f && dots.every(d => d.id === p.id || mapNameClear(at[j], d)));
    if (i < 0) i = free.indexOf(true);
    if (i < 0 && p.kind <= 3) i = 0;
    if (i < 0) { MAP.sides.delete(p.id); continue; }
    const b = at[i]; set.push(b); MAP.sides.set(p.id, b.side);
    p.box = { x: b.x, y: b.y, w: b.w, h: b.h }; p.side = b.side; p.label = p.text;
    ctx.font = p.font; ctx.strokeStyle = 'rgba(4,5,11,0.85)'; ctx.lineWidth = 3; ctx.strokeText(p.label, b.x + b.w / 2, b.y + 12);
    ctx.fillStyle = p.ink; ctx.fillText(p.label, b.x + b.w / 2, b.y + 12);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
}
