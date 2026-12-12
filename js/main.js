'use strict';
// ================= audio =================
const AUDIO = { ctx: null, muted: false };
try { AUDIO.muted = !!localStorage.getItem('lightlag.mute'); } catch (e) { }
function initAudio() { if (AUDIO.ctx) return; try { AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
const SFX = {
  zap: [900, 260, 0.07, 'square', 0.025], ezap: [520, 180, 0.08, 'sawtooth', 0.012], thud: [140, 40, 0.14, 'triangle', 0.08],
  missile: [260, 700, 0.3, 'sawtooth', 0.03], pick: [700, 1300, 0.08, 'sine', 0.05], cash: [660, 1320, 0.18, 'triangle', 0.05],
  jump: [180, 1800, 0.7, 'sine', 0.08], hail: [520, 780, 0.18, 'sine', 0.05], scan: [1200, 1900, 0.35, 'sine', 0.025],
  alarm: [760, 480, 0.45, 'square', 0.035], dock: [300, 600, 0.3, 'triangle', 0.05],
  boom: 'n0.7', hit: 'n0.08', crack: 'n0.2'
};
const sfxLast = {};
function sfx(name) {
  const a = AUDIO.ctx; if (!a || AUDIO.muted) return;
  const now = a.currentTime; if (sfxLast[name] && now - sfxLast[name] < 0.04) return; sfxLast[name] = now;
  const d = SFX[name]; if (!d) return;
  const g = a.createGain(); g.connect(a.destination);
  if (typeof d === 'string') {
    const dur = parseFloat(d.slice(1)), n = a.createBufferSource(), b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2);
    n.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'boom' ? 700 : 2500;
    g.gain.value = name === 'boom' ? 0.25 : 0.1; n.connect(f); f.connect(g); n.start(); return;
  }
  const [f0, f1, dur, type, vol] = d, o = a.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + dur);
  g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g); o.start(now); o.stop(now + dur + 0.02);
}

// ================= save / load =================
const SAVE_KEY = 'lightlag.save.v2'; // v1 saves came from the old fixed 56-star generator
function autosave(loud) {
  if (!G || F.dead) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); if (loud) UI.toast('Game saved.'); }
  catch (e) { if (loud) UI.toast('This browser won\'t keep saves here. Use Export in the menu instead.'); }
}
function applySave(g) {
  if (!g || !g.p || g.v !== 2 || !g.gen) throw new Error('bad save');
  genUniverse(g.gen); G = g;
  const d = { told: {}, hints: {}, taken: {}, expo: {}, scanned: {}, looted: {}, seen: {}, markets: {}, etiqKnown: {}, log: [], route: [], wear: {}, rep: {} };
  if (G.grav == null) G.grav = true; if (G.p.wards == null) G.p.wards = 0;
  for (const k in d) if (G[k] == null) G[k] = d[k];
  G.mode = 'fly'; F.dead = false; F.msgs = [];
  const x = G.p.x, y = G.p.y, a = G.p.a;
  enterSystem(G.sys);
  G.p.x = x; G.p.y = y; G.p.a = a; G.p.vx = 0; G.p.vy = 0; G.p.cd = [];
  syncP();
  msg(`Welcome back, captain. Day ${G.day.toFixed(1)}, ${SYS(G.sys).name}.`, '#9cf');
}
function loadGame() {
  try { const t = localStorage.getItem(SAVE_KEY); if (!t) return false; applySave(JSON.parse(t)); return true; }
  catch (e) { UI.toast('Could not load the save.'); return false; }
}
function startNew(cfgOrSeed) {
  const st = newGame(cfgOrSeed);
  UI.close();
  F.msgs = []; F.dead = false;
  enterSystem(G.sys);
  const p = locPos(st, G.day); P.x = p.x + 200; P.y = p.y; syncP();
  G.p.hands = 1;
  const g = U.gal;
  msg(`Day 0. ${SYS(G.sys).name}, heart of the ${SP.human.polity}. Your Wren Skiff is paid off. Mostly.`, '#9cf', true);
  msg(`A ${GALAGE[g.cfg.age].n.toLowerCase()} ${GALTYPE[g.cfg.type].n.toLowerCase()} galaxy of ${fmtBig(g.N)} stars. Seed ${g.cfg.seed}.`, '#9cf', true);
  msg('Dock (E) to trade, find contracts, and hear the news. Press M for the gate map, I for your ship.', '#9cf');
  UI.dock(st);
}

