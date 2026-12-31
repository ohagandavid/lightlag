'use strict';
// In port and out: cheat codes, for staging a test quickly.
// Typed into the box in the pause menu (Esc). They stage conditions for trying things out:
// money, a hull, a weapon, standing, invincibility, invisibility, ships, asteroids, HUDs, crew, sensors,
// a fully armed warship, or a jump straight to an ice-hold. A career that uses one is marked in its log for good.
const CHEATS = {
  credits: ['credits N', 'Set your money to N credits.'],
  hull: ['hull NAME', 'Swap to another hull (atlas, lancer, pathfinder, or the capital ships ironside, concord, worldship), keeping fittings that fit.'],
  warship: ['warship [NAME]', 'Fit a whole warship: the Ironside Cruiser, or any other hull by name (lancer, concord, and so on), with every system at Mk 5, every hardpoint armed, a full magazine, hangar, and crew, and 100,000 credits to pay them. Entered for the ship you already fly, it repairs and restocks her and takes out nothing fitted.'],
  gate: ['gate small | gate half', 'Load a small gate, or half of a medium gate, into a capital ship\'s gate cradle, tied to the system you are in.'],
  weapon: ['weapon NAME', 'Fit a weapon (pulse, mining, driver, ion, seeker, plasma) in a free hardpoint, or in place of the first.'],
  morale: ['morale N', 'Set crew morale (0 to 100). Below 10 for three days, a crew with anyone aboard but you mutinies.'],
  missiles: ['missiles WARHEAD guided|unguided N', 'Load N missiles (conventional, nuclear, antimatter) into your magazine, as many as it holds.'],
  salvo: ['salvo N [WARHEAD]', 'A raider appears 900 m away and fires N guided missiles at you (conventional unless you name another warhead).'],
  standing: ['standing home N | standing CIVILISATION N', 'Set your standing (-100 to 100) with your own civilisation (home), or with any civilisation, as the encyclopedia gives it.'],
  invincible: ['invincible [off]', 'Nothing can damage your ship.'],
  invisible: ['invisible [off]', 'Hostile ships don\'t notice you until you open fire.'],
  spawn: ['spawn raider | spawn SPECIES | spawn calm SPECIES | spawn smuggler | spawn patrol | spawn wildlife | spawn asteroids', 'A hostile ship, a calm trader of a people (650 m away, in no hurry, to try a Tactician\'s marks), a dark smuggler, a friendly patrol, a calm void-ray, or a field of asteroids, appears close by.'],
  hud: ['hud tactical | hud mining', 'Fit a Tactical HUD or a Mining HUD, free.'],
  crew: ['crew ROLE', 'Sign on a crew member (gunner, engineer, pilot, linguist, tactician, medic, cook), free.'],
  sensors: ['sensors N', 'Set your sensors to Mk N (0 to 5). Mk 3 or better counts as superior.'],
  goto: ['goto ice-hold | cylinder | blackhole | neutron-star | white-dwarf | binary-system | ternary-system', 'Dock at the nearest ice-hold on a rogue planet, appear beside the giant O\'Neill cylinder in the dark, or appear beside a gate of the nearest black hole, neutron star, white dwarf, binary system, or ternary system, with no days passing.']
};
// goto targets that are kinds of star: the name used in messages, and a test on a system's stub.
const GOTO_STAR = {
  blackhole: ['black hole', a => starOf(a) && starOf(a).cls === 'BH'],
  'neutron-star': ['neutron star', a => starOf(a) && starOf(a).cls === 'NS'],
  'white-dwarf': ['white dwarf', a => starOf(a) && starOf(a).cls === 'WD'],
  'binary-system': ['binary system', a => sunCount(a) === 2],
  'ternary-system': ['ternary system', a => sunCount(a) === 3]
};
// The nearest system over the gate network whose stub passes pred, searched outward jump by jump.
function nearestSystem(pred, cap = 60000) {
  const seen = new Set([G.sys]); let front = [G.sys];
  if (pred(stub(G.sys))) return G.sys;
  while (front.length && seen.size < cap) {
    const nx = [];
    for (const u of front) for (const e of links(u)) if (!seen.has(e.to)) { seen.add(e.to); if (pred(stub(e.to))) return e.to; nx.push(e.to); }
    front = nx;
  }
  return null;
}
const cheat = () => G.cheat || (G.cheat = { god: false, ghost: false });
const findIn = (list, word, name) => list.find(x => x.id === word) || list.find(x => name(x).toLowerCase().split(/\s+/).includes(word)) || list.find(x => name(x).toLowerCase().includes(word));
// A civilisation as the encyclopedia gives it, or "home" for the captain's own.
const cheatFaction = w => w === 'home' ? U.homeCiv.id : (Object.values(U.orgs).find(o => o.kind === 'empire' && o.name.toLowerCase() === w) || {}).id;
// A species by its id, its name, or its common name, and a civilisation of its people to fly for.
const cheatSpecies = w => MAJOR.find(k => k === w || SP[k].name.toLowerCase() === w || SP[k].name.toLowerCase().replace(/^the /, '') === w || SP[k].common === w);
const civOf = sp => Object.values(U.orgs).find(o => o.kind === 'empire' && o.sp === sp) || regOrg({ id: 'cheat:' + sp, kind: 'govt', name: `${peopleAdj(sp)} spacers`, sp, law: 'N', moral: 'N', size: 'local', color: SP[sp].color, desc: '' });
// What "warship" fits, in a table: the systems' level, the weapons in the order they fill the hardpoints,
// the share of the magazine for each warhead the launcher takes, the crew to top up to, and the stores.
const WARSHIP = {
  level: 5, weapons: ['plasma', 'ion', 'driver', 'seeker'], wards: 3, hud: 'tactical', purse: 100000, food: 200, foodShare: 0.5,
  warheads: { light: { conv: 1 }, medium: { conv: 0.5, nuke: 0.5 }, heavy: { conv: 0.5, nuke: 0.25, anti: 0.25 } },
  crew: [['gunner', 4], ['engineer', 3], ['pilot', 3], ['tactician', 1], ['medic', 1], ['linguist', 1]]
};
// Puts the captain in hull h, fitted out as WARSHIP says. Another hull is a new ship: the old one goes, with all that
// was fitted to it but her HUDs, and with its escorts in space, and nothing is paid for them. The hull she already
// flies is restocked instead: it is repaired, only what is spent, lost, or empty is filled, nothing fitted is taken
// out, and her escorts are back in the hangar.
function warship(h) {
  const p = G.p, S = WARSHIP, same = p.hull === h.id;
  for (const e of F.ents) if (e.escort) e.gone = true;
  if (!same) { p.mag = {}; p.gatekits = []; p.weapons = []; p.mods = []; p.side = p.retro = false; p.pods = 0; p.quarters = 0; p.cryo = 0; }
  p.hull = h.id; fitHull(h.id); p.cd = [];
  p.lv = { armor: S.level, shield: S.level, reactor: S.level, engine: S.level, sensor: S.level };
  // Strafe and forward engines come first, as they take a bay each on a capital ship (and none on any other).
  for (const k of Object.keys(THRUST)) if (!p[k] && h[THRUST[k].mount] && (!h.cap || p.mods.length < freeBays(p))) p[k] = true;
  // Each free hardpoint gets the first weapon of the full set that she lacks.
  const full = Array.from({ length: h.ws }, (_, i) => S.weapons[i % S.weapons.length]);
  for (const w of p.weapons) { const i = full.indexOf(w); if (i >= 0) full.splice(i, 1); }
  p.weapons = p.weapons.concat(full.slice(0, h.ws - p.weapons.length));
  // Free bays: a flak turret first if she has none, then a galley if she has none, then flak turrets.
  const free = Math.max(0, freeBays(p) - p.mods.length), galley = !p.mods.includes('galley') && free > (flakCount(p) ? 0 : 1) ? 1 : 0;
  p.mods.push(...Array(free - galley).fill('flak'), ...Array(galley).fill('galley')); folk(p);
  // The magazine keeps its missiles and is filled with guided ones, warhead by warhead up to its share, while there is room.
  const L = launcher(h);
  for (const [wh, f] of Object.entries(S.warheads[L.size])) {
    const k = kindKey(wh, true), n = Math.min(Math.round(L.mag * f) - (p.mag[k] || 0), L.mag - magCount());
    if (n > 0) p.mag[k] = (p.mag[k] || 0) + n;
  }
  p.magSize = L.size; if (!same || !p.mag[p.msel]) p.msel = kindKey('conv', true);
  p.wards = S.wards; if (!hasHud(S.hud)) p.huds = (p.huds || []).concat(S.hud); if (p.hudOff) delete p.hudOff[S.hud];
  // The crew fills the berths that are free, those of her quarters counted.
  const sp = SP[p.sp].crewNames && SP[p.sp].crewNames.length ? p.sp : 'human';
  for (const [role, n] of S.crew) for (let i = nRole(role); i < n && crewCount() + paxCount() < pstats().berths; i++) p.crew.push(crewMember(R.pick(SP[sp].crewNames), sp, role));
  p.credits = Math.max(p.credits, S.purse); syncP();
  const room = pstats().cargo - cargoUsed(), want = Math.min(S.food, Math.floor(pstats().cargo * S.foodShare)) - (p.cargo.food || 0);
  if (want > 0 && room > 0) p.cargo.food = (p.cargo.food || 0) + Math.min(want, room);
  P.armor = P.st.maxArmor; P.shield = P.st.maxShield; p.energy = P.st.energyMax; p.shOff = false;
  const pay = p.crew.reduce((a, c) => a + ROLES[c.role].wage, 0) + p.hands * ROLES.hand.wage;
  const has = `${plural(p.weapons.length, 'weapon')}, ${magCount()} ${same ? '' : 'guided '}missiles, ${p.craft ? p.craft + ' escorts, ' : ''}${p.wards} transit wards, and a crew of ${crewCount()} paid ${pay} credits a day.`;
  return same ? `Your ${h.name} is repaired and restocked, and nothing fitted was taken out: ${has}` : `You now fly ${aan(h.name)}, armed and equipped: ${has}`;
}
// Runs one code; returns { ok, text }.
function runCheat(code) {
  const words = String(code).trim().toLowerCase().split(/\s+/).filter(Boolean), [k, a, b] = words, p = G.p;
  const fail = () => ({ ok: false, text: `Unknown cheat code "${String(code).trim()}". Known codes: ${Object.values(CHEATS).map(c => c[0]).join(' · ')}.` });
  let text = null;
  if (k === 'credits' && /^\d+$/.test(a || '')) { p.credits = Math.min(+a, Number.MAX_SAFE_INTEGER); text = `Credits set to ${fmt(p.credits)} cr.`; }
  else if (k === 'morale' && /^\d+$/.test(a || '')) { p.morale = clamp(+a, 0, 100); text = `Crew morale set to ${p.morale}.`; }
  else if (k === 'hull' && a) {
    const h = findIn(HULLS, a, x => x.name); if (!h) return fail();
    while (p.weapons.length > h.ws) p.weapons.pop();
    p.hull = h.id; fitHull(h.id);
    if (!h.cap) p.mods = p.mods.filter(m => !FAC[m].cap);
    while (p.mods.length > freeBays(p)) p.mods.pop();
    folk(p);
    p.pods = 0; p.quarters = 0; p.cryo = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = [];
    syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; text = `You now fly ${aan(h.name)} (${HCLASS[hullClass(h)].toLowerCase()} class).`;
  } else if (k === 'warship') {
    const h = a ? findIn(HULLS, a, x => x.name) : HULL.ironside; if (!h) return fail();
    if (F.dead) return { ok: false, text: 'Your ship is lost: it is too late for a warship.' };
    text = warship(h);
  } else if (k === 'weapon' && a) {
    const ws = Object.entries(WEAPONS).map(([id, w]) => ({ id, name: w.name })), w = findIn(ws, a, x => x.name); if (!w) return fail();
    const h = HULL[p.hull];
    if (p.weapons.length < h.ws) p.weapons.push(w.id); else p.weapons[0] = w.id;
    p.cd = []; syncP(); text = `${w.name} fitted. Hardpoints: ${p.weapons.map(x => WEAPONS[x].name).join(', ')}.`;
  } else if (k === 'missiles' && a && /^(guided|unguided)$/.test(b || '') && /^\d+$/.test(words[3] || '')) {
    const wh = Object.keys(WARHEAD).find(w => w === a || WARHEAD[w].name.toLowerCase() === a); if (!wh) return fail();
    const L = launcher(); if (!fitsWarhead(wh, L.size)) return { ok: false, text: `${WARHEAD[wh].name} warheads need ${aan(WARHEAD[wh].min)} launcher; your ${HULL[p.hull].name} fires ${L.size} missiles.` };
    const key = kindKey(wh, b === 'guided'), n = Math.min(+words[3], L.mag - magCount());
    p.mag[key] = (p.mag[key] || 0) + n; p.magSize = L.size; p.msel = key;
    text = `${n} ${kindName(key)} missile${n === 1 ? '' : 's'} loaded (${magCount()}/${L.mag}).`;
  } else if (k === 'salvo' && /^\d+$/.test(a || '')) {
    if (G.mode !== 'fly') return { ok: false, text: 'Cast off first: a salvo needs open space.' };
    const wh = b ? Object.keys(WARHEAD).find(w => w === b || WARHEAD[w].name.toLowerCase() === b) : 'conv'; if (!wh) return fail();
    const e = spawnNPC('raider', 'raider', 'gate'), ang = R.range(0, TAU), n = Math.min(+a, 40);
    e.x = P.x + Math.cos(ang) * 900; e.y = P.y + Math.sin(ang) * 900; e.vx = P.vx; e.vy = P.vy; e.hostP = true; e.a = ang + Math.PI; e.acc = 0; // it holds its place beside the captain while the salvo leaves the tubes
    const size = wh === 'conv' ? 'light' : wh === 'nuke' ? 'medium' : 'heavy';
    ripple(e, Array.from({ length: n }, (_, i) => ({ size, wh, guided: true, tgt: P, aim: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.12 })), MSIZE[size].gap);
    text = `${e.name} drops out of nowhere 900 m away and fires ${n} guided ${WARHEAD[wh].name.toLowerCase()} missile${n === 1 ? '' : 's'} at you, one after another.`;
  } else if (k === 'standing' && words.length > 2 && /^-?\d+$/.test(words[words.length - 1])) {
    const f = cheatFaction(words.slice(1, -1).join(' ')), b = words[words.length - 1]; if (!f) return fail();
    G.rep[f] = clamp(+b, -100, 100); text = `Standing with the ${orgName(f)} set to ${repLabel(rep(f))}.`;
  } else if ((k === 'invincible' || k === 'invisible') && (!a || a === 'on' || a === 'off')) {
    const key = k === 'invincible' ? 'god' : 'ghost'; cheat()[key] = a !== 'off';
    text = k === 'invincible' ? (cheat().god ? 'Invincible: nothing can damage your ship.' : 'Invincibility off.') : (cheat().ghost ? 'Invisible: hostile ships won\'t notice you until you open fire.' : 'Invisibility off.');
  } else if (k === 'spawn' && a) {
    if (G.mode !== 'fly' && G.mode !== 'dock') return { ok: false, text: 'Spawn only works in a star system.' };
    if (a === 'asteroids') {
      for (let i = 0; i < 12; i++) { const ang = i * TAU / 12 + R.range(-0.2, 0.2), d = R.range(260, 700); F.roids.push(mkRoid(P.x + Math.cos(ang) * d, P.y + Math.sin(ang) * d, R.range(18, 42), R.wpick({ ore: 6, ice: 2, crystal: 1, rich: 0.6 }))); }
      text = 'A field of 12 asteroids drifts in around you.';
    } else if (a === 'smuggler' || a === 'patrol' || a === 'wildlife') {
      const s = SYS(G.sys), gov = s.govs.find(isPolity) || civOf(U.species).id, ang = R.range(0, TAU);
      const e = a === 'wildlife' ? spawnNPC('fauna', 'fauna', 'gate') : spawnNPC(gov, a === 'patrol' ? 'patrol' : 'trader', 'gate');
      if (a === 'smuggler') smuggle(e);
      e.x = P.x + Math.cos(ang) * 650; e.y = P.y + Math.sin(ang) * 650; e.vx = P.vx; e.vy = P.vy; e.wp = { x: e.x, y: e.y }; e.angry = 0;
      text = a === 'smuggler' ? `${e.name}, ${aan(peopleAdj(e.fac))} trader with Dreamspore in the hold, slips in 650 m away, transponder off.`
        : a === 'patrol' ? `${e.name}, ${/^The /.test(orgName(e.org)) ? `a patrol ship of ${orgName(e.org)}` : `${aan(orgName(e.org))} patrol`}, comes alongside 650 m away.` : `${cap(aan(e.name.toLowerCase()))} drifts by, 650 m away.`;
    } else if (a === 'calm') {
      const sp = b ? cheatSpecies(words.slice(2).join(' ')) : null; if (!sp) return fail();
      const civ = civOf(sp);
      if (rep(civ.id) < -30) return { ok: false, text: `The ${civ.name.replace(/^The /, '')} count you an enemy, so no ship of theirs is calm. Raise your standing with them first.` };
      const e = spawnNPC(civ.id, 'trader', 'gate'), ang = R.range(0, TAU);
      e.x = P.x + Math.cos(ang) * 650; e.y = P.y + Math.sin(ang) * 650; e.vx = P.vx; e.vy = P.vy; e.hostP = false; e.enemy = null;
      e.vmax = 30; e.wp = null; // in no hurry, and bound for the farthest port or gate: it stays about long enough to try a mark
      const far = SYS(G.sys).locs.filter(l => (l.settle && l.dock) || l.type === 'gate').map(l => ({ l, d: hyp(locPos(l, G.day).x - e.x, locPos(l, G.day).y - e.y) })).sort((x, y) => y.d - x.d)[0];
      if (far) e.dest = far.l;
      text = `${e.name} (${peopleAdj(sp)}), a calm trader in no hurry, is 650 m away.`;
    } else {
      const sp = a === 'raider' ? null : cheatSpecies(a); if (a !== 'raider' && !sp) return fail();
      const e = spawnNPC(sp ? civOf(sp).id : 'raider', sp ? 'trader' : 'raider', 'gate'), ang = R.range(0, TAU);
      e.x = P.x + Math.cos(ang) * 650; e.y = P.y + Math.sin(ang) * 650; e.vx = P.vx; e.vy = P.vy; e.hostP = true; e.enemy = null; e.think = 0;
      text = `${e.name} (${sp ? peopleAdj(sp) : orgName(e.org)}) drops out of nowhere, 650 m away, guns hot.`;
    }
  } else if (k === 'hud' && HUDS[a]) {
    if (!hasHud(a)) p.huds = (p.huds || []).concat(a);
    if (p.hudOff) delete p.hudOff[a];
    text = `${HUDS[a].name} fitted and on [${HUDS[a].key}].`;
  } else if (k === 'crew' && ROLES[a] && a !== 'hand') {
    const sp = SP.human; p.crew.push(crewMember(R.pick(sp.crewNames), 'human', a)); syncP();
    text = `${cap(aan(ROLES[a].name.toLowerCase()))} signs on, at ${ROLES[a].wage} cr a day.`;
  } else if (k === 'sensors' && /^[0-5]$/.test(a || '')) {
    p.lv.sensor = +a; syncP(); text = `Sensors set to Mk ${a}: radar ${fmt(P.st.radar)} m${superiorSensors() ? ', superior' : ''}.`;
  } else if (k === 'gate' && GATEKIT[a]) {
    const h = HULL[p.hull], K = GATEKIT[a];
    if (!h.gates || gateUnits(p.gatekits) + K.units > h.gates) return { ok: false, text: `Your ${h.name} has no room in a gate cradle for ${K.name.toLowerCase()}.` };
    p.gatekits = p.gatekits || []; p.gatekits.push({ kit: a, from: G.sys, d: G.day });
    text = `${K.name} loaded into your gate cradle, tied to ${SYS(G.sys).name}.`;
  } else if (k === 'goto' && a === 'cylinder') {
    const d = deepNode(); if (!d) return { ok: false, text: 'This galaxy has no cylinder in the dark.' };
    PORT.away();
    if (G.sys !== d.id) enterSystem(d.id, undefined, true);
    const l = SYS(d.id).locs.find(x => x.giant), pos = locPos(l, G.day);
    P.x = pos.x + l.radius + 260; P.y = pos.y; P.vx = 0; P.vy = 0;
    text = `You are beside ${l.sname}, in the dark at ${SYS(d.id).name}.`;
  } else if (k === 'goto' && a === 'ice-hold') {
    let l = null;
    for (const s of nearSystems(16, 4000)) if (s.rogue && (l = s.locs.find(x => x.cold))) break;
    if (!l) return { ok: false, text: 'No ice-hold within sixteen jumps.' };
    PORT.away();
    if (G.sys !== l.sys) enterSystem(l.sys, undefined, true);
    F.ents = F.ents.filter(e => e.bounty || !hostileTo(e, P));
    const pos = locPos(l, G.day), v = locVel(l, G.day); P.x = pos.x + (l.radius || 30) + 25; P.y = pos.y; P.vx = v.x; P.vy = v.y;
    arrive(l); text = `Docked at ${l.sname}.`;
  } else if (k === 'goto' && GOTO_STAR[a]) {
    const [what, pred] = GOTO_STAR[a], sid = nearestSystem(pred);
    if (!sid) return { ok: false, text: `No ${what} within reach of the gate network.` };
    PORT.away();
    if (G.sys !== sid) enterSystem(sid, undefined, true);
    F.ents = F.ents.filter(e => e.bounty || !hostileTo(e, P));
    const s = SYS(sid), g = s.locs.find(l => l.type === 'gate') || s.locs.find(l => l.type === 'farstar'), gp = g ? locPos(g, G.day) : polar(s.extent, 0), d = hyp(gp.x, gp.y) || 1;
    P.x = gp.x - gp.x / d * 260; P.y = gp.y - gp.y / d * 260; P.vx = 0; P.vy = 0; P.a = Math.atan2(-gp.y, -gp.x);
    text = `You are beside ${g ? g.name : 'the edge of the system'}, at the ${what} ${s.name}.`;
  } else return fail();
  G.log.unshift({ d: G.day, text: `Cheat code used: ${words.join(' ')}.` }); G.cheated = true;
  return { ok: true, text };
}
