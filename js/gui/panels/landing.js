'use strict';
// GUI: landed on a world with no settlement, or aboard a derelict.
UI.land = function (l) {
  const st = pstats(), ok = st.env >= l.hazard, last = G.expo[l.id], ready = last == null || G.day - last > 20;
  G.mode = 'dock'; UI.loc = null; P.vx = P.vy = 0; F.auto = false;
  const prim = l.primitive;
  UI.show(`<div class="dock small" style="--sp:#9fb3c8"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${locType(l)} · ${esc(SYS(l.sys).name)} system · ${prim ? 'pre-spaceflight natives' : 'uninhabited'}</p></div></header>
    <section class="body"><p class="lead">${esc(PK[l.kind].ht)}${l.rogue ? '. No sun: only starlight and the heat of its own core' : ''}.</p><dl><dt>Hazard</dt><dd>${hz(l.hazard)}</dd><dt>Your tolerance</dt><dd>${st.env}</dd><dt>Surveyed</dt><dd>${G.surveyed[l.id] != null ? 'Yes' : 'No: scan from orbit with C'}</dd></dl>
    ${prim ? `<p class="bad">A ${esc(prim.era)} civilisation of ${esc(SP[prim.sp].name)} lives below. Every spacefaring power observes non-interference here; a landing party would be seen.</p>` : ok ? (ready ? `<p>Send a landing party to prospect the surface. It takes half a day. ${st.medic ? 'Your medical staff will stand by.' : 'Without a medic or medbay, injuries are more likely.'}</p>${btn('expedition', l.id, 'Send landing party', false, 'big')}` : '<p class="muted">Your crew already picked this site over recently.</p>')
      : `<p class="bad">Surface conditions exceed your environment tolerance (${st.env} of ${l.hazard} needed). Env-suit lockers, hardsuit bays, and pressure-rated hulls raise it.</p>`}
    ${!prim && ready && dronesAboard() ? `<p class="drones">Your ${dronesAboard()} drone${dronesAboard() > 1 ? 's' : ''} can go down instead, piloted from aboard: ${ok ? 'nobody leaves the ship' : 'the surface can\'t hurt the crew'}. A drone may be lost; the factory rebuilds it.</p>${btn('droneexpo', l.id, 'Send the drones down', false, 'big')}` : ''}
    <div id="expo"></div></section><footer>${btn('leave', '', 'Lift off (Esc)', false, 'big')}</footer></div>`, 'land');
};
ACT.droneexpo = id => expedition(id, true);
ACT.expedition = id => expedition(id, false);
ACT.leave = () => { UI.close(); G.mode = 'fly'; };

UI.derelict = function (l) {
  G.mode = 'dock'; UI.loc = null; P.vx = P.vy = 0; F.auto = false;
  let body;
  if (G.looted[l.id] != null) body = '<p class="muted">Stripped to the frames. Someone (you) got here first.</p>';
  else {
    G.looted[l.id] = G.day; G.hints[l.id] = 1;
    const r = RNG(l.seed), out = [], t = l.tier || 1, st = pstats();
    const add = (g, q) => { q = Math.min(q, st.cargo - cargoUsed()); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`${q} ${GOOD[g].name.toLowerCase()}`); } };
    const cr = r.int(300, 1500) * t; G.p.credits += cr; out.push(`${fmt(cr)} cr in a captain's strongbox`);
    add(r.pick(['mach', 'elec', 'data', 'meds']), r.int(2, 8) * t);
    if (r.chance(0.3 * t)) add('artifact', 1);
    const dv = Math.round(400 * t * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + dv; out.push(`flight recorder data worth ${dv} cr`);
    const story = l.ruin ? r.pick([`Empty corridors, ${SYS(l.sys).formerly ? 'built by ' + SP[SYS(l.sys).formerly].name + ' hands' : 'built by someone'}. Whoever lived here left in a hurry, or didn't leave at all.`, 'The gate beacon still pings a schedule nobody keeps. The last arrival was logged two centuries ago.', 'Murals on every wall, all of the same star. It isn\'t this one.']) : r.pick(['The log ends mid-sentence: "the gate is taking longer than it should—"', 'Every seat on the bridge is occupied by a suit. Every suit is empty.', 'A Kesh brood-pod, hatched and abandoned. The young left on their own.', 'The crew died of old age. The ship was still in gate transit when it happened.', 'Scratched into the airlock: WE HEARD THE WAR ENDED. TOO LATE.', 'Someone left a meal on the table, half eaten, sixty years ago.']);
    let trap = '';
    if (r.chance(0.3)) { trap = 'Proximity alarm: it was bait. Raiders closing in!'; for (let i = 0; i < 2 + t; i++) spawnNPC('raider', 'raider', { x: P.x + R.range(-900, 900), y: P.y + R.range(800, 1200) }); }
    else if (r.chance(0.25)) { trap = 'Something was nesting in the hull. It is awake now.'; for (let i = 0; i < 2; i++) { const e = spawnNPC('fauna', 'fauna', { x: P.x + R.range(-300, 300), y: P.y + R.range(300, 600) }); e.angry = 40; } }
    body = `<p class="lead">${esc(story)}</p><h3>Salvage</h3><p>${out.map(esc).join(' · ')}</p>${trap ? `<p class="bad">${trap}</p>` : ''}`;
    G.log.unshift({ d: G.day, text: `Boarded ${l.name} in ${SYS(l.sys).name}.` });
    sfx('pick');
  }
  UI.show(`<div class="dock small" style="--sp:#888"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${esc(SYS(l.sys).name)} system</p></div></header><section class="body">${body}</section><footer>${btn('leave', '', 'Cast off (Esc)', false, 'big')}</footer></div>`, 'land');
};
