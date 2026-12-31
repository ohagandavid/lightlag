'use strict';
// GUI: the gate map's view, its arrows, and what a click picks.
// The view is the part of the map the side panel leaves clear: her own system stands at its middle. A system is on
// the view when its dot lies in it. One off the view that is a way back (js/flight/way-back.js), her hyperdrive target,
// or the system picked has an arrow at the view's edge, with what it is, its name, and its distance; a label too wide
// for the view is written on 2 lines (what it is; then its name and its distance). The map only
// draws what the flight says: which systems are ways back is not decided here.
const MAP_FONT = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif';
const MAP_MARKS = { home: 'Home', jumped: 'Jumped from', target: 'Hyperdrive target', picked: 'Picked' };
const MAP_ORDER = ['home', 'jumped', 'target', 'picked'];
const MAP_TINT = { home: '#8fe8a8', jumped: '#7ff6ff', target: '#ff9ad5', picked: '#c9b6ff' };
MAP.arrows = []; MAP.help = []; MAP.core = null; MAP.heading = null; MAP.scale = null; MAP.clear = null; MAP.ways = null;
// The part of the map the side panel leaves clear: read from the page once for each window size, while the panel is
// showing (a sheet over the bottom on a phone, a column on the right otherwise). With no layout to read, as in a page
// that is not drawn, it is what style.css gives the panel: a column of 360 pixels, or below 800 a sheet of 45%.
function mapClear() {
  const k = VW + 'x' + VH, c = MAP.clear;
  if (c && c.k === k && c.live) return c.r; // a live reading is kept for the window's size, and the page is not read again
  const live = !$side.classList.contains('hide') && $side.offsetWidth > 0;
  if (c && c.k === k && !live) return c.r;
  let r;
  if (live) { const b = $side.getBoundingClientRect(); r = b.width >= VW * 0.9 ? { x: 0, y: 0, w: VW, h: Math.max(0, b.top) } : { x: 0, y: 0, w: Math.max(0, b.left), h: VH }; }
  else r = VW <= 800 ? { x: 0, y: 0, w: VW, h: VH * 0.55 } : { x: 0, y: 0, w: VW - 360, h: VH };
  MAP.clear = { k, live, r };
  return r;
}
const mapInView = (x, y) => { const c = mapClear(); return x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h; };
// A text's width, measured once.
const MAP_TW = new Map();
function mapTextW(font, text) {
  const k = font + text; let w = MAP_TW.get(k);
  if (w == null) { if (MAP_TW.size > 300) MAP_TW.clear(); ctx.font = font; w = ctx.measureText(text).width; MAP_TW.set(k, w); }
  return w;
}
// Where a point off the view meets the edge: a rectangle m inside the view, seen from its middle.
// Returns null for a point inside it. lx, ly, and align say where its label stands, set inward from the mark.
function mapEdgeAt(sx, sy, m = 40, top = m, bot = m) {
  const c = mapClear(), x0 = c.x + m, x1 = c.x + c.w - m, y0 = c.y + top, y1 = Math.max(y0, c.y + c.h - bot), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (sx > x0 && sx < x1 && sy > y0 && sy < y1) return null;
  const dx = sx - cx, dy = sy - cy, L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L;
  const tx = ux > 1e-9 ? (x1 - cx) / ux : ux < -1e-9 ? (x0 - cx) / ux : Infinity;
  const ty = uy > 1e-9 ? (y1 - cy) / uy : uy < -1e-9 ? (y0 - cy) / uy : Infinity;
  const k = Math.min(tx, ty), x = cx + ux * k, y = cy + uy * k;
  return { x, y, ux, uy, a: Math.atan2(uy, ux), align: ux < -0.5 ? 'left' : ux > 0.5 ? 'right' : 'center',
    lx: ux < -0.5 ? x + 24 : ux > 0.5 ? x - 24 : x, ly: Math.abs(ux) > 0.5 ? y + 4 : y + (uy > 0 ? -18 : 18) };
}
// The galactic core keeps below the map's heading and above the scale (87 px: the scale's top 51 px above the foot, the
// marker's words 33 px below its point, and 3 px between). Where the clear part is too low for both, it keeps its 40 px margin
// and the scale may be met, but never the heading: the room is the heading's own height (it is a line longer from the dock)
// and the 117 px that the core's words (20 px under the heading, and 33 px of words) and the scale's 64 px need below it.
const mapCoreAt = C => mapEdgeAt(C.x, C.y, 40, Math.max(40, MAP.heading.y + MAP.heading.h + 20), mapClear().h < MAP.heading.y + MAP.heading.h + 117 ? 40 : 87);
// The galactic core's marker as it is drawn (the crosshair and its words), for the arrows to keep clear of.
function mapCoreBox(C, text) {
  const e = mapCoreAt(C), tw = mapTextW(MAP_FONT, text);
  if (!e) { const hw = Math.max(15, tw / 2 + 6); return { x: C.x, y: C.y, box: { x: C.x - hw, y: C.y - 15, w: hw * 2, h: 48 } }; }
  const l = e.align === 'left' ? e.lx : e.align === 'right' ? e.lx - tw : e.lx - tw / 2;
  const x0 = Math.min(e.x - 15, l), x1 = Math.max(e.x + 15, l + tw), y0 = Math.min(e.y - 15, e.ly - 12), y1 = Math.max(e.y + 15, e.ly + 4);
  return { x: e.x, y: e.y, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}
// The lines of the map's heading: each sentence on a line of its own, written whole. A sentence is given in the first
// of its forms (the longest first) that fits the view, else in its last, which does.
const MAP_HELP = '700 13px "LL Figures","Alegreya Sans",system-ui,sans-serif';
const mapSay = (...forms) => forms.find(f => mapTextW(MAP_HELP, f) <= mapClear().w - 40) || forms[forms.length - 1];
function mapHeadLines(h) {
  const out = [];
  for (let i = 1; i < h.length; i++) if (h[i]) out.push({ i, s: h[i], y: 36 + 18 * i });
  return out;
}
// The map's heading, as mapTitle draws it: its title and lines of words, and the box they fill.
function mapHeadBox(h, lines) {
  let bw = mapTextW('800 22px "LL Figures","Alegreya Sans",system-ui,sans-serif', h[0]), last = 34;
  for (const l of lines) { bw = Math.max(bw, Math.min(mapClear().w - 40, mapTextW(MAP_HELP, l.s))); last = l.y; }
  return { x: 20, y: 14, w: bw, h: last + 5 - 14 };
}
// The ways back, worked out when the system or the log changes: the flight's answer, and whether each is more than 7
// jumps away (then its distance is given beside its name).
function mapWays() {
  const m = MAP.ways;
  if (m && m.sys === G.sys && m.u === U && m.head === G.log[0]) return m;
  const list = waysBack(), by = new Map();
  for (const w of list) by.set(w.sys, { marks: w.marks, far: hops(G.sys, w.sys) > MAP_HOPS });
  return (MAP.ways = { sys: G.sys, u: U, head: G.log[0], list, by });
}
if (typeof document !== 'undefined' && document.fonts) document.fonts.addEventListener('loadingdone', () => MAP_TW.clear()); // widths measured before the font loaded are wrong
listen('links-changed', () => { MAP.ways = null; });
const mapMarkText = marks => marks.map((m, i) => i ? MAP_MARKS[m].toLowerCase() : MAP_MARKS[m]).join(', ');
const mapAway = s => `${Math.round(dist3(stub(G.sys), s))} ly away`;
// The line drawn beside a dot: its name when it is drawn, and for a way back its mark, and its distance when
// it is more than 7 jumps away. Empty when no name is drawn.
function mapDotLabel(id, s, named) {
  const w = mapWays().by.get(id);
  if (!w) return named ? sysName(s) : '';
  return `${sysName(s)} · ${mapMarkText(w.marks)}${w.far ? ' · ' + mapAway(s) : ''}`;
}
// Every system that is to have an arrow if it is off the view, with its marks, home first.
function mapTagged() {
  const out = new Map(), add = (id, mk) => { if (id == null || id === G.sys) return; const a = out.get(id); if (!a) out.set(id, [mk]); else if (!a.includes(mk)) a.push(mk); };
  for (const w of mapWays().list) for (const mk of w.marks) add(w.sys, mk);
  if (G.hyper && capOf()) add(G.hyper, 'target');
  if (MAP.sel != null && !out.has(MAP.sel)) add(MAP.sel, 'picked');
  return [...out].sort((a, b) => MAP_ORDER.indexOf(a[1][0]) - MAP_ORDER.indexOf(b[1][0]));
}
const mapApart = (a, b, e = 3) => a.x + a.w + e <= b.x || b.x + b.w + e <= a.x || a.y + a.h + e <= b.y || b.y + b.h + e <= a.y;
// The systems off the view that have arrows, each at the edge of the view with its label. Each arrow in turn, home first,
// takes the place nearest to where it points that is clear of everything in `avoid` and of the arrows before it, with its
// label on 1 line if that fits the view, else on 2; else a place clear of only the first `soft` of avoid (the heading and
// the core's marker) and the arrows before it; else the place it points to.
function mapLayArrows(P3, avoid, soft) {
  const c = mapClear(), m = 40, x0 = c.x + m, y0 = c.y + m, rw = Math.max(1, c.w - 2 * m), rh = Math.max(1, c.h - 2 * m), x1 = x0 + rw, y1 = y0 + rh, P = 2 * (rw + rh);
  const at = s => {
    s = ((s % P) + P) % P;
    if (s < rw) return { x: x0 + s, y: y0, edge: 'top' };
    if ((s -= rw) < rh) return { x: x1, y: y0 + s, edge: 'right' };
    if ((s -= rh) < rw) return { x: x1 - s, y: y1, edge: 'bottom' };
    return { x: x0, y: y1 - (s - rw), edge: 'left' };
  };
  const lo = (v, a, b) => clamp(v, a, Math.max(a, b)), items = [];
  for (const [id, marks] of mapTagged()) {
    const s = stub(id), q = P3(s);
    if (mapInView(q.x, q.y)) continue;
    const e = mapEdgeAt(q.x, q.y), ux = e.ux, uy = e.uy, side = Math.abs(e.x - x1) < 1e-6 || Math.abs(e.x - x0) < 1e-6;
    const s0 = side ? (ux > 0 ? rw + (e.y - y0) : 2 * rw + rh + (y1 - e.y)) : (uy > 0 ? rw + rh + (x1 - e.x) : e.x - x0);
    const text = `${mapMarkText(marks)} · ${sysName(s)} · ${mapAway(s)}`, one = mapTextW(MAP_FONT, text) + 12;
    // 1 line when it fits the view, else 2 (what it is; then its name and its distance)
    const variants = [...(one <= c.w - 58 ? [[text]] : []), [mapMarkText(marks), `${sysName(s)} · ${mapAway(s)}`]];
    // The mark stands beside the box's middle, its first line, or its last (an 0, 1, 2); on the top and bottom, beside its middle, left, or right end.
    const place = (lines, d, an = 0) => {
      const p = at(s0 + d), bw = lines.length > 1 ? Math.max(...lines.map(l => mapTextW(MAP_FONT, l))) + 12 : one, bh = 4 + 14 * lines.length, box = { w: bw, h: bh };
      const inX = x => lo(x, c.x + 4, c.x + c.w - 4 - bw), inY = y => lo(y, c.y + 4, c.y + c.h - 4 - bh);
      if (p.edge === 'left') { box.x = inX(p.x + 14); box.y = inY(p.y + [-bh / 2, -9, 9 - bh][an]); }
      else if (p.edge === 'right') { box.x = inX(p.x - 14 - bw); box.y = inY(p.y + [-bh / 2, -9, 9 - bh][an]); }
      else { box.x = inX(p.x + [-bw / 2, -10, 10 - bw][an]); box.y = inY(p.edge === 'top' ? p.y + 14 : p.y - 14 - bh); }
      return { id, marks, text, lines, x: p.x, y: p.y, box, mark: { x: p.x - 10, y: p.y - 10, w: 20, h: 20 }, a: Math.atan2(uy, ux) };
    };
    items.push({ variants, place });
  }
  // The places for an item that are clear of obs (and of its own mark), the nearest to where it points first.
  const cands = (it, obs) => {
    for (const lines of it.variants) for (let n = 0; n <= P / 5; n++) for (const sg of n ? [1, -1] : [1]) for (const an of lines.length > 1 ? [0, 1, 2] : [0]) {
      const r = it.place(lines, sg * n * 5, an);
      if (mapApart(r.box, r.mark, 0) && obs.every(o => mapApart(r.mark, o) && mapApart(r.box, o))) return r;
    }
    return null;
  };
  const out = [], obstacles = avoid.slice();
  for (const it of items) {
    const behind = out.flatMap(o => [o.mark, o.box]);
    const r = cands(it, obstacles) || cands(it, [...avoid.slice(0, soft), ...behind]) || it.place(it.variants[it.variants.length - 1], 0);
    obstacles.push(r.mark, r.box); out.push(r);
  }
  return out;
}
// The ring round the system picked, at a dot or an arrow's mark.
function mapRing(x, y, r) { ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
// The arrows, laid out and drawn. MAP.core, MAP.heading, and MAP.scale hold what they must keep clear of.
function mapDrawArrows(P3) {
  // her own system's ring, at the middle; the names of the first 3 kinds that are written (js/gui/map/names.js)
  const c = mapClear(), cx = c.x + c.w / 2, cy = c.y + c.h / 2, me = { x: cx - 14, y: cy - 14, w: 28, h: 28 };
  // (in a view less than 360 px wide or 250 px high the names give way: arrows are laid out as if there were none)
  const names = c.w >= 360 && c.h >= 250 ? MAP.proj.filter(p => p.box && p.kind <= 3 && mapInView(p.x, p.y)).map(p => p.box) : [];
  // In every view an arrow keeps clear of the heading, the core, her own system, the names of the first 3 kinds, and the scale (where it lies
  // in the view) wherever a place exists; only the heading and the core's marker stay clear when none does (soft = 2).
  const scale = mapApart(MAP.scale, c, 0) ? [] : [MAP.scale];
  // The dot pointed at keeps clear too, 18 px each way, so that pointing at it never moves an arrow onto where a click picks it.
  const hv = MAP.hover != null ? MAP.proj.find(p => p.id === MAP.hover && mapInView(p.x, p.y)) : null, pointed = hv ? [{ x: hv.x - 18, y: hv.y - 18, w: 36, h: 36 }] : []; // (a dot is picked from up to 18 px away)
  MAP.arrows = MAP.u > 0.5 ? mapLayArrows(P3, [MAP.heading, MAP.core.box, ...pointed, me, ...names, ...scale], 2 + pointed.length) : [];
  ctx.globalAlpha = 1; ctx.font = MAP_FONT; ctx.textAlign = 'left';
  for (const r of MAP.arrows) {
    const col = MAP_TINT[r.marks[0]], b = r.box;
    ctx.fillStyle = '#060914e6'; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 1; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1); ctx.globalAlpha = 1;
    ctx.fillStyle = col; poly([[1, 0], [-0.6, 0.6], [-0.6, -0.6]], r.x, r.y, r.a, 10); ctx.fill();
    r.lines.forEach((l, i) => ctx.fillText(l, b.x + 6, b.y + 13 + 14 * i));
    if (MAP.sel === r.id) mapRing(r.x, r.y, 10.5);
  }
}
// The systems on the view that the network does not draw (visited ones, ways back, her target, the one picked) join
// what a click and the D-pad pick from. far: the
// visited systems outside the network with their places on the map.
function mapExtraDots(P3, D, far, netA) {
  if (netA <= 0.5) return;
  const seen = new Set(), put = (id, q) => {
    if (seen.has(id) || D.set.has(id) || !mapInView(q.x, q.y)) return;
    seen.add(id);
    const s = stub(id), w = mapWays().by.get(id), live = MAP.hover === id || MAP.sel === id;
    if (w) { ctx.globalAlpha = 1; ctx.fillStyle = '#05060d'; ctx.strokeStyle = MAP_TINT[w.marks[0]]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(q.x, q.y, 4.2, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (live) { ctx.globalAlpha = 1; mapRing(q.x, q.y, 14); }
    MAP.proj.push({ id, x: q.x, y: q.y, d: q.d, s, label: '', box: null });
  };
  for (const f of far) put(f.id, f);
  for (const [id] of mapTagged()) if (!seen.has(id) && !D.set.has(id)) put(id, P3(stub(id)));
}
// What a click at a point picks: the system of the arrow whose mark or label is there, whatever dots lie under the
// opaque label (turning or zooming the map uncovers them, and the D-pad reaches them); else the nearest dot within
// 18 pixels.
function mapPick(mx, my) {
  for (const r of MAP.arrows) if ((Math.abs(r.x - mx) <= 10 && Math.abs(r.y - my) <= 10) || (mx >= r.box.x && mx <= r.box.x + r.box.w && my >= r.box.y && my <= r.box.y + r.box.h)) return r.id;
  let b = null, bd = 18;
  for (const p of MAP.proj) { const d = hyp(p.x - mx, p.y - my); if (d < bd) { bd = d; b = p.id; } }
  return b;
}
