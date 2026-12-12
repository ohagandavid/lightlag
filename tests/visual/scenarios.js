'use strict';
// Loaded after the game by shot.html. Puts the real game into the state named
// by location.hash, draws it, then marks the page: a green square bottom-right
// on success, a red banner with the error on failure (read by check_png.py).
(function () {
  const name = decodeURIComponent(location.hash.slice(1)).split('@')[0];
  const fly = (n = 60) => { for (let i = 0; i < n; i++) updateFlight(1 / 30); };
  const near = (fac, role, dx, dy) => { const e = spawnNPC(fac, role, { x: P.x + dx, y: P.y + dy }); e.x = P.x + dx; e.y = P.y + dy; return e; };
  const dockTab = t => { startNew(424242); G.p.credits = 250000; UI.tab = t; UI.rumors = makeRumors(UI.loc, 3); UI.render(); };
  const alienDock = () => { startNew(424242); ACT.undock(); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP(); const l = SYS(U.homes.kesh).locs.find(x => x.settle && x.dock && x.owner === 'kesh'); enterSystem(l.sys); G.rep.kesh = 20; F.ents = []; UI.dock(l); return l; };
  const S = {
    intro() { },
    help() { UI.help(); },
    fly() { startNew(424242); ACT.undock(); INPUT.k.KeyW = true; fly(60); INPUT.k = {}; near('kesh', 'trader', -260, 200); near('human', 'patrol', 300, 180); fly(10); },
    combat() { startNew(424242); ACT.undock(); for (let i = 0; i < 3; i++) near('raider', 'raider', 350 + i * 80, -150 + i * 120); INPUT.k.Space = true; F.target = F.ents[0]; fly(45); INPUT.k = {}; },
    belt() { startNew(424242); ACT.undock(); const ns = nearSystems(4, 100), s = ns.find(x => x.belts.length && x.owner === 'human') || ns.find(x => x.belts.length); enterSystem(s.id); const r = F.roids[0]; P.x = r.x - 300; P.y = r.y; P.a = 0; INPUT.k.Space = true; fly(50); INPUT.k = {}; },
    planet() { startNew(424242); ACT.undock(); const l = SYS(G.sys).locs.find(x => x.type === 'planet' && !x.moon && x.radius > 140) || SYS(G.sys).locs.find(x => x.type === 'planet'); const p = locPos(l, G.day); P.x = p.x + l.radius + 120; P.y = p.y; CAM.z = 0.6; fly(2); },
    cylinder() { startNew(424242); ACT.undock(); const l = SYS(G.sys).locs.find(x => x.stype === 'oneill') || SYS(G.sys).locs.find(x => x.settle); const p = locPos(l, G.day); P.x = p.x + 260; P.y = p.y + 120; fly(2); },
    // mid-crossing, frozen in the throat of the gate so the screenshot is stable
    transit() { startNew(424242); ACT.undock(); const g = SYS(G.sys).locs.find(x => x.type === 'gate'); const p = locPos(g, G.day); P.x = p.x - 150; P.y = p.y; G.p.wards = 3; jump(g, g.links[0]); fly(Math.ceil(TRANSIT.IN * 30) + 1); F.transit.t = TRANSIT.IN + TRANSIT.TUN * 0.6; transitTick = function () { }; },
    gate() { startNew(424242); ACT.undock(); const g = SYS(G.sys).locs.find(x => x.type === 'gate'); const p = locPos(g, G.day); P.x = p.x - 260; P.y = p.y + 60; fly(2); },
    greatgate() { startNew({ seed: 3, stars: 1e5 }); ACT.undock(); G.p.wards = 3; let s = null; for (const x of nearSystems(12, 800)) if (!s && x.locs.some(l => l.type === 'gate' && l.cls === 3)) s = x; if (!s) for (const x of nearSystems(12, 800)) if (!s && x.locs.some(l => l.type === 'gate' && l.links.length > 1)) s = x; enterSystem(s.id); F.ents = []; const g = s.locs.find(l => l.type === 'gate' && l.links.length > 1); const p = locPos(g, G.day); P.x = p.x - 420; P.y = p.y + 80; CAM.z = 0.7; fly(2); jump(g); },
    nograv() { startNew(424242); ACT.undock(); G.grav = false; const g = SYS(G.sys).locs.find(x => x.type === 'gate'); const p = locPos(g, G.day); P.x = p.x - 260; P.y = p.y + 60; fly(2); },
    rogue() { startNew(424242); ACT.undock(); let s = null; for (const x of nearSystems(14, 2000)) if (!s && x.rogue) s = x; enterSystem(s.id); F.ents = []; const l = s.locs.find(x => x.type === 'planet'); const p = locPos(l, G.day); P.x = p.x + l.radius + 200; P.y = p.y; CAM.z = 0.8; fly(2); },
    market() { dockTab('market'); ACT.buy('food:6'); },
    cantina() { dockTab('cantina'); },
    jobs() { dockTab('jobs'); const j = boardJobs(UI.loc)[0]; if (j) ACT.accept(j.id); },
    yard() { dockTab('yard'); },
    outfit() { dockTab('outfit'); },
    services() { dockTab('services'); },
    overview() { dockTab('overview'); },
    alien() { alienDock(); UI.tab = 'cantina'; UI.render(); },
    tether() { startNew(424242); ACT.undock(); let l = null; for (const s of nearSystems(8, 300)) for (const x of s.locs) if (!l && x.settle && x.dock && x.hazard >= 2) l = x; enterSystem(l.sys); G.rep[l.owner] = 0; F.ents = []; UI.dock(l); UI.tab = 'market'; UI.render(); },
    map() { startNew(424242); ACT.undock(); G.p.wards = 99; for (let i = 0; i < 4; i++) { const g = R.pick(SYS(G.sys).locs.filter(x => x.type === 'gate')); jump(g, R.pick(g.links)); finishTransit(); } UI.mapOpen(); plotRoute(U.homes.kesh); MAP.sel = U.homes.kesh; UI.mapSide(); },
    galaxy() { startNew(424242); ACT.undock(); UI.mapOpen(); MAP.u = 0; MAP.pitch = 0.9; UI.mapSide(); },
    zoom() { startNew(424242); ACT.undock(); UI.mapOpen(); MAP.u = 0.55; MAP.pitch = 0.9; UI.mapSide(); },
    worldgen() { UI.worldgen(); ACT.wgset('type:barred'); ACT.wgstars('12'); },
    worldgen2() { UI.worldgen(); ACT.wgset('type:elliptical'); ACT.wgset('age:ancient'); ACT.wgstars('4'); },
    primitive() { startNew(424242); ACT.undock(); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP(); let l = null; for (const s of nearSystems(14, 2000)) for (const x of s.locs) if (!l && x.primitive) l = x; enterSystem(l.sys); F.ents = []; UI.land(l); },
    console() { startNew(424242); ACT.undock(); UI.ship('ship'); },
    codex() { startNew(424242); ACT.undock(); for (const sp of EMPIRES) G.codex[sp] = 1; G.etiqKnown.vashti = G.etiqKnown.kesh = 1; UI.ship('codex'); },
    news() { startNew(424242); ACT.undock(); UI.ship('news'); },
    land() { startNew(424242); ACT.undock(); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP(); const l = nearSystems(8, 300).flatMap(s => s.locs).find(x => x.type === 'planet' && !x.settle && !x.primitive && x.hazard <= 4 && x.hazard >= 2); enterSystem(l.sys); UI.land(l); ACT.expedition(l.id); },
    derelict() { startNew(424242); ACT.undock(); const l = nearSystems(8, 300).flatMap(s => s.locs).find(x => x.type === 'derelict'); enterSystem(l.sys); UI.derelict(l); },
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
