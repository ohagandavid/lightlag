'use strict';
// Starts the game, saves and loads it, and runs the loop.
const SAVE_KEY = 'lightlag.save.v2'; // v1 saves came from the old fixed 56-star generator
function autosave(loud) {
  if (!G || F.dead) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); if (loud) UI.toast('Game saved.'); }
  catch (e) { if (loud) UI.toast('This browser won\'t keep saves here. Use Export in the menu instead.'); }
}
function applySave(g) {
  if (!g || !g.p || g.v !== 2 || !g.gen) throw new Error('bad save');
  genUniverse(g.gen); G = g; rebuildLinks(G.gates || []);
  const d = { told: {}, hints: {}, taken: {}, expo: {}, scanned: {}, looted: {}, seen: {}, markets: {}, etiqKnown: {}, log: [], route: [], wear: {}, rep: {}, met: {}, gates: [] };
  if (G.grav == null) G.grav = true; if (G.p.wards == null) G.p.wards = 0; if (G.p.craft == null) G.p.craft = HULL[G.p.hull].hangar ? HULL[G.p.hull].hangar[1] : 0; if (!G.p.gatekits) G.p.gatekits = []; if (!G.p.mag) { G.p.mag = {}; G.p.magSize = launcher(G.p.hull).size; }
  for (const k in d) if (G[k] == null) G[k] = d[k];
  G.mode = 'fly'; F.dead = false; F.mutiny = false; F.pod = null; F.msgs = [];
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
  F.msgs = []; F.dead = false; F.mutiny = false; F.pod = null;
  enterSystem(G.sys);
  const p = locPos(st, G.day); P.x = p.x + 200; P.y = p.y; syncP();
  G.p.hands = 1;
  const g = U.gal;
  msg(`Day 0. ${SYS(G.sys).name}, heart of the ${SP.human.polity}. Your Wren Skiff is paid off. Mostly.`, '#9cf', true);
  msg(`A ${GALAGE[g.cfg.age].n.toLowerCase()} ${GALTYPE[g.cfg.type].n.toLowerCase()} galaxy of ${fmtBig(g.N)} stars. Seed ${g.cfg.seed}.`, '#9cf', true);
  msg(`Dock (${keyName('F')}) to trade, find contracts, and hear the news. Press ${keyName('M')} for the gate map, ${keyName('I')} for your ship.`, '#9cf');
  UI.dock(st);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try {
    padTick(dt);
    if (G && U) {
      const paused = UI.open === 'menu' || UI.open === 'ship' || UI.open === 'help' || UI.open === 'intro' || UI.open === 'gate' || UI.open === 'transit';
      if (G.mode === 'fly' && !paused) updateFlight(dt);
      if (G.mode === 'map') drawMap();
      else { drawWorld(); if (G.mode === 'fly') { drawHUD(); drawTransit(); } }
    } else { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH); CAM.x += 0.4; CAM.y += 0.1; drawStars(); }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
UI.intro();
requestAnimationFrame(frame);
