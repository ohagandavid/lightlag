'use strict';
// The in-system map generator: ice-holds, and what gathers round black holes, neutron stars,
// and white dwarfs.
// Cold company: some frozen rogue planets, with no sun to warm them, are home to a
// cold-loving people living under the ice. Their own random stream keeps the rest of the
// system exactly as it would be without them.
const RIME_CHANCE = 0.5;
const coldLoving = k => SP[k].home.includes('frozen') && SP[k].hab >= 2 && !SP[k].nodock;
function addRimehold(s) {
  if (!s.rogue || INHABITED.includes(s.status)) return;
  const p = s.locs[0];
  if (!p || !p.rogue || !['frozen', 'icegiant'].includes(p.kind)) return;
  const r = RNG(hash32(stub(s.id).seed, 'rime'));
  if (!r.chance(RIME_CHANCE)) return;
  const sp = pickSpecies(stub(s.id), r, coldLoving);
  if (!coldLoving(sp)) return;
  const ag = rollAlign(r, 1.2, 0.5);
  const org = regOrg({ id: 'g:' + s.id + ':rime', kind: 'govt', name: `${r.pick(['Deep Hold', 'Still Assembly', 'Rime Council', 'Long Night Moot'])} Of ${s.name}`, sp, ...ag, home: s.id, size: 'local', color: orgColorFor(r, sp), desc: `The cold-loving people living under the ice of the rogue planet ${s.name}.` });
  mkSettle(p, org.id, sp, r, 'rimehold', r.pick(['research', 'mining']), { name: `${s.name} Ice-hold`, pop: r.int(2000, 90000), pops: [{ sp, share: 1, origin: 'natives' }] });
  p.cold = true; s.orgs.push(org.id);
}

// A black hole sometimes has a research station in a wide orbit; a neutron star system was
// scoured by its supernova, often has a derelict adrift close in, and now and then a hermitage
// of people come for the quiet; some white dwarfs shelter the ancient Vesperi.
function addStellarExtras(s) {
  const st = s.star, w = wellOf(s); if (!st) return;
  const q = RNG(hash32(stub(s.id).seed, 'cinder'));
  if (w) for (const l of s.locs) {
    if (l.orbit && l.orbit.p < 0 && l.type !== 'planet' && l.orbit.r < w.clear) l.orbit.r = w.clear + q.range(0, 600);
    if (l.fixed && l.type !== 'planet') { const d = hyp(l.fixed.x, l.fixed.y); if (d < w.clear) { const k = (w.clear + q.range(0, 900)) / (d || 1); l.fixed = { x: l.fixed.x * k || w.clear, y: l.fixed.y * k }; } }
  }
  if (st.cls === 'BH') {
    s.lore = `A black hole, the collapsed heart of a giant star. Nothing crosses it: inside ${(w.deep / AU).toFixed(0)} AU not even the fastest ship climbs back out.`;
    if (RNG(hash32(stub(s.id).seed, 'horizon')).chance(0.7)) {
      const ag = rollAlign(q, 1.4, 0.4), sp = pickSpecies(stub(s.id), q, k => SP[k].hab <= 1);
      const org = regOrg({ id: 'g:' + s.id + ':well', kind: 'govt', name: `${s.name} Deep-Well Institute`, sp, ...ag, home: s.id, size: 'local', color: '#ffb070', desc: `Researchers studying the black hole at ${s.name} from a station in a wide orbit.` });
      const l = { type: 'station', radius: 34, seed: q.int(1, 1e9), orbit: { p: -1, r: q.range(6400, 7000), a0: q.range(0, TAU), w: 0.05 }, well: true };
      mkSettle(l, org.id, sp, q, 'station', 'research', { name: `${s.name} Horizon Station`, outfit: true, pop: q.int(40, 600), hazard: 0 });
      l.name = l.sname; s.locs.push(l); s.orgs.push(org.id);
    }
  } else if (st.cls === 'NS') {
    s.lore = 'A neutron star, the cinder of a sun that went supernova. The blast scoured its worlds and wrecked the old gates; the few set down since stand wherever was handy.';
    if (q.chance(0.75)) {
      const ang = q.range(0, TAU);
      s.locs.push({ type: 'derelict', name: `Derelict ${q.pick(['survey tender', 'ore barge', 'pilgrim liner', 'courier'])}`, fixed: polar(q.range(2000, 2300), ang), radius: 40, seed: q.int(1, 1e9), tier: 3, drift: true });
    }
    if (!INHABITED.includes(s.status) && q.chance(0.3)) {
      const host = s.locs.findIndex(l => l.type === 'planet' && !l.moon);
      const l = { type: 'outpost', radius: 40, seed: q.int(1, 1e9), orbit: host >= 0 ? { p: host, r: s.locs[host].radius + q.range(140, 220), a0: q.range(0, TAU), w: 0.7 } : { p: -1, r: q.range(3000, 5000), a0: q.range(0, TAU), w: 0.05 } };
      const org = regOrg({ id: 'g:' + s.id + ':hermits', kind: 'govt', name: `The Stillwater Hermits of ${s.name}`, sp: 'free', law: 'N', moral: 'G', home: s.id, size: 'local', color: '#a8c8d8', desc: `People of every kind who resettled the scorched ${s.name} system, braving its radiation for some peace and quiet.` });
      mkSettle(l, org.id, 'free', q, 'outpost', 'frontier', { name: `${s.name} Stillwater Hermitage`, pop: q.int(30, 800), hazard: 0 });
      l.name = l.sname; l.hermit = true; s.locs.push(l); s.orgs.push(org.id);
    }
  } else if (st.cls === 'WD') {
    s.lore = 'A white dwarf, the cooling core of an old sun, shining dim and white.';
    if (q.chance(ELDER_CHANCE)) {
      const org = regOrg({ id: 'g:' + s.id + ':elders', kind: 'govt', name: `The Vesper Remnant of ${s.name}`, sp: 'vesper', law: 'L', moral: 'G', home: s.id, size: 'local', color: SP.vesper.color, desc: `The ancient Vesperi who live on in the waning light of ${s.name}.` });
      const l = { type: 'station', radius: 46, seed: q.int(1, 1e9), orbit: { p: -1, r: q.range(700, 900), a0: q.range(0, TAU), w: 0.4 } };
      mkSettle(l, org.id, 'vesper', q, 'elderhold', 'research', { name: `${s.name} Ember Hall`, pop: q.int(3000, 40000), pops: [{ sp: 'vesper', share: 1, origin: 'natives' }] });
      l.name = l.sname; s.locs.push(l); s.orgs.push(org.id); s.elders = true;
      s.lore += ' The ancient Vesperi live on here, close to its last warmth.';
    }
  }
}
const ELDER_CHANCE = 0.12;
