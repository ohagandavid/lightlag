'use strict';
// Flight: a crew pushed too far takes the ship.
function mutinyDaily(p) {
  if (crewCount() === 0 || p.morale >= MUTINY.calm) { p.grumble = 0; return; }
  if (p.morale >= MUTINY.low) return;
  p.grumble = (p.grumble || 0) + 1;
  // marines from a manned barracks hold the bridge: the ringleaders go to the brig instead
  if (p.grumble >= MUTINY.days && marines(p)) {
    p.grumble = 0; p.morale = MUTINY.calm;
    msg(`Mutiny! The marines held the bridge and put it down. The ringleaders are in the brig, and the rest of the crew have gone back to work.`, '#ffcf7a', true);
    return;
  }
  if (F.quiet || p.grumble >= MUTINY.days) return;
  if (p.grumble === 1) msg('The crew are muttering behind closed doors. Morale is at rock bottom.', '#ff9a7a', true);
  else msg('The ringleaders have stopped hiding it. Feed the crew, pay them, or lose the ship.', '#ff6a5a', true);
}
// The mutineers are decent about it: the captain goes over the side in an escape pod, and they
// fly off with the ship, its cargo and the whole crew, making for the farthest gate.
function mutiny() {
  const p = G.p, h = HULL[p.hull], s = SYS(G.sys);
  F.lost = { sys: G.sys, x: P.x, y: P.y, day: G.day }; // where her pod goes over the side (js/port/wake.js)
  F.dead = true; F.deadT = 0; F.mutiny = true; F.spool = null; F.auto = false;
  const out = P.a + Math.PI / 2;
  F.pod = { x: P.x, y: P.y, vx: P.vx + Math.cos(out) * 40, vy: P.vy + Math.sin(out) * 40, a: P.a };
  const gates = s.locs.filter(l => l.type === 'gate'), far = gates.sort((a, b) => { const pa = locPos(a, G.day), pb = locPos(b, G.day); return hyp(pb.x - P.x, pb.y - P.y) - hyp(pa.x - P.x, pa.y - P.y); })[0];
  const e = {
    kind: 'npc', fac: 'free', org: 'mutineers', role: 'trader', h, name: `${h.name} (mutineers)`, size: h.size, mutineers: true,
    x: P.x, y: P.y, vx: P.vx - Math.cos(out) * 60, vy: P.vy - Math.sin(out) * 60, a: P.a, maxArmor: h.armor, maxShield: h.shield,
    acc: h.acc, turn: h.turn, vmax: h.vmax, cd: 1, think: 0, offT: 0, weapon: p.weapons[0] || 'pulse', cargo: null, dest: far || null
  };
  e.armor = P.armor; e.shield = P.shield;
  if (!far) e.wp = { x: P.x + Math.cos(P.a) * 8000, y: P.y + Math.sin(P.a) * 8000 };
  F.ents.push(e); if (F.target === e) F.target = null;
  sfx('boom');
  msg(`Mutiny! The crew have taken the bridge. You are sealed into an escape pod with a few days of rations and put over the side.`, '#ff6a5a', true);
  logAdd({ d: G.day, text: `Lost the ${h.name} to mutiny in ${s.name}.`, kind: 'mutiny' });
}
