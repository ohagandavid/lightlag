'use strict';
// What the tests of tests/stories/room-at-the-gate.feature set their scenes with, run inside the
// game (a part of it, or the whole page): GATE.civ() makes an organisation of a people with a
// standing, GATE.ship() a ship of it that holds station beside the captain, GATE.step() flies
// the world on a tenth of a second at a time with the captain and those ships held where they
// are, and GATE.said() is every line the captain has been told since GATE.begin().
// A ship that "holds station" keeps its place, with nothing to fly to and its guns quiet.
const GATE_KIT = `const GATE = (() => {
  const seen = new Set(), heard = [];
  const held = () => F.ents.filter(e => e.held);
  const G8 = {
    begin() { seen.clear(); heard.length = 0; if (typeof KIT !== 'undefined' && KIT.fresh) KIT.fresh(); P.st.xlat = 0; R.f = () => 0.999; R.chance = p => 0.999 < p; },
    civ(id, sp, standing) {
      regOrg({ id, kind: 'empire', name: 'Test ' + id, sp, law: 'N', moral: 'N', reach: 10, x: 0, y: 0, z: 0, cap: U.start, size: 'empire', color: '#888888', desc: '' });
      if (standing != null) G.rep[id] = standing;
      return id;
    },
    // a trader of the organisation, d metres off the bow, holding station
    ship(org, d, over = {}) {
      const h = HULL.kestrel, e = Object.assign({ kind: 'npc', fac: ORG(org).sp, org, role: 'trader', h, name: 'Test ship', size: h.size,
        x: P.x + d, y: P.y, vx: 0, vy: 0, a: 0, armor: 100, shield: 0, maxArmor: 100, maxShield: 0, acc: h.acc, turn: h.turn, vmax: 0,
        cd: 1e9, think: 9, offT: 0, weapon: 'pulse', cargo: null, wp: { x: P.x + 9e4, y: P.y } }, over);
      e.held = { x: e.x, y: e.y }; F.ents.push(e); return e;
    },
    // d metres from the captain, on her bow
    at(e, d) { e.x = e.held.x = P.x + d; e.y = e.held.y = P.y; },
    // the captain goes to (x, y), and every ship that holds station goes with her
    go(x, y) { const dx = x - P.x, dy = y - P.y; P.x = x; P.y = y; for (const e of held()) { e.x += dx; e.y += dy; e.held.x += dx; e.held.y += dy; } },
    // far from every port and gate of the system: open space
    deep() { let far = 0; for (const l of SYS(G.sys).locs) { const p = locPos(l, G.day); far = Math.max(far, hyp(p.x, p.y) + (l.radius || 0)); } G8.go(far + 4000, 0); },
    // open space, and past her first 10 seconds in the system
    open() { G8.deep(); G8.step(11); },
    // a point d metres from the middle of l with nothing else of the system's gates and docks within 1,100
    spot(l, d) {
      // the sky moves a little in a step, and the code may read it before or after: the place is d from l, within 0.3, either way
      const p = locPos(l, G.day), p2 = locPos(l, G.day + 0.1 / DAY_SEC), others = SYS(G.sys).locs.filter(o => o !== l && (o.type === 'gate' || (o.settle && o.dock)));
      for (let k = 0; k < 360; k++) {
        const a = k * Math.PI / 180, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (Math.abs(hyp(p2.x - x, p2.y - y) - d) > 0.3) continue;
        if (others.every(o => { const q = locPos(o, G.day); return hyp(q.x - x, q.y - y) > 1100; })) return { x, y };
      }
      throw new Error('no clear place ' + d + ' from ' + l.id);
    },
    // sec seconds of flight, with the sky held where it is
    step(sec, dt = 0.1) {
      const day = G.day, px = P.x, py = P.y;
      for (let t = 0; t < sec - 1e-9; t += dt) {
        updateFlight(dt); G.day = day; P.x = px; P.y = py; P.vx = P.vy = 0;
        for (const e of held()) { e.x = e.held.x; e.y = e.held.y; e.vx = e.vy = 0; }
        G8.said();
      }
    },
    said() { for (const m of F.msgs) if (!seen.has(m)) { seen.add(m); heard.push(m.text); } return heard.slice(); },
    told: line => G8.said().filter(t => t.endsWith(line)).length,
    offended: e => !!(e.hostP || e.warned),
    // her standing with every organisation, to see what moved
    stands() { const out = {}; for (const k of Object.keys(U.orgs)) out[k] = rep(k); return out; },
    moved(r0) { const out = {}; for (const k of Object.keys(U.orgs)) { const d = rep(k) - r0[k]; if (Math.abs(d) > 1e-9) out[k] = +d.toFixed(6); } return out; }
  };
  return G8;
})();`;

// what the peoples say, as the story's table has it
const LINES = {
  thalm: { spare: 'No song? Tight water here. The shoal stays open.', ask: 'No song yet, small fish? Sing, or swim wide.', row: 'Hail (H) within 10 seconds, or pull back beyond 380.' },
  kiriit: { spare: 'No call? Crowded air here. The roost stays calm.', ask: 'No call yet, long-legs? Call, or wheel away.', row: 'Hail (H) within 10 seconds, or pull back beyond 380.' },
  enneth: { spare: 'Inside the line. No room here. It is excused.', ask: 'Inside the line. Back out of it.', row: 'Pull back beyond 320 within 10 seconds.' },
  quiet: { spare: '[PERIMETER SUSPENDED]', ask: '[PERIMETER] [WITHDRAW]', row: 'Pull back beyond 320 within 10 seconds.' }
};

module.exports = { GATE_KIT, LINES };
