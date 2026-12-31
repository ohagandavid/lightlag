'use strict';
// GUI: the Tactician's marks on the Tactical HUD (flight/marks.js decides them, this only draws): the
// rings round other peoples' ships, their words, and her line under her own ship.
const MARK_LOOK = {
  hail: { col: '#ffb14a', width: 2.5, dash: [], cap: 'butt' }, proximity: { col: '#ffb14a', width: 2.5, dash: [], cap: 'butt' },
  speed: { col: '#ffe66a', width: 2.5, dash: [14, 8], cap: 'butt' }, weapons: { col: '#f4f4f4', width: 3.5, dash: [0, 9], cap: 'round' },
  scan: { col: '#ffb14a', width: 2.5, dash: [], cap: 'butt' }
};
const MARK_RED = '#ff5b4f';
// How a ring's line is drawn, in screen pixels at every zoom.
function markLook(m) {
  const k = MARK_LOOK[m.kind] || MARK_LOOK.proximity;
  if (m.state === 'red') return { col: MARK_RED, width: 5, dash: k.dash.slice(), cap: k.cap };
  return { col: k.col, width: m.state === 'passes' ? 1 : k.width, dash: k.dash.slice(), cap: k.cap };
}
// The message feed's width: more than half the screen, and on a phone as much as its custom needs.
const feedWidth = () => Math.max(VW * 0.55, Math.min(560, VW - Math.min(210, VW * 0.26) - 42));
const FEED_FONT = '700 14px "LL Figures","Alegreya Sans",system-ui,sans-serif';
// How wide a line of the feed is drawn: its text, or the feed's width.
const feedLineW = text => Math.min(ctx.measureText(text).width, feedWidth());
// The rectangles the HUD's own readouts fill, [{ x, y, w, h }]: each as big as what is drawn.
function hudBoxes(marks) {
  const out = [], ms = Math.min(210, VW * 0.26), by = VH - 128;
  ctx.save();
  const lines = sysLines(SYS(G.sys)), widest = ls => ls.reduce((a, l) => { ctx.font = l.font; return Math.max(a, ctx.measureText(l.t).width); }, 0);
  out.push({ x: 10, y: 12, w: 18 + widest(lines) + 8 - 10, h: lines[lines.length - 1].y + 8 - 12 });
  ctx.font = FEED_FONT;
  let fy = 124; for (const m of F.msgs) { if (F.t - m.t > 14) continue; out.push({ x: 14, y: fy - 15, w: feedLineW(m.text) + 10, h: 20 }); fy += 22; }
  const stat = statLines(), bw = Math.min(280, VW * 0.35);
  out.push({ x: 14, y: by - 4, w: 18 + Math.max(bw, Math.min(widest(stat), readoutWidth())) + 6 - 14, h: 126 });
  ctx.font = HUD_FONT(700); const kw = Math.min(hintWidth(), Math.max(...hintRows().map(h => ctx.measureText(h).width)));
  out.push({ x: VW - 14 - kw, y: VH - 60, w: kw, h: 54 });
  ctx.restore();
  out.push({ x: VW - ms - 14, y: 14, w: ms, h: ms });
  if (hudOn('tactical')) {
    const rows = tacRows(), w = nRole('tactician') ? Math.max(ms, Math.min(280, VW * 0.4)) : ms, ty = 14 + ms + 10;
    if (rows.length) {
      const shown = rows.slice(0, Math.max(1, Math.floor((VH - ty - 60) / 50))), more = rows.length - shown.length;
      out.push({ x: VW - w - 14, y: ty, w, h: shown.reduce((a, r) => a + tacRowH(r), 0) + (more ? 16 : 0) + 6 });
    }
  } else if (F.target && !F.target.dead) { const b = targetPlan(F.target, ms); out.push({ x: b.x, y: b.y, w: b.w, h: b.h }); }
  const pp = promptPlan(); if (pp) out.push({ x: pp.x, y: pp.y, w: pp.w, h: pp.h });
  const tl = tacLinePlan(marks); if (tl) out.push(tl.box);
  return out;
}
const markUnder = (boxes, x, y) => boxes.some(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
// Is any part of the ring of mark m on the screen?
function markRingShown(l) {
  if (!(l.r > 0)) return false;
  const dx = Math.max(-l.x, 0, l.x - VW), dy = Math.max(-l.y, 0, l.y - VH);
  const far = Math.max(hyp(l.x, l.y), hyp(VW - l.x, l.y), hyp(l.x, VH - l.y), hyp(VW - l.x, VH - l.y));
  return hyp(dx, dy) <= l.r && l.r <= far;
}
// Where every mark stands on the screen now: its ring, and where its words go (text null when left out).
function markLayout(marks = tacMarks(), boxes = hudBoxes(marks), ringPlate) {
  if (ringPlate === undefined) { const rp = ringPlan(boxes.concat(scanPlates(marks))); ringPlate = rp && rp.plate; }
  const me = w2s(P.x, P.y), placed = [], out = [];
  for (const m of marks) {
    const c = w2s(m.e.x, m.e.y), r = (m.r || 0) * CAM.z, l = { m, x: c.x, y: c.y, r, text: null, tx: c.x, ty: c.y, box: null };
    out.push(l); if (!m.words) continue;
    if (m.kind === 'scan') { const t = markScanAt(m, c); l.tx = t.x; l.ty = t.y; if (l.tx >= 0 && l.tx <= VW && l.ty >= 0 && l.ty <= VH) l.text = m.words; continue; }
    const dx = me.x - c.x, dy = me.y - c.y, d = hyp(dx, dy) || 1;
    l.tx = c.x + dx / d * r; l.ty = c.y + dy / d * r;
    const pl = markPlate(m.words, l.tx, l.ty + 4), box = { x: pl.x, y: pl.y, w: pl.w, h: pl.h }; // the plate as markWords draws it
    if (l.tx < 0 || l.tx > VW || l.ty < 0 || l.ty > VH || markUnder(boxes, l.tx, l.ty)) continue;
    if (ringPlate && box.x < ringPlate.x + ringPlate.w && ringPlate.x < box.x + box.w && box.y < ringPlate.y + ringPlate.h && ringPlate.y < box.y + box.h) continue;
    if (placed.some(p => box.x < p.x + p.w && p.x < box.x + box.w && box.y < p.y + p.h && p.y < box.y + box.h)) continue;
    placed.push(box); l.text = m.words; l.box = box;
  }
  return out;
}
// The words' font, and where the middle of a plate w wide stands for the ring's point x: slid sideways to stay on the screen.
const MARK_FONT = HUD_FONT(700).replace('12px', '13px');
const plateX = (x, w) => clamp(x, w / 2 + 2, VW - w / 2 - 2);
// The plate markWords draws under the words t written with their baseline at y: 18 high from 13 px above it.
function markPlate(t, x, y) {
  ctx.save(); ctx.font = MARK_FONT;
  const w = ctx.measureText(t).width; ctx.restore();
  const cx = plateX(x, w + 10);
  return { x: cx - w / 2 - 5, y: y - 13, w: w + 10, h: 18, cx };
}
// A plate of dark under words, so they read over any sky.
function markWords(t, x, y, col) {
  const p = markPlate(t, x, y);
  ctx.font = MARK_FONT; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,6,14,0.72)'; ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = col; ctx.fillText(t, p.cx, y);
}
// Where a mark's words stand: a scan's ("Do not scan", always shown) over its ship, the others' at the ring's point nearest her ship.
function markScanAt(m, c) { return { x: c.x, y: c.y - m.e.size * CAM.z - 14 }; }
// The plates of the scan words that are on the screen, as markLayout will draw them. The ring's words keep clear of these.
function scanPlates(marks) {
  const out = [];
  for (const m of marks) {
    if (m.kind !== 'scan' || !m.words) continue;
    const t = markScanAt(m, w2s(m.e.x, m.e.y));
    if (t.x >= 0 && t.x <= VW && t.y >= 0 && t.y <= VH) { const p = markPlate(m.words, t.x, t.y + 4); out.push({ x: p.x, y: p.y, w: p.w, h: p.h }); }
  }
  return out;
}
// Where on the no-go ring the words stand: the first point from the one nearest her ship, going both ways along the ring a pixel at
// a time, where a plate for `text` lies wholly on the screen, touches the ring, and is over none of the boxes. { x, y, s } or null.
function ringSpot(text, boxes, c, rr, th0) {
  ctx.font = MARK_FONT;
  const W = ctx.measureText(text).width + 10, circ = 2 * Math.PI * rr, K = Math.ceil(circ) - 1, e = 0.001; let best = null;
  const clear = (x, y) => {
    const cx = plateX(x, W), p = { x: cx - W / 2, y: y - 9 };
    return p.x >= 0 && p.y >= 0 && p.x + W <= VW && p.y + 18 <= VH && x >= p.x && x <= p.x + W
      && boxes.every(b => p.x + W <= b.x - e || b.x + b.w <= p.x - e || p.y + 18 <= b.y - e || b.y + b.h <= p.y - e);
  };
  for (const dir of K < 0 ? [] : [1, -1]) {
    for (let n = 0; n <= K;) {
      const s = dir > 0 ? n : circ - K + n; if (s > circ / 2 + 1 || (best && s >= best.s)) break;
      const a = th0 + (dir > 0 ? n : K - n) / rr, x = c.x + Math.cos(a) * rr, y = c.y + Math.sin(a) * rr;
      const off = Math.max(-x, x - VW, -y, y - VH);
      if (off > 2) { n += Math.floor(off - 1); continue; } // too far off the screen to be clear for that many pixels along the ring
      if (clear(x, y)) { best = { x, y, s }; break; }
      n++;
    }
  }
  return best;
}
// The no-go ring's words, on a plate that touches the ring, at the nearest place to her ship that is clear of every readout: the whole
// sentence where it has room, else "NO-GO · 3.7 AU", else "NO-GO", else none (the ring itself, and the minimap's, still warn).
function ringPlan(boxes) {
  const rr = F.ring ? F.ring * CAM.z : 0; if (!(rr > 1)) return null;
  const au = (F.ring / AU).toFixed(1), c = w2s(0, 0), me = w2s(P.x, P.y), th0 = Math.atan2(me.y - c.y, me.x - c.x);
  ctx.save();
  try {
    for (const text of [`NO-GO · ${au} AU · your engines can't climb out`, `NO-GO · ${au} AU`, 'NO-GO']) {
      const at = ringSpot(text, boxes, c, rr, th0);
      if (at) { const w = ctx.measureText(text).width + 10, cx = plateX(at.x, w); return { text, x: at.x, y: at.y + 4, plate: { x: cx - w / 2, y: at.y - 9, w, h: 18 } }; }
    }
  } finally { ctx.restore(); }
  return null;
}
function drawRingWords(plan) {
  if (!plan) return;
  ctx.save(); markWords(plan.text, plan.x, plan.y, 'rgba(255,140,120,0.9)'); ctx.restore(); ctx.textAlign = 'left';
}
// The rings, a faint fill for no-go and slow zones, and their words. Called after the Astra veil, so it does not dim them, and before the readouts, which go over them.
function drawMarks(marks = tacMarks()) {
  if (!marks.length && !F.ring) return;
  const boxes = hudBoxes(marks), ring = ringPlan(boxes.concat(scanPlates(marks)));
  ctx.save();
  for (const l of markLayout(marks, boxes, ring && ring.plate)) {
    const m = l.m, look = markLook(m);
    if (m.kind !== 'scan' && markRingShown(l)) {
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, TAU);
      if (m.kind !== 'weapons') { ctx.fillStyle = look.col + (m.state === 'red' ? '1f' : '12'); ctx.fill(); }
      ctx.lineCap = look.cap; ctx.setLineDash(look.dash);
      ctx.strokeStyle = 'rgba(4,6,14,0.7)'; ctx.lineWidth = look.width + 2.5; ctx.stroke();
      ctx.strokeStyle = look.col; ctx.lineWidth = look.width; ctx.stroke();
      ctx.setLineDash([]); ctx.lineCap = 'butt';
    }
    if (l.text) markWords(l.text, l.tx, l.ty + 4, look.col);
  }
  ctx.restore(); ctx.textAlign = 'left';
  drawRingWords(ring);
}
// Her line, 40 px under her ship's middle, with how many other marks have one: where it stands, and the box it fills.
function tacLinePlan(marks = tacMarks()) {
  const line = tacLine(marks); if (!line) return null;
  const me = w2s(P.x, P.y), y = me.y + 40, more = line.more ? `+${line.more} more` : '';
  ctx.save(); ctx.font = HUD_FONT(800).replace('12px', '16px');
  const w1 = ctx.measureText(line.text).width, w = w1 + (more ? ctx.measureText('  ' + more).width : 0);
  ctx.restore();
  const x = clamp(me.x - w / 2, 14 + 10, Math.max(24, VW - w - 24));
  return { line, more, x, y, w1, w, box: { x: x - 10, y: y - 17, w: w + 20, h: 25 } };
}
// Her line, drawn where tacLinePlan puts it.
function drawTacLine(marks = tacMarks()) {
  const p = tacLinePlan(marks); if (!p) return;
  const col = p.line.red ? '#ff8a7f' : '#f4f4f4';
  ctx.save(); ctx.font = HUD_FONT(800).replace('12px', '16px'); ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,12,26,0.85)'; ctx.fillRect(p.x - 10, p.y - 17, p.w + 20, 25);
  ctx.fillStyle = col; ctx.fillText(p.line.text, p.x, p.y);
  if (p.more) { ctx.fillStyle = '#9aa3b5'; ctx.fillText('  ' + p.more, p.x + p.w1, p.y); }
  ctx.restore(); ctx.textAlign = 'left';
}