// ================= input =================
const INPUT = { k: {}, mx: null, my: null, mdown: false, mouseAim: false };
addEventListener('keydown', e => {
  initAudio();
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!G) return;
  if (F.transit) { INPUT.k = {}; return; } // nothing to steer inside a gate; it takes two seconds
  if (e.code === 'Escape') {
    if (UI.open === 'dock') return ACT.undock();
    if (UI.open === 'land') return ACT.leave();
    if (UI.open === 'death' || UI.open === 'intro') return;
    if (G.mode === 'map') return UI.mapClose();
    if (UI.open) return UI.close();
    return UI.menu();
  }
  if (UI.open === 'dock' && /^Digit[1-7]$/.test(e.code)) { const b = $panel.querySelectorAll('.tabs button')[+e.code.slice(5) - 1]; if (b) b.click(); return; }
  if (e.code === 'KeyM' && !UI.open) { G.mode === 'map' ? UI.mapClose() : (G.mode === 'fly' && UI.mapOpen()); return; }
  if (G.mode === 'map' && !UI.open) {
    if (e.code === 'Tab') { MAP.view = MAP.view === 'local' ? 'galaxy' : 'local'; MAP.zoom = 1; UI.mapSide(); }
    const rot = { ArrowLeft: [-0.12, 0], KeyA: [-0.12, 0], ArrowRight: [0.12, 0], KeyD: [0.12, 0], ArrowUp: [0, -0.08], KeyW: [0, -0.08], ArrowDown: [0, 0.08], KeyS: [0, 0.08] }[e.code];
    if (rot) { MAP.yaw += rot[0]; MAP.pitch = clamp(MAP.pitch + rot[1], 0, Math.PI / 2); }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') MAP.zoom = clamp(MAP.zoom * 1.2, 0.3, 12);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') MAP.zoom = clamp(MAP.zoom / 1.2, 0.3, 12);
    return;
  }
  if (e.code === 'KeyI' && (G.mode === 'fly' || UI.open === 'ship')) { UI.open === 'ship' ? UI.close() : UI.ship('ship'); return; }
  if (UI.open || G.mode !== 'fly' || F.dead) { INPUT.k = {}; return; }
  INPUT.k[e.code] = true;
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyE': interact(); break;
    case 'KeyJ': { const l = nearestInteract(); if (l && l.type === 'gate') jump(l); else msg('No gate in range.', '#889'); break; }
    case 'KeyH': hail(); break;
    case 'KeyG': G.grav = !G.grav; msg(G.grav ? 'Gravitic assist on: gates marked.' : 'Gravitic assist off. Good luck finding the gates.', '#9cf'); break;
    case 'KeyC': scanStart(); break;
    case 'Tab': cycleTarget(false); break;
    case 'KeyR': cycleTarget(true); break;
    case 'KeyN': cycleNav(); break;
    case 'KeyZ': if (F.nav) { F.auto = !F.auto; msg(F.auto ? `Autopilot: ${locName(F.nav)}` : 'Autopilot off.', '#9cf'); } else msg('Set a nav target first (N, or plot a route on the map).', '#889'); break;
    case 'KeyV': INPUT.mouseAim = !INPUT.mouseAim; msg(INPUT.mouseAim ? 'Mouse aim on: the ship turns toward the cursor.' : 'Mouse aim off.', '#9cf'); break;
    case 'Equal': case 'NumpadAdd': CAM.z = clamp(CAM.z * 1.15, 0.2, 1.6); break;
    case 'Minus': case 'NumpadSubtract': CAM.z = clamp(CAM.z / 1.15, 0.2, 1.6); break;
  }
});
addEventListener('keyup', e => { INPUT.k[e.code] = false; });
addEventListener('blur', () => { INPUT.k = {}; INPUT.mdown = false; });
cv.addEventListener('mousemove', e => {
  INPUT.mx = e.clientX; INPUT.my = e.clientY;
  if (G && G.mode === 'map') {
    const d = MAP.drag;
    if (d) { const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true; MAP.yaw = d.yaw + dx * 0.008; MAP.pitch = clamp(d.pitch + dy * 0.006, 0, Math.PI / 2); }
    else MAP.hover = mapPick(e.clientX, e.clientY);
  }
});
cv.addEventListener('mousedown', e => {
  initAudio();
  if (!G) return;
  if (G.mode === 'map') { MAP.drag = { x: e.clientX, y: e.clientY, yaw: MAP.yaw, pitch: MAP.pitch, moved: false }; return; }
  if (e.button === 0 && G.mode === 'fly' && !UI.open) INPUT.mdown = true;
});
addEventListener('mouseup', e => {
  INPUT.mdown = false;
  if (G && G.mode === 'map' && MAP.drag) { const d = MAP.drag; MAP.drag = null; if (!d.moved && MAP.view === 'local') { const s = mapPick(e.clientX, e.clientY); if (s != null) { MAP.sel = s; UI.mapSide(); } } }
});
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  if (G && G.mode === 'fly') { CAM.z = clamp(CAM.z * (e.deltaY > 0 ? 0.9 : 1.1), 0.2, 1.6); e.preventDefault(); }
  else if (G && G.mode === 'map') { MAP.zoom = clamp(MAP.zoom * (e.deltaY > 0 ? 0.88 : 1.14), 0.3, 12); e.preventDefault(); }
}, { passive: false });

// ================= loop =================
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
    if (G && U) {
      const paused = UI.open === 'menu' || UI.open === 'ship' || UI.open === 'help' || UI.open === 'intro' || UI.open === 'gate';
      if (G.mode === 'fly' && !paused) updateFlight(dt);
      if (G.mode === 'map') drawMap();
      else { drawWorld(); if (G.mode === 'fly') { drawHUD(); drawTransit(); } }
    } else { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH); CAM.x += 0.4; CAM.y += 0.1; drawStars(); }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
UI.intro();
requestAnimationFrame(frame);
