'use strict';
// What the steps of tests/stories/room-at-the-gate.feature need in the page, put there once by
// world.play(scene) (the function's source runs inside the game, next to STORY): STORY.mem.rg.
//   heard          every line the game has told the captain since the scene began, with the ship that said it
//   stage(org,x,y) a trader of an organisation that holds station at (x, y): it keeps the captain's own speed
//                  and has nothing to fly to, so it stays where it is beside her
//   quiet()        no other traffic in the sky, and none coming: a scene's own ships are the only ones about
//   look(e)        what a ship does now, read as the game reads it (mannersOf, which changes nothing)
//   told(e, line)  the times a line was said, by that ship (or by any when e is null)
//   spot(d, near)  a place in open space, or d from the middle of a gate, clear of every port and gate
// Nothing here sets what the game should do: the steps place the captain and the ships, and run real frames.
module.exports = function scene() {
  if (STORY.mem.rg) return;
  const heard = [];
  let who = null;
  const msg0 = window.msg, from0 = window.msgFrom;
  window.msgFrom = function (e, text) { who = e; try { return from0(e, text); } finally { who = null; } };
  window.msg = function (text, ...rest) { heard.push({ text, who }); return msg0(text, ...rest); };
  const rg = STORY.mem.rg = { heard, ships: [], r0: {}, civ: null, target: null, path: null };
  rg.reset = () => { heard.length = 0; rg.ships = []; rg.r0 = {}; rg.civ = null; };
  rg.quiet = () => { F.ents = F.ents.filter(e => rg.ships.includes(e)); F.spawnT = 1e9; };
  rg.stage = (org, x, y, over = {}) => {
    const e = STORY.near(org, 'trader', x - P.x, y - P.y), sp = Math.hypot(P.vx, P.vy), a = sp ? Math.atan2(P.vy, P.vx) : 0;
    e.dest = null; e.wp = { x: e.x + Math.cos(a) * 1e7, y: e.y + Math.sin(a) * 1e7 };
    e.vx = P.vx; e.vy = P.vy; e.vmax = sp / 0.6; e.a = a; // keeps her speed: the ship's own pace is 0.6 of its top speed
    Object.assign(e, over);
    if (rg.r0[e.org] == null) rg.r0[e.org] = rep(e.org);
    rg.ships.push(e); STORY.mem.ship = STORY.mem.ship && rg.ships.length > 1 ? STORY.mem.ship : e;
    rg.quiet();
    return e;
  };
  // d metres from the captain, on a bearing that depends on how many ships are there already
  rg.beside = (org, d, over) => { const a = rg.ships.length * 2.1; return rg.stage(org, P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, over); };
  rg.look = e => {
    const m = e.gone ? null : mannersOf(e);
    return { fac: e.fac, org: e.org, hostile: !!e.hostP, warned: !!e.warned, gone: !!e.gone, now: m && m.now, left: m && m.left, hailed: !!e.hailed,
      waiting: !!m && m.now === 'asks' && m.left != null && !e.hostP && !e.warned, d: Math.hypot(e.x - P.x, e.y - P.y) };
  };
  rg.told = (e, line) => heard.filter(h => h.who && (!e || h.who === e) && h.text.endsWith(line)).length;
  rg.said = (e, kind) => SP[e.fac][kind].reduce((n, line) => n + rg.told(null, line), 0);
  rg.minute = () => { F.ents = []; F.spawnT = 1e9; STORY.frames(3600); };
  // the marks that make close quarters, and the suns' heat
  const marks = () => SYS(G.sys).locs.filter(l => l.type === 'gate' || l.settle);
  const cool = (x, y) => (SYS(G.sys).suns || []).every(u => { const c = sunPos(u, G.day); return Math.hypot(x - c.x, y - c.y) > u.st.r * 1.7 + 600; });
  rg.open = () => {
    for (let r = 3000; r < 400000; r += 500) for (let k = 0; k < 24; k++) {
      const x = Math.cos(k * Math.PI / 12) * r, y = Math.sin(k * Math.PI / 12) * r;
      if (cool(x, y) && marks().every(l => { const p = locPos(l, G.day); return Math.hypot(p.x - x, p.y - y) >= 3300; })) return { x, y };
    }
    throw new Error('no open space in this system');
  };
  // d from the middle of a gate, 3,000 from every port, and 1,100 from every other gate and dock
  rg.byGate = d => {
    const s = SYS(G.sys);
    for (const g of s.locs.filter(l => l.type === 'gate')) {
      const c = locPos(g, G.day);
      for (let k = 0; k < 72; k++) {
        const x = c.x + Math.cos(k * Math.PI / 36) * d, y = c.y + Math.sin(k * Math.PI / 36) * d;
        const clear = s.locs.every(l => { if (l === g) return true; const p = locPos(l, G.day), r = Math.hypot(p.x - x, p.y - y); return l.settle ? r >= 3300 : l.type !== 'gate' || r > 1100; });
        if (clear && cool(x, y)) return { g, x, y };
      }
    }
    throw new Error(`no place ${d} from a gate and clear of every port`);
  };
  // the captain goes to (x, y) and holds still there, with the place she means to stay beside
  rg.hold = (x, y, v) => { P.x = x; P.y = y; P.vx = v ? v.x : 0; P.vy = v ? v.y : 0; };
};
