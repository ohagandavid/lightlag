'use strict';
// GUI: the gate map, drawn.
// A round length of light-years, close to the target length in ly.
function niceLy(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 2 ? 1 : f < 5 ? 2 : 5) * p; }
// Orange-style crosshair mark, used for the galactic core.
function mapCross(x, y, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 15, y); ctx.moveTo(x, y - 15); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 15); ctx.stroke();
}
// Edge arrow pointing at an off-screen map point. The arrow is kept inside the part of the map the side panel
// leaves clear (mapEdgeAt, js/gui/map/arrows.js). Returns false if the point is inside it (the caller then draws it in place).
function mapEdge(sx, sy, col, label, cross = false) {
  const e = cross ? mapCoreAt({ x: sx, y: sy }) : mapEdgeAt(sx, sy); if (!e) return false;
  ctx.fillStyle = col;
  if (cross) mapCross(e.x, e.y, col); else { poly([[1, 0], [-0.6, 0.6], [-0.6, -0.6]], e.x, e.y, e.a, 10); ctx.fill(); }
  if (label) { // label set inward from the marker, so it stays on screen
    ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif';
    ctx.textAlign = e.align; ctx.fillText(label, e.lx, e.ly);
  }
  return true;
}
// Gate links: degraded ones by condition (red, orange); the rest by gate class, so the dense
// core's great gates (class 3, violet) stand out. The stars of a multiple-star group hang off
// their host star on dotted spokes.
function mapLinkStyle(e, c, local) {
  if (local) return { col: 'rgba(201,182,255,0.4)', w: 1, dash: [2, 3] };
  if (c <= 0.02) return { col: 'rgba(90,90,100,0.3)', w: 1, dash: [3, 4] };
  if (c < 0.3) return { col: 'rgba(255,106,90,0.6)', w: 1.2, dash: [4, 4] };
  if (c < 0.55) return { col: 'rgba(255,179,90,0.5)', w: 1.2, dash: [] };
  if (e.cls === 3) return { col: 'rgba(201,182,255,0.7)', w: 2.4, dash: [] };
  if (e.cls === 2) return { col: 'rgba(150,160,200,0.38)', w: 1.4, dash: [] };
  return { col: 'rgba(150,160,200,0.2)', w: 1, dash: [] };
}
let mapHaze;
function drawMap() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH);
  if (astra) {
    ctx.save(); ctx.globalAlpha = 0.24;
    ctx.drawImage(astraTexture('gas', 896, 576, astraNebula), 0, 0, VW, VH);
    ctx.restore();
  }
  UI.mapViewButton();
  // a glide either way starts from the whole gate network, so any extra zoom eases off with it
  if (MAP.goal != null) { MAP.u += (MAP.goal - MAP.u) * 0.12; MAP.zoom = 1 + (MAP.zoom - 1) * 0.8; if (Math.abs(MAP.goal - MAP.u) < 0.003) { MAP.u = MAP.goal; MAP.zoom = 1; MAP.goal = null; } }
  const D = mapData();
  MAP.zoom = clamp(MAP.zoom, 1, mapZoomMax(D)); // a new system may have nearer neighbours
  const t = mapXf(), o = stub(G.sys), k = mapK(t, D);
  const P3 = p => proj3(p.x - o.x, p.y - o.y, p.z - o.z, k, t.cx, t.cy);
  const cloudA = 1 - mapSmooth((MAP.u - 0.5) / 0.4), netA = mapSmooth((MAP.u - 0.3) / 0.4);
  MAP.proj = [];
  // the galaxy: its stars, the empires' homeworlds, and the core it turns about
  if (cloudA > 0.01) {
    ctx.save();
    if (astra) {
      // A small, soft image of the projected stars builds up light along the spiral arms.
      const haze = mapHaze || (mapHaze = document.createElement('canvas'));
      const w = Math.ceil(VW / 8), h = Math.ceil(VH / 8);
      if (haze.width !== w || haze.height !== h) { haze.width = w; haze.height = h; }
      const g = haze.getContext('2d');
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      for (const p of U.galPts) if (p.b > 0.45) {
        const q = P3(p); g.fillStyle = p.c; g.globalAlpha = p.b * 0.038;
        g.fillRect(q.x / 8 - 0.8, q.y / 8 - 0.8, 1.6, 1.6);
      }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = cloudA * 0.54;
      ctx.drawImage(haze, 0, 0, w * 8, h * 8);
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const p of U.galPts) {
      const q = P3(p);
      ctx.globalAlpha = p.b * 0.55 * cloudA; ctx.fillStyle = p.c; ctx.fillRect(q.x, q.y, 1.3, 1.3);
    }
    ctx.restore();
    for (const o of U.pinned) if (o.kind === 'empire' && G.codex[o.id]) { const q = P3(stub(o.cap)); ctx.globalAlpha = cloudA; ctx.fillStyle = o.color; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
    ctx.globalAlpha = 1;
  }
  // the core's glow, under everything else; its crosshair is drawn last, further down
  const C = P3({ x: 0, y: 0, z: 0 }), coreLy = dist3(o, { x: 0, y: 0, z: 0 }), gl = Math.max(6, U.gal.R * 0.07 * k);
  if (cloudA > 0.01) { const g = ctx.createRadialGradient(C.x, C.y, 0, C.x, C.y, gl * 2.2); g.addColorStop(0, `rgba(255,220,170,${0.5 * cloudA})`); g.addColorStop(1, 'rgba(255,200,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(C.x, C.y, gl * 2.2, 0, TAU); ctx.fill(); }
  // visited systems: always visible, so the explored patch shows against the whole galaxy
  ctx.globalAlpha = 1; ctx.fillStyle = '#7ff6ff';
  const far = [];
  for (const v of Object.keys(G.visited)) { const q = P3(stub(v)); ctx.fillRect(q.x - 1, q.y - 1, 2, 2); if (!D.set.has(v)) { q.id = v; far.push(q); } }
  // your network's own extent, as a halo, so it shows even when too small to draw node by node
  const halo = Math.max(8, Math.min(D.maxD * k, 400));
  if (netA < 0.99) { const g = ctx.createRadialGradient(t.cx, t.cy, 0, t.cx, t.cy, halo); g.addColorStop(0, `rgba(201,182,255,${0.45 * (1 - netA)})`); g.addColorStop(1, 'rgba(201,182,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.cx, t.cy, halo, 0, TAU); ctx.fill(); }
  // the gate network
  if (netA > 0.01) {
    for (const f of D.field) { const p = P3(f); ctx.globalAlpha = f.b * netA; ctx.fillStyle = '#c8d2ee'; ctx.fillRect(p.x, p.y, 1.2, 1.2); }
    const pts = new Map(); for (const id of D.nodes) { const s = stub(id), p = P3(s); p.id = id; p.s = s; pts.set(id, p); }
    ctx.globalAlpha = netA;
    for (const id of D.nodes) for (const e of links(id)) {
      if (e.to < id || !D.set.has(e.to)) continue;
      // a multiple-star group: a dotted spoke from each star to its host star, not every crawl
      if (e.crawl && !(id === e.hub || e.to === e.hub)) continue;
      const a = pts.get(id), b = pts.get(e.to), known = D.near.has(id) || D.near.has(e.to), st = mapLinkStyle(e, known ? linkCond(e.key) : 1, e.local);
      ctx.strokeStyle = st.col; ctx.lineWidth = st.w; ctx.setLineDash(st.dash);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    if (G.route.length) { ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 3; ctx.beginPath(); let p = pts.get(G.sys); ctx.moveTo(p.x, p.y); for (const id of G.route) { const q = pts.get(id); if (!q) break; ctx.lineTo(q.x, q.y); } ctx.stroke(); }
    const marks = UI.mapMarks(), jobSys = new Set(marks.solid), offerSys = new Set(marks.dotted), stopSys = new Set(marks.stops);
    const evSys = new Set(G.events.filter(e => G.known[e.id] != null && (evtActive(e) || e.type === 'war')).map(e => e.sys));
    const order = [...pts.values()].sort((a, b) => a.d - b.d), depthK = 1 / (D.maxD * 2);
    ctx.textAlign = 'center';
    for (const p of order) {
      const id = p.id, vis = G.visited[id] != null, near = D.near.has(id), pol = polOf(id), f = clamp(0.75 + p.d * depthK, 0.4, 1.2);
      // drop-line to your plane shows height above or below it
      const base = proj3(p.s.x - o.x, p.s.y - o.y, 0, k, t.cx, t.cy);
      ctx.globalAlpha = netA; ctx.strokeStyle = 'rgba(120,140,190,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(base.x, base.y); ctx.stroke();
      const col = pol.owner && (vis || near) ? orgColor(pol.owner) : '#8d95a8';
      if (pol.owner && (vis || near)) { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16 * f); g.addColorStop(0, col + '40'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = netA; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 16 * f, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = clamp(f, 0.35, 1) * netA; ctx.fillStyle = vis ? col : '#05060d'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      const r0 = (pol.status === 'core' && (vis || near) ? 6 : 4.2) * f;
      if (p.s.rogue) { poly([[1, 0], [0, 1], [-1, 0], [0, -1]], p.x, p.y, 0, r0); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, r0, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.globalAlpha = netA;
      if (evSys.has(id)) { ctx.fillStyle = '#ffcf5a'; ctx.font = '800 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillText('!', p.x + 9, p.y - 5); }
      if (stopSys.has(id)) { ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 8 * f + 2, 0, TAU); ctx.stroke(); }
      if (jobSys.has(id)) { ctx.strokeStyle = '#ffe28a'; poly([[1, 0], [0, 1], [-1, 0], [0, -1]], p.x, p.y, 0, 10); ctx.stroke(); }
      if (offerSys.has(id)) { ctx.strokeStyle = '#ffe28a'; ctx.setLineDash([3, 3]); poly([[1, 0], [0, 1], [-1, 0], [0, -1]], p.x, p.y, 0, 14); ctx.stroke(); ctx.setLineDash([]); }
      if (vis && SYS(id).locs.some(l => G.hints[l.id] && G.looted[l.id] == null)) { ctx.fillStyle = '#bbb'; ctx.fillRect(p.x - 12, p.y + 4, 4, 4); }
      if (id === G.sys) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 10 + 3 * Math.sin(performance.now() / 300), 0, TAU); ctx.stroke(); }
      if (MAP.sel === id || MAP.hover === id) { ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, TAU); ctx.stroke(); }
      p.label = '';
      if (netA > 0.5) MAP.proj.push(p);
    }
    ctx.globalAlpha = 1;
    mapExtraDots(P3, D, far, netA);
  }
  // you, at the centre, while the galaxy is in view
  if (netA < 0.6) { const pulse = 10 + 4 * Math.sin(performance.now() / 300); ctx.globalAlpha = 1 - netA; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(t.cx, t.cy, pulse, 0, TAU); ctx.moveTo(t.cx - 22, t.cy); ctx.lineTo(t.cx - 6, t.cy); ctx.moveTo(t.cx + 6, t.cy); ctx.lineTo(t.cx + 22, t.cy); ctx.stroke(); ctx.globalAlpha = 1; }
  // The galactic core, marked in both views, in front of your own system or behind it: an orange
  // crosshair on its true spot when on screen, otherwise on the map's edge in its direction.
  // Drawn after the gate network, so no system or link covers it.
  const coreTxt = `Galactic core · ${fmt(coreLy)} ly away`, pa = 0.75 + 0.2 * Math.sin(performance.now() / 400), mk = `rgba(255,150,50,${pa})`;
  const head = MAP.u > 0.5 ? ['Gate network', mapSay(`${D.nodes.length} gated systems within ${MAP_HOPS} jumps. Drag or use [←] [→] [↑] [↓] to turn, [Q]/[E] to roll, [Home] to level. Click a system. [Wheel] zooms.`, `${D.nodes.length} gated systems within ${MAP_HOPS} jumps. Drag or use [←] [→] [↑] [↓] to turn, [Q]/[E] to roll, [Home] to level.`, `${D.nodes.length} gated systems within ${MAP_HOPS} jumps. Drag to turn.`), mapSay('Violet lines: great gates. Dotted spokes: stars sharing one map, a crawl apart. Orange and red: degraded links.', 'Violet: great gates. Dotted: crawl. Orange, red: worn.'), UI.mapFrom && !PORT.tether ? 'Dotted diamonds: offers on this port\'s board.' : null] : headGalaxy(coreLy);
  const lines = mapHeadLines(head); MAP.help = lines.map(l => l.s); MAP.heading = mapHeadBox(head, lines); MAP.core = mapCoreBox(C, coreTxt);
  ctx.globalAlpha = 1; ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif';
  if (!mapEdge(C.x, C.y, mk, coreTxt, true)) {
    if (astra) {
      const width = ctx.measureText(coreTxt).width + 12;
      ctx.fillStyle = '#060914dd'; ctx.fillRect(C.x - width / 2, C.y + 16, width, 17);
      astraGlow(C.x, C.y, 19, '#19152e', 0.88);
    }
    mapCross(C.x, C.y, mk);
    ctx.fillStyle = 'rgba(255,190,120,0.95)'; ctx.textAlign = 'center'; ctx.fillText(coreTxt, C.x, C.y + 28);
  }
  // scale bar, about 110 px long
  const ly = niceLy(110 / k), w = ly * k, foot = mapClear().y + mapClear().h;
  ctx.globalAlpha = 1; ctx.strokeStyle = '#9aa3b5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(24, foot - 30); ctx.lineTo(24 + w, foot - 30); ctx.stroke();
  ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#9aa3b5'; const sl = `${fmt(ly)} light-years`; ctx.fillText(sl, 24, foot - 38);
  MAP.scale = { x: 22, y: foot - 51, w: Math.max(w, mapTextW(ctx.font, sl)) + 4, h: 23 }; // the words and the bar, for the arrows to keep clear of
  const keep = [MAP.heading, MAP.core.box, MAP.scale];
  mapNameKinds();
  mapDrawNames(1, 3, keep, netA); // the names she must have, then the arrows clear of them, then every other name clear of both
  mapDrawArrows(P3);
  mapDrawNames(4, 7, [...keep, ...MAP.proj.filter(p => p.box).map(p => p.box), ...MAP.arrows.flatMap(a => [a.mark, a.box])], netA);
  mapTitle(head[0], lines, head.ink);
}
function headGalaxy(coreLy) {
  const g = U.gal, total = gatedTotal(), seen = Math.max(1, Object.keys(G.visited).length);
  const h = [`${GALTYPE[g.cfg.type].name} galaxy · ${fmtBig(g.N)} stars`,
    mapSay(`About ${fmtBig(total)} gated systems. You have visited ${seen}: one in ${fmtBig(total / seen)}.`, `About ${fmtBig(total)} gated systems. Visited: ${seen}.`),
    mapSay(`About ${fmt(g.R * 2)} light-years across, and you are ${fmt(coreLy)} ly from its core.`, `${fmt(g.R * 2)} ly across. You are ${fmt(coreLy)} ly from its core.`), 'Drag to turn about your own system.'];
  h.ink = ['', '#9aa3b5', 'rgba(201,182,255,0.75)', 'rgba(201,182,255,0.75)'];
  return h;
}
function mapTitle(title, lines, ink = ['', '#9aa3b5', 'rgba(201,182,255,0.75)', 'rgba(255,226,138,0.9)']) {
  ctx.textAlign = 'left'; ctx.font = '800 22px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = '#eef3ff'; ctx.fillText(title, 20, 34);
  ctx.font = MAP_HELP;
  const w = mapClear().w - 40;
  for (const l of lines) { ctx.fillStyle = ink[l.i]; wrapClip(l.s, 20, l.y, w); }
}
