'use strict';
// Loaded after the game by shot.html. Puts the real game into the state named
// by location.hash, draws it, then marks the page: a green square bottom-right
// on success, a red banner with the error on failure (read by check_png.py).
(function () {
  const name = decodeURIComponent(location.hash.slice(1)).split('@')[0];
  const fly = (n = 60) => { for (let i = 0; i < n; i++) updateFlight(1 / 30); };
  const near = (fac, role, dx, dy) => { const e = spawnNPC(fac, role, { x: P.x + dx, y: P.y + dy }); e.x = P.x + dx; e.y = P.y + dy; return e; };
  const dockTab = t => { startNew(424242); G.p.credits = 250000; UI.tab = t; UI.rumors = makeRumors(UI.loc, 3); UI.render(); };
  const alienDock = () => { startNew(424242); ACT.undock(); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP(); const l = U.sys[U.homes.kesh].locs.find(x => x.settle && x.dock && x.owner === 'kesh'); enterSystem(l.sys); G.rep.kesh = 20; F.ents = []; UI.dock(l); return l; };
  const S = {
    intro() { },
    help() { UI.help(); },
    fly() { startNew(424242); ACT.undock(); INPUT.k.KeyW = true; fly(60); INPUT.k = {}; near('kesh', 'trader', -260, 200); near('human', 'patrol', 300, 180); fly(10); },
    combat() { startNew(424242); ACT.undock(); for (let i = 0; i < 3; i++) near('raider', 'raider', 350 + i * 80, -150 + i * 120); INPUT.k.Space = true; F.target = F.ents[0]; fly(45); INPUT.k = {}; },
    belt() { startNew(424242); ACT.undock(); const s = U.sys.find(x => x.belts.length && x.owner === 'human') || U.sys.find(x => x.belts.length); enterSystem(s.id); const r = F.roids[0]; P.x = r.x - 300; P.y = r.y; P.a = 0; INPUT.k.Space = true; fly(50); INPUT.k = {}; },
    planet() { startNew(424242); ACT.undock(); const l = U.sys[G.sys].locs.find(x => x.type === 'planet' && !x.moon && x.radius > 140) || U.sys[G.sys].locs.find(x => x.type === 'planet'); const p = locPos(l, G.day); P.x = p.x + l.radius + 120; P.y = p.y; CAM.z = 0.6; fly(2); },
    cylinder() { startNew(424242); ACT.undock(); const l = U.sys[G.sys].locs.find(x => x.stype === 'oneill') || U.sys[G.sys].locs.find(x => x.settle); const p = locPos(l, G.day); P.x = p.x + 260; P.y = p.y + 120; fly(2); },
    // mid-crossing, frozen in the throat of the gate so the screenshot is stable
    transit() { startNew(424242); ACT.undock(); const g = U.sys[G.sys].locs.find(x => x.type === 'gate'); const p = locPos(g, G.day); P.x = p.x - 150; P.y = p.y; jump(g); fly(Math.ceil(TRANSIT.IN * 30) + 1); F.transit.t = TRANSIT.IN + TRANSIT.TUN * 0.6; transitTick = function () { }; },
    // just out of a gate with "Pause on gate exit" on: the transit summary panel
    gatepause() { startNew(424242); ACT.undock(); G.p.cargo.food = 20; const g = U.sys[G.sys].locs.find(x => x.type === 'gate'); plotRoute(U.homes.kesh); const p = locPos(g, G.day); P.x = p.x - 150; P.y = p.y; GATEPAUSE.on = true; jump(g); fly(Math.ceil((TRANSIT.IN + TRANSIT.TUN + TRANSIT.OUT) * 30) + 2); },
    gate() { startNew(424242); ACT.undock(); const g = U.sys[G.sys].locs.find(x => x.type === 'gate'); const p = locPos(g, G.day); P.x = p.x - 150; P.y = p.y; fly(2); },
    market() { dockTab('market'); ACT.buy('food:6'); },
    cantina() { dockTab('cantina'); },
    jobs() { dockTab('jobs'); const j = boardJobs(UI.loc)[0]; if (j) ACT.accept(j.id); },
    yard() { dockTab('yard'); },
    outfit() { dockTab('outfit'); },
    services() { dockTab('services'); },
    overview() { dockTab('overview'); },
    alien() { alienDock(); UI.tab = 'cantina'; UI.render(); },
    tether() { startNew(424242); ACT.undock(); let l = null; for (const s of U.sys) for (const x of s.locs) if (!l && x.settle && x.dock && x.hazard >= 2) l = x; enterSystem(l.sys); G.rep[l.owner] = 0; F.ents = []; UI.dock(l); UI.tab = 'market'; UI.render(); },
    map() { startNew(424242); ACT.undock(); for (let i = 0; i < 4; i++) { jump(R.pick(U.sys[G.sys].locs.filter(x => x.type === 'gate'))); finishTransit(); } UI.mapOpen(); plotRoute(U.homes.kesh); MAP.sel = U.homes.kesh; UI.mapSide(); },
    console() { startNew(424242); ACT.undock(); UI.ship('ship'); },
    codex() { startNew(424242); ACT.undock(); for (const sp of EMPIRES) G.codex[sp] = 1; G.etiqKnown.vashti = G.etiqKnown.kesh = 1; UI.ship('codex'); },
    news() { startNew(424242); ACT.undock(); UI.ship('news'); },
    land() { startNew(424242); ACT.undock(); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP(); const l = U.sys.flatMap(s => s.locs).find(x => x.type === 'planet' && !x.settle && x.hazard <= 4 && x.hazard >= 2); enterSystem(l.sys); UI.land(l); ACT.expedition(l.id); },
    derelict() { startNew(424242); ACT.undock(); const l = U.sys.flatMap(s => s.locs).find(x => x.type === 'derelict'); enterSystem(l.sys); UI.derelict(l); },
    death() { startNew(424242); ACT.undock(); damage(P, 1e6, { sm: 1, am: 1 }, null); fly(20); UI.death(); },
    menu() { startNew(424242); ACT.undock(); UI.menu(); }
  };
  const mark = (ok, text) => {
    const d = document.createElement('div');
    d.id = ok ? 'shot-ok' : 'shot-err';
    d.style.cssText = ok ? 'position:fixed;right:0;bottom:0;width:10px;height:10px;background:#00ff00;z-index:99999'
      : 'position:fixed;left:0;top:0;right:0;min-height:60px;background:#ff0000;color:#fff;font:14px monospace;white-space:pre-wrap;padding:6px;z-index:99999';
    if (text) d.textContent = text;
    document.body.appendChild(d);
  };
  window.addEventListener('error', e => mark(false, 'Uncaught: ' + e.message + ' @ ' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  try {
    if (!S[name]) throw new Error('unknown scenario: ' + name);
    S[name]();
    if (G && G.mode === 'map') drawMap(); else if (G) { drawWorld(); if (G.mode === 'fly') { drawHUD(); drawTransit(); } }
    // run a few real frames too, so the live loop is exercised
    window.__frames = 0; const tick = () => { window.__frames++; if (window.__frames < 5) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    mark(true);
  } catch (e) { mark(false, name + ': ' + e.stack); }
})();
