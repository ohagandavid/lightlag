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
function hudBoxes() {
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
  } else if (F.target && !F.target.dead) out.push({ x: VW - ms - 14, y: 14 + ms + 10, w: ms, h: 74 });
  const t = hudPrompt(); if (t) { const w = t.length * 9 + 30; out.push({ x: VW / 2 - w / 2, y: VH - 90, w, h: 32 }); }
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
function markLayout(marks = tacMarks()) {
  const boxes = hudBoxes(), me = w2s(P.x, P.y), placed = [], out = [];
  for (const m of marks) {
    const c = w2s(m.e.x, m.e.y), r = (m.r || 0) * CAM.z, l = { m, x: c.x, y: c.y, r, text: null, tx: c.x, ty: c.y, box: null };
    out.push(l); if (!m.words) continue;
    if (m.kind === 'scan') { l.tx = c.x; l.ty = c.y - m.e.size * CAM.z - 14; if (l.tx >= 0 && l.tx <= VW && l.ty >= 0 && l.ty <= VH) l.text = m.words; continue; }
    const dx = me.x - c.x, dy = me.y - c.y, d = hyp(dx, dy) || 1;
    l.tx = c.x + dx / d * r; l.ty = c.y + dy / d * r;
    const w = m.words.length * 6.8 + 10, box = { x: clamp(l.tx - w / 2, 2, VW - w - 2), y: l.ty - 13, w, h: 18 };
    if (l.tx < 0 || l.tx > VW || l.ty < 0 || l.ty > VH || markUnder(boxes, l.tx, l.ty)) continue;
    if (placed.some(p => box.x < p.x + p.w && p.x < box.x + box.w && box.y < p.y + p.h && p.y < box.y + box.h)) continue;
    placed.push(box); l.text = m.words; l.box = box;
  }
  return out;
}
// The words' font, and where the middle of a plate w wide stands for the ring's point x: slid sideways to stay on the screen.
const MARK_FONT = HUD_FONT(700).replace('12px', '13px');
const plateX = (x, w) => clamp(x, w / 2 + 2, VW - w / 2 - 2);
// A plate of dark under words, so they read over any sky.
function markWords(t, x, y, col) {
  ctx.font = MARK_FONT; ctx.textAlign = 'center';
  const w = ctx.measureText(t).width, cx = plateX(x, w + 10); ctx.fillStyle = 'rgba(4,6,14,0.72)'; ctx.fillRect(cx - w / 2 - 5, y - 13, w + 10, 18);
  ctx.fillStyle = col; ctx.fillText(t, cx, y);
}
// The rings, a faint fill for no-go and slow zones, and their words. Called after the Astra veil, so it does not dim them, and before the readouts, which go over them.
function drawMarks(marks = tacMarks()) {
  if (!marks.length) return;
  ctx.save();
  for (const l of markLayout(marks)) {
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
}
// Her line, 40 px under her ship's middle, with how many other marks have one.
function drawTacLine(marks = tacMarks()) {
  const line = tacLine(marks); if (!line) return;
  const me = w2s(P.x, P.y), y = me.y + 40, col = line.red ? '#ff8a7f' : '#f4f4f4';
  ctx.save(); ctx.font = HUD_FONT(800).replace('12px', '16px'); ctx.textAlign = 'left';
  const more = line.more ? `+${line.more} more` : '', w1 = ctx.measureText(line.text).width, w2 = more ? ctx.measureText('  ' + more).width : 0, w = w1 + w2;
  const x = clamp(me.x - w / 2, 14 + 10, Math.max(24, VW - w - 24));
  ctx.fillStyle = 'rgba(8,12,26,0.85)'; ctx.fillRect(x - 10, y - 17, w + 20, 25);
  ctx.fillStyle = col; ctx.fillText(line.text, x, y);
  if (more) { ctx.fillStyle = '#9aa3b5'; ctx.fillText('  ' + more, x + w1, y); }
  ctx.restore(); ctx.textAlign = 'left';
}
